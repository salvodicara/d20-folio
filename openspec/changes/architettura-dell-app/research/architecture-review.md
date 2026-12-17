# Architecture review — evidence (2026-12-17)

Read-only review of the whole app for the change `architettura-dell-app`. Measured on
`origin/spec/session-sheet-current` (code identical to `main` at `852dd7b10`). It builds on the
[2026-12 audit](../../../../docs/architecture/2026-12-audit.md), the
[restructure proposal](../../../../docs/architecture/2026-12-restructure-proposal.md) and the
[quality research](../../../../docs/architecture/2026-12-quality-research.md); numbers here are
re-measured, not copied, unless marked "(audit)".

## 1. Today's state, with numbers

### 1.1 Size per area (production code, tests excluded, raw lines)

| Area              | Lines   | Notes                                                                   |
| ----------------- | ------- | ----------------------------------------------------------------------- |
| `src/lib`         | 149,172 | 292 entries at the top level: engine, codecs, I/O, dev fixtures, flat   |
| `src/features`    | 78,989  | classic UI, plus campaign logic the new UI still imports                |
| `src/data`        | 47,690  | catalogues as TypeScript literals (to become YAML, ADR-0011)            |
| `src/domains`     | 44,611  | new UI (`*/ui`) and domain logic                                        |
| `src/components`  | 19,117  | classic shared components                                               |
| `src/types`       | 8,704   |                                                                         |
| `src/stores`      | 6,313   | 10 Zustand stores; `characterStore.ts` alone is 4,149 lines             |
| `src/app`         | 4,734   | shells, router (one route tree per UI)                                  |
| `src/hooks`       | 3,372   |                                                                         |
| `src/ui`          | 1,514   | new-UI primitives                                                       |
| `functions/src`   | 2,733   | 7 Functions, no gameplay (ADR-0004)                                     |
| `firestore.rules` | 1,592   | 23 `match` blocks; encounter and effect-op structure validated in rules |

- 1,488 production files; **197 are over 400 lines**.
- Largest files: `smart-tracker.ts` 10,595; `mechanics-world.ts` 5,714; `characterStore.ts`
  4,149; `grants.ts` 4,002; `TurnEconomyProvider.tsx` 3,871; `compute.ts` 3,319;
  `grant-schema.ts` 3,098; `party-encounter.tsx` 2,963; `campaign-io.ts` 2,857.
- Ratchet counts (restructure proposal, 2026-12-10): 737 functions over 60 lines, 558 over
  complexity 15, 128 files over 400 lines (blank/comment-free), 156 copied blocks.

### 1.2 Dependency graph issues

- **New UI → classic UI:** 230 import statements from `src/domains` and `src/ui` into
  `@/features` (262 counted on 2026-12-10). The classic UI cannot be deleted until they move.
- **Firebase SDK reach:** `firebase/*` is imported directly by 21 production files across
  `src/lib` (10), `src/features/campaigns` (8), `src/stores` (1) and two other features. There is
  no single I/O layer.
- **Layer guard is custom and partial:** `tests/unit/architecture-direction.guard.test.ts`
  covers `lib`, `stores`, `data`, `types`; `src/domains`, `src/ui`, `src/platform` are outside it.
  There is no ESLint boundaries rule and no full-graph check (cycles, orphans).
- **`packages/folio-core`** is a facade built from `src/` by a Vite config, not a package with
  its own source; the engine's boundary is checked by `scripts/check-core-boundary.ts`.
- **Four rules layers live at once** (audit §1): the Grant aggregate, `src/lib/rules`, the
  `mechanics-*` kernel (~23.5k lines, still wired through `characterStore`) and Activities.

### 1.3 Front end

- React 19.2, React Router 8 (`createBrowserRouter`, lazy routes), Zustand 5 (27 files import
  it), Tailwind 4 + Radix + CVA, i18next. No React Compiler, no form library, no schema library
  (Zod is planned by ADR-0011 but not a dependency yet).
- `useEffect` appears 195 times in 68 `.tsx` files; most sync Firestore or stores into
  components.
- **Bundle, measured** (SRD-only `vite build`, 2026-12-17; gzip -9 of each file):

| Measure                                                | Value                   |
| ------------------------------------------------------ | ----------------------- |
| Entry script                                           | 49 KB                   |
| Eager closure (60 files preloaded by `index.html`)     | **743 KB**              |
| of which `srd-content` / Firebase / React vendor / CSS | 233 / 138 / 105 / 79 KB |
| All JS (362 chunks)                                    | 2,307 KB                |
| Largest lazy chunk (character PDF)                     | 589 KB                  |
| Service-worker precache entries                        | 388                     |

The guard's ceilings are 65 KB (entry) and 864 KB (eager closure, "over budget" by its own
comment); the composed build with the private pack is larger. The rules design budgets the
engine at under 150 KB gzip without the English catalogue
(`rifondazione-dati-regole/design.md` §8). The SRD catalogue is in the eager path today.

### 1.4 Data and sync

- Firestore with `persistentLocalCache` + multi-tab manager (`src/lib/firebase.ts`).
- Character parent written with a revision compare-and-set; `combat/state` written whole with
  `setDoc` (last write wins); peer hits go through transactions (online only); the DM's fight
  edits are replayed in transactions with three known last-writer-wins paths
  (`docs/ARCHITECTURE.md`, "Play state and offline").
- The play log (`src/lib/play/play-log.ts`) runs in shadow mode only; the session log already
  has a one-document-per-item shape ordered by `serverAt == request.time`
  (`docs/architecture/session-log-per-event.md`): the pattern this change generalises.
- 19 files open `onSnapshot` listeners; 8 use `runTransaction`.

### 1.5 Backend, security, delivery

- 7 Cloud Functions (europe-west1, 2nd gen): bug report → issue, owner digest, role claims,
  account deletion, budget kill-switch, two Open Graph endpoints. Blaze billing with a budget
  kill-switch (`scripts/safe-01.sh`, `deploy.yml` "Require live Blaze billing").
- Roles: `admin`/`blocked` mirrored into claims but rules still `get()` the user document; the
  `pack` claim gates `content-pack/**` in Storage.
- Private-pack delivery: the runtime mode (claim-gated Storage download) exists and is tested
  (`tests/e2e-pack`), but `deploy.yml` builds with it only when `runtime_pack` is set (default
  `false`).
- `firebase.json` sets cache headers only: no Content-Security-Policy, no HSTS, no
  `X-Content-Type-Options`, no `frame-ancestors`.
- App Check initialised on the client; not enforced on Functions (`enforceAppCheck` unset).
- Deploy signs in with a stored service-account key secret (`FIREBASE_SERVICE_ACCOUNT`).

### 1.6 Quality system

- 1,675 test files under `tests/`; 139 Playwright specs; 16 emulator rule files; ~29k unit tests
  (audit). Three workflows, 1,006 lines (`ci.yml` 357, `verify.yml` 346, `deploy.yml` 303).
- Wall time 13–34 minutes per PR, dominated by runner queueing (quality research).
- Quality ratchet (`pnpm quality`) on size, clones and dead code against a baseline.
- Diagnostics: in-house logger + IndexedDB ring + `diagnostics/{id}` (ADR-0008), owner digest
  email. No performance telemetry from real devices.

## 2. State of the art, per layer (sources)

### 2.1 Sync engines against our constraints

Revised after two independent reviews: arrival-time order was replaced by a sequencer Function, then, after the
owner ruled that shared actions wait for the network, by rules-checked transactions on one journal per subject
(ADR-0013, change `diario-condiviso`); the backend comparison asked by the owner is in `backend-options.md`.

Constraints: (a) no always-on server or Postgres to pay for or run; (b) no re-homing of live
characters out of Firestore; (c) security rules and the `pack` claim keep working; (d) offline
writes; (e) server-ordered events per character and per encounter.

| Option                                                                                        | What it needs                                                      | a       | b   | c   | d                                                                                                        | e                                  | Verdict                               |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------- | --- | --- | -------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------- |
| **Firestore + event journal** (rules-checked transaction per commit, one journal per subject) | nothing new                                                        | yes     | yes | yes | own-character changes: device outbox, numbered on reconnect; shared actions wait for the network (owner) | yes (gapless `n` per subject)      | **Chosen** (revised 2026-12-17)       |
| Firestore + plain writes + sequencer Function (second revision)                               | one Function on the play path; cold starts                         | yes     | yes | yes | yes (SDK offline queue)                                                                                  | yes, with six open review findings | Reject                                |
| Firestore + transaction counter, offline writes rejected                                      | nothing new                                                        | yes     | yes | yes | **no**: transactions fail offline                                                                        | yes                                | Superseded by the chosen row (outbox) |
| Zero (Rocicorp) 1.0                                                                           | Postgres + `zero-cache` service                                    | no      | no  | no  | partial                                                                                                  | yes                                | Reject                                |
| Replicache                                                                                    | own push/pull backend                                              | no      | no  | no  | yes                                                                                                      | yes                                | Reject (Zero is its successor)        |
| ElectricSQL                                                                                   | Postgres + Electric service; writes via own API                    | no      | no  | no  | read path only                                                                                           | via API                            | Reject                                |
| PowerSync                                                                                     | Postgres/Mongo/MySQL + service; free tier pauses after 1 week idle | no      | no  | no  | yes                                                                                                      | via API                            | Reject                                |
| Triplit                                                                                       | team joined Supabase (2025); no product roadmap                    | —       | no  | no  | yes                                                                                                      | yes                                | Reject                                |
| Jazz                                                                                          | CRDT CoValues, Jazz Cloud or self-host                             | partial | no  | no  | yes                                                                                                      | **no** (CRDT merge)                | Reject                                |
| Automerge / Yjs                                                                               | CRDT library + relay                                               | partial | no  | no  | yes                                                                                                      | **no**                             | Reject                                |

Sources:

- Firestore transactions fail offline: [Firebase docs, Transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions).
- Offline persistence queues plain writes and syncs them on reconnect: [Firebase docs, enable offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline).
- Single-document write rate depends on the workload; frequent increments of one counter document contend, hence sharded counters: [Firestore best practices](https://firebase.google.com/docs/firestore/best-practices), [distributed counters](https://firebase.google.com/docs/firestore/solutions/counters).
- `request.time` is "when the request was received by the service" and equals the server timestamp of writes that use one: [rules reference, Request](https://firebase.google.com/docs/reference/rules/rules.firestore.Request). It is receipt time, not commit time.
- `getAfter()` and access-call limits in rules: [rules reference](https://firebase.google.com/docs/reference/rules/rules.firestore), [rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions).
- Free quotas (Firestore 50k reads / 20k writes / day, 1 GiB; Functions 2M invocations / month on Blaze): [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [Firestore pricing](https://cloud.google.com/firestore/pricing).
- Zero 1.0 and its Postgres + zero-cache architecture: [InfoQ, Zero version 1](https://infoq.com/news/2026/06/zero-version-1), [Zero docs](https://zero.rocicorp.dev/llms.txt).
- Electric is a read-path engine; writes go through your API: [Electric shapes](https://electric-sql.com/docs/guides/shapes), [Electric sync](https://electric-sql.com/product/sync).
- PowerSync pricing and idle deactivation: [PowerSync pricing](https://powersync.com/pricing).
- Triplit team joins Supabase: [Supabase blog](https://supabase.com/blog/triplit-joins-supabase).
- Jazz sync and storage: [Jazz docs](https://jazz.tools/docs/sync-and-storage).

### 2.2 Front end

- React Compiler 1.0 is stable and production-ready, with incremental adoption: [React blog, 2025-10-07](https://react.dev/blog/2025/10/07/react-compiler-1).
- Long tasks over 50 ms hurt INP; workers move non-DOM work off the main thread: [web.dev, Optimize long tasks](https://web.dev/articles/optimize-long-tasks), [web.dev, off main thread](https://web.dev/articles/off-main-thread).
- `useSyncExternalStore` is React's API for subscribing to external stores (Firestore listeners, journal stores): [react.dev](https://react.dev/reference/react/useSyncExternalStore).
- Design tokens: the W3C Design Tokens Community Group format: [DTCG](https://www.designtokens.org/).

### 2.3 Repo, boundaries, quality

- eslint-plugin-boundaries (editor feedback) plus dependency-cruiser (whole-graph CI checks, diagrams): [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries), [Xebia on dependency-cruiser](https://xebia.com/blog/taking-frontend-architecture-serious-with-dependency-cruiser/).
- CI, Vitest isolation, lint stack, ratchets, merge queue: see the sourced
  [quality research](../../../../docs/architecture/2026-12-quality-research.md) (GitHub merge
  queue only for organization-owned repositories; Vitest per-project `isolate`; oxlint type-aware;
  TypeScript 7; knip and jscpd native baselines).

### 2.4 Delivery and security

- Firebase Hosting preview channels per PR, with the caveat that previews talk to the real
  backend of their project: [Firebase Hosting GitHub integration](https://firebase.google.com/docs/hosting/github-integration), [action-hosting-deploy](https://github.com/FirebaseExtended/action-hosting-deploy).
- Cloud Storage for Firebase (default buckets included) requires the Blaze plan for projects without a bucket provisioned before 2024-10-30: [Storage FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
- Keyless deploys from GitHub Actions with Workload Identity Federation: [google-github-actions/auth](https://github.com/google-github-actions/auth).
- App Check enforcement rollout (monitor verified-request metrics, then enforce): [Firebase App Check docs](https://firebase.google.com/docs/app-check/enable-enforcement).

## 3. What this review could not verify

- How often, and by how much, two writes become visible in an order different from their `serverAt` (receipt time, so concurrent writes can commit out of order). The design therefore lets the fold accept late inserts and keeps checkpoints behind a settle window; change task 1.2 measures the window on the emulator and with a read-only production probe.
- Composed-build bundle sizes (the private pack is not available to this review).
