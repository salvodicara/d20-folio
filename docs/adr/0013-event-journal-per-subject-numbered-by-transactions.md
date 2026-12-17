# ADR-0013: Stay on Firestore; one event journal per subject, numbered by rules-checked transactions

**Date**: 2026-12-17 (revised twice the same day after two independent reviews)
**Status**: proposed (OpenSpec change `diario-condiviso`). Keeps point 4.6 of `rifondazione-dati-regole` (a
transaction increments a counter) and narrows it to one journal per subject; supersedes ADR-0002 when accepted;
completes ADR-0005.
**Deciders**: coordinator (architecture review)

## Context

The rules design asks for an event journal per character and per encounter, with one server order for everyone and
a player's offline changes appended after the events the server already has (`accounts-and-sync`, "Partita senza
rete"). Firestore transactions fail offline, so a first revision ordered events by arrival time (rejected by the
first independent review: no completeness proof) and a second one added a sequencer Cloud Function that numbered
events after they arrived. The second review found six major gaps in the sequencer (snapshot identity, history lost
after a campaign change, references trusted across authorization boundaries, groups split during recovery, encounter
and character projections that diverge, arrival order that differs from assigned order). Each fix added privileged
code.

Meanwhile the owner ruled (2026-12-17) that **shared actions wait for the network**; only a player's changes to their
own character work offline. The sequencer existed mainly so that any write could queue offline. That reason is gone.

## Decision

- **Keep Firestore.** No new platform, no Cloud Function on the play path.
- **One journal per subject** (a character or an encounter) at `journals/{subject}`, outside every user's subtree: a
  head (`next`, `lastCommit`, owner, `campaignId`, and for a character `encounterId`) and one entry per commit at
  `entries/{commitId}`. A character's whole history is one collection.
- **One write path: device outbox → transaction.** A commit (one action segment between two pauses) is one
  transaction: read the entry by commit id (present means already accepted), read each touched head, write one entry
  per subject with `n = next`, and set each head to `next + 1` and `lastCommit = commitId`.
- **Rules prove the number.** An entry needs `getAfter(head).next == n + 1` and `getAfter(head).lastCommit ==
commitId`; a head update needs `next + 1` and `getAfter(entry lastCommit).n == old next`. No repeat, no gap, no entry
  without its head. Authority comes from documents the rules read: a character head is created only by the owner of the
  character document, an encounter head only by the campaign's DM; the owner never changes. Writers: the character's
  owner, or a member of the head's campaign while the owner is still a member; for an encounter, a member of its
  campaign. Entries are create-only.
- **Order of acceptance.** A subject's order is the order in which the server accepts the transactions that touch it.
  Offline own-character commits wait in the outbox and are accepted, in local order, when the network returns.
  Shared commits are never queued: offline, the button says the network is needed.
- **Encounter.** While a character's head names an open encounter, every commit that touches it also writes an
  encounter entry (rules enforce it). The encounter journal is the single gapless order of the fight; a participant's
  state is always its character sheet.
- **Snapshots are a device cache** in IndexedDB, keyed by subject, `n`, engine version and an input hash; invalidated
  by an undo at or below `n`; never stored in Firestore, never authority.
- **Shared entries are self-sufficient**: mechanical results for replay; a private-pack record only as an opaque
  reference and an authorised presentation.

## Alternatives Considered

### Alternative 1: Arrival-time order with a settle window (first revision)

- **Why not**: no completeness proof; a late-visible event can sort before a stored checkpoint.

### Alternative 2: A sequencer Cloud Function (second revision)

- **Pros**: any write can queue offline in the Firestore SDK.
- **Cons**: privileged code on the play path; at-least-once unordered triggers; cold starts over 1 s unless a paid
  warm instance; not fully testable on the emulator; Spark previews cannot run it; six open majors.
- **Why not**: its main benefit (shared actions offline) was ruled out by the owner.

### Alternative 3: Plain writes in the SDK queue, client counter only online

- **Why not**: two ordering paths. Here every write takes the same transaction, online or after reconnecting.

### Alternative 4: Three journals per character (personal, campaign, encounter)

- **Why not**: needs a durable source index and routing; the root of three review findings.

### Alternative 5: A callable function that writes the event

- **Why not**: a function on every tap, cold starts and cost; nothing gained over a transaction.

### Alternative 6: Zero, ElectricSQL, PowerSync, Replicache, CRDTs

- **Why not**: Postgres and an always-on service, or no server order ("first accepted spends the last slot").

### Alternative 7: Shared combat on Cloudflare Durable Objects (hybrid)

- **Why not now**: a second platform and two order authorities (encounter in Durable Objects, characters in
  Firestore). Kept as the fallback if the transaction misses its latency test (`research/backend-options.md` of
  `architettura-dell-app`).

### Alternatives 8 and 9: One free backend for everything; a self-hosted server

- **Why not**: every live character and account moves; offline writes and auth rebuilt by hand; free tiers that
  pause or reclaim idle projects.

## Consequences

### Positive

- Zero privileged code; every write carries its author's identity and passes the rules.
- Final, gapless order the moment a commit is accepted; previews on the Spark test project run the real journal.
- Everything is testable on the Firestore emulator.

### Negative

- Our own outbox (about 150 lines over the state ledger every option needed) instead of the SDK write queue.
- Rules count document reads per write and sum them (10 per write, 20 per transaction); without the cache the docs
  only say "may" apply, a commit is guaranteed for the encounter plus 3 characters. The prototype measures the real
  bound; the fallback copies writers into each head (`diario-condiviso`, design point 3).

### Risks

- Contention on a busy encounter head → about 0.07 commits a second; the SDK retries; a 7-device test proves it.
- A long-offline device reshuffles its own character's shown results → replay shows what changed.
