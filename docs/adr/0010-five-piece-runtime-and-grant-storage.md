# ADR-0010: Five-piece rules runtime, Grant as the one stored format, engine on the client

**Date**: 2026-11-25
**Status**: accepted; the "Grant is the single compiled storage format" part is superseded by [ADR-0011](0011-rules-data-on-foundry-dnd5e-shape.md) (2026-12-17). The five runtime pieces, the client placement and the migration discipline stand.
**Deciders**: owner (grilling, #1272), data-model research (#1267)

## Context

The stored character is sound: it holds inputs only (choices, overrides, spent counters), ids not text, a total
codec and the revision fence. The engine's in-memory rules model is not. Four rules layers are live at once (the
`Grant` union folded into one wide aggregate, `lib/rules` compiling only part of the passive kinds, the `mechanics-*`
kernel that ADR-0003 did not adopt, and Activities translated from catalogue fields). Play state has one field per
feature, overrides and build choices come in many shapes, and no stored document says which engine wrote it.
A homebrew feature stores its rules as `Grant[]` inside the character document (`CustomFeature.grants`).

## Decision

- **Runtime model.** The engine converges on five pieces that already exist in the code: **Rule** (a passive
  fact), **Activity** (anything usable), **Status** (something applied to a creature for a while), **Resource** (a
  counter that is spent and recovered) and **Choice/Progression** (what a level or a feature lets the player pick).
- **Grant is the single compiled storage format.** _(Superseded by ADR-0011: rules data becomes per-record YAML on the Foundry dnd5e shape; stored homebrew `CustomFeature.grants` migrate through the live-data ladder.)_ SRD, private pack and homebrew author mechanics as `Grant`, a
  versioned format with **one** compiler to the five pieces. Where ADR-0006 proposed a separate `Program` format for active mechanics, active mechanics run as
  Activities compiled from Grant and catalogue data instead; no second authoring dialect is built. The dead kernel
  code goes, as ADR-0003 decided.
- **Placement.** The engine stays on the client. `packages/folio-core` becomes a real shared package boundary. There
  is no rules server.
- **Migration, M0 to M5.**
  - M0–M2 change no stored data. M0: the before/after derived-sheet harness (`scripts/derived-digest.ts`) and the
    folio-core boundary. M1: every passive Grant kind compiles to a Rule. M2: Activities are the single runtime shape
    of everything usable.
  - M3–M5 change stored shapes: M3 statuses, M4 choices and overrides (schema 4), M5 the play-state `world`. Each is
    **one release** with a **forced reload** of every client, so an old tab cannot write the old shape; there is no
    multi-release coexistence window. A **write fence** refuses a write in the old shape (an offline queue included)
    and asks the player to reload; no write is accepted and lost. Each step needs the **owner's yes** and runs the
    live-data protocol of ADR-0009 (snapshot, dry-run, yes, idempotent apply, verify).
  - Every step proves with the harness that the derived sheets did not move, or moved only where a named change
    says so: on the public synthetic fixtures in CI, and on the live sheets as counts only, run by the Coordinator.

## Alternatives Considered

### Alternative 1: A rules server (the engine behind an API)

- **Pros**: one place computes every sheet.
- **Cons**: a running cost and a network round trip for every number on the sheet.
- **Why not**: the owner chose the client engine (#1272); the product brief asks to spend nothing now.

### Alternative 2: Replace Grant with a new runtime-shaped format

- **Pros**: the stored format would match the runtime one to one.
- **Cons**: homebrew grants stored in characters and every catalogue entry would have to be rewritten.
- **Why not**: #1267 keeps Grant as the versioned authoring and storage format; the runtime changes behind one
  compiler.

### Alternative 3: Stored-shape changes over several releases with old and new shapes side by side

- **Pros**: no forced reload.
- **Cons**: old tabs and offline queues keep writing the old shape; compatibility readers stay for weeks.
- **Why not**: the owner chose one release per step, a forced reload and a write fence.

## Consequences

### Positive

- A new mechanic is data plus at most one compiler case, read in one place.
- Each migration step has a measured exit: the harness digest of every sheet.

### Negative

- Three stored-shape steps, each with a release, a forced reload and an owner-gated live run.
- (Historical, superseded by ADR-0011: old readers are now removed per data kind, with unconverted stored homebrew kept on the old evaluator; see change `rifondazione-dati-regole`.) The compiler must cover every Grant kind before the old layers can be deleted.

### Risks

- An open tab or an offline queue writes the old shape during a step → the forced reload and the write fence.
- A rules change could slip into a migration step → the harness names the sheet and the section that moved.

## Progress

- M1b (passive Grant kinds compile to rules and clauses, #1534): steps 1–4 are done; step 5, the six Rule kinds that need per-item or per-creature context, moves with M2. What the clause model owns, what is left and the next moves: [the engine handover](../architecture/2026-12-engine-handover.md).
- M2 (Activities, #1534) has started. The one compiler has two halves: `compileGrant` yields Rules, and `compileActivity` (`src/lib/rules/attack-activities.ts`) yields Activity pieces. A kind compiles to one or the other, never both, and the compiler-coverage guard counts an Activity kind as compiled only when `compileActivity` has its case. Each piece keeps the grant's raw fields. The evaluator resolves the name. The row builder `pushAttackRow` rebuilds today's aggregate entry unchanged and keeps the first source when two grant the same id, so the readers do not move in the same step. Readers move onto the `Activity` type in a later, named step, once every attack-row kind compiles. Compiled so far: `weapon-bonus-attack`, `manifested-weapon`, `form-attack`. `weapon-attack-cantrip` was retired instead: no data authored it, nothing read its aggregate field, and 0 live sheets carried it (the live True Strike path is the spell's own descriptor). A stored copy still loads, out of play, like any unknown kind.
