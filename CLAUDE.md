# d20 Folio — agent briefing

`AGENTS.md` is a symlink to this file: Claude Code and Codex read the same instructions.

d20 Folio is a digital character sheet and session companion for the owner's two D&D 2024 groups,
who play at the table or on Owlbear. **`main` is the product and is live**: friends play on it
with real characters. Read before product work:

- [openspec/vision.md](openspec/vision.md) — where the product goes: who it is for, the promise,
  dice at the table, every value explained with its official rule, data first, licensing and money.
- [openspec/roadmap.md](openspec/roadmap.md) — the milestones in order, each with its "done when", and
  how work is done: nothing is coded before its change is ready (approved, no open questions,
  reviewed, every task with a check).
- `openspec/specs/` — what the app does today (the classic app, marked as such), and
  `openspec/changes/` — the agreed changes that take it toward the vision. These are the only
  truth about behaviour; the older strategy docs (`docs/strategy/`, `docs/VISION.md`,
  `docs/GOLDEN_RULES.md`) are being retired by the change `ritira-vecchi-documenti` and lose to
  OpenSpec wherever they disagree.

The `v2` rewrite is archived (tag `archive/2026-10-08-v2`): a quarry for specific parts, recovered
one at a time onto `main`, never a base to resume. Its docs describe that branch, not this one.

## Working here

- One session = one clearly named branch off fresh `origin/main` in this checkout, so the owner
  can follow the diff. Worktrees only for genuinely parallel sessions.
- Setup: `scripts/program-supervisor/bootstrap-worktree.sh` (Node 24.16.0, pnpm 11.2.2, hooks).
  Commands live in the `justfile` (`just dev`, `just test`, `just ci`).
- Small Conventional Commits, the owner as sole author. The pre-commit hook requires a staged
  `.changeset/*.md` (an empty `---\n---` one is fine for docs-only work) and formats with Prettier.
  CI and Verify are authoritative; local hooks only format and check the changeset.
- Open and edit PRs with `just pr-create` / `just pr-edit <N>`, never bare `gh pr create` / `gh pr edit`:
  the title and body pass the private-text scan first, because GitHub keeps every revision of a PR's
  text. Describe private-pack content generically in public text (code, comments, changesets, PRs).
- **Spec-driven (owner, 2026-12-11).** `openspec/specs/` is the single source of truth for what the
  app does, in Italian. Every change starts as an OpenSpec change (`openspec-propose`) whose proposal
  opens with a short plain-Italian summary. The owner says yes to changes that alter what the player sees,
  cost, privacy or anything irreversible, from that summary (with before/after pictures for visual
  ones); the coordinator approves the rest. No code outside an agreed
  change. A bug fix that restores specified behaviour is a small change with tasks and no delta
  (`skip_specs`). The change is archived in the same landing as its code.
- Behaviour changes are test-first (`tdd`); bugs go through `diagnosing-bugs`. A test takes its
  cases from the thing it checks and is proven by breaking the code on purpose.
- UI is verified in a real browser (`playwright-cli`), with before/after screenshots shown in chat.
  Every UI change names the product screen it copies ("Pattern source") next to our build: D&D
  Beyond for function, the MTG Arena and League of Legends clients for look and feel; Foundry and
  Roll20 are not visual models (`openspec/vision.md`).

## Finishing work

Stay on a task until what was asked is done. Status notes are welcome, but carry on with every part
that does not depend on an answer; do not end a turn by offering to continue or by listing what is
left when you could do it. Errors, timeouts, red CI, a stale PR head, a locked file or a flaky test
are ordinary obstacles: diagnose them, then wait and retry, fix the request or use another tool.
Stop only when the work cannot move without the owner, or when the blocker is deliberate (the gated
list below, a guardrail, access withheld on purpose): leave it alone and say plainly what you found.

These steps need no approval: retrying a failed command or CI job, rebasing or updating a branch,
`just merge-pr` on a green PR, fixing red CI on your own PR, closing a superseded PR, local and
emulator checks, and implementing the tasks of an approved OpenSpec change.

## Owner-gated, always

Each of these has a skill holding its steps; follow it.

- Push to `main`, deploy and release: `deploy`, `release`.
- Live data: stored characters are never lost. Snapshot → dry-run → owner's yes → idempotent apply →
  verify, every time: `live-data-migration`.
- Licensing: SRD material is public; everything else lives in the private `content-pack/` and
  reaches players only through the `@pack` seam: `srd-boundary`.
- Every user-visible string ships in English and Italian; store IDs, render labels.
- Secrets never enter the repo, logs, docs or agent memory.

The production-code docs describe today's code: `docs/ARCHITECTURE.md` (with the architecture
diagrams and the 2026-12 audit), `docs/MECHANICS.md` and `DESIGN.md`. When they disagree with the
documents above, those win and the code doc gets fixed in the same change. `PRODUCT.md` is the design brief the `impeccable`
skill reads; it follows `openspec/vision.md`.
