# ADR-0014: Three kinds of client state, three places; the UI is a view

**Date**: 2026-12-17
**Status**: proposed (OpenSpec change `architettura-dell-app`)
**Deciders**: coordinator (architecture review)

## Context

`characterStore.ts` (4,149 lines) mixes stored data, rules and UI state; 195 `useEffect` calls in 68 components
mostly copy Firestore or store data into components; derived numbers are computed in several places.

## Decision

- **Shared state** (characters, campaigns, journals): journal stores in `src/sync/`, one per subject journal
  (ADR-0013), holding accepted entries and the device's queued commits, read with `useSyncExternalStore`.
- **Engine-derived state** (the sheet, actions, explanations): pure memoized `derive(...)` selectors keyed as in
  `rifondazione-dati-regole` §4.7; never copied into a store.
- **UI state**: local React state, or a small Zustand store when several screens share it.
- React Compiler 1.0 on `src/ui` and `src/domains`, its lint rules as errors. Forms use React 19 form actions and the
  engine's Zod schemas; no form library for now.
- `characterStore`, `combatStore` and `undoStore` go when the new UI reads only journal stores and `derive`.

## Alternatives Considered

### Alternative 1: TanStack Query for server state

- **Pros**: mature cache, devtools.
- **Cons**: built for request/response; a second cache on top of Firestore's; awkward with realtime listeners and
  offline writes.
- **Why not**: the journal store is a thin adapter over what Firestore already does.

### Alternative 2: Redux Toolkit

- **Pros**: strict conventions, devtools.
- **Cons**: more ceremony than Zustand; still a copy of derived state.
- **Why not**: derived state should not live in a store at all.

## Consequences

### Positive

- One place per kind of state; screens only render; undo is an event, not a closure stack.

### Negative

- The classic UI keeps its stores until it is deleted.

### Risks

- Selectors recompute too often → memoization keys from §4.7 and the performance test of the change.
