# Backend options for the shared journal (2026-12-17)

Asked by the owner through the coordinator: would a "real backend" be simpler to maintain than Firebase plus a
sequencer Function, on any hosting that stays free? Free-tier limits were checked online on 2026-12-17; sources at
the end. Revised the same day: after the owner ruled that shared actions wait for the network, a variant with no
sequencer (A0) was added and chosen; the journal protocol moved to the change `diario-condiviso`. Cost numbers are
estimates from the load model below, to be replaced by the measurement of `diario-condiviso` 2.7.

## In breve (per il proprietario)

Consigliamo **A0: restare su Firebase, senza funzione d'ordine** (una piccola funzione chiamata solo per le azioni su più personaggi oltre il limite delle regole, aggiunta dopo: `diario-condiviso` 3b). Ogni cambio prende il suo numero d'ordine
dal database stesso, con un controllo delle regole di sicurezza; i cambi al tuo personaggio fatti senza rete aspettano
sul telefono e prendono il numero quando la rete torna. Una sola piattaforma, nessun personaggio vero si sposta,
nessun codice con privilegi sul percorso normale, tutto provabile sul computer prima di andare online. Costo: zero in un giorno di
sessione; meno di un centesimo nel giorno peggiore. **B** (lo scontro su Cloudflare) resta il piano di riserva se la
misura dice che al tavolo è troppo lento.

## Load model (shared with `diario-condiviso`, design point 4)

- **Our load:** 2 groups, about 4 sessions a month each (8 sessions). A session: 6 players plus the DM (7 devices),
  4 hours, one encounter of 3 hours. About 30 events a round and 25 rounds give **750 encounter events**, plus about
  150 events outside the encounter: **900 events a session**, about 7,200 a month. Peak day: both groups play.
- **Observed today** (production, read-only, 30 days): reads a day median about 300, peak 32,000 (free quota 50,000);
  writes a day median 1, peak 472.
- **10x:** 20 groups, 80 sessions a month, peak day 6 sessions.
- **A0, per session:** about 16,800 reads (listeners about 10,000; transactions about 2,300; rules about 4,500) and
  about 2,700 writes (entries and heads). Peak day, two sessions on top of today's observed peak: about 65,600 reads.
- **A, per session:** about 17,000 reads and 3,600 writes, plus the sweep's 1,440 reads a day and about 50,000
  invocations a month. Peak day on top of today's observed peak: about 67,500 reads.

Both go over the 50,000 free reads only on the worst day (two sessions on the day of today's observed peak), by less
than one US cent.

## Options

- **A0. Firebase as today, no sequencer** (chosen). One journal per subject; each commit is one Firestore transaction
  whose number the rules check; own-character offline changes wait in a device outbox and take the same transaction
  on reconnect; shared actions wait for the network (`diario-condiviso`).
- **A. Firebase plus a sequencer Function** (second revision). Plain writes in the SDK queue, one `onDocumentCreated`
  sequencer and a one-minute sweep.
- **B. Hybrid.** Firebase Auth, Hosting and character documents stay. Shared combat moves to Cloudflare Workers plus
  one Durable Object per encounter (single-threaded: ordering, WebSockets, SQLite). The Worker verifies Firebase ID
  tokens against Google's public keys.
- **C. Everything on one free backend.** C1: Cloudflare Workers + D1 + Durable Objects (no auth product: auth is
  ours or a third party). C2: Supabase free tier (Postgres, Auth, Realtime). Live characters and accounts move.
- **D. Self-hosted server on a free VM** (Oracle Cloud Always Free or similar): Node plus Postgres or SQLite, our own
  WebSockets, TLS, backups and updates.

## Comparison

| Criterion                          | A0. Firebase, no sequencer                                                                                                | A. Firebase + sequencer                                                                               | B. Firebase + Durable Objects                                                                                                                             | C. One free backend (CF or Supabase)                                                                                                    | D. Free VM                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Monthly cost, our load             | 0 on a session day; under 1 cent on the worst day (above)                                                                 | As A0, plus about 50k of 2M free invocations a month; a warm instance (to stay under 1 s) costs money | 0 (a few hundred Worker requests a session; WebSocket messages count 20:1)                                                                                | 0 (C1 and C2 under their free limits); but a free Supabase project pauses after one week idle, a real risk with weekly sessions         | 0 (if the instance is not reclaimed)                                                                                        |
| Monthly cost, 10x                  | under 1 USD (about 1.4M reads a month; only days with several sessions exceed the quota)                                  | under 1 USD                                                                                           | 0                                                                                                                                                         | C1: 0; C2: 25 USD (Pro, never paused) if pauses must be avoided                                                                         | 0                                                                                                                           |
| Ordering and completeness          | Gapless `n` per subject at acceptance, checked by rules; final at once                                                    | Gapless `seq` per subject after the Function runs; provisional until then; six open review findings   | Strongest for one encounter (one thread numbers events); a character's own changes stay in Firestore: two order authorities, cross-platform order is ours | Strong (Postgres sequence or one Durable Object per subject)                                                                            | Strong (one process)                                                                                                        |
| Offline (own character)            | Device outbox (about 150 lines over the state ledger), numbered on reconnect by the same transaction                      | Firestore SDK queue                                                                                   | Same as A0 or A for the character journal, which stays in Firestore; the encounter needs the network                                                      | Our own outbox for every write (Supabase and D1 have no offline write queue); or PowerSync/Electric, which add a paid or hosted service | Our own outbox for every write                                                                                              |
| Privileged or server code          | About 80 lines of rules; later, one callable of about 150 lines for commits over the rules budget (`diario-condiviso` 3b) | About 500 lines (sequencer, sweep, rules exceptions), plus fixes for the open findings                | About 1,500 lines (Worker, Durable Object, token check, WebSocket client, cross-platform order)                                                           | 5,000+ lines (every rule rewritten as server code, outbox, auth glue for C1, data migration)                                            | 5,000+ lines, plus operations scripts                                                                                       |
| Under 1 s at the table             | One transaction, two round trips to europe-west1 (estimate 150–400 ms); measured in `diario-condiviso` 1.3                | Unproven: trigger delivery and cold starts; the event stays provisional meanwhile                     | Yes (one WebSocket hop)                                                                                                                                   | Yes                                                                                                                                     | Yes                                                                                                                         |
| Platforms an agent must understand | 1 (Firebase)                                                                                                              | 1 (Firebase)                                                                                          | 2 (Firebase, Cloudflare)                                                                                                                                  | 1 new one, after a full move                                                                                                            | 1 VM plus Linux, TLS, backups, Postgres                                                                                     |
| Local emulator and tests           | Firestore emulator covers all of it; Spark previews run the real journal                                                  | Functions emulator does not show trigger delivery or cold starts; Spark previews have no Functions    | Firebase emulators plus `wrangler dev`/Miniflare and the Workers Vitest pool                                                                              | C1 Miniflare; C2 Supabase CLI (Docker)                                                                                                  | Docker Compose; we build the test story                                                                                     |
| Migration risk to live characters  | Low: characters stay; only the journal ladder of rifondazione                                                             | Low                                                                                                   | Low to medium: characters stay; encounters are short-lived                                                                                                | High: every character, campaign and account moves; sign-in changes for every friend                                                     | High: as C, plus our own backups                                                                                            |
| Lock-in                            | Firestore (already)                                                                                                       | Firestore (already)                                                                                   | Firestore plus the Durable Objects API                                                                                                                    | C1 Cloudflare-only APIs; C2 low (Postgres is portable)                                                                                  | Low                                                                                                                         |
| If the free tier changes           | Blaze budget cap and kill switch (£15, `onBudgetAlert`); no Function to stop                                              | The kill switch stops Functions; events stay provisional                                              | Durable Objects reached the Free plan only in April 2025; if withdrawn, Workers Paid starts at 5 USD a month; combat stops meanwhile                      | C2 already pauses idle projects; C1 as B but for the whole app                                                                          | Oracle reclaims idle Always Free instances (CPU, network, memory under 20% for 7 days); our server is idle most of the week |

## Recheck of the earlier claim about B

The first version of this file said that only A kept own-character changes offline "with no new code", thanks to the
SDK write queue. Rechecked against B as defined (Durable Objects only for combat; characters stay in Firestore): the
claim was too strong. In B a character's own changes still live in Firestore, so they can queue offline exactly as in
A or A0; only the encounter path needs the network, and the owner has ruled that shared actions wait for it anyway.
B's real cost is elsewhere: two order authorities (the Durable Object for the encounter, Firestore for the character)
and a second platform. With A0 no option rides the SDK write queue: A0 uses a small device outbox, which B would need
too if its character journal used transactions.

## Recommendation

**A0.** It keeps one platform and every live character where it is, like A, and drops the only privileged code on the
play path: no ordering Function, no sweep, no warm instance to pay for (a later review added one callable only for commits over the rules budget: `diario-condiviso` 3b), and every write passes the rules with its author's
identity. Every piece runs on the Firestore emulator and in the Spark previews. Its price is a device outbox of about
150 lines for own-character offline changes, which the owner's ruling limits to the player's own character.

**B is the fallback.** If the measurement of `diario-condiviso` 1.3 shows a p95 over 1 s, or the contention test
fails, the encounter journal moves to one Durable Object per encounter. The cost is a second platform and two order
authorities. C and D are rejected: they move every live character and account, rebuild offline writes and auth by
hand, and C2 and D can stop on their own (a paused project, a reclaimed VM) between two weekly sessions.

## Sources (checked 2026-12-17)

- Firebase Blaze no-cost quotas: Functions 2M invocations, 400k GB-s, 200k CPU-s a month; Firestore 50k reads,
  20k writes, 20k deletes a day, 1 GiB: [Firebase pricing](https://firebase.google.com/pricing).
- Firestore Standard edition: 0.03 USD per 100k reads, 0.09 USD per 100k writes beyond the daily free quota:
  [Firestore pricing](https://cloud.google.com/firestore/pricing).
- Firestore transactions fail when the client is offline; client transactions read documents by reference:
  [Transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions).
- Rules access calls: 10 for single-document requests, 20 for transactions and batched writes; `getAfter()` reads
  the state after the write: [rules conditions](https://firebase.google.com/docs/firestore/security/rules-conditions),
  [rules reference](https://firebase.google.com/docs/reference/rules/rules.firestore).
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
