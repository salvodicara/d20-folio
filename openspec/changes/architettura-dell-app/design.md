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

**Scelta del motore di sincronizzazione: Firestore resta, con un diario di eventi e una funzione che li mette in ordine** (ADR-0013). Gli strumenti di sincronizzazione locale maturi (Zero, ElectricSQL, PowerSync) chiedono Postgres e un servizio sempre acceso: costo, un server da gestire e lo spostamento di ogni personaggio vero fuori da Firestore. I CRDT (Automerge, Yjs, Jazz) uniscono le modifiche senza un ordine del server, che le regole chiedono («il primo lancio arrivato spende lo slot»). Firestore dà già ciò che serve: scritture fuori linea in coda, ascolti in tempo reale, regole di sicurezza, il piano gratuito e i dati veri dove sono. Tabella e fonti: `research/architecture-review.md` §2.1.

**Backend: confronto.** Su richiesta del proprietario abbiamo confrontato, con i limiti gratuiti verificati il 2026-12-17, quattro strade: (A) Firebase con la funzione d'ordine; (B) lo scontro su Cloudflare Durable Objects; (C) tutto su un solo backend gratuito (Cloudflare o Supabase); (D) un server nostro su una macchina gratuita. Scelta: **A**, l'unica in cui i cambi al proprio personaggio funzionano fuori linea senza codice nostro, nessun personaggio vero si sposta e c'è una sola piattaforma; **B** è il piano di riserva se la funzione non regge la misura. Tabella, costi a 1x e 10x e fonti: `research/backend-options.md`.

**Correzione al punto 4.6 di `rifondazione-dati-regole`.** Quel punto assegnava l'ordine con una transazione che incrementa un contatore, ma le transazioni di Firestore **falliscono senza connessione**, mentre `accounts-and-sync` («Partita senza rete») chiede che i cambi fuori linea restino in coda. Una prima revisione di questa modifica ordinava per ora d'arrivo (`serverAt`) con una finestra di assestamento: la revisione indipendente l'ha scartata, perché un evento può diventare visibile dopo un'istantanea che avrebbe dovuto contenerlo, e nessuna misura prova un ritardo massimo. Il punto 4.6 è già riscritto con il protocollo qui sotto (compito 1.1); se la prova del compito 1.2 fallisce, si rivedono insieme questo design e quel punto.

#### 3a. Protocollo del diario

**Flussi e soggetti.** Un _flusso_ è una raccolta di eventi in Firestore: il diario personale di un personaggio, il diario della campagna, il diario di uno scontro. Un _soggetto_ è ciò di cui si calcola lo stato: un personaggio o uno scontro. Ogni evento elenca i suoi soggetti (`subjects`): ogni personaggio che cambia e, se sta nel diario di uno scontro, lo scontro stesso. Chi scrive dove:

| Percorso                                             | Contiene                                                                                           | Chi scrive                |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------- |
| `users/{uid}/characters/{id}`                        | scelte di costruzione, correzioni a mano, versione dello schema (come oggi)                        | il proprietario           |
| `…/characters/{id}/events/{eventId}`                 | eventi del personaggio fuori da uno scontro                                                        | il proprietario           |
| `…/characters/{id}/checkpoints/{seq}`                | istantanee del personaggio (solo cache)                                                            | il proprietario           |
| `campaigns/{id}/encounters/{encId}/events/{eventId}` | tutti gli eventi dei partecipanti mentre lo scontro è aperto, anche quelli sul proprio personaggio | partecipanti e DM         |
| `campaigns/{id}/events/{eventId}`                    | cambi a un personaggio fatti da altri fuori da uno scontro (di solito il DM)                       | DM e membri               |
| `campaigns/{id}/encounters/{encId}`                  | testa dello scontro: aperto o chiuso, partecipanti                                                 | DM o chi guida            |
| `sequence/{subject}`                                 | contatore del soggetto: ultimo numero assegnato                                                    | solo la funzione d'ordine |

Nessuno scrive nel sotto-albero di un altro utente: ADR-0005 diventa vero.

**La funzione d'ordine (sequenziatore).** Una Cloud Function `onDocumentCreated` su ogni raccolta di eventi (europe-west1). I trigger di Firestore arrivano «almeno una volta» e senza ordine garantito, quindi il trigger è solo una sveglia. Il client scrive ogni evento con `ordered: false` (Firestore non sa cercare un campo assente). In una transazione la funzione legge tutti gli eventi del flusso con `ordered == false` e le loro dipendenze (sotto), li ordina con la chiave deterministica, legge i contatori dei loro soggetti e scrive su ogni evento `ordered: true` e `seq.<soggetto>`, un numero senza buchi per ogni soggetto, più i contatori aggiornati. Un evento che ha già il numero si salta: un secondo trigger, una ripetizione o una doppia consegna non cambiano nulla. Una passata programmata ogni minuto (una ricerca su tutti i diari con `ordered == false`) numera ciò che un trigger fallito ha lasciato indietro. Più di 500 eventi in attesa si numerano a blocchi, senza mai spezzare un gruppo. Il client non può scrivere `seq` né `ordered: true` (regole); `onDocumentCreated` non si risveglia per l'aggiornamento.

**Eventi che non si possono numerare non bloccano mai.** Una dipendenza che non esiste (il `prevCommit` di un commit rifiutato e tenuto come intento, o mai scritto) si ignora: la funzione numera l'evento senza aspettarla. Un gruppo incompleto (meno documenti di `commitSize`, per un errore del client) resta in attesa per 5 minuti; poi la passata lo segna `orphan` senza numero, il fold lo ignora, la diagnostica lo conta e il dispositivo autore lo mostra come cambio non salvato. Nessun evento ferma il flusso.

**Ordine deterministico e ordine causale.** Sono due cose diverse:

- _deterministico_: dentro una passata la chiave è `(serverAt, deviceId, deviceCounter, index)`; poi vale `seq`, uguale per tutti. Due gruppi con lo stesso `serverAt` non si mescolano mai: il gruppo è un'unità della chiave.
- _causale_: un evento viene dopo ciò che lo ha causato. Ogni commit porta il percorso del commit precedente dello stesso dispositivo (`prevCommit`) e dell'evento causa (`causeId`); la funzione numera prima loro, se non hanno ancora un numero. Così l'ordine di un dispositivo e le catene causa-effetto restano vere anche quando i trigger arrivano in disordine o in flussi diversi.

Due transazioni che toccano lo stesso soggetto si serializzano sul suo contatore: l'ordine di ogni soggetto è coerente con un unico ordine globale.

**Gruppi di commit e segmenti d'azione.** Un'azione è una catena di passi con pause per un risultato esterno (rifondazione §4.6, «Atomicità»). Ogni segmento tra due pause è **una** scrittura a gruppi (`writeBatch`), con `commitId = deviceId:deviceCounter`, `index` e `commitSize` su ogni evento, e con `actionId`, causa, riserve, richiesta in attesa ed eventi compensativi. La funzione dà a un gruppo numeri contigui per ogni soggetto; verifica di aver visto `commitSize` eventi prima di numerarlo. Un'azione fallita dopo un segmento salvato aggiunge un segmento di compensazione, mai una cancellazione.

**Composizione: un solo algoritmo.** La scheda di un soggetto S si calcola così, sempre:

1. sorgenti di S: per un personaggio, il suo diario personale, il diario della campagna e il diario di ogni scontro i cui partecipanti includono S (aperti e chiusi, letti dalla testa degli scontri); per uno scontro, il suo diario;
2. da ogni sorgente, gli eventi con `subjects` che contiene S e `seq.S` maggiore del cursore;
3. si uniscono per `seq.S` (un solo cursore per soggetto, perché il numero è del soggetto, non della sorgente);
4. completezza: gli eventi da 1 (o dall'istantanea) fino al contatore `sequence/S` senza buchi; un buco vuol dire che un ascolto è in ritardo, e la scheda aspetta quel numero o lo rilegge;
5. dopo il prefisso numerato, gli eventi senza numero, in chiave deterministica, segnati come provvisori; poi gli eventi del dispositivo ancora in coda.

Durante uno scontro aperto, ogni evento che tocca un partecipante, anche sul proprio personaggio, va solo nel diario dello scontro (rifondazione §4.6). Un dispositivo fuori linea che non sa dello scontro aperto scrive nel diario personale: il suo evento riceve comunque il suo `seq.S` all'arrivo, dopo quelli già numerati. I cambi al proprio personaggio scritti fuori linea nel diario di uno scontro poi chiuso sono accettati dalle regole per il partecipante e si ordinano dopo la chiusura: nulla si perde. Cambio di campagna: il personaggio porta con sé i suoi numeri; il diario della vecchia campagna resta leggibile al proprietario del personaggio per gli eventi che lo riguardano (le regole lo permettono con `subjectOwners`, che deve essere un sottoinsieme dei membri al momento della scrittura). Ricostruzione da zero: si leggono tutte le sorgenti del passo 1 dall'inizio.

**Istantanee: solo cache.** Si scrivono ogni 100 numeri di un soggetto. Un'istantanea al numero N è lo stato del soggetto dopo gli eventi 1..N; è definitiva, perché ogni evento nuovo riceve un numero sopra N. Porta nella chiave la revisione del motore e gli ingressi del punto 4.7; se non coincidono, si ricalcola dagli eventi. Le istantanee del personaggio stanno in Firestore (le scrive solo il proprietario, ID del documento uguale a N, solo creazione: due dispositivi che scrivono la stessa istantanea producono lo stesso contenuto e il secondo è rifiutato senza danno) e in IndexedDB; quelle di uno scontro solo in IndexedDB, perché un membro non deve poter avvelenare lo stato degli altri. Si tengono anche le istantanee vecchie: annullare un evento k ≤ N riparte dall'ultima istantanea prima di k, o da zero.

**Eventi provvisori.** Un evento si mostra subito sul dispositivo che lo scrive e, appena salvato, sugli altri, prima del suo numero. Se la funzione è ferma (guasto, o il blocco della spesa `onBudgetAlert`), gli eventi restano provvisori e la scheda lo dice («Ordine in attesa del server»); nulla si perde, e la passata programmata li numera al ritorno. Quando il numero cambia un esito già mostrato, tutti vedono cosa è cambiato (`overrides-and-undo`).

**Stati locali e recupero.** Il dispositivo tiene in IndexedDB una propria coda d'intenti, oltre alla coda di Firestore, con tre stati per ogni commit: _in coda_, _confermato_, _rifiutato_; si riconcilia per ID dell'evento con ciò che arriva dal server.

- Commit riuscito ma conferma persa: il dispositivo non lo ripresenta; rilegge gli ID dei suoi eventi; se ci sono, il commit è confermato.
- Un gruppo che contiene un evento già salvato (il SDK lo ripresenta come aggiornamento, rifiutato dalle regole): il dispositivo rilegge gli ID, segna confermati quelli presenti e riscrive gli altri in un nuovo gruppo, con gli stessi ID.
- Un gruppo rifiutato per un altro motivo (permessi revocati, campagna lasciata): resta come intento dell'utente, _rifiutato_, e la scheda lo mostra («3 cambi non salvati») con «Riprova» e «Scarta»; mai cancellato in silenzio.
- Riavvio: la coda d'intenti sopravvive; al ritorno si riconcilia come sopra.

**Azioni condivise senza rete** (proprietario, domanda 1: A). Un'azione che tocca un altro personaggio o lo scontro (colpire un compagno, passare il turno) chiede la rete: senza, il pulsante dice «Serve la connessione per lo scontro condiviso» e non scrive nulla. I cambi al proprio personaggio restano in coda anche durante uno scontro. Un'azione condivisa già partita in linea e caduta nella coda per una disconnessione arriva al ritorno, come evento provvisorio finché non ha il numero. Un evento per un bersaglio disconnesso entra subito nel diario condiviso e si applica alla sua scheda quando si sincronizza (rifondazione §4.6).

**Annullare.** L'annullamento è un evento nello stesso diario; le regole rifiutano l'annullamento di un evento scritto da un altro, tranne che dal DM (una lettura dell'evento annullato per l'autore), come chiede `session-log`.

**Pacchetto privato e rigioco.** Un evento condiviso separa tre cose:

- _riferimento privato_: un'impronta opaca dell'ID con un sale che arriva solo dentro il pacchetto; chi ha il pacchetto lo risolve;
- _presentazione autorizzata_: la descrizione generica e il nome del libro di `content-licensing`, l'unico testo nel diario;
- _risultati meccanici_: tutto ciò che serve per rigiocare senza il pacchetto (danni e tipo, PF, risorse spese, condizioni SRD, durate, parametri numerici degli effetti che continuano).

Il fold di un evento condiviso non legge mai il catalogo per un record privato: due client, uno senza pacchetto, arrivano allo stesso stato. Mai testo privato o ID in chiaro in un diario condiviso o in un'istantanea.

**Regole di Firestore.** Ogni raccolta nuova (`events`, `encounters` nella campagna) si **esclude dal permesso generico** `campaigns/{campId}/{subcol}/{docId}` prima di attivarla: in Firebase i permessi che corrispondono si sommano, quindi una regola «solo creazione» non basta se il permesso generico concede scrittura. Poi: solo creazione; ID dell'evento uguale all'ID del documento; `by == request.auth.uid`; `serverAt == request.time`; `ordered == false` e nessun `seq`; forma dagli schemi Zod; aggiornamento e cancellazione negati a tutti i client; `sequence/` solo lettura.

#### 3b. Carico, letture e costo

Garanzia funzionale e obiettivo economico sono separati: la completezza (passo 4 della composizione) non dipende dal numero di letture; il budget è un obiettivo di costo, controllato da un test.

**Carico rappresentativo** (`research/backend-options.md`): 6 giocatori più il DM (7 dispositivi), sessione di 4 ore, uno scontro di 3 ore; circa 750 eventi nello scontro e 150 fuori: 900 eventi a sessione; 2 gruppi, circa 8 sessioni al mese.

**Stima per sessione, solo diario** (da sostituire con la misura del compito 4.8; dettaglio in `research/backend-options.md`):

- ascolti: 7 dispositivi × circa 1.660 letture (ogni evento dello scontro due volte, alla creazione e quando arriva `seq`: 1.500; diari personale e della campagna: circa 40; apertura: istantanea, fino a 99 eventi, contatori, teste degli scontri e una ricerca per ogni scontro chiuso: circa 120) = circa 11.600;
- regole: due letture per scrittura (documento dell'utente e della campagna), circa 1.800;
- funzione d'ordine: circa 4 letture per evento, circa 3.600;
- totale: circa **17.000 letture** e **3.600 scritture** a sessione; la passata programmata aggiunge circa 1.440 letture al giorno.

Giorno di punta con due sessioni: circa 35.500 letture su 50.000 gratuite e 7.200 scritture su 20.000. La quota giornaliera è condivisa con l'app di oggi: il coordinatore legge il consumo attuale (solo conteggi) prima del sì sulla stima (rifo 0.2). Funzioni: circa 7.200 chiamate al mese più 43.000 passate programmate, su 2 milioni gratuite.

**Budget controllato:** al massimo 2.000 letture per dispositivo e 20.000 per sessione al carico rappresentativo, regole e funzione comprese, misurate sull'emulatore con un test che conta i documenti ricevuti dagli ascolti, le letture delle regole e quelle della funzione; il test fallisce oltre il budget.

**Migrazione.** Nessun big bang. I dati vecchi restano leggibili; un personaggio passa al diario con la scala `live-data-migration` (copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica), dopo il recinto di scrittura del compito 4.5 di `rifondazione-dati-regole`. Il primo evento del diario è un'istantanea del personaggio di oggi.

**Alternative scartate.** L'ordine per ora d'arrivo con finestra di assestamento (prima revisione): nessuna prova di completezza. Il contatore in transazione sul client: non funziona fuori linea. Contatore sul client in linea e funzione solo per la coda: due percorsi d'ordine. Una funzione chiamata che scrive l'evento: niente coda fuori linea. Ora d'arrivo più contatori per dispositivo: scopre i buchi ma non rende definitiva un'istantanea. Lo scontro su Durable Objects, un backend unico gratuito, un server nostro: `research/backend-options.md`. Un documento unico per scontro scritto intero: è il problema di oggi.

**Alternative scartate (server).** Una Cloud Function chiamata per ogni azione di gioco che controlla le regole sul server: due motori in due posti che divergono, costo e latenza a ogni tocco, niente gioco senza rete (ADR-0002, ADR-0005); la funzione d'ordine non conosce le regole di gioco, assegna solo numeri. Controllare la legalità di gioco nelle regole di Firestore: è la causa dei blocchi del 2026-08-31 (ADR-0005). Ruoli e blocchi solo nei claim: un token emesso prima della revoca resterebbe valido fino a un'ora.

### 4. Server, permessi e licenze

**Decisioni.**

- **Cloud Functions restano piccole e senza gioco** (ADR-0004). Si aggiungono solo ciò che il client non può fare in sicurezza: la funzione d'ordine (assegna numeri, non conosce le regole di gioco, decisione 3) e la revoca dell'accesso al pacchetto.
- **Permessi in tre livelli**: identità (Auth); ruoli globali; appartenenza alla campagna (`members`, `dmUid`) letta dal documento della campagna. Le regole controllano chi, dove e la forma; mai la legalità di gioco (ADR-0005). Il file delle regole scende da 1.592 righe man mano che i diari sostituiscono i documenti scritti a campi.
- **Revoca: latenza massima di una richiesta.** Un permesso tolto vale dalla richiesta successiva al server (ogni scrittura, ogni lettura e ogni nuovo ascolto; un ascolto già aperto lo chiude l'app quando riceve il blocco, e il compito 6.1 prova sull'emulatore se il server lo chiude da sé), anche con un token emesso prima della revoca e senza un nuovo accesso. Un token di Firebase resta valido fino a un'ora anche dopo la revoca dei token di aggiornamento, quindi i permessi concessi stanno nei claim (economici da leggere), ma i divieti si leggono da un documento autorevole: `blocked` e `admin` restano nel documento dell'utente, letto dalle regole come oggi (nessuna lettura in più); la revoca del pacchetto scrive `packRevokedAt` nello stesso documento (campo che solo un amministratore scrive), e le regole di Storage lo leggono con `firestore.get()` a ogni download del pacchetto. Il client, a ogni avvio in linea, forza il rinnovo del token e rilegge il documento dell'utente: se l'accesso manca, cancella la copia del pacchetto. Client, regole e cache cambiano insieme (compiti 6.1–6.2). Limite dichiarato: il pacchetto si scarica con il token dell'account (le regole valgono), ma le immagini del pacchetto si servono con token di download, che le regole non controllano; chi le ha già può riaprirle finché la versione successiva del pacchetto non cambia quei token.
- **Le forme dei documenti nascono dagli schemi Zod** del motore: lo stesso schema valida l'evento sul client e genera i test delle regole che ne controllano la forma (le regole di Firestore non possono importare Zod; i test provano che concordano).
- **Pacchetto privato** (ADR-0016; proprietario, domanda 2): la consegna protetta diventa l'unico modo di rilascio **prima della prossima campagna**, senza attriti. Il pacchetto si scarica da solo subito dopo l'accesso e resta sul dispositivo per giocare senza rete; prima di dire «nessun accesso» il client forza il rinnovo del token, perché un claim appena concesso non è nel token vecchio. Prima del passaggio il coordinatore elenca gli account dei gruppi (`pack-access.ts list`, sola lettura, credenziali di produzione) e concede il claim a chi manca con la scala `live-data-migration` (sì del proprietario sull'applicazione). Un rilascio porta sia il pacchetto nel bundle sia quello protetto; il bundle perde il pacchetto solo quando la diagnostica conta ogni account attivo dei gruppi con la copia protetta in cache. Un account senza accesso vede un messaggio chiaro e «Richiedi accesso»: la richiesta arriva al proprietario, che concede con lo stesso script. Nessun build pubblico contiene testo privato.
- **Homebrew**: ogni revisione è un documento immutabile dell'autore; condividerla in un tavolo pubblica nella campagna un riferimento alla revisione. I dettagli li decide la modifica della capacità `homebrew`.

### 5. Dove gira il motore

**Decisione** (ADR-0015, coerente con ADR-0010): il motore gira sul client. Il nucleo è puro, **sincrono** e serializzabile: `derive(…)` e `replay(…)` sono funzioni normali, con ingressi e uscite che sopravvivono a `structuredClone`. L'unico punto asincrono è l'adattatore del rigioco e del worker, e nasce solo quando la misura lo chiede.

- `derive` gira nel thread principale, memorizzato: il budget è 16 ms a cache calda.
- Il rigioco del diario, la validazione del pacchetto privato e la prima indicizzazione del catalogo **passano in un Web Worker** (con Comlink) appena il test di prestazioni misura un compito sopra i 50 ms sul profilo di telefono del design (CPU rallentata di 4 volte). Oltre 50 ms un compito peggiora la risposta ai tocchi (INP). Il budget del rigioco (500 ms per 2.000 eventi) è un massimo, non la durata attesa: decide la misura, non questa modifica.
- Cache: catalogo indicizzato una volta per hash; istantanee del fold ogni 100 numeri, in IndexedDB e, per i personaggi, in Firestore (decisione 3a); `derive` memorizzato con la chiave del punto 4.7.

**Alternative scartate.** Un motore sul server: costo e un viaggio in rete per ogni numero; il proprietario ha scelto il client (ADR-0010). Un'interfaccia asincrona da subito (prima revisione): ogni lettura della scheda diventa asincrona prima che una misura lo chieda. Un worker per tutto da subito: ogni lettura della scheda diventerebbe asincrona e più lenta del calcolo stesso.

### 6. Qualità

- **Piramide dei test**: molti test unitari del motore; esempi d'oro dal testo SRD; test di proprietà (fast-check) per il fold (lo stesso diario dà la stessa scheda in qualunque ordine di consegna, l'annullamento più il rigioco è uguale a non aver mai fatto l'azione); test di contratto (schemi Zod di eventi e documenti, regole di Firestore sull'emulatore); circa 20 percorsi Playwright end-to-end; screenshot di confronto solo per le schermate nuove curate; test di prestazioni con i budget del design in CI. ADR-0007 resta la direzione.
- **Lint, formato e tipi**: quelli della ricerca di qualità (`docs/architecture/2026-12-quality-research.md`): `strictTypeChecked` + `stylisticTypeChecked`, regole di dimensione con le soppressioni native di ESLint, oxlint davanti a ESLint, TypeScript 7 per `tsc -b`, knip e jscpd con le loro basi native, Prettier.
- **Velocità della CI**: cinque lavori dietro un solo controllo `gate`; Verify solo quando serve; Vitest senza isolamento per file dove si può. La coda di merge (che chiede di spostare il repository in un'organizzazione GitHub) resta una scelta aperta della proposta di ristrutturazione: con un agente alla volta (proprietario, 2026-12-11) l'attesa pesa meno, quindi qui non si decide.
- **Osservabilità**: resta tutto in casa (ADR-0008, nessun servizio terzo). Si aggiungono: l'ID dell'evento come ID di correlazione in ogni riga di log; un campione dei tempi reali (Web Vitals e tempi di `derive` e rigioco) nei report di diagnostica; log strutturati JSON nelle Functions; uno script `just logs` che un agente usa per leggere diagnostica e log delle Functions in sola lettura, solo conteggi e righe senza dati personali.
- **Rilascio e anteprime**: changesets e `deploy.yml` restano. Le anteprime di ogni PR vanno sui canali di anteprima di Firebase Hosting di un **secondo progetto Firebase di prova** con dati sintetici: un'anteprima nel progetto vero parlerebbe con i dati veri. Il progetto di prova resta sul piano gratuito Spark con Hosting, Auth e Firestore; Storage e Functions chiedono il piano Blaze anche per un progetto nuovo, quindi i loro percorsi si provano sull'emulatore, non nell'anteprima. Senza Functions, nelle anteprime la funzione d'ordine non gira: gli eventi restano «provvisori». Il diario si prova sull'emulatore con l'emulatore delle Functions; portare il progetto di prova su Blaze sarebbe una scelta di costo del proprietario. Il deploy passa da una chiave salvata a Workload Identity Federation (nessuna chiave a lunga durata).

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

1. **Dopo `cancelli-spec`, prima di rifo 2, senza toccare il motore**: requisiti di comportamento in `capacita-del-prodotto` (compito 1.5); prova della funzione d'ordine (compito 1.2), che conferma il punto 4.6 già riscritto; esclusione delle raccolte nuove dal permesso generico delle regole; confini con eslint-plugin-boundaries e dependency-cruiser come base che può solo scendere; intestazioni di sicurezza; deploy senza chiave; progetto di prova e anteprime. Non sono lavori laterali: sono controlli che proteggono ogni passo della ricostruzione e l'app viva, e non toccano codice che la ricostruzione cancella.
2. **Con il primo passo del motore** (rifo 2–4): `packages/engine` nasce come pacchetto vero con lo schema Zod e la fetta verticale; `src/io` raccoglie ogni import di Firebase; i negozi del diario in `src/sync` nascono con la fetta verticale, prima su personaggi di prova.
3. **Con il recinto di scrittura** (rifo 4.5): il diario degli eventi e la funzione d'ordine vanno sul database vero dopo il sì sulla stima (rifo 0.2), un personaggio alla volta con la scala `live-data-migration`.

In parallelo, **prima della prossima campagna**: la consegna protetta del pacchetto come unico modo (compiti 6.3–6.7), con le concessioni ai gruppi prima del passaggio. 4. **Con la conversione del catalogo** (rifo 6 in poi): il catalogo esce dal bundle iniziale; il budget scende a ogni tipo convertito; il worker se la misura lo chiede. 5. **Con la nuova interfaccia** (fase stile): React Compiler, token DTCG, schermate solo come viste; poi il passaggio e la cancellazione dell'interfaccia classica, con i tre store che spariscono.

## Risks / Trade-offs

- **La funzione d'ordine è un pezzo nuovo sul percorso di gioco** → l'evento si vede subito, solo l'ordine definitivo la aspetta; il compito 1.2 la prova sull'emulatore (ripetizioni, trigger in disordine, gruppi, buchi, contesa sul contatore dello scontro) e misura la latenza (obiettivo: sotto 1 s a caldo). Se non regge, il piano di riserva è lo scontro su Durable Objects (`research/backend-options.md`), con un cambio a questo design.
- **Avvio a freddo della funzione** → l'evento resta «provvisorio» qualche secondo; un'istanza sempre accesa costa e la decide il proprietario solo se la misura la chiede (`research/owner-questions.md`, 3).
- **Funzione ferma** (guasto o blocco della spesa) → gli eventi restano provvisori e la scheda lo dice; la passata programmata li numera al ritorno; nulla si perde.
- **Un dispositivo rimasto a lungo fuori linea** rimescola esiti già mostrati del proprio personaggio → il rigioco mostra cosa è cambiato (`overrides-and-undo`); le azioni condivise senza rete aspettano (domanda 1: A).
- **Costo in letture**: ogni evento arriva due volte a ogni dispositivo (creazione e numero) → il budget della decisione 3b, misurato e controllato da un test; numeri nella stima unica (rifo 0.2).
- **Più strumenti (boundaries, dependency-cruiser, Comlink, fast-check)** → ognuno sostituisce codice nostro (il test dei livelli, il controllo del confine del motore) o serve a una misura; nessuno si aggiunge senza togliere qualcosa.
- **Il bundle scende solo con la conversione del catalogo** → il limite del controllo scende a ogni passo e non risale.
- **La consegna protetta del pacchetto** cambia il primo avvio dei giocatori dei gruppi (un download automatico dopo l'accesso) → concessioni prima del passaggio, rinnovo forzato del token, doppio rilascio finché ogni account ha la copia; la prova `tests/e2e-pack` esiste già.
