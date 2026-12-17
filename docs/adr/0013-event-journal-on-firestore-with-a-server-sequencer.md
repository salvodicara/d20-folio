# ADR-0013: Stay on Firestore; an event journal ordered by a server sequencer

**Date**: 2026-12-17 (revised the same day after an independent review)
**Status**: proposed (OpenSpec change `architettura-dell-app`). Amends point 4.6 of `rifondazione-dati-regole`
("server order"); supersedes ADR-0002 when accepted; completes ADR-0005.
**Deciders**: coordinator (architecture review)

## Context

The rules design asks for an event journal per character and per encounter, with one server order for everyone and
offline changes appended after the events the server already has (`accounts-and-sync`, "Partita senza rete"). It
assigns the order with a Firestore transaction that increments a counter, but Firestore transactions fail when the
client is offline. A first revision ordered events by server arrival time (`serverAt == request.time`) with a
settle window before checkpoints. The independent review rejected it: `request.time` is receipt time, not commit
time, so an event can become visible after a checkpoint that should have contained it, and no measured window proves
an upper bound. The order must be final, complete and checkable. Evidence:
`openspec/changes/architettura-dell-app/research/architecture-review.md` §2.1.

## Decision

- **Keep Firestore** (persistent cache, offline write queue, listeners, rules). No new platform.
- **One document per event**, the event id as the document id, create-only in rules. Clients write `ordered: false`
  (Firestore cannot query a missing field) and never write `seq`.
- **A sequencer Cloud Function** (`onDocumentCreated` on every event collection, europe-west1) assigns the order. A
  trigger is only a wake-up: in one transaction it reads the stream's events with `ordered == false` and their
  dependencies and numbers all of them. It is idempotent (an event that already has a number is skipped), so retries and duplicate
  deliveries are harmless; a scheduled sweep every minute catches anything a failed trigger left behind.
- **Order per subject.** Every event names its subjects (each character it changes, and the encounter when it is
  written in an encounter journal). The sequencer keeps one gapless counter per subject and stamps
  `seq.<subject>` on the event. A character's sheet folds its events in `seq.<character>` order, whatever journal
  they live in; an encounter folds in `seq.<encounter>` order. Two transactions that share a subject serialize on its
  counter, so every subject's order agrees with one global order.
- **Deterministic and causal order.** Inside one sequencing pass the key is `(serverAt, deviceId, deviceCounter,
index)`. Causality is kept by links, not by time: each commit names the device's previous commit and its cause
  event, and the sequencer numbers those first. A commit group (one batched write, `commitId = deviceId:counter`,
  with its size) always gets contiguous numbers for each subject.
- **Nothing blocks the stream.** A missing dependency (a rejected or never-written previous commit) is ignored. A
  group with fewer documents than its `commitSize` waits 5 minutes, then the sweep marks it `orphan`: no number,
  ignored by the fold, counted by diagnostics, shown to its author as an unsaved change.
- **One batch per action segment.** An action that pauses for a die or a damage value is several commits, each one
  batched write with `actionId`, cause, reservations, pending request and compensations (rifondazione §4.6,
  "Atomicità").
- **Completeness and checkpoints.** A reader holds `seq` 1..N with no gap and the subject's head counter: then it has
  everything up to the head. A checkpoint at `seq` N is final, because new events always get numbers above N; it is a
  cache, never authority (engine revision and inputs in its key; on mismatch, rebuild from events).
- **Provisional events.** Events without a number show at once, after the numbered prefix, marked as provisional.
  If the sequencer is down (outage, budget kill switch), events stay provisional and the sheet says so; nothing is
  lost, and the sweep numbers the backlog when it returns.
- **Changes by someone other than the character's player go to a shared journal**: the encounter journal while a
  fight is open (also the participants' own changes, rifondazione §4.6), otherwise the campaign journal. Nobody
  writes into another user's subtree. Rules refuse an undo of another author's event unless the writer is the DM.
- **Shared events are self-sufficient.** They carry the mechanical results needed to replay them; a private-pack
  record appears only as an opaque reference and an authorised presentation, never as text or a clear id.

## Alternatives Considered

### Alternative 1: Arrival-time order with a settle window (first revision)

- **Pros**: no function, no extra write.
- **Cons**: no completeness proof; a late-visible event can sort before a stored checkpoint.
- **Why not**: checkpoints would never be final; the review's blocker.

### Alternative 2: Transaction counter on the client (rifondazione as written)

- **Pros**: dense numbers, no function.
- **Cons**: fails offline; hot document per encounter.
- **Why not**: contradicts the offline scenario.

### Alternative 3: Client counter online, sequencer only for offline writes

- **Why not**: two ordering paths to test and reconcile for the same journal.

### Alternative 4: A callable function that writes the event and its number

- **Why not**: needs the network for every change; loses the SDK's offline queue.

### Alternative 5: Arrival time plus per-device counters (vector cursors)

- **Pros**: detects missing events per device.
- **Cons**: detection is not finality; a late event can still belong before a checkpoint.
- **Why not**: needs a checkpoint invalidation path anyway.

### Alternative 6: Zero, ElectricSQL, PowerSync, Replicache, CRDTs

- **Why not**: Postgres and an always-on service, or no server order ("first arrival spends the last slot").

### Alternative 7: Shared combat on Cloudflare Durable Objects (hybrid)

- **Pros**: one single-threaded object per encounter numbers events with no counter; WebSockets; free plan.
- **Cons**: a second platform; our own offline outbox for own-character changes during an encounter; a character's
  personal and campaign events stay in Firestore, so its order spans two sequencers.
- **Why not now**: kept as the fallback if the sequencer misses its latency or contention test
  (`research/backend-options.md`).

### Alternative 8: Move everything to one free backend (Cloudflare Workers + D1, or Supabase)

- **Why not**: every live character and account moves; offline writes and (on Cloudflare) auth are rebuilt by hand;
  a free Supabase project pauses after a week idle.

### Alternative 9: A self-hosted server on a free VM

- **Why not**: operations (TLS, backups, updates) fall on agents; Oracle reclaims idle Always Free instances, and the
  server is idle most of the week.

## Consequences

### Positive

- Final, gapless order per subject; checkpoints that never need invalidation; offline play keeps the SDK queue.
- Retries, duplicates and outages degrade to "provisional", never to a wrong or lost event.

### Negative

- Cost per event: one invocation, a transaction (head reads and writes) and a second listener read per device when
  `seq` lands. Within the free quotas at the measured load (design, "Carico e letture"); estimated, then measured.
- Other devices see the final order after the function runs (target under 1 s warm). A cold start can take longer;
  a minimum instance costs money and is an owner decision.
- The Spark preview project has no Functions: previews show events as provisional. The journal is proven on the
  emulator with the Functions emulator.

### Risks

- Contention on a busy encounter counter → one transaction numbers a whole backlog; measured on the emulator.
- The budget kill switch stops Functions → events stay provisional and the sheet says so; the sweep catches up.
