# Restructure — the code under the rebuild

Measured on `main` at 2a7879bae (2026-12-10). Line counts are raw source lines, tests excluded.
"Over the limit" counts come from the quality ratchet baseline (`scripts/quality/baseline/`),
which counts lines without blanks or comments. The ratchet already fails any PR that adds an
entry or makes one worse.

## 1. Today

| Limit (CI-enforced)           | Over the limit            | Where most of them are                            |
| ----------------------------- | ------------------------- | ------------------------------------------------- |
| Function longer than 60 lines | **737**                   | `src/lib` 237, classic UI 275, new UI screens 141 |
| Complexity above 15           | **558**                   | `src/lib` 317, classic UI 123, new UI screens 46  |
| File longer than 400 lines    | **128**                   | `src/lib` 62, classic UI 33, new UI screens 13    |
| Copied blocks (≥ 70 tokens)   | **156** in 109 file pairs | 104 between files that survive                    |
| Unused exports                | **273** in 65 files       | 191 in files that survive                         |

The 10 worst files:

| File                                                    | Lines | Longest function | Worst complexity | Fate                        |
| ------------------------------------------------------- | ----- | ---------------- | ---------------- | --------------------------- |
| `src/lib/smart-tracker.ts`                              | 6,861 | 728              | 247              | Split; numbers move to data |
| `src/lib/mechanics-world.ts`                            | 5,417 | 576              | 109              | Deleted by the engine work  |
| `src/features/character/center/TurnEconomyProvider.tsx` | 3,223 | 2,943            | 41               | Logic moves, screen rebuilt |
| `src/lib/mechanics-operation.ts`                        | 3,186 | 277              | 61               | Deleted by the engine work  |
| `src/stores/characterStore.ts`                          | 3,138 | 2,196            | 29               | Split by action family      |
| `src/lib/grant-schema.ts`                               | 2,671 | —                | —                | Split by Grant family       |
| `src/lib/mechanics-program.ts`                          | 2,591 | 277              | 86               | Deleted by the engine work  |
| `src/lib/mechanics-compiler.ts`                         | 2,496 | 1,425            | 231              | Deleted by the engine work  |
| `src/lib/grants.ts`                                     | 2,468 | 1,201            | 352              | Split after the engine work |
| `src/features/campaigns/party-encounter.tsx`            | 2,348 | 381              | 42               | Deleted with the classic UI |

**Tests:** PR CI runs 29,145 unit tests in 1,646 files over two shards, which take 4.6 and 5.2
minutes (run 48532826121). The fast lane went from 136 s to 47 s locally this week (#1656).
Behind the PR checks, Verify adds 139 end-to-end specs, 229 private-pack unit files and 16
security-rules files.

**CI wall time:** the longest job is 8–9 minutes. Whole runs took 13, 25 and 29 minutes on
2026-12-10 (#1661, #1667, #1663). The difference is the wait for a runner, up to 22 minutes when
several sessions push at once. A docs-only run takes 8.7 minutes end to end (#1673).

**Docs:** the public repo has 85 Markdown files and 17,435 lines (78 in `docs/`, 7 at the root).
The private content repo has 9 docs and 295 KB of text, plus its changesets. Five docs PRs in the
queue (3 open, 2 waiting for a slot) remove about 2,800 lines more.

## 2. What survives the rebuild, and what dies

The rule: **clean only code that outlives the rebuild.** Polishing a screen the rebuild deletes
is wasted work, and so is splitting a `mechanics-*` file the engine work deletes.

| Bucket                                                | Lines   | Over limit (fn / cx / file) | Fate                                                                         |
| ----------------------------------------------------- | ------- | --------------------------- | ---------------------------------------------------------------------------- |
| Engine and rules (`src/lib` minus `mechanics-*`)      | 122,545 | 177 / 240 / 50              | **Kept, cleaned now**                                                        |
| Catalogues (`src/data`)                               | 47,439  | 0 / 10 / 0                  | Kept, one schema per catalogue                                               |
| Domain logic (`src/domains/*/*.ts`)                   | 14,026  | 17 / 19 / 4                 | Kept, cleaned now                                                            |
| Types and stores (`src/types`, `src/stores`)          | 14,945  | 10 / 5 / 5                  | Kept, stores split                                                           |
| Shell, hooks, i18n, platform, `src/ui`                | 10,956  | 29 / 7 / 2                  | Kept                                                                         |
| Cloud Functions and scripts                           | —       | 25 / 25 / 8                 | Kept, cleaned now                                                            |
| Classic code the new UI also reaches                  | 41,645  | 91 / 48 / 11                | **Logic (25,470 lines) moves into domains; components (16,175) are rebuilt** |
| Legacy rules kernel (`src/lib/mechanics-*`, 27 files) | 23,596  | 60 / 77 / 12                | **Deleted** as the engine work migrates its kinds                            |
| Current new-UI screens (`src/domains/*/ui`)           | 29,609  | 141 / 46 / 13               | **Rewritten** in the chosen style; not polished now                          |
| Classic UI only (`src/features`, `src/components`)    | 59,772  | 187 / 81 / 23               | **Deleted** after the switch                                                 |

So **258 long functions, 306 complex functions and 69 long files** are in code that survives.
That is the cleanup to do now. The other 479, 252 and 59 disappear with the rebuild, the engine
work or the switch.

The classic UI is not yet independent: **the new UI imports classic files 262 times**, mostly
campaign logic (128) and character logic (76). These imports must move into the domains before
the classic UI can be deleted. Tests follow the same split: 36 test files test only
classic-only code and die with it. Another 194 test files touch that code and shrink, and the 11
parity tests go when the twins merge.

## 3. Order of attack

Measured pace, from one session on 2026-12-10: **16 PRs opened in 11 hours (1.45 per hour)**,
with a median of about 170 changed lines for a code PR (the range was 35 to 544). 8 merged in that time, with a **median of 4 hours
from opening to merge**. The merge queue is the bottleneck, not the writing: each merge re-runs CI
on the updated branch. Estimates below count PRs and divide by that pace. Batch sizes are the
plan's choice, not a measurement.

| #   | Workstream                                                                                                                | Needs                  | Done when                                                                                                                                                                                                                         | PRs                                                                                                                                                                     | Elapsed                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | **Foundations**: CI gate, ratchet, faster tests, short docs                                                               | —                      | 8 merged; the 10 in the queue merged                                                                                                                                                                                              | 0 new                                                                                                                                                                   | queue only                                           |
| 2   | **Layer rule and moves**: classic logic the new UI reads moves into `src/domains`                                         | 1                      | 0 imports from `src/domains` or `src/ui` into `src/features` or `src/components` (today 262), enforced by a guard                                                                                                                 | 6 (one per area)                                                                                                                                                        | about 1 day                                          |
| 3   | **Engine M2: Activities** (mine since the engine handover, #1679)                                                         | 1                      | the compiler-coverage guard lists 0 activity kinds (today 23 of its 53) and 0 of the 6 context-bound rule kinds; each retired `AggregatedGrants` field is gone; every `mechanics-*` file whose kinds have all migrated is deleted | about 23 kind PRs plus the Activity runtime shape, about 6 for the context-bound rules, and one per retired aggregate field; the coordinator runs a live digest on each | about 1–1.5 weeks at the engine lane's measured pace |
| 4   | **Data catalogue**: the 8 steps of audit section 11                                                                       | 3 for steps 6–7        | one schema and README per catalogue; 0 hand-kept coverage matrices; a naming lint                                                                                                                                                 | 8–10                                                                                                                                                                    | 2–3 days                                             |
| 5   | **Surviving-code cleanup**: group `src/lib` into folders; split the hot-spot files; clean domain logic, stores, functions | 3 for the engine files | 0 functions over 60 lines and 0 complexity over 15 in `src/lib`, `src/stores`, `src/types`, `src/domains/*/*.ts` (today 204 and 264)                                                                                              | about 30 (1 hot-spot file per PR, about 10 functions per PR elsewhere)                                                                                                  | 1–2 weeks                                            |
| 6   | **Rebuild** (Style track): new screens in the chosen system                                                               | 2                      | every new screen file is under every limit from its first PR (the ratchet refuses new entries)                                                                                                                                    | Style track's plan                                                                                                                                                      | —                                                    |
| 7   | **Switch and delete** (owner-gated)                                                                                       | 6                      | `src/features` and `src/components` no longer exist; about 76,000 lines are gone (59,772 classic-only plus 16,175 lines of classic components) and so are the 11 parity tests                                                     | about 8 deletion PRs                                                                                                                                                    | 2 days after the owner's yes                         |

Workstreams 2, 4 and 5 run in parallel with the rebuild, because none of them touches a screen.
Workstream 3 follows the engine handover (`docs/architecture/2026-12-engine-handover.md`, #1679).
M1 is done in practice. After #1678, every passive kind that fits the model compiles through one
compiler, and 53 kinds are left. Each move keeps the handover's proof: a fixture first, a red test,
a byte-identical derived digest, a planted mutation, and a live digest of 0 of 12 sheets. The
order, from the handover:

1. **M2 Activities**, starting with the four kinds that already produce an attack row
   (`weapon-bonus-attack`, `form-attack`, `manifested-weapon`, `weapon-attack-cantrip`), because
   the digest already pins attack rows.
2. **The six context-bound Rule kinds** (`companion-mod`, `familiar-enhancement`,
   `item-bound-bonus`, `item-bound-damage-rider`, `weapon-binding`, `upkeep-waiver`). They need a
   per-item or per-creature target, so they are designed together with the Activity shape.
3. **Retire the aggregate fields**, one per PR, once a reader takes its rows from `rollRows`.
4. **The rules-model diagram** (2026-10) is redrawn to show the clause seam.

The pace is measured on the engine lane's last 12 one-kind PRs (#1562 to #1670): 12 PRs in 41
hours, about 7 a day, with a median of about 90 changed lines each. M3 (5 statuses, with the 7
resources) and M4 (12 choices, schema 4) change stored data. Each needs the owner's yes and the
live-data ladder, so they come after this plan.

## 4. Risks and rollback

| Risk                                                                         | Guard today                                                                                                                                                                           | Rollback                                                                                                                                                                               |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Live sheets change value** (engine work or a split moves a derived number) | The derived-digest harness and the coordinator's live-digest check before every engine merge                                                                                          | Revert the PR; stored data is untouched, because derived values are never stored                                                                                                       |
| **The stored shape changes** (`CHARACTER_SCHEMA` = 3)                        | Moves and splits never touch the codec. Stored ids change only through the coordinator and the `live-data-migration` ladder: snapshot, dry run, owner's yes, idempotent apply, verify | The snapshot taken before the apply                                                                                                                                                    |
| **The new-UI switch**                                                        | Players opt in today (`users/{uid}.newUi`); `?ui=classic` always shows the classic UI for one page load                                                                               | Until the classic UI is deleted, the switch is reversed per player or for everyone with one deploy. Delete the classic UI only after one full session on the new UI with no regression |
| **Deploy timing**                                                            | Weekly deploys of engine and bug fixes; the new UI stays off on the live site until it is complete                                                                                    | Hosting keeps the previous release: one rollback command                                                                                                                               |
| **Trust in the tests**                                                       | 29,145 tests; behaviour changes are test-first; every guard is proven by a planted break; the fast lane now runs in any order (#1660)                                                 | A test that moves with its code is run before and after the move, and the counts must match; merged files keep every assertion (#1661: 40 tests before and after)                      |

## 4b. Throughput

**Today:** `main` took 53 merges in the 24 hours to 2026-12-10 12:46Z, about 2.2 per hour, with a
median of 25 minutes between merges. The median PR waited 8 hours from opening to merge, and 31
PRs are open now, about 14 hours of queue. The cause is the "branch up to date" rule (strict
required checks): `scripts/merge-pr.sh` brings each PR up to date with `main`, waits for a full
CI run on that head, and merges. So `main` takes at most one merge per CI run, and a CI run is
13–29 minutes, mostly waiting for a runner.

| Option                                                                                                                                                               | Merges per hour                                                                        | Gate                                                                                                  | Cost                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Today: one PR per CI run                                                                                                                                             | 2.2 measured                                                                           | Fail-closed                                                                                           | —                                                                                                                                                                                                 |
| **GitHub merge queue** (`merge_group`; `ci.yml` and its guard already handle it)                                                                                     | up to 5 per CI run with a group of 5, so about 10 at today's 25 minutes per run        | Fail-closed: the queue tests `main` plus the group, and drops a red entry                             | **Organization-owned repositories only.** This repository belongs to a personal account, so it needs a transfer to a free organization (owner decision; GitHub redirects the old URLs)            |
| **A train in our merge script**: a temporary PR of `main` plus the next N green PRs, landed by rebase once its CI is green (design: `2026-12-merge-train-design.md`) | about 4 per run with N = 4, so about 9                                                 | Fail-closed: `CI gate` judges exactly the merged result; a red train drops its last PR and runs again | Our own glue in `merge-pr.sh`, the constituent PRs show "Closed" with a link to their commit, and rebase merges must be allowed for train PRs                                                     |
| Fewer runs competing for runners                                                                                                                                     | each run shorter: 13 minutes on a quiet queue (#1661) against 29 on a busy one (#1663) | Unchanged                                                                                             | Never update a waiting PR before its turn (each update is a full CI run); dispatch Verify only when a PR touches what end-to-end tests cover; group docs-only PRs into one PR per session per day |

**Recommendation.** Move the repository to a free organization and turn on the GitHub merge queue.
It is the maintained tool for this exact problem, and our CI is already ready for it. Until the
owner decides, cut the competing runs (last row). If the transfer is refused, try Mergify's free
merge queue for open-source projects (a third-party app with write access: also the owner's
call), and build the train only if that is refused too.

**What a transfer touches.**

- **Redirects:** the web, git and REST addresses redirect, so local clones and `gh` remotes keep
  working. Run `git remote set-url` once.
- **GitHub Actions:** secrets, webhooks and deploy keys stay with the repository, according to
  GitHub's documentation.
- **The Firebase deploy:** it signs in with a stored service-account key (`FIREBASE_SERVICE_ACCOUNT`),
  not with an identity bound to the repository's name, so it keeps working.
- **What may break:** the two GitHub tokens, `CONTENT_PACK_TOKEN` (which reads the pack repository)
  and the bug-report function's `GITHUB_TOKEN` (in Secret Manager). If they are fine-grained tokens
  scoped to the personal account, the owner regenerates them for the organization. If the pack
  repository moves too, the pack token needs the organization as its resource owner.
- **Hard-coded names:** `salvodicara/d20-folio` and `-content` appear about 30 times in scripts,
  workflows, `package.json`, tests and the app's issue-state reader. They redirect, but one
  follow-up PR renames them so nothing relies on a redirect.

## 5. The end state an intern sees

```
src/
  app/        shell, routes, providers — no rules
  ui/         design-system components and tokens (the chosen style)
  domains/    one folder per area: play, combat, campaign, creation, leveling, chronicle, …
    <area>/   logic (*.ts, plain functions with tests) and ui/ (screens that only render)
  engine/     the rules: grants, compiler, runtime pieces (Rule, Activity, Status, Resource, Choice)
  data/       SRD catalogues, one schema and README each
  codecs/     stored shape ⇄ runtime (the only code that knows CHARACTER_SCHEMA)
  io/         Firebase, files, PDF — the edges
  stores/     thin Zustand stores, one per concern
  types/      shared types
```

The import direction is checked by a guard: `ui` → `domains` → `engine` → `data`, and nothing
in `engine`, `data` or `types` imports a store (that guard is already on, #1663). Every file stays
under 400 lines and every function under 60 lines and complexity 15, with no baseline entries
left.

Archify diagrams, linked from the README: the module map, how a rule becomes a number, what
happens when a player acts (#1657), the core API and the rules model. After the switch, two
more: the save path (device → Firestore → other players) and the CI and deploy pipeline.
