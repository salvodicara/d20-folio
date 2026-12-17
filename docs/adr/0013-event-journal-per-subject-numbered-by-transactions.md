# ADR-0013: Stay on Firestore; one event journal per subject, numbered by rules-checked transactions

**Date**: 2026-12-17 (revised five times the same day after independent reviews; the fifth replaced correction rows
with resolved inputs and undo tombstones)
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

- **Keep Firestore.** No new platform, no ordering function. One callable function only for commits over the rules
  budget (below).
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
  Shared commits are never queued: offline, the button says the network is needed. Every commit is stored on the
  device before it is sent. A shared commit whose acknowledgement is lost stays "in verifica" (unknown outcome) and is
  never resent automatically; the device starts no other shared action until the outcome is known.
- **Outcome document.** Every shared commit, through the client transaction or the callable, has an outcome document
  `commitOutcomes/{commitId}`, create-only, with state `accepted` or `cancelled`. The transaction that writes the
  entries creates it `accepted`; rules and function reject the entries of a commit whose outcome is `cancelled`. After
  60 s without an answer the client asks for cancellation: a transaction that creates the outcome `cancelled` if it is
  still missing. Acceptance and cancellation compete on the same document, so exactly one wins; time alone never
  decides. The app shows "not accepted" only when the cancellation is confirmed, and shows the commit as accepted
  when the outcome says so. A retry after a confirmed cancellation is a new commit with a new id.
- **Encounter.** While a character's head names an open encounter, every commit that touches it also writes an
  encounter entry (rules enforce it). The rules check the reference before and after the commit, so entering,
  leaving and moving between encounters write an entry in every encounter involved; every referenced head must be an
  encounter of the character's campaign; a reference to a closed encounter needs no entry and is cleared by the next write. Encounter rules check the author once (campaign and user documents) for the
  whole commit. The encounter journal is the single gapless order of the fight. Each entry carries
  **resolved inputs**: what happened to each target, with every die and per-target mitigation already applied, before
  clamps ("8 fire damage to X after resistance", "heal 5 to X", "Prone on X", "turn advanced"); the join entry carries
  the entering values. A small pure **encounter reducer** (HP, temp HP, conditions, concentration, death saves, turn,
  pending requests) rebuilds the encounter from its entries alone, with no character journal and no private pack. A
  character's journal carries the same resolved inputs and folds its encounter-scoped part with the same reducer; the
  rest of its state folds with the engine, only from its own journal. The encounter is complete when its own journal is
  complete; detail that is no longer readable shows as "detail not available".
- **Undo is a tombstone.** Undoing writes an immutable "entry N undone" entry in every journal the undone entry
  touched; restoring writes "entry N restored"; the latest of the two wins. Every device replays without the undone
  entry, so clamps, concentration requests and death saves recompute. Only the entry's author or the DM may undo, only
  inside the undo window (the open encounter, or the current session outside encounters). Later entries keep their
  recorded mitigation and rolls: when an undo or restore changes any non-HP state of a creature (an effect, condition,
  modifier, resistance, concentration), every later entry that touches that creature is conservatively flagged "da
  rivedere" and fixed by hand with "Correggi", tied to the creature's state version; nothing is rewritten. An action
  left incomplete blocks closing the encounter and any change of the undo window until it is completed or compensated
  in one commit. Every document stays
  small: one entry per action, refused before writing over 256 KiB.
- **Snapshots are a device cache** in IndexedDB, keyed by subject, `n`, engine version and an input hash; invalidated
  by an undo at or below `n`; never stored in Firestore, never authority.
- **Removal from a campaign** is one DM transaction that writes only the campaign document, whatever the number of
  characters or open encounters. Revocation is immediate because every rule reads membership there, and encounter
  rules already reject entries that touch an owner who is no longer a member. Encounter views hide such participants
  at once; each open encounter drops them lazily, with a "participants removed" entry in the DM's next write to it or
  when the DM opens it. The owner's devices clear the stale `campaignId` and `encounterId` on each character's next
  send.
- **Rules budget.** Rules allow 20 document accesses per transaction and 10 per single-document request, with no
  guaranteed cache, and do not say whether a transaction's reads share the 20. Counted without cache and with the reads, the client transaction covers up to 2 characters plus the encounter, undo included. A commit over 20 accesses (for example an area action on 3 to 8 characters; 8 is the functional maximum) goes to one
  callable function that runs the same transaction with the Admin SDK and its own authorization checks, read live
  from the same documents; one table of negative tests runs against both writers.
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

- **Why not** on every tap: cold starts and cost; nothing gained over a transaction. Kept only for commits over the
  rules budget (see Decision).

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

- No privileged code on the normal play path; every client write carries its author's identity and passes the
  rules.
- Final, gapless order the moment a commit is accepted; previews on the Spark test project run the real journal,
  except the rare over-budget commits.
- Everything is testable on the Firestore and Functions emulators.
- Undo needs no correction rows, chunks, manifest or expiry cleanup: a tombstone plus replay, with bounded documents.

### Negative

- Our own outbox (about 150 lines over the state ledger every option needed) instead of the SDK write queue.
- A small privileged function (about 150 lines, no game rules) repeats the rules' authorization checks for commits
  over the rules budget; Spark previews cannot run it; its cold start is mitigated by a warm-up call when an
  encounter opens and measured against 1 s. If it fails, the fallback is one encounter entry per area action
  (`diario-condiviso`, design point 3b).

### Risks

- An undo does not recompute mitigation or rolls recorded in later entries → every later entry touching a creature
  whose non-HP state changed is flagged "da rivedere" with the reason and fixed with "Correggi" (table-flexibility
  rule); over-flagging is accepted so no entry has to declare its dependencies.
- Contention on a busy encounter head → about 0.07 commits a second; the SDK retries; a 7-device test proves it.
- A long-offline device reshuffles its own character's shown results → replay shows what changed.
