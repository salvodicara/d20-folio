# ADR-0011: Rules data on the Foundry dnd5e document shape

**Date**: 2026-12-17
**Status**: accepted 2026-12-17 (OpenSpec change `rifondazione-dati-regole`); amended 2026-12-17 (YAML + Zod, provenance and rule text on every record; official SRD 5.2.1 text as the authority, oracle revisions pinned). Supersedes the storage-format part of [ADR-0010](0010-five-piece-runtime-and-grant-storage.md).
**Deciders**: owner (direction: "data first, a small generic engine"), coordinator (model choice)

## Context

The rules catalogue (~1,500 SRD + ~1,140 private records) is mostly correct but encoded in 5–6 overlapping dialects: 161 Grant kinds (72 used by ≤2 entries), 72 flat spell fields, `mechanics.*` trackers, flat-field Activities, catalogue effects and the `mechanics-*` kernel. Each dialect needs bespoke engine readers (`smart-tracker.ts` 10.6k lines, `grants.ts` 4k). Facts are duplicated, ~90 SRD spells are text only, and nothing checks numbers against the SRD. Evidence: `openspec/changes/rifondazione-dati-regole/research/`.

## Decision

Re-declare our rules data on the Foundry VTT dnd5e document shape (items with `activities`, `advancement`, effect `changes`, `source {book, page, rules, license}`), plus a closed set of extensions (event triggers, use-time choices, budgeted restore, `step()` formulas, roll ops, `narrative`): **18 primitives** in total, listed in the change's `design.md`.

- **Format.** One YAML file per record, as in Foundry's and pf2e's sources. The schema is written once in Zod (it replaces `grant-schema.ts` and reuses the ideas of `exact-schema.ts`), exported as JSON Schema for editors, and used at runtime to validate the private pack and homebrew. The YAML compiles to JSON at build time. The engine stays in TypeScript.
- **Provenance and rule text.** Every official record, and every derivation rule of the engine (the AC formula, Unarmored Defense, proficiency, the death-save rule…), carries `source {book, section, page, rules, license}` and a short rule text in Italian and English, so the app can explain every value with the official rule it comes from. Private-pack rule text stays in the pack; public data cites a private book by name only. Homebrew records carry author and revision instead; hand overrides carry who and when.
- **Base, authority and oracle.** Keep our catalogue, IDs and i18n as the base. The official SRD 5.2.1 text (CC-BY-4.0) is the authority: golden examples are written from it, and it wins when a reference disagrees. Foundry dnd5e (`release-6.1.2`, commit `75750bf`) and 5e-bits 5e-srd-api (commit `ed73ede`) are pinned, attributed secondary cross-checks, vendored as prose-free extracts and never fetched in CI. Agreement between them is evidence, not proof; the mapping, coverage and reviewed exceptions live with the change's design.
- **Edition.** Edition is a tag (`source.rules`, `reprintedAs`), not an ID change. 2014 content enters only when no 2024 version exists and runs on 2024 mechanics.
- **Supersedes ADR-0010's "Grant is the single compiled storage format".** ADR-0010 rejected a new format because homebrew Grants are stored inside characters (`CustomFeature.grants`). That objection now has an answer: a planned live-data migration of those stored Grants, run through the live-data ladder (snapshot, dry-run, owner's yes, idempotent apply, verify). ADR-0010's five runtime pieces, the client engine and its migration discipline stand.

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
- Every value on the sheet can name the official rule behind it.

### Negative

- A long, kind-by-kind migration of ~2,600 records and their readers, plus a one-time codemod from TypeScript literals to YAML.
- A live-data migration of stored homebrew Grants.

### Risks

- The "pure data" figure (157 of 161 rule kinds, 97%) was counted by kind, by hand; re-check per record after the first kind.
- Formula paths must map onto a closed vocabulary of our own.
