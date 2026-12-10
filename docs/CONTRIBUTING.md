# Contributing

How to set up, change, test and merge code in d20 Folio. Read `CLAUDE.md` first: it holds the
working rules. This page holds the mechanics. CI and Verify are authoritative. The local hooks
only format files and check the changeset.

## Setup

```bash
git clone git@github.com:salvodicara/d20-folio.git
cd d20-folio
asdf install   # Node 24.16.0 and the Temurin JDK, pinned in .tool-versions
just setup     # pnpm install, npm --prefix functions ci, git hooks
```

- The app uses pnpm. The `functions/` package is separate and uses npm.
- The JDK is for the Firestore emulator (`pnpm test:rules`).
- In a fresh checkout or worktree, run `scripts/program-supervisor/bootstrap-worktree.sh`
  instead. It checks the Node and pnpm pins, installs everything and sets the hooks. In a
  worktree it also gives the private pack its own worktree (`.pack-wt/<name>` in the main
  checkout), so two sessions never share one pack checkout.
- Without `content-pack/` the app builds in SRD-only mode. External contributors need nothing
  else.

## Commands

Run `just` to list every recipe. The ones you use most:

| Command                    | What it does                                                   |
| -------------------------- | -------------------------------------------------------------- |
| `just dev`                 | dev server on http://localhost:5173                            |
| `just test`                | unit suite (`pnpm test`)                                       |
| `just test-functions`      | Cloud Functions tests                                          |
| `just check`               | typecheck                                                      |
| `just lint`                | ESLint with zero warnings                                      |
| `just quality`             | quality ratchet: size, copies, dead code; may only go down     |
| `just fmt`                 | Prettier on the whole tree                                     |
| `just ci`                  | typecheck, lint, quality, app tests, Functions tests, build    |
| `just ci-srd-only`         | the same lane with the pack forced off (`VITE_CONTENT_PACK=0`) |
| `pnpm test:rules`          | security-rules tests against the Firestore emulator            |
| `pnpm i18n:check`          | the i18n leak check on its own                                 |
| `pnpm test:e2e`            | Playwright, desktop Chromium; `pnpm test:e2e:all` adds mobile  |
| `pnpm test:e2e:all:visual` | the pixel lane (themes × viewports × locales), on demand only  |
| `pnpm rules:coverage`      | writes the rules-coverage counts page (never committed)        |

## Commits, changesets and pull requests

- Work on one named branch per session. Keep commits small. Use Conventional Commits
  (`fix(play): ...`, `docs(contributing): ...`).
- Every commit stages a `.changeset/<slug>.md`. The pre-commit hook refuses a commit without
  one. For docs-only work an empty changeset (`---` on two lines) is enough. `pnpm changeset`
  writes one for you. Changesets feed `CHANGELOG.md` at release time.
- The pre-commit hook formats staged files. The `commit-msg` hook runs the private-text scan
  (`scripts/private-text.ts`) on the message. Never use `--no-verify`. Fix the cause instead.
- Push with an explicit refspec, for example
  `git push origin "$(git rev-parse HEAD):refs/heads/<branch>"`.
- Open and edit pull requests with `just pr-create` and `just pr-edit <N>`, never bare
  `gh pr create`. They run the private-text scan on the title and body first, because GitHub
  keeps every revision.
- Merge with `just merge-pr <N>`. It waits for green checks on an up-to-date head.
- A commit that fixes a reported issue says `Fixes #N`, so the merge closes the issue.

## CI

Three workflows live in `.github/workflows/`.

**`ci.yml`** runs on every pull request, every push to `main` and the merge queue. It is
SRD-only: the runner has no pack. It has five jobs behind one required check, `CI gate`:

- **typecheck + lint**: typecheck, lint, the quality ratchet (size, copies), formatting of the
  changed files, and Functions lint, test and build.
- **unit (shard 1/2 and 2/2)**: the unit suite in two shards, and the rules conformance count.
- **build + budget**: the SRD-only build, catalogue, core package and bundle budget, and the
  rules tests on the emulator. Then the composed build, the partition guards and the dead-code
  ratchet.
- **design rules (Linux)**: the new UI's design rules and an e2e smoke.

The `CI gate` job (`scripts/ci/gate.sh`) fails unless every job succeeded. `main` requires only
this check, so the jobs can change without a ruleset edit.

**Docs-only fast path.** `scripts/ci/change-scope.ts` decides whether a pull request touches
only docs. If so, the jobs skip the steps that cannot read docs. The unit suite, the formatting
check and the partition guards still run, because some guards read `docs/` and docs are where a
private name can leak.

**`verify.yml`** runs on every push to `main`. It composes the private pack and runs the
composed unit suite, the full Playwright matrix in 8 shards and the offline e2e. A deploy needs
green CI and Verify on the same SHA. To get a Verify on your branch, run `just verify-branch`.
It waits for a green `CI gate` on your head. It dispatches Verify only when the branch touches
`src/`, `tests/e2e/`, a Playwright config or the pack, and says why otherwise.

**`deploy.yml`** is owner-dispatched only. See `docs/RELEASE.md` and the `deploy` skill.

Never add a slow check to a hook. Slow checks belong in CI or Verify.

## The content pack

SRD 5.2.1 material is public. Everything else lives in the private `content-pack/` and reaches
the app only through the `@pack` seam. The rules for what goes where are in the `srd-boundary`
skill (`.claude/skills/srd-boundary/SKILL.md`). The seam is described in `docs/ARCHITECTURE.md`.

- Every suite in `tests/unit` passes in both modes: with the pack and SRD-only.
- Tests that read pack fixtures or private facts live in `content-pack/tests/`, never in the
  public `tests/`.
- An app pull request that needs a pack pull request names it with a line `Pack: #<number>`.
  Merge the pair with `scripts/lockstep-merge.sh <app PR>`.
- Before merging a pack pull request on its own, run `scripts/pack-pr-check.sh <pack PR>`.

## Tests

Behaviour changes are test-first (the `tdd` skill). Bugs go through `diagnosing-bugs`.

- Each test pins a fact that a plausible change could break. If you cannot name that regression
  in one sentence, do not write the test.
- Use the cheapest lane that can see the fact: pure function, then store or hook, then a thin
  render (`.test.tsx`), then Playwright. E2E is only for what jsdom cannot see: real layout,
  focus, the service worker, journeys across screens.
- A bug fix ships one regression test that fails before the fix.
- Delete tests together with the code they pinned.
- A guard derives its inputs from the real source (the DOM, the manifest, the data), not from a
  list kept beside it. Prove it by breaking the code on purpose.
- Source-tree guards share one cached crawl: `tests/unit/__helpers__/src-files.ts`.

## i18n

Every user-visible string ships in English and Italian. Store IDs, render labels.

`pnpm build` fails on any i18n leak: a key missing in one locale, an empty value, an Italian
value that is still English, or a `t("...")` key that does not exist. Run the same check with
`pnpm i18n:check`. Fix the leak: translate it, or add the key to both
`src/i18n/{en,it}/ui/<group>.json`. Never weaken the detector. The detectors live once in
`scripts/i18n/leak-detectors.ts`, used by both the build and the unit guards.

## Firestore and Storage rules

- The rules are `firestore.rules` and `storage.rules`. Their tests are in `tests/rules/`, run by
  `vitest.rules.config.ts`, outside the plain unit suite.
- When you change the rules, run `pnpm test:rules` locally. It uses the emulator on a `demo-`
  project, so it needs the JDK and `firebase-tools`, but no real Firebase.
- The `build + budget` CI job runs the same suite on every pull request.
- Rules that refuse an old client can lock out live players. Deploy order and data changes
  follow the `deploy` and `live-data-migration` skills.

## Visual surface coverage

A new page, form, wizard step or modal needs a screenshot surface. CI fails without one.

1. Add the route to `src/app/router.tsx`.
2. Add one entry per captured state to `tests/e2e/surface-census/index.ts`.
3. Add its runtime adapter to `tests/e2e/surfaces.ts`: `ready` (a locator that proves the
   surface painted), and `prepare` or `variants` when needed. Drive wizard steps by accessible
   labels, never by step index.

`tests/unit/route-coverage.guard.test.ts` fails if a navigable route has no surface. A route
that cannot be captured goes in its `EXEMPT_ROUTES` list, with a reason.

No pixel baselines are committed. The pixel lane runs only with `VISUAL=1` or
`--update-snapshots`. Before merging design, i18n or layout work, run the affected e2e specs
locally, and the pixel lane if pixels moved.

To see a mechanic on any class or subclass, add a scenario to `DEV_SCENARIOS` in
`src/lib/dev-scenarios.ts`. Open `/characters/scn-<name>` in the dev server with
`VITE_DEV_BYPASS_AUTH=true`, or capture it with `tests/e2e/_scenario-shots.spec.ts` (it runs
only when `SCENARIO_SHOT_DIR` is set).

## Verifying a character end-to-end

`dumpSheet` in `tests/_harness/sheet-dump.ts` returns everything the engine derives for one
character: abilities, defenses, spells, features, actions, trackers. It calls the same engine
the UI uses, so a wrong value in the dump is a wrong value on screen.

To check a character, compute the expected sheet by hand from the 2024 rules and compare it
with the dump. Fix each difference in the engine, with a regression test and a row in
`docs/MECHANICS.md`. Never patch the output.

## Adding rules content

- Data lives in `src/data/` (spells, feats, classes and more). Mechanical effects are declared
  as `Grant` kinds in `src/lib/grants.ts`. See `docs/MECHANICS.md`.
- A new rule lands with its row in `docs/RULES_COVERAGE.md`.
- A new top-level page, dataset or global action is registered in the command palette,
  `src/app/shell/CommandPalette.tsx`. Its header comment is the checklist.

## Release and deploy

Both are owner-gated. Follow `docs/RELEASE.md` and the `release` and `deploy` skills.
