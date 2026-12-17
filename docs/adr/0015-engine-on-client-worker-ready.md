# ADR-0015: Engine on the client, worker-ready, moved to a Web Worker on a measured gate

**Date**: 2026-12-17 (revised after the independent review: synchronous core)
**Status**: proposed (OpenSpec change `architettura-dell-app`); refines the placement part of ADR-0010
**Deciders**: coordinator (architecture review)

## Context

ADR-0010 keeps the engine on the client. The rules design budgets `derive` at 16 ms warm and 100 ms cold, the action
list at 50 ms and a 2,000-event replay at 500 ms on a mid-range phone profile. Tasks over 50 ms hurt responsiveness
(INP); web workers move non-DOM work off the main thread.

## Decision

- The engine core is pure, synchronous and serializable: `derive(...)` and `replay(...)` are plain functions whose
  inputs and outputs survive `structuredClone`.
- `derive` runs on the main thread, memoized, and stays synchronous.
- The replay and worker adapter is the only async seam, and it is built only when the measurement below asks for a
  worker. Until then callers use the synchronous core.
- Journal replay, private-pack validation and first catalogue indexing move to a dedicated Web Worker (Comlink) as
  soon as the CI performance test measures a main-thread task over 50 ms on the 4x CPU-throttled profile.

## Alternatives Considered

### Alternative 1: Rules server

- **Why not**: cost and a network round trip per number; ADR-0010 and the owner chose the client.

### Alternative 2: An async engine interface from day one (first revision of this ADR)

- **Pros**: the worker move changes no caller.
- **Cons**: every sheet read becomes async before any measurement asks for it; selectors stop being plain functions.
- **Why not**: the review found it adds complexity a synchronous core avoids.

### Alternative 3: Everything in a worker from day one

- **Pros**: the main thread never blocks.
- **Cons**: every sheet read becomes async and pays message-passing cost larger than a warm `derive`.
- **Why not**: move only what the measurement shows is long.

## Consequences

### Positive

- The move to a worker is a switch in one adapter, not a rewrite; screens never await a sheet read.

### Negative

- Callers of replay change once if the worker arrives (sync call to awaited adapter); the adapter keeps that change
  in one place.

### Risks

- Structured-clone cost of large sheets → measured by the same performance test.
