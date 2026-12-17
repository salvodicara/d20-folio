# Backend options for the shared journal (2026-12-17)

Asked by the owner through the coordinator: would a "real backend" be simpler to maintain than Firebase plus a
sequencer Function, on any hosting that stays free? Free-tier limits were checked online on 2026-12-17; sources at
the end. Cost numbers are estimates from the load model below, to be replaced by the measurement of task 4.8.

## In breve (per il proprietario)

Consigliamo **A: restare su Firebase e aggiungere una piccola funzione che mette in ordine gli eventi**. È l'unica
opzione in cui i cambi al proprio personaggio funzionano senza rete con la coda che Firebase già ci dà (noi aggiungiamo solo un registro di stato, che serve in ogni opzione), i personaggi veri
non si spostano e c'è una sola piattaforma da capire. Costo: zero per i nostri due gruppi; con dieci volte tanto,
meno di un dollaro al mese. L'alternativa seria è **B** (lo scontro su Cloudflare): ordine più semplice, ma due
piattaforme e una coda fuori linea da scrivere noi. La teniamo come piano di riserva se la misura dice che la funzione
è troppo lenta al tavolo.

## Load model (shared with design, "Carico e letture")

- **Our load:** 2 groups, about 4 sessions a month each (8 sessions). A session: 6 players plus the DM (7 devices),
  4 hours, one encounter of 3 hours. About 30 events a round and 25 rounds give **750 encounter events**, plus about
  150 events outside the encounter: **900 events a session**, about 7,200 a month. Peak day: both groups play.
- **10x:** 20 groups, 80 sessions a month, peak day 6 sessions.
- **Option A, reads per session (journal only, estimate):** listeners 7 devices × about 1,660 (each encounter event
  twice, at creation and when `seq` lands: 1,500; own and campaign streams: about 40; opening: checkpoint, up to 99
  events, counters, encounter heads and one query per closed encounter: about 120) = about 11,600; rules reads (user
  and campaign documents, 2 per write) about 1,800; sequencer about 4 per event, 3,600. Sum about **17,000 reads**
  and about **3,600 writes** (event, `seq` update, about two counters). The sweep adds about 1,440 reads a day.
  Peak day with two sessions: about 35,500 reads and 7,200 writes.

## Options

- **A. Firebase as today plus the sequencer Function.** Firestore journals, the SDK offline queue, one
  `onDocumentCreated` sequencer and a one-minute sweep (design, decision 3).
- **B. Hybrid.** Firebase Auth, Hosting and character documents stay. Shared combat moves to Cloudflare Workers plus
  one Durable Object per encounter (single-threaded: ordering, WebSockets, SQLite). The Worker verifies Firebase ID
  tokens against Google's public keys.
- **C. Everything on one free backend.** C1: Cloudflare Workers + D1 + Durable Objects (no auth product: auth is
  ours or a third party). C2: Supabase free tier (Postgres, Auth, Realtime). Live characters and accounts move.
- **D. Self-hosted server on a free VM** (Oracle Cloud Always Free or similar): Node plus Postgres or SQLite, our own
  WebSockets, TLS, backups and updates.

## Comparison

| Criterion                          | A. Firebase + sequencer                                                                                                                                                                                                          | B. Firebase + Durable Objects                                                                                                                                           | C. One free backend (CF or Supabase)                                                                                                    | D. Free VM                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Monthly cost, our load             | 0 (journal only, peak day: about 35k of 50k free reads, 7.2k of 20k free writes; about 50k of 2M free invocations a month, sweep included). The quota is shared with today's app: its baseline is still to be read (coordinator) | 0 (a few hundred Worker requests a session; WebSocket messages count 20:1)                                                                                              | 0 (C1 and C2 under their free limits); but a free Supabase project pauses after one week idle, a real risk with weekly sessions         | 0 (if the instance is not reclaimed)                                                                                        |
| Monthly cost, 10x                  | under 1 USD (journal only, peak day about 104k reads: 54k over quota at 0.03 USD per 100k; about 22k writes: 2k over at 0.09 USD per 100k; invocations about 115k of 2M)                                                         | 0                                                                                                                                                                       | C1: 0; C2: 25 USD (Pro, never paused) if pauses must be avoided                                                                         | 0                                                                                                                           |
| Ordering and completeness          | Gapless `seq` per subject from one transaction; final checkpoints; provisional until the function runs (target under 1 s warm, cold start longer)                                                                                | Strongest for one encounter (one thread numbers events); but a character's personal and campaign events stay in Firestore: two sequencers, cross-platform order is ours | Strong (Postgres sequence or one Durable Object per subject)                                                                            | Strong (one process)                                                                                                        |
| Offline                            | Firestore SDK queue, already in use; own-character changes queue with no new code                                                                                                                                                | Encounter path needs our own IndexedDB outbox and replay (own-character changes during an encounter must still queue)                                                   | Our own outbox for every write (Supabase and D1 have no offline write queue); or PowerSync/Electric, which add a paid or hosted service | Our own outbox for every write                                                                                              |
| Custom code (estimate)             | About 800 lines: sequencer, sweep and rules (about 500) plus a state ledger over the SDK queue (about 300). The SDK does transport and retries. Every option needs the ledger and the journal stores                             | About 1,500 lines (Worker, Durable Object, token check, WebSocket client, outbox, cross-platform order)                                                                 | 5,000+ lines (every rule rewritten as server code, outbox, auth glue for C1, data migration)                                            | 5,000+ lines, plus operations scripts                                                                                       |
| Platforms an agent must understand | 1 (Firebase)                                                                                                                                                                                                                     | 2 (Firebase, Cloudflare)                                                                                                                                                | 1 new one, after a full move                                                                                                            | 1 VM plus Linux, TLS, backups, Postgres                                                                                     |
| Local emulator and tests           | Firebase Emulator Suite (Firestore, Auth, Functions, Storage), already in CI                                                                                                                                                     | Firebase emulators plus `wrangler dev`/Miniflare and the Workers Vitest pool                                                                                            | C1 Miniflare; C2 Supabase CLI (Docker)                                                                                                  | Docker Compose; we build the test story                                                                                     |
| Migration risk to live characters  | Low: characters stay; only the journal ladder of rifondazione                                                                                                                                                                    | Low to medium: characters stay; encounters are short-lived                                                                                                              | High: every character, campaign and account moves; sign-in changes for every friend                                                     | High: as C, plus our own backups                                                                                            |
| Lock-in                            | Firestore (already)                                                                                                                                                                                                              | Firestore plus the Durable Objects API                                                                                                                                  | C1 Cloudflare-only APIs; C2 low (Postgres is portable)                                                                                  | Low                                                                                                                         |
| If the free tier changes           | Blaze already has a budget cap and a kill switch (£15, `onBudgetAlert`); Functions stop and events stay provisional, nothing is lost                                                                                             | Durable Objects reached the Free plan only in April 2025; if withdrawn, Workers Paid starts at 5 USD a month; combat stops meanwhile                                    | C2 already pauses idle projects; C1 as B but for the whole app                                                                          | Oracle reclaims idle Always Free instances (CPU, network, memory under 20% for 7 days); our server is idle most of the week |

## Recommendation

**A.** It is the only option where own-character offline play rides on a write queue we already have (the SDK does
transport and retries; we add the state ledger every option needs) (the owner's
answer 1 keeps that promise), where no live character moves, and where an agent learns one platform. Its weak point
is latency: other devices see the final order only after the function runs. That point is measured (task 1.2), not
assumed: the event shows at once as provisional, and only the "provisional" marker waits.

**B is the fallback.** If the measurement shows a warm p95 over 1 s, or the counter contention fails the emulator
test, the encounter journal moves to one Durable Object per encounter, which removes the function and the counter.
The cost is a second platform and an outbox for own-character changes during an encounter. C and D are rejected:
they move every live character and account, rebuild offline writes and auth by hand, and C2 and D can stop on their
own (a paused project, a reclaimed VM) between two weekly sessions.

## Sources (checked 2026-12-17)

- Firebase Blaze no-cost quotas: Functions 2M invocations, 400k GB-s, 200k CPU-s a month; Firestore 50k reads,
  20k writes, 20k deletes a day, 1 GiB: [Firebase pricing](https://firebase.google.com/pricing).
- Firestore Standard edition: 0.03 USD per 100k reads, 0.09 USD per 100k writes beyond the daily free quota:
  [Firestore pricing](https://cloud.google.com/firestore/pricing).
- Firestore triggers are delivered at least once, without ordering; functions must be idempotent:
  [Cloud Firestore triggers](https://firebase.google.com/docs/functions/firestore-events).
- Workers Free: 100k requests a day, 10 ms CPU a request, error 1027 over the limit:
  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).
- Durable Objects on Workers Free (SQLite backend only): 100k requests a day, 13,000 GB-s a day, 5M rows read and
  100k rows written a day, 5 GB stored; operations fail with an error over a limit:
  [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/); Free plan since
  2025-04-07: [Durable Objects release notes](https://developers.cloudflare.com/durable-objects/release-notes/).
- D1 on Workers Free: 5M rows read, 100k rows written a day, 5 GB:
  [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
- Supabase Free: 500 MB database, 50k MAU, 5 GB egress, 200 concurrent Realtime connections, 2M Realtime messages,
  500k Edge Function invocations, two active projects, paused after one week of inactivity:
  [Supabase pricing](https://supabase.com/pricing). Pro "from $25/month"; paid projects are not paused.
- Durable Objects bill incoming WebSocket messages at 20:1 and outgoing ones not at all; Workers Paid examples carry
  a 5 USD monthly minimum: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).
- Oracle Always Free: Ampere A1 equal to 2 OCPUs and 12 GB, two AMD micro VMs; idle reclamation when CPU (95th
  percentile), network and (A1) memory stay under 20% for 7 days; "out of host capacity" errors:
  [Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm).
