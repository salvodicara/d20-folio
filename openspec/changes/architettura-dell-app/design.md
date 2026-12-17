# Design

## Context

Questa modifica rivede tutta l'architettura dell'app e fissa l'obiettivo. Le prove (numeri di oggi e fonti) sono in `research/architecture-review.md`. Le domande al proprietario sono in `research/owner-questions.md`.

Il modello dei dati delle regole e il contratto del motore sono già decisi in `rifondazione-dati-regole` (design, punti 1–14): questa modifica non li cambia. Il protocollo del diario degli eventi (punto 4.6) è nella modifica `diario-condiviso`. Il resto riguarda ciò che sta intorno al motore: il repository, l'interfaccia, i dati salvati, il server, la qualità e la sicurezza.

Termini usati qui:

- **diario degli eventi**: l'elenco ordinato, salvato nel database, di tutto ciò che è successo a un personaggio o in uno scontro (il «diario delle azioni» di `rifondazione-dati-regole`; protocollo in `diario-condiviso`);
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
    journal["journal: fold, riduttore dello scontro, rigioco, istantanee"]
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
  1. _stato condiviso_ (personaggi, campagne, diari): negozi del diario in `src/sync/`, uno per diario di soggetto (`diario-condiviso`), letti con `useSyncExternalStore`. Un negozio tiene le righe accettate dal server e i commit ancora in coda sul dispositivo;
  2. _stato derivato dal motore_ (la scheda, le azioni, le spiegazioni): selettori puri `derive(…)` memorizzati con la chiave del punto 4.7 di `rifondazione-dati-regole`; non si copia mai in uno store;
  3. _stato dell'interfaccia_ (pannello aperto, filtro scelto): stato React locale, o un piccolo store Zustand quando più schermate lo condividono.
     `characterStore`, `combatStore` e `undoStore` spariscono: il diario sostituisce le loro azioni, l'annullamento è un evento.
- **React Compiler 1.0** acceso per `src/ui` e `src/domains` (le schermate nuove), con le regole del compilatore di `eslint-plugin-react-hooks` 7 come errori. Toglie la memorizzazione a mano e le sue dimenticanze.
- **Moduli (form)**: nessuna libreria per ora. I moduli dell'homebrew e della creazione usano le azioni dei form di React 19 e gli schemi Zod del motore per validare: lo stesso schema che valida un record homebrew valida il modulo. Si rivaluta TanStack Form solo se un modulo diventa dinamico per davvero.
- **Stile e sistema di design**: Tailwind 4 + Radix + CVA restano (lo schema di shadcn/ui). I token vivono in un file nel formato del W3C Design Tokens Community Group (DTCG) e generano il blocco `@theme` di Tailwind; i valori li decide la fase stile. Ogni primitiva di `src/ui` ha la sua pagina di esempio e un test di accessibilità.
- **Bundle e caricamento**: oggi la prima schermata scarica **743 KB gzip**; React (105), il CSS (79) e il file d'ingresso (49) da soli fanno già 233 KB. Il limite è quindi un cricchetto, non un numero scelto ora: il catalogo non entra mai nel bundle iniziale (il build produce JSON per tipo con hash, caricati per ID e messi in cache dal service worker) e Firebase si carica dopo il primo disegno della scheda salvata in locale. Tolti catalogo SRD (265 KB) e Firebase (138 KB), il primo obiettivo è **sotto 400 KB**; il numero finale si fissa quando esiste il pacchetto del motore (budget suo: 150 KB) e la fase stile ha rifatto il CSS. Il controllo del budget già in CI abbassa i suoi limiti a ogni passo e non li alza più.
- **PWA e fuori linea**: `vite-plugin-pwa` (Workbox) resta. Precache solo della cornice dell'app; i JSON del catalogo con cache a revisione (hash nel nome). La cache persistente di Firestore resta per i documenti; i cambi fuori linea al proprio personaggio aspettano nella coda d'invio del diario (`diario-condiviso`).
- **Accessibilità**: WCAG 2.2 AA; `jsx-a11y` in modalità stretta; axe nei test Playwright di ogni schermata nuova; obiettivi di tocco di almeno 44 px sul telefono.
- **Interfaccia classica**: non si riscrive. Riceve solo correzioni e si cancella dopo il passaggio, come già deciso.

**Alternative scartate.** TanStack Query per i dati del server: è fatto per richieste e risposte, non per ascolti in tempo reale di Firestore con scritture fuori linea; aggiungerebbe una seconda cache sopra quella di Firestore. Redux Toolkit: più cerimonia di Zustand senza un vantaggio qui. Un altro framework (Solid, Svelte, Next.js): riscrittura completa, nessun guadagno per un'app che non ha bisogno di rendering sul server. Una libreria di form generica oggi: i moduli semplici dell'homebrew non la giustificano.

### 3. Dati salvati e sincronizzazione

**Oggi.** Il personaggio ha un genitore con revisione a confronto e scambio; `combat/state` è scritto intero (vince l'ultimo); i colpi su un altro giocatore passano da transazioni (solo in linea); lo scontro è un campo del documento della campagna, con tre percorsi in cui vince l'ultimo che scrive. Il diario del gioco esiste solo «in ombra».

**Scelta del motore di sincronizzazione: Firestore resta, con un diario di eventi per soggetto** (ADR-0013). Gli strumenti di sincronizzazione locale maturi (Zero, ElectricSQL, PowerSync) chiedono Postgres e un servizio sempre acceso: costo, un server da gestire e lo spostamento di ogni personaggio vero fuori da Firestore. I CRDT (Automerge, Yjs, Jazz) uniscono le modifiche senza un ordine del server, che le regole chiedono («il primo lancio accettato spende lo slot»). Firestore dà già ciò che serve: transazioni, ascolti in tempo reale, regole di sicurezza, il piano gratuito e i dati veri dove sono. Tabella e fonti: `research/architecture-review.md` §2.1.

**Backend: confronto.** Su richiesta del proprietario abbiamo confrontato, con i limiti gratuiti verificati il 2026-12-17, Firebase senza e con una funzione d'ordine, lo scontro su Cloudflare Durable Objects, un solo backend gratuito e un server nostro. Scelta: **Firebase senza funzione d'ordine** (A0): una sola piattaforma, nessun personaggio vero si sposta, nessun codice privilegiato sul percorso normale del gioco (una funzione chiamata solo per le azioni ad area oltre il limite delle regole), tutto provabile sull'emulatore. **B** (lo scontro su Durable Objects) resta il piano di riserva se la transazione non regge la misura della latenza. Tabella, costi e fonti: `research/backend-options.md`.

**Il protocollo del diario è nella modifica `diario-condiviso`** (design e prototipo che fa da cancello). In breve: un solo diario per personaggio e per scontro; ogni commit è una transazione di Firestore che dà il numero successivo a ogni soggetto toccato, controllato dalle regole; i cambi al proprio personaggio fatti senza rete aspettano in una coda d'invio sul dispositivo e passano dalla stessa transazione al ritorno; le azioni condivise chiedono la rete (proprietario, domanda 1: A) e, se la conferma si perde, restano «in verifica» finché il documento d'esito del commit, letto dal server, non dice accettato o annullato (accettazione e annullamento competono sullo stesso documento, mai il tempo da solo); ogni regola che autorizza passa dal documento della campagna, quindi togliere un giocatore vale subito; un commit oltre il limite delle regole (per esempio un'azione su 3–8 personaggi più lo scontro) fa la stessa transazione in una funzione chiamata; annullare scrive una riga d'annullamento immutabile e ogni dispositivo rigioca senza la riga annullata, con un riduttore puro dello scontro sugli ingressi risolti (le riduzioni già registrate dopo non si ricalcolano: la riga si segna «da rivedere» e si sistema con «Correggi»); istantanee solo come cache sul dispositivo. Quella modifica riporta anche il punto 4.6 di `rifondazione-dati-regole` alla transazione che incrementa un contatore, già approvata.

**Pacchetto privato e rigioco.** Un evento condiviso separa tre cose:

- _riferimento privato_: un'impronta opaca dell'ID con un sale che arriva solo dentro il pacchetto; chi ha il pacchetto lo risolve;
- _presentazione autorizzata_: la descrizione generica e il nome del libro di `content-licensing`, l'unico testo nel diario;
- _risultati meccanici_, cioè gli **ingressi risolti** di `diario-condiviso` (dadi e riduzioni del bersaglio già applicati, prima dei limiti): tutto ciò che serve per rigiocare senza il pacchetto (danni e tipo, PF, risorse spese, condizioni SRD, durate, parametri numerici degli effetti che continuano).

Il fold di un evento condiviso non legge mai il catalogo per un record privato: due client, uno senza pacchetto, arrivano allo stesso stato. Mai testo privato o ID in chiaro in un diario condiviso o in un'istantanea (prova: `diario-condiviso` 2.8).

**Regole di Firestore.** Ogni raccolta nuova sotto una campagna si **esclude dal permesso generico** `campaigns/{campId}/{subcol}/{docId}` prima di attivarla: in Firebase i permessi che corrispondono si sommano, quindi una regola «solo creazione» non basta se il permesso generico concede scrittura. I diari stanno nella raccolta di primo livello `journals`, fuori da quel permesso (`diario-condiviso`).

**Alternative scartate (server).** Una Cloud Function chiamata per ogni azione di gioco che controlla le regole sul server: due motori in due posti che divergono, costo e latenza a ogni tocco, niente gioco senza rete (ADR-0002, ADR-0005). Una funzione d'ordine che numera gli eventi dopo l'arrivo: codice privilegiato sul percorso del gioco, avvio a freddo, sei punti gravi aperti (`diario-condiviso`, design punto 1). Controllare la legalità di gioco nelle regole di Firestore: è la causa dei blocchi del 2026-08-31 (ADR-0005). Ruoli e blocchi solo nei claim: un token emesso prima della revoca resterebbe valido fino a un'ora.

### 4. Server, permessi e licenze

**Decisioni.**

- **Cloud Functions restano piccole e senza gioco** (ADR-0004). Si aggiunge solo ciò che il client non può fare in sicurezza: la revoca dell'accesso al pacchetto, e per il diario una sola funzione chiamata per i commit oltre il limite delle regole, che controlla le autorizzazioni e scrive le stesse righe senza calcolare regole di gioco (`diario-condiviso`, punto 3b).
- **Permessi in tre livelli**: identità (Auth); ruoli globali; appartenenza alla campagna (`members`, `dmUid`) letta dal documento della campagna. Le regole controllano chi, dove e la forma; mai la legalità di gioco (ADR-0005). Il file delle regole scende da 1.592 righe man mano che i diari sostituiscono i documenti scritti a campi.
- **Revoca: latenza massima di una richiesta.** Un permesso tolto vale dalla richiesta successiva al server (ogni scrittura, ogni lettura e ogni nuovo ascolto; un ascolto già aperto lo chiude l'app quando riceve il blocco, e il compito 6.1 prova sull'emulatore se il server lo chiude da sé), anche con un token emesso prima della revoca e senza un nuovo accesso. Un token di Firebase resta valido fino a un'ora anche dopo la revoca dei token di aggiornamento, quindi i permessi concessi stanno nei claim (economici da leggere), ma i divieti si leggono da un documento autorevole: `blocked` e `admin` restano nel documento dell'utente, letto dalle regole come oggi (nessuna lettura in più); la revoca del pacchetto scrive `packRevokedAt` nello stesso documento (campo che solo un amministratore scrive), e le regole di Storage lo leggono con `firestore.get()` a ogni download del pacchetto. Il client, a ogni avvio in linea, forza il rinnovo del token e rilegge il documento dell'utente: se l'accesso manca, cancella la copia del pacchetto. Client, regole e cache cambiano insieme (compiti 6.1–6.2). Limite dichiarato: il pacchetto si scarica con il token dell'account (le regole valgono), ma le immagini del pacchetto si servono con token di download, che le regole non controllano; chi le ha già può riaprirle finché la versione successiva del pacchetto non cambia quei token.
- **Le forme dei documenti nascono dagli schemi Zod** del motore: lo stesso schema valida l'evento sul client e genera i test delle regole che ne controllano la forma (le regole di Firestore non possono importare Zod; i test provano che concordano).
- **Pacchetto privato** (ADR-0016; proprietario, domanda 2): la consegna protetta diventa l'unico modo di rilascio **prima della prossima campagna**, senza attriti. Il pacchetto si scarica da solo subito dopo l'accesso e resta sul dispositivo per giocare senza rete; prima di dire «nessun accesso» il client forza il rinnovo del token, perché un claim appena concesso non è nel token vecchio. Prima del passaggio il coordinatore elenca gli account dei gruppi (`pack-access.ts list`, sola lettura, credenziali di produzione) e concede il claim a chi manca con la scala `live-data-migration` (sì del proprietario sull'applicazione). Un rilascio porta sia il pacchetto nel bundle sia quello protetto; il bundle perde il pacchetto solo quando la diagnostica conta ogni account attivo dei gruppi con la copia protetta in cache. Un account senza accesso vede un messaggio chiaro e «Richiedi accesso»: la richiesta arriva al proprietario, che concede con lo stesso script. Nessun build pubblico contiene testo privato.
- **Homebrew**: ogni revisione è un documento immutabile dell'autore; condividerla in un tavolo pubblica nella campagna un riferimento alla revisione. I dettagli li decide la modifica della capacità `homebrew`.

### 5. Dove gira il motore

**Decisione** (ADR-0015, coerente con ADR-0010): il motore gira sul client. Il nucleo è puro, **sincrono** e serializzabile: `derive(…)` e `replay(…)` sono funzioni normali, con ingressi e uscite che sopravvivono a `structuredClone`. L'unico punto asincrono è l'adattatore del rigioco e del worker, e nasce solo quando la misura lo chiede.

- `derive` gira nel thread principale, memorizzato: il budget è 16 ms a cache calda.
- Il rigioco del diario, la validazione del pacchetto privato e la prima indicizzazione del catalogo **passano in un Web Worker** (con Comlink) appena il test di prestazioni misura un compito sopra i 50 ms sul profilo di telefono del design (CPU rallentata di 4 volte). Oltre 50 ms un compito peggiora la risposta ai tocchi (INP). Il budget del rigioco (500 ms per 2.000 eventi) è un massimo, non la durata attesa: decide la misura, non questa modifica.
- Cache: catalogo indicizzato una volta per hash; istantanee del fold in IndexedDB (`diario-condiviso`); `derive` memorizzato con la chiave del punto 4.7.

**Alternative scartate.** Un motore sul server: costo e un viaggio in rete per ogni numero; il proprietario ha scelto il client (ADR-0010). Un'interfaccia asincrona da subito (prima revisione): ogni lettura della scheda diventa asincrona prima che una misura lo chieda. Un worker per tutto da subito: ogni lettura della scheda diventerebbe asincrona e più lenta del calcolo stesso.

### 6. Qualità

- **Piramide dei test**: molti test unitari del motore; esempi d'oro dal testo SRD; test di proprietà (fast-check) per il fold (lo stesso diario dà la stessa scheda in qualunque ordine di consegna, l'annullamento più il rigioco è uguale a non aver mai fatto l'azione, tranne le righe segnate «da rivedere» di `diario-condiviso`); test di contratto (schemi Zod di eventi e documenti, regole di Firestore sull'emulatore); circa 20 percorsi Playwright end-to-end; screenshot di confronto solo per le schermate nuove curate; test di prestazioni con i budget del design in CI. ADR-0007 resta la direzione.
- **Lint, formato e tipi**: quelli della ricerca di qualità (`docs/architecture/2026-12-quality-research.md`): `strictTypeChecked` + `stylisticTypeChecked`, regole di dimensione con le soppressioni native di ESLint, oxlint davanti a ESLint, TypeScript 7 per `tsc -b`, knip e jscpd con le loro basi native, Prettier.
- **Velocità della CI**: cinque lavori dietro un solo controllo `gate`; Verify solo quando serve; Vitest senza isolamento per file dove si può. La coda di merge (che chiede di spostare il repository in un'organizzazione GitHub) resta una scelta aperta della proposta di ristrutturazione: con un agente alla volta (proprietario, 2026-12-11) l'attesa pesa meno, quindi qui non si decide.
- **Osservabilità**: resta tutto in casa (ADR-0008, nessun servizio terzo). Si aggiungono: l'ID dell'evento come ID di correlazione in ogni riga di log; un campione dei tempi reali (Web Vitals e tempi di `derive` e rigioco) nei report di diagnostica; log strutturati JSON nelle Functions; uno script `just logs` che un agente usa per leggere diagnostica e log delle Functions in sola lettura, solo conteggi e righe senza dati personali.
- **Rilascio e anteprime**: changesets e `deploy.yml` restano. Le anteprime di ogni PR vanno sui canali di anteprima di Firebase Hosting di un **secondo progetto Firebase di prova** con dati sintetici: un'anteprima nel progetto vero parlerebbe con i dati veri. Il progetto di prova resta sul piano gratuito Spark con Hosting, Auth e Firestore; Storage e Functions chiedono il piano Blaze anche per un progetto nuovo, quindi i loro percorsi si provano sull'emulatore, non nell'anteprima. Il diario usa solo Firestore, quindi gira anche nelle anteprime, e lì si misura la sua latenza (`diario-condiviso` 1.3); solo i commit oltre il limite delle regole passano dalla funzione, provata sull'emulatore e misurata sul progetto vero. Il deploy passa da una chiave salvata a Workload Identity Federation (nessuna chiave a lunga durata).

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

1. **Dopo `cancelli-spec`, prima di rifo 2, senza toccare il motore**: requisiti di comportamento in `capacita-del-prodotto` (compito 1.5); prototipo del diario (`diario-condiviso` 1.2–1.3); esclusione delle raccolte nuove dal permesso generico delle regole; confini con eslint-plugin-boundaries e dependency-cruiser come base che può solo scendere; intestazioni di sicurezza; deploy senza chiave; progetto di prova e anteprime. Non sono lavori laterali: sono controlli che proteggono ogni passo della ricostruzione e l'app viva, e non toccano codice che la ricostruzione cancella.
2. **Con il primo passo del motore** (rifo 2–4): `packages/engine` nasce come pacchetto vero con lo schema Zod e la fetta verticale; `src/io` raccoglie ogni import di Firebase; i negozi del diario in `src/sync` nascono con la fetta verticale, prima su personaggi di prova.
3. **Con il recinto di scrittura** (rifo 4.5): il diario degli eventi va sul database vero dopo il sì sulla stima (rifo 0.2), un personaggio alla volta con la scala `live-data-migration` (`diario-condiviso`, gruppo 2).

In parallelo, **prima della prossima campagna**: la consegna protetta del pacchetto come unico modo (compiti 6.3–6.7), con le concessioni ai gruppi prima del passaggio. 4. **Con la conversione del catalogo** (rifo 6 in poi): il catalogo esce dal bundle iniziale; il budget scende a ogni tipo convertito; il worker se la misura lo chiede. 5. **Con la nuova interfaccia** (fase stile): React Compiler, token DTCG, schermate solo come viste; poi il passaggio e la cancellazione dell'interfaccia classica, con i tre store che spariscono.

## Risks / Trade-offs

- **Il diario degli eventi** (ordine, fuori linea, contesa, costo in letture) → rischi e prove nella modifica `diario-condiviso`, che fa da cancello prima del codice.
- **Più strumenti (boundaries, dependency-cruiser, Comlink, fast-check)** → ognuno sostituisce codice nostro (il test dei livelli, il controllo del confine del motore) o serve a una misura; nessuno si aggiunge senza togliere qualcosa.
- **Il bundle scende solo con la conversione del catalogo** → il limite del controllo scende a ogni passo e non risale.
- **La consegna protetta del pacchetto** cambia il primo avvio dei giocatori dei gruppi (un download automatico dopo l'accesso) → concessioni prima del passaggio, rinnovo forzato del token, doppio rilascio finché ogni account ha la copia; la prova `tests/e2e-pack` esiste già.
