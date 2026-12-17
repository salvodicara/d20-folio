# ADR-0015: Engine on the client, worker-ready, moved to a Web Worker on a measured gate

**Date**: 2026-12-17
**Status**: proposed (OpenSpec change `architettura-dell-app`); refines the placement part of ADR-0010
**Deciders**: coordinator (architecture review)

## Context

ADR-0010 keeps the engine on the client. The rules design budgets `derive` at 16 ms warm and 100 ms cold, the action
list at 50 ms and a 2,000-event replay at 500 ms on a mid-range phone profile. Tasks over 50 ms hurt responsiveness
(INP); web workers move non-DOM work off the main thread.

## Decision

- The engine is pure, with serializable inputs and outputs, behind an async interface (`engine.replay`,
  `engine.derive`).
- `derive` runs on the main thread, memoized.
- Journal replay, private-pack validation and first catalogue indexing move to a dedicated Web Worker (Comlink) as
  soon as the CI performance test measures a main-thread task over 50 ms on the 4x CPU-throttled profile.

## Alternatives Considered

### Alternative 1: Rules server

- **Why not**: cost and a network round trip per number; ADR-0010 and the owner chose the client.

### Alternative 2: Everything in a worker from day one

- **Pros**: the main thread never blocks.
- **Cons**: every sheet read becomes async and pays message-passing cost larger than a warm `derive`.
- **Why not**: move only what the measurement shows is long.

## Consequences

### Positive

- The move to a worker is a switch, not a rewrite.

### Negative

- The async interface is used even while everything runs on the main thread.

### Risks

- Structured-clone cost of large sheets → measured by the same performance test.
