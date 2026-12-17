# ADR-0013: Stay on Firestore; an event journal ordered by server arrival time

**Date**: 2026-12-17
**Status**: proposed (OpenSpec change `architettura-dell-app`). Amends point 4.6 of `rifondazione-dati-regole`
("server order"); supersedes ADR-0002 when accepted; completes ADR-0005.
**Deciders**: coordinator (architecture review)

## Context

The rules design asks for an event journal per character and per encounter, with a server order and offline
changes appended after the events the server already has (`accounts-and-sync`, "Partita senza rete"). It assigns
the order with a Firestore transaction that increments a counter. Firestore transactions fail when the client is
offline, and one counter document per encounter would funnel every table event through contended
transactions. Today
`combat/state` and the encounter are written whole in places (last writer wins), and peers write into other users'
subtrees. Evidence and sources: `openspec/changes/architettura-dell-app/research/architecture-review.md` §2.1.

## Decision

- **Keep Firestore** (with its persistent cache and offline write queue) as the sync engine. No new service.
- **One document per event**, the event id as the document id, create-only in rules: a second delivery is refused,
  so an event applies once.
- **Order = server arrival time**: `serverAt` must equal `request.time` (rules), as the session-log items already
  do; ties inside one batched write break by batch index, then id. `request.time` is when the server received the
  request, not when it committed, so two near-simultaneous writes can become visible out of `serverAt` order: the
  fold accepts a late insert at its place and replays, as for an undo. An offline-queued write gets its time when it
  arrives, so it lands after what the server already has, in the device's order.
- **An action is one batched write** (works offline, all or nothing). No counter, no transaction on the play path.
- **Checkpoints** every 100 events (Firestore and IndexedDB), covering only events older than a settle window
  (10 minutes, fixed by the change's measurement). Events are kept for good (past explanations read them).
- **Changes by someone other than the character's player go to a shared journal**: the encounter journal
  (`campaigns/{id}/encounters/{encId}/events`) while a fight is open, otherwise the campaign journal
  (`campaigns/{id}/events`). A sheet folds its own journal plus the shared events that target it. Nobody writes into
  another user's subtree. Rules refuse an undo of another author's event unless the writer is the DM. A shared event
  never carries a private-pack id in clear: it carries an opaque reference resolvable only with the pack, and the
  book name.

## Alternatives Considered

### Alternative 1: Transaction counter (the design as written)

- **Pros**: dense integer sequence.
- **Cons**: fails offline; hot document per encounter.
- **Why not**: contradicts the offline scenario.

### Alternative 2: A Cloud Function assigns the sequence

- **Pros**: authoritative numbering; works with the offline queue.
- **Cons**: cold-start latency, cost per event, the sheet waits for the server to order a change.
- **Why not**: arrival time gives the same order for free.

### Alternative 3: Zero, ElectricSQL, PowerSync, Replicache

- **Pros**: mature local-first sync with server-ordered mutations.
- **Cons**: need Postgres and an always-on service; every live character moves out of Firestore; rules and claims
  are rebuilt.
- **Why not**: cost, a server to run and a high-risk migration of live data.

### Alternative 4: CRDTs (Automerge, Yjs, Jazz)

- **Pros**: offline-first by construction.
- **Cons**: merge without a server order; "first arrival spends the last slot" is not expressible.
- **Why not**: the rules need one order for everyone.

## Consequences

### Positive

- Offline play works with the SDK's own queue; no hot document; ADR-0005 becomes true.

### Negative

- The order is a key `(serverAt, index, id)`, not a dense number; late offline events re-fold already shown outcomes.

### Risks

- Out-of-order visibility is more frequent or larger than the settle window → change task 1.2 measures it on the
  emulator and with a read-only production probe before the engine design is amended.
