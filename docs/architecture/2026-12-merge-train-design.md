# Merge train — design note (fallback; no code until the owner decides)

Status: design only. It applies if the owner does not move the repository to an organization,
where GitHub's own merge queue would do this job (see the restructure proposal, section 4b).

## The problem in one line

`main` requires `CI gate` green on a branch that is up to date with `main`. So every merge
costs one full CI run (13–29 minutes), and `main` took about 2.2 merges an hour on 2026-12-10
with 31 PRs waiting.

## Reuse first

| Option                                                            | Fits a personal-account repo                                                 | Why not first                                                                                |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| GitHub merge queue                                                | No: organization-owned repositories only                                     | Needs the transfer (owner decision)                                                          |
| Mergify merge queue (a GitHub App, free for open-source projects) | Probably: it is an app, not a repository feature; check before relying on it | A third-party app with write access to the repository and its PRs: owner decision (security) |
| Our own train in `scripts/merge-pr.sh`                            | Yes                                                                          | About 150 lines of glue that we maintain                                                     |

The train below is the last resort. It reuses what `merge-pr.sh` already does: fail-closed
reads, the Verify gate on `main`, and merging only the exact head that CI judged.

## How a train runs

1. **Pick.** Take up to N PRs (default N = 4) in the coordinator's order. Each must be green on
   its own head and not a draft. A PR whose own CI is red never joins.
2. **Build.** From `main` at commit M, create `train/<timestamp>`. Apply each PR as one squash
   commit with its own title and `(#N)`. The result is the same as N squash merges. A PR that
   conflicts at this step is left out and reported. The train goes on without it.
3. **Judge.** Open a train PR from `train/<timestamp>` to `main`. Its `CI gate` judges exactly the
   tree that will land. If any PR in it needs a branch Verify (it touches what end-to-end tests
   cover), dispatch Verify on the train head and wait for it, as `merge-pr.sh` does today.
4. **Land.** If the gate is green and `main` is still M, merge the train PR by **rebase**, pinned
   to the tested head (`sha=`). `main` then gains the N squash commits unchanged, so each PR
   keeps its own commit, subject and number (the release notes read `(#N)`). Close each
   constituent PR with a link to its commit on `main`.
5. **Red or stale.** If `main` moved, rebuild from the new `main`. If the gate is red, drop the
   last PR and run again; with N = 4, at most two more runs isolate the culprit by halving. The
   culprit goes back to its author. Nothing lands from a red or unfinished run.

## Why it stays fail-closed

- What lands is byte-for-byte the tree `CI gate` passed: the rebase is onto the same base M, and
  the merge is pinned to the tested head.
- The branch rules do not change. `CI gate` stays required and so does "branch up to date". The
  train PR satisfies both like any other PR.
- Every read that errors or comes back empty means wait, never merge (the rule of
  `merge-pr.sh`).

## What it changes

- **Settings:** the repository allows only squash merges today. The train needs rebase merges
  for train PRs only (a ruleset can limit merge methods per branch). This is a settings change
  for the owner.
- **PR state:** constituent PRs show "Closed" with a link to their commit, not "Merged". Anyone
  reading PR history needs to know this.
- **Expected pace:** N PRs per CI run, so about 9 merges an hour with N = 4 at today's 25-minute
  median run, against 2.2 today. Each red train costs one or two extra runs.

## Tests it would need

The script's decisions as unit tests with `gh` and `git` stubbed:

- a red train lands nothing;
- a stale train rebuilds;
- a conflicting PR is left out;
- the merge call carries the tested `sha`.

Each test is proven by a planted break.
