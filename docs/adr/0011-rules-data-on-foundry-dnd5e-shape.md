# ADR-0011: Rules data on the Foundry dnd5e document shape

**Date**: 2026-12-17
**Status**: accepted 2026-12-17 (OpenSpec change `rifondazione-dati-regole`)
**Deciders**: owner (direction: "data first, a small generic engine"), coordinator (model choice)

## Context

The rules catalogue (~1,500 SRD + ~1,140 private records) is mostly correct but encoded in 5–6 overlapping dialects: 161 Grant kinds (72 used by ≤2 entries), 72 flat spell fields, `mechanics.*` trackers, flat-field Activities, catalogue effects and the `mechanics-*` kernel. Each dialect needs bespoke engine readers (`smart-tracker.ts` 10.6k lines, `grants.ts` 4k). Facts are duplicated, ~90 SRD spells are text only, and nothing checks numbers against the SRD. Evidence: `openspec/changes/rifondazione-dati-regole/research/`.

## Decision

Re-declare our rules data on the Foundry VTT dnd5e document shape (items with `activities`, `advancement`, effect `changes`, `source {book, page, rules, license}`), in TypeScript with runtime validation, plus a closed set of extensions (event triggers, use-time choices, budgeted restore, `step()` formulas, roll ops, `narrative`): 18 primitives in total. Keep our catalogue, IDs and i18n as the base; use Foundry's and 5e-bits' SRD 5.2 data only as an automated cross-check. Edition is a tag (`source.rules`, `reprintedAs`), not an ID change; legacy 2014 content runs on 2024 mechanics. Stay in TypeScript.

## Alternatives Considered

### Alternative 1: Keep and tidy the current Grant vocabulary

- **Pros**: no migration.
- **Cons**: the vocabulary grows by one kind per feature; readers stay bespoke.
- **Why not**: it is the root cause of the engine's size and of surviving bugs.

### Alternative 2: Import Foundry's SRD packs as the catalogue

- **Pros**: mature, executable SRD data for free.
- **Cons**: no Italian, no private pack, different IDs (stored characters would need a live migration); Foundry-specific fields and formula paths.
- **Why not**: our catalogue holds more value; Foundry's data is better used as the oracle.

### Alternative 3: pf2e-style predicate language / a generic rules engine (json-rules-engine)

- **Pros**: very expressive.
- **Cons**: dnd5e already has a `{k, v, o}` condition filter; generic engines lack stacking, phases and choices.
- **Why not**: extend dnd5e's filter with a few keys instead.

### Alternative 4: Rewrite the engine in Rust/WASM

- **Why not**: a 2,000-effect recompute takes ~0.25 ms in JS; the cost is model breadth, not language.

## Consequences

### Positive

- One small engine reads one vocabulary; new content is data, not code.
- Numbers are checked against the SRD on every change.

### Negative

- A long, kind-by-kind migration of ~2,600 records and their readers.

### Risks

- The 97% "pure data" figure was counted by rule kind, by hand; re-check per record after the first kind.
- Formula paths must map onto a closed vocabulary of our own.
