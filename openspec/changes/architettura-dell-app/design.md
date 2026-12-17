# Design

## Context

Questa modifica rivede tutta l'architettura dell'app e fissa l'obiettivo. Le prove (numeri di oggi e fonti) sono in `research/architecture-review.md`. Le domande al proprietario sono in `research/owner-questions.md`.

Il modello dei dati delle regole e il contratto del motore sono già decisi in `rifondazione-dati-regole` (design, punti 1–14): questa modifica non li cambia, tranne un punto (4.6, l'ordine del server) che corregge con una ragione scritta (decisione 3). Il resto riguarda ciò che sta intorno al motore: il repository, l'interfaccia, i dati salvati, il server, la qualità e la sicurezza.

Termini usati qui:

- **diario degli eventi**: l'elenco ordinato, salvato nel database, di tutto ciò che è successo a un personaggio o in uno scontro (il «diario delle azioni» di `rifondazione-dati-regole`);
- **istantanea**: lo stato di un personaggio calcolato fino a un certo evento, salvato per non rileggere tutto il diario;
- **confine**: una regola automatica che vieta a una parte del codice di importare un'altra.

## Goals / Non-Goals

**Goals:**

- I dati delle regole sono l'unica fonte; il motore è sottile e generico; l'interfaccia è solo una vista.
- Ogni parte ha un posto ovvio e un confine controllato dalle macchine.
- Strumenti maturi prima del codice nostro; costo vicino a zero sul piano gratuito di Firebase.
- I personaggi salvati non si perdono mai, e l'app viva funziona a ogni passo.

**Non-Goals:**

- Il formato dei dati delle regole e il contratto del motore (`rifondazione-dati-regole`).
- Lo stile visivo e le schermate nuove (fase stile); le regole di gioco (`sessione-prossima-campagna`, `capacita-del-prodotto`).
- Lasciare Firebase o riscrivere l'app da zero.

## Architettura obiettivo

```mermaid
flowchart TB
  subgraph data["rules-data/ (YAML, un file per elemento)"]
    srd["SRD 5.2.1 pubblico"]
    pack["content-pack/rules-data (privato)"]
  end
  subgraph engine["packages/engine (@d20-folio/core) — TypeScript puro, nessuna dipendenza da React o Firebase"]
    schema[schema Zod] --> catalogue
    formula
    derive
    runner[activity-runner]
    journal["journal: fold, rigioco, istantanee"]
    triggers
    hooks[engine-hooks]
  end
  subgraph app["src/ (app web, PWA)"]
    io["io/ — unico punto che parla con Firebase"]
    sync["sync/ — negozi del diario (useSyncExternalStore)"]
    domains["domains/ — logica per area, view model puri"]
    ui["ui/ — sistema di design e schermate"]
    shell["app/ — rotte e cornice"]
  end
  subgraph fb["Firebase (europe-west1)"]
    fs[(Firestore: documenti + diari)]
    st[(Storage: pacchetto privato, immagini)]
    auth[Auth + claims]
    fn[Functions: niente gioco]
  end
  data -->|build: YAML → JSON con hash| catalogue
  shell --> ui --> domains --> sync --> io
  domains --> engine
  sync --> engine
  io --> fs & st & auth
  fn --> fs & auth
```

Direzione delle dipendenze, controllata dalle macchine: `app → ui → domains → sync → io`, e `domains`, `sync` → `engine` → `schema`. Il motore non importa mai `io`, `sync`, React, Firebase o i18n. Solo `io/` importa `firebase/*`.

## Decisions

### 1. Repository e moduli

**Oggi.** Un pacchetto unico: `src/lib` ha 292 voci al primo livello e 149.000 righe; la nuova interfaccia importa 230 volte la vecchia (`@/features`); Firebase è importato da 21 file in quattro cartelle; `packages/folio-core` è una facciata costruita da `src/`. Il controllo dei livelli è un test fatto in casa che non vede `src/domains` né `src/ui`.

**Decisione.** Un workspace pnpm con quattro parti e confini controllati (ADR-0012):

- `rules-data/` e `content-pack/rules-data/`: solo dati (design di `rifondazione-dati-regole`, punto 1b);
- `packages/engine`: i sette moduli del motore (punto 6 di quel design), con il proprio `package.json`, i propri test e nessuna dipendenza tranne Zod. È la fonte vera di `@d20-folio/core`, non più una facciata;
- l'app resta in `src/` alla radice, divisa in `app/`, `ui/`, `domains/`, `sync/`, `io/`, `types/`; `src/lib` si svuota man mano che il motore si sposta;
- `functions/` resta un pacchetto npm a parte (il deploy di Cloud Functions non gestisce bene le dipendenze `workspace:`), senza codice di gioco.

I confini si controllano con **eslint-plugin-boundaries** (errore subito nell'editor dell'agente) e **dependency-cruiser** in CI (tutto il grafo: cicli, file orfani, direzione), che genera anche il grafo per `docs/`. Il test fatto in casa `architecture-direction.guard.test.ts` e `scripts/check-core-boundary.ts` si ritirano quando le due regole coprono gli stessi casi.

**Alternative scartate.** Nx o Turborepo: utili con molti pacchetti e build lente da mettere in cache; qui sono quattro parti e la CI aspetta i runner, non la build. Spostare l'app in `apps/web`: tocca ogni percorso e ogni configurazione per un guadagno di sola forma. Tanti pacchetti piccoli (uno per area): più `package.json` da tenere senza un confine in più che un linter non dia già.

### 2. Interfaccia (front end)

**Oggi.** React 19, React Router 8, Zustand 5 (27 file), Tailwind 4 con Radix e CVA. `characterStore.ts` ha 4.149 righe e mescola dati salvati, regole e interfaccia; 195 `useEffect`, molti per copiare dati da Firestore nei componenti. Il bundle iniziale pesa **743 KB gzip** (60 file), con il catalogo SRD (233 KB) caricato subito.

**Decisioni.**

- **React 19 e React Router 8 restano**: sono maturi e già in uso. Le rotte restano in modalità dati (`createBrowserRouter`) con un caricamento pigro per area.
- **Tre tipi di stato, tre posti** (ADR-0014):
  1. _stato condiviso_ (personaggi, campagne, diari): negozi del diario in `src/sync/`, uno per flusso sottoscritto, letti con `useSyncExternalStore`. Un negozio tiene gli eventi confermati dal server e quelli ancora in coda sul dispositivo;
  2. _stato derivato dal motore_ (la scheda, le azioni, le spiegazioni): selettori puri `derive(…)` memorizzati con la chiave del punto 4.7 di `rifondazione-dati-regole`; non si copia mai in uno store;
  3. _stato dell'interfaccia_ (pannello aperto, filtro scelto): stato React locale, o un piccolo store Zustand quando più schermate lo condividono.
     `characterStore`, `combatStore` e `undoStore` spariscono: il diario sostituisce le loro azioni, l'annullamento è un evento.
- **React Compiler 1.0** acceso per `src/ui` e `src/domains` (le schermate nuove), con le regole del compilatore di `eslint-plugin-react-hooks` 7 come errori. Toglie la memorizzazione a mano e le sue dimenticanze.
- **Moduli (form)**: nessuna libreria per ora. I moduli dell'homebrew e della creazione usano le azioni dei form di React 19 e gli schemi Zod del motore per validare: lo stesso schema che valida un record homebrew valida il modulo. Si rivaluta TanStack Form solo se un modulo diventa dinamico per davvero.
- **Stile e sistema di design**: Tailwind 4 + Radix + CVA restano (lo schema di shadcn/ui). I token vivono in un file nel formato del W3C Design Tokens Community Group (DTCG) e generano il blocco `@theme` di Tailwind; i valori li decide la fase stile. Ogni primitiva di `src/ui` ha la sua pagina di esempio e un test di accessibilità.
- **Bundle e caricamento**: oggi la prima schermata scarica **743 KB gzip**; React (105), il CSS (79) e il file d'ingresso (49) da soli fanno già 233 KB. Il limite è quindi un cricchetto, non un numero scelto ora: il catalogo non entra mai nel bundle iniziale (il build produce JSON per tipo con hash, caricati per ID e messi in cache dal service worker) e Firebase si carica dopo il primo disegno della scheda salvata in locale. Tolti catalogo SRD (265 KB) e Firebase (138 KB), il primo obiettivo è **sotto 400 KB**; il numero finale si fissa quando esiste il pacchetto del motore (budget suo: 150 KB) e la fase stile ha rifatto il CSS. Il controllo del budget già in CI abbassa i suoi limiti a ogni passo e non li alza più.
- **PWA e fuori linea**: `vite-plugin-pwa` (Workbox) resta. Precache solo della cornice dell'app; i JSON del catalogo con cache a revisione (hash nel nome). La cache persistente di Firestore resta per i documenti; gli eventi fuori linea usano la coda di scrittura di Firestore (decisione 3).
- **Accessibilità**: WCAG 2.2 AA; `jsx-a11y` in modalità stretta; axe nei test Playwright di ogni schermata nuova; obiettivi di tocco di almeno 44 px sul telefono.
- **Interfaccia classica**: non si riscrive. Riceve solo correzioni e si cancella dopo il passaggio, come già deciso.

**Alternative scartate.** TanStack Query per i dati del server: è fatto per richieste e risposte, non per ascolti in tempo reale di Firestore con scritture fuori linea; aggiungerebbe una seconda cache sopra quella di Firestore. Redux Toolkit: più cerimonia di Zustand senza un vantaggio qui. Un altro framework (Solid, Svelte, Next.js): riscrittura completa, nessun guadagno per un'app che non ha bisogno di rendering sul server. Una libreria di form generica oggi: i moduli semplici dell'homebrew non la giustificano.

### 3. Dati salvati e sincronizzazione

**Oggi.** Il personaggio ha un genitore con revisione a confronto e scambio; `combat/state` è scritto intero (vince l'ultimo); i colpi su un altro giocatore passano da transazioni (solo in linea); lo scontro è un campo del documento della campagna, con tre percorsi in cui vince l'ultimo che scrive. Il diario del gioco esiste solo «in ombra».

**Scelta del motore di sincronizzazione: Firestore resta, con un diario di eventi** (ADR-0013). Gli strumenti di sincronizzazione locale maturi (Zero, ElectricSQL, PowerSync) chiedono Postgres e un servizio sempre acceso: costo, un server da gestire e lo spostamento di ogni personaggio vero fuori da Firestore. I CRDT (Automerge, Yjs, Jazz) uniscono le modifiche senza un ordine del server, che le regole chiedono («il primo lancio arrivato spende lo slot»). Replicache vuole un backend nostro; Triplit non ha più un'azienda dietro. Firestore dà già ciò che serve: scritture fuori linea in coda, ascolti in tempo reale, regole di sicurezza, il piano gratuito e i dati veri dove sono. Tabella e fonti: `research/architecture-review.md` §2.1.

**Correzione al punto 4.6 di `rifondazione-dati-regole`.** Quel punto assegna l'ordine del server con una transazione che incrementa un contatore. Le transazioni di Firestore **falliscono senza connessione**, mentre `accounts-and-sync` («Partita senza rete») chiede che i cambi fuori linea restino in coda. Inoltre un contatore unico per scontro farebbe passare ogni evento del tavolo dallo stesso documento, con transazioni che si ripetono quando due dispositivi scrivono insieme. Quindi:

- **Ogni evento è un documento nuovo**, con l'ID dell'evento come ID del documento: una seconda consegna dello stesso evento è rifiutata dalle regole (solo creazione), quindi si applica una volta sola.
- **L'ordine del server è il momento di arrivo**: ogni evento porta `serverAt`, che le regole obbligano a essere l'ora del server (`request.resource.data.serverAt == request.time`), come fanno già le righe del diario di sessione. A parità di `serverAt` (eventi della stessa scrittura a gruppi) decide l'indice nel gruppo, poi l'ID. Una scrittura fuori linea riceve la sua ora quando arriva, quindi si mette dopo gli eventi che il server ha già, nell'ordine in cui il dispositivo li ha fatti: esattamente lo scenario «Partita senza rete».
- **Un'azione è una scrittura a gruppi** (`writeBatch`), che funziona anche fuori linea ed è tutta o niente.
- **Nessun contatore, nessuna transazione nel percorso di gioco.** Il «numero d'ordine» del design diventa la chiave `(serverAt, indice, ID)`. Tutto il resto del punto 4.6 (causa, finestre di tempo, effetti simultanei, atomicità, traccia, rigioco) resta com'è.

Il compito 1.1 di questa modifica scrive la correzione dentro `rifondazione-dati-regole/design.md`, così le due modifiche non si contraddicono.

**Forma dei dati (obiettivo, solo per i dati nuovi):**

| Percorso                                             | Contiene                                                                     | Chi scrive      |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- | --------------- |
| `users/{uid}/characters/{id}`                        | scelte di costruzione, correzioni a mano, versione dello schema (come oggi)  | il proprietario |
| `…/characters/{id}/events/{eventId}`                 | eventi del personaggio                                                       | il proprietario |
| `…/characters/{id}/checkpoints/{n}`                  | istantanee ogni 100 eventi                                                   | il proprietario |
| `campaigns/{id}/encounters/{encId}/events/{eventId}` | eventi dello scontro, anche quelli che toccano un altro personaggio          | membri e DM     |
| `campaigns/{id}/events/{eventId}`                    | cambi a un personaggio fatti da altri fuori da uno scontro (di solito il DM) | DM e membri     |
| `campaigns/{id}/encounters/{encId}`                  | testa dello scontro: aperto o chiuso, partecipanti                           | DM o chi guida  |

Un cambio a un personaggio fatto da chi non ne è il giocatore si scrive in un diario condiviso, mai nel sotto-albero di quel giocatore: nel diario dello scontro se uno scontro è aperto, altrimenti nel diario della campagna (per esempio il DM che segna 8 danni fuori dallo scontro). La scheda del giocatore unisce il suo diario e gli eventi dei diari condivisi che la riguardano. Così nessuno scrive più nel sotto-albero di un altro utente, e ADR-0005 diventa vero.

Regole dei diari condivisi:

- **Annullare**: l'annullamento è un evento nello stesso diario; le regole rifiutano l'annullamento di un evento scritto da un altro, tranne che dal DM (una sola lettura dell'evento annullato per controllarne l'autore), come chiede `session-log`.
- **Contenuto privato**: un evento di un diario condiviso non porta l'ID in chiaro di un record del pacchetto privato, che ne rivelerebbe il nome a un membro senza accesso. Porta un riferimento opaco (un'impronta dell'ID con un sale che arriva solo dentro il pacchetto) e il nome del libro; chi ha il pacchetto lo risolve, gli altri vedono la descrizione generica di `content-licensing`.

**Istantanee e costo di lettura.** Aprire una scheda legge l'ultima istantanea e gli eventi dopo di essa, non tutto il diario. `serverAt` è l'ora in cui il server **riceve** la scrittura (la documentazione delle regole lo dice di `request.time`), non quella in cui la salva: due scritture quasi simultanee possono quindi diventare visibili in ordine diverso dalla loro ora. Il fold accetta perciò un evento arrivato in ritardo con un'ora già passata: lo inserisce al suo posto e rigioca, come per un annullamento. Un'istantanea copre solo gli eventi più vecchi di una finestra di assestamento (10 minuti, da confermare con la misura del compito 1.2); una scrittura fuori linea riceve la sua ora quando arriva, quindi non tocca mai un'istantanea già fatta. Annullare un evento più vecchio rilegge dall'istantanea precedente. Gli eventi restano per sempre (servono alle spiegazioni degli eventi passati); la stima di spazio e costo è una sola, quella di `rifondazione-dati-regole` 0.2, e questa modifica le fornisce i numeri del compito 1.3.

**Migrazione.** Nessun big bang. I dati vecchi restano leggibili; un personaggio passa al diario con la scala `live-data-migration` (copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica), dopo il recinto di scrittura del compito 4.5 di `rifondazione-dati-regole`. Il primo evento del diario è un'istantanea del personaggio di oggi.

**Alternative scartate.** Una Cloud Function che assegna i numeri: latenza di avvio, costo per evento e la scheda che aspetta il server per mostrare un numero. Il contatore in transazione: non funziona fuori linea (vedi sopra). Un documento unico per scontro scritto intero: è il problema di oggi.

**Alternative scartate (server).** Una Cloud Function chiamata per ogni azione di gioco che controlla le regole sul server: due motori in due posti che divergono, costo e latenza a ogni tocco, niente gioco senza rete (ADR-0002, ADR-0005). Controllare la legalità di gioco nelle regole di Firestore: è la causa dei blocchi del 2026-08-31 (ADR-0005). Ruoli letti dal documento dell'utente con `get()`: una lettura pagata a ogni richiesta, quando il claim è già nel token.

### 4. Server, permessi e licenze

**Decisioni.**

- **Cloud Functions restano piccole e senza gioco** (ADR-0004). Si aggiunge solo ciò che il client non può fare in sicurezza: la revoca dell'accesso al pacchetto (toglie il claim e invalida i token, così la revoca vale alla prossima connessione, come chiede `content-licensing`).
- **Permessi in tre livelli**: identità (Auth), ruoli globali come claim (`admin`, `blocked`, `pack`) letti dalle regole senza `get()` sul documento dell'utente, appartenenza alla campagna (`members`, `dmUid`) letta dal documento della campagna. Le regole controllano chi, dove e la forma; mai la legalità di gioco (ADR-0005). Il file delle regole scende da 1.592 righe man mano che i diari sostituiscono i documenti scritti a campi.
- **Le forme dei documenti nascono dagli schemi Zod** del motore: lo stesso schema valida l'evento sul client e genera i test delle regole che ne controllano la forma (le regole di Firestore non possono importare Zod; i test provano che concordano).
- **Pacchetto privato**: la consegna protetta (download da Storage con il claim `pack`, cache sul dispositivo, cancellata alla revoca) diventa l'unico modo di rilascio; nessun build pubblico contiene testo privato (ADR-0016). Oggi va chiesta a ogni deploy (`runtime_pack`); il rilascio predefinito non la usa. Quando renderla l'unico modo è la domanda 2 al proprietario.
- **Homebrew**: ogni revisione è un documento immutabile dell'autore; condividerla in un tavolo pubblica nella campagna un riferimento alla revisione. I dettagli li decide la modifica della capacità `homebrew`.

### 5. Dove gira il motore

**Decisione** (ADR-0015, coerente con ADR-0010): il motore gira sul client, puro e senza stato nascosto, dietro un'interfaccia asincrona (`await engine.replay(…)`, `engine.derive(…)`), con ingressi e uscite serializzabili.

- `derive` gira nel thread principale, memorizzato: il budget è 16 ms a cache calda.
- Il rigioco del diario, la validazione del pacchetto privato e la prima indicizzazione del catalogo **passano in un Web Worker** (con Comlink) appena il test di prestazioni misura un compito sopra i 50 ms sul profilo di telefono del design (CPU rallentata di 4 volte). Oltre 50 ms un compito peggiora la risposta ai tocchi (INP). Il budget del rigioco (500 ms per 2.000 eventi) è un massimo, non la durata attesa: decide la misura, non questa modifica.
- Cache: catalogo indicizzato una volta per hash; istantanee del fold in IndexedDB sul dispositivo e in Firestore ogni 100 eventi; `derive` memorizzato con la chiave del punto 4.7.

**Alternative scartate.** Un motore sul server: costo e un viaggio in rete per ogni numero; il proprietario ha scelto il client (ADR-0010). Un worker per tutto da subito: ogni lettura della scheda diventerebbe asincrona e più lenta del calcolo stesso.

### 6. Qualità

- **Piramide dei test**: molti test unitari del motore; esempi d'oro dal testo SRD; test di proprietà (fast-check) per il fold (lo stesso diario dà la stessa scheda in qualunque ordine di consegna, l'annullamento più il rigioco è uguale a non aver mai fatto l'azione); test di contratto (schemi Zod di eventi e documenti, regole di Firestore sull'emulatore); circa 20 percorsi Playwright end-to-end; screenshot di confronto solo per le schermate nuove curate; test di prestazioni con i budget del design in CI. ADR-0007 resta la direzione.
- **Lint, formato e tipi**: quelli della ricerca di qualità (`docs/architecture/2026-12-quality-research.md`): `strictTypeChecked` + `stylisticTypeChecked`, regole di dimensione con le soppressioni native di ESLint, oxlint davanti a ESLint, TypeScript 7 per `tsc -b`, knip e jscpd con le loro basi native, Prettier.
- **Velocità della CI**: cinque lavori dietro un solo controllo `gate`; Verify solo quando serve; Vitest senza isolamento per file dove si può. La coda di merge (che chiede di spostare il repository in un'organizzazione GitHub) resta una scelta aperta della proposta di ristrutturazione: con un agente alla volta (proprietario, 2026-12-11) l'attesa pesa meno, quindi qui non si decide.
- **Osservabilità**: resta tutto in casa (ADR-0008, nessun servizio terzo). Si aggiungono: l'ID dell'evento come ID di correlazione in ogni riga di log; un campione dei tempi reali (Web Vitals e tempi di `derive` e rigioco) nei report di diagnostica; log strutturati JSON nelle Functions; uno script `just logs` che un agente usa per leggere diagnostica e log delle Functions in sola lettura, solo conteggi e righe senza dati personali.
- **Rilascio e anteprime**: changesets e `deploy.yml` restano. Le anteprime di ogni PR vanno sui canali di anteprima di Firebase Hosting di un **secondo progetto Firebase di prova** con dati sintetici: un'anteprima nel progetto vero parlerebbe con i dati veri. Il progetto di prova resta sul piano gratuito Spark con Hosting, Auth e Firestore; Storage e Functions chiedono il piano Blaze anche per un progetto nuovo, quindi i loro percorsi si provano sull'emulatore, non nell'anteprima. Il deploy passa da una chiave salvata a Workload Identity Federation (nessuna chiave a lunga durata).

**Alternative scartate (qualità).** Sentry o un altro servizio di errori: dati dei giocatori a una terza parte, contro la decisione del proprietario (ADR-0008). Biome al posto di ESLint: perderebbe quasi tutte le regole che usano i tipi. Anteprime nel progetto vero: leggerebbero e scriverebbero i personaggi veri. Una suite enorme di test di rappresentazione: rallenta la CI e nasconde i segnali (ADR-0007).

### 7. Facilità per gli agenti

- Ogni parte (`packages/engine`, ogni cartella di `src/`, `rules-data/`) ha un README di poche righe: cosa contiene, cosa può importare, dove vanno le cose nuove.
- Limiti: file sotto 400 righe, funzioni sotto 60 righe e complessità 15, già nel controllo a cricchetto; il motore sotto 600 righe per file (design di `rifondazione-dati-regole`, punto 6).
- Diagrammi `archify` in `docs/architecture/` per la mappa dei moduli, il percorso di un evento (dispositivo → Firestore → altri dispositivi) e la pipeline di CI e deploy, aggiornati nella stessa modifica che li cambia; il grafo delle dipendenze generato da dependency-cruiser.
- Specifiche, test e codice restano allineati con i controlli di `cancelli-spec`.

**Alternative scartate (agenti).** Un file `CLAUDE.md` lungo per ogni cartella: si contraddicono e invecchiano; bastano README di poche righe e i controlli delle macchine. Diagrammi disegnati a mano senza controllo: invecchiano; il grafo delle dipendenze si genera.

### 8. Sicurezza e privacy

- Intestazioni HTTP in `firebase.json`: Content-Security-Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`. Oggi ci sono solo quelle di cache.
- App Check applicato a Firestore, Storage e Functions dopo due settimane di metriche con oltre il 99% di richieste verificate.
- Repository pubblico: scansione dei segreti e protezione dei push di GitHub, la scansione del testo privato già esistente su commit, PR e changeset, azioni di GitHub fissate per SHA, nessuna chiave di servizio salvata (decisione 6).
- Privacy: nessun servizio terzo di telemetria; i report di diagnostica tolgono i dati personali (`redact.ts`); esportazione e cancellazione dell'account restano; dati in Europa.

**Alternative scartate (sicurezza).** Un servizio esterno di scansione o di gestione dei segreti a pagamento: la scansione di GitHub è gratuita per i repository pubblici e la scansione del testo privato esiste già. App Check applicato subito: rischia di bloccare giocatori veri prima di aver visto le metriche.

## Ordine di migrazione

L'ordine segue il punto 12 di `rifondazione-dati-regole` («niente lavori laterali»). Ogni passo lascia l'app viva funzionante e va in produzione appena verificato.

1. **Dopo `cancelli-spec`, prima di rifo 2, senza toccare il motore**: correzione del punto 4.6 (dopo la prova del compito 1.2); confini con eslint-plugin-boundaries e dependency-cruiser come base che può solo scendere; intestazioni di sicurezza; deploy senza chiave; progetto di prova e anteprime. Non sono lavori laterali: sono controlli che proteggono ogni passo della ricostruzione e l'app viva, e non toccano codice che la ricostruzione cancella.
2. **Con il primo passo del motore** (rifo 2–4): `packages/engine` nasce come pacchetto vero con lo schema Zod e la fetta verticale; `src/io` raccoglie ogni import di Firebase; i negozi del diario in `src/sync` nascono con la fetta verticale, prima su personaggi di prova.
3. **Con il recinto di scrittura** (rifo 4.5): il diario degli eventi va sul database vero dopo il sì sulla stima (rifo 0.2), un personaggio alla volta con la scala `live-data-migration`.
4. **Con la conversione del catalogo** (rifo 6 in poi): il catalogo esce dal bundle iniziale; il budget scende a ogni tipo convertito; il worker se la misura lo chiede.
5. **Con la nuova interfaccia** (fase stile): React Compiler, token DTCG, schermate solo come viste; poi il passaggio e la cancellazione dell'interfaccia classica, con i tre store che spariscono.

## Risks / Trade-offs

- **L'ordine per ora d'arrivo è nuovo per gli scontri, e `serverAt` è l'ora di ricezione, non di salvataggio** → il fold accetta inserimenti in ritardo e le istantanee aspettano una finestra di assestamento; il compito 1.2 misura sull'emulatore e con una sonda in sola lettura in produzione quanto spesso e di quanto due eventi arrivano fuori ordine, prima che il compito 1.1 corregga il design del motore. Se la prova fallisce, si torna al contatore per gli eventi in linea e si accetta l'ordine locale per quelli fuori linea, con un cambio al design.
- **Un dispositivo rimasto a lungo fuori linea** rimescola esiti già mostrati → il rigioco mostra cosa è cambiato (`overrides-and-undo`); la domanda 1 decide se le azioni condivise si possono fare fuori linea.
- **Un diario lungo costa letture** → istantanee ogni 100 eventi; numeri nella stima unica (rifo 0.2).
- **Più strumenti (boundaries, dependency-cruiser, Comlink, fast-check)** → ognuno sostituisce codice nostro (il test dei livelli, il controllo del confine del motore) o serve a una misura; nessuno si aggiunge senza togliere qualcosa.
- **Il bundle scende solo con la conversione del catalogo** → il limite del controllo scende a ogni passo e non risale.
- **La consegna protetta del pacchetto** cambia il primo avvio dei giocatori dei gruppi (un download dopo l'accesso) → la prova `tests/e2e-pack` esiste già; il momento lo decide il proprietario.
