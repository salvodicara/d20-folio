# Tasks

Ogni compito nomina il test o il controllo che lo prova. L'ordine segue il punto 12 di `rifondazione-dati-regole` (indicato come «rifo N»): nessun compito anticipa il motore o tocca i dati salvati prima del suo passo. Il gruppo 1 non tocca codice eseguibile; il gruppo 2 parte dopo `cancelli-spec` e prima di rifo 2 (design, «Ordine di migrazione»).

## 1. Decisioni scritte prima del codice

- [ ] 1.1 Correggere il punto 4.6 di `rifondazione-dati-regole/design.md` («Ordine del server» e «Ordine dello scontro») e il compito 4.6 del suo `tasks.md` (che parla di numeri di sequenza): un documento per evento, `serverAt` uguale all'ora di ricezione del server, chiave `(serverAt, indice, ID)`, inserimenti in ritardo accettati dal fold, istantanee dopo una finestra di assestamento, scrittura a gruppi per un'azione, diario della campagna per i cambi fuori da uno scontro, nessun contatore in transazione (design, decisione 3). Prima: 1.2 verde. Approva: il coordinatore. Controllo: `openspec validate rifondazione-dati-regole --strict` verde e nessuna occorrenza di «transazione Firestore che incrementa un contatore» né di «numeri di sequenza» nei due file.
- [ ] 1.2 Prova dell'ordine per ora d'arrivo, prima di 1.1: sull'emulatore eventi in linea da due client, una scrittura a gruppi fuori linea che arriva dopo, un evento consegnato due volte, un `serverAt` falso; poi una sonda in sola lettura in produzione, eseguita dal coordinatore, che misura su righe del diario di sessione esistenti quanto spesso e di quanto l'ordine di consegna differisce da `serverAt` (per fissare la finestra di assestamento). Test: `tests/rules/event-order.test.ts` («ordine d'arrivo», «coda fuori linea dopo il server», «doppia consegna rifiutata», «ora falsa rifiutata», «evento in ritardo inserito e rigiocato»); il rapporto della sonda in `research/`.
- [ ] 1.3 Numeri per la stima unica di rifo 0.2: eventi per sessione, dimensione media di un evento, istantanee ogni 100 eventi, letture per apertura di una scheda, per una campagna di 30 sessioni. Controllo: la tabella è in rifo 0.2, con il rimando a questa modifica.
- [ ] 1.4 ADR 0012–0016 passano da «proposed» ad «accepted» quando il coordinatore approva questa modifica; ADR-0002 si segna «superseded by 0013» quando 0013 è accettato. Controllo: l'indice `docs/adr/README.md` e gli stati coincidono.

## 2. Confini e sicurezza (subito, senza toccare il motore)

- [ ] 2.1 eslint-plugin-boundaries con la direzione del design (`app → ui → domains → sync → io`; motore senza `io`, `sync`, React, Firebase, i18n), con le soppressioni native di ESLint come base che può solo scendere. Test: un import vietato messo apposta in un file di prova fa fallire il lint; la base non cresce in CI.
- [ ] 2.2 dependency-cruiser in CI: direzione, cicli, file orfani; genera il grafo in `docs/architecture/`. Test: un ciclo messo apposta fa fallire il lavoro; il grafo generato è uguale a quello registrato.
- [ ] 2.3 Ritirare `tests/unit/architecture-direction.guard.test.ts` e `scripts/check-core-boundary.ts` quando 2.1 e 2.2 coprono i loro casi. Controllo: ogni caso dei due controlli vecchi ha una regola equivalente, provata rompendo il codice apposta prima della cancellazione.
- [ ] 2.4 Intestazioni di sicurezza in `firebase.json` (Content-Security-Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`). Test: un test Playwright sulla build servita legge le intestazioni; l'app si avvia senza violazioni CSP nella console.
- [ ] 2.5 Deploy con Workload Identity Federation al posto della chiave `FIREBASE_SERVICE_ACCOUNT`; poi la chiave si cancella. Controllo: un deploy di prova sul progetto di prova (2.6) passa senza il segreto; il segreto non esiste più nel repository.
- [ ] 2.6 Secondo progetto Firebase di prova sul piano gratuito Spark (Hosting, Auth, Firestore; Storage e Functions chiedono Blaze e si provano sull'emulatore), con dati sintetici, e anteprime di ogni PR sui suoi canali di anteprima (scadenza 7 giorni). Controllo: una PR di prova riceve il link all'anteprima; l'anteprima non legge nessun dato del progetto vero (le sue variabili puntano al progetto di prova, verificato da un test del workflow); il progetto di prova non ha un conto di fatturazione.
- [ ] 2.7 Azioni di GitHub fissate per SHA e protezione dei push dai segreti accesa. Controllo: uno script in CI fallisce se un `uses:` esterno non è fissato per SHA.

## 3. Motore come pacchetto (con rifo 2–4)

- [ ] 3.1 `packages/engine` con il suo `package.json`, `tsconfig`, test e README; Zod come unica dipendenza; diventa la fonte di `@d20-folio/core` invece della facciata su `src/`. Prima: rifo 3 (kernel cancellato). Test: `pnpm core:build` e il test di fumo del pacchetto verdi; dependency-cruiser conferma che il pacchetto non importa nulla fuori da sé.
- [ ] 3.2 Interfaccia asincrona del motore (`engine.replay`, `engine.derive`) con ingressi e uscite serializzabili. Test: un test di proprietà (fast-check) prova che `structuredClone` di ogni ingresso e uscita dà lo stesso risultato.
- [ ] 3.3 Test di prestazioni in CI con i budget di rifo §8 (16/100/50/500 ms, CPU rallentata 4 volte). Test: il test fallisce se un budget è superato; registra la durata del compito più lungo del rigioco.
- [ ] 3.4 Se 3.3 misura un compito sopra 50 ms: rigioco, validazione del pacchetto e indicizzazione del catalogo in un Web Worker con Comlink. Test: con il worker nessun compito del thread principale supera 50 ms nel test di 3.3; senza worker il test lo segnala.

## 4. Dati e sincronizzazione (con rifo 4.5–4.6, dopo rifo 0.2)

- [ ] 4.1 `src/io/` raccoglie ogni import di `firebase/*`. Test: dependency-cruiser fallisce se un file fuori da `src/io` importa `firebase/*` (oggi 21 file, base che scende a 0).
- [ ] 4.2 Negozi del diario in `src/sync/` (eventi confermati più eventi in coda, letti con `useSyncExternalStore`), prima su personaggi di prova. Test: scenari `accounts-and-sync` «Danni da due dispositivi», «Cura e danno al massimo», «Partita senza rete» con due client sull'emulatore.
- [ ] 4.3 Regole di Firestore per `events/`, `checkpoints/`, `campaigns/{id}/events/` e `encounters/{id}/events/`: solo creazione, ID dell'evento come ID del documento, `serverAt == request.time`, forma e autore; un annullamento di un evento scritto da un altro è rifiutato, tranne che dal DM. Test: la matrice delle regole sull'emulatore, generata dagli stessi schemi Zod degli eventi; un evento di forma sbagliata è rifiutato; scenario `session-log` sull'annullamento della riga di un altro giocatore.
- [ ] 4.4 Un cambio a un personaggio fatto da altri si scrive nel diario dello scontro o, fuori da uno scontro, nel diario della campagna; mai nel sotto-albero dell'altro utente. Le regole tolgono le scritture dei compagni su `combat/state` e `combat/spends` quando i diari le sostituiscono. Test: la matrice delle regole prova che un membro non scrive più nel sotto-albero di un altro; scenari `accounts-and-sync` «Danni da due dispositivi» (il DM fuori da uno scontro) e `overrides-and-undo` «Annullare un'azione che ha cambiato più personaggi».
- [ ] 4.5 Istantanee ogni 100 eventi, in Firestore e in IndexedDB. Test: aprire una scheda con 2.000 eventi legge un'istantanea e al massimo 100 eventi; la scheda è identica al rigioco completo.
- [ ] 4.7 Un evento di un diario condiviso che riguarda un record del pacchetto privato porta un riferimento opaco e il nome del libro, mai l'ID in chiaro. Test: scenario `content-licensing` «Riga di un incantesimo privato»; un controllo sugli schemi degli eventi condivisi rifiuta un ID privato in chiaro.
- [ ] 4.6 Passaggio dei personaggi veri al diario con la scala `live-data-migration`. Approva: il proprietario. Test: prova a secco con il digest di migrazione di rifo §13 identico per ogni personaggio; verifica dopo l'applicazione.

## 5. Interfaccia (con la fase stile e la conversione del catalogo)

- [ ] 5.1 Il catalogo esce dal bundle iniziale (JSON per tipo con hash, caricati per ID e messi in cache dal service worker) e Firebase si carica dopo il primo disegno. Prima: rifo 6.2. Test: il controllo del budget abbassa il limite della prima schermata a ogni passo e non lo rialza; primo obiettivo sotto 400 KB gzip; il numero finale si scrive in questo compito quando esiste `packages/engine` (3.1); la prova fuori linea (`tests/e2e-offline`) resta verde.
- [ ] 5.2 React Compiler acceso per `src/ui` e `src/domains`, regole del compilatore come errori. Test: il lint fallisce su una violazione messa apposta; i test delle schermate nuove restano verdi.
- [ ] 5.3 Token nel formato DTCG che generano il blocco `@theme` di Tailwind. Prima: la fase stile sceglie i valori. Test: il CSS generato è uguale a quello registrato; un token mancante fa fallire il build.
- [ ] 5.4 Ogni primitiva di `src/ui` ha una pagina di esempio e un controllo axe. Test: il test Playwright delle primitive non trova violazioni WCAG 2.2 AA.
- [ ] 5.5 `characterStore`, `combatStore` e `undoStore` cancellati quando la nuova interfaccia legge solo i negozi del diario e `derive`. Prima: il passaggio alla nuova interfaccia (proprietario). Test: dependency-cruiser non trova più quei file; la suite completa è verde.

## 6. Server e licenze

- [ ] 6.1 Le regole leggono `admin` e `blocked` dai claim invece che dal documento dell'utente. Test: la matrice delle regole sull'emulatore con utenti con e senza claim; un utente bloccato è rifiutato.
- [ ] 6.2 Funzione di revoca dell'accesso al pacchetto: toglie il claim e invalida i token. Test: `functions/src/pack-revoke.test.ts`; scenario `content-licensing` «Accesso revocato» in `tests/e2e-pack`.
- [ ] 6.3 Consegna protetta del pacchetto come unico modo di rilascio, al momento deciso dal proprietario (domanda 2). Test: `check-public-bundle` fallisce su una build pubblica che contiene testo privato; il deploy rifiuta una build con il pacchetto dentro.
- [ ] 6.4 App Check applicato a Firestore, Storage e Functions dopo due settimane con oltre il 99% di richieste verificate. Controllo: le metriche di App Check registrate in `research/`, poi l'applicazione.

## 7. Qualità e agenti

- [ ] 7.1 Osservabilità: ID dell'evento come ID di correlazione nei log; campione di Web Vitals e tempi del motore nei report di diagnostica; log JSON nelle Functions; ricetta `just logs` in sola lettura. Test: unit test del logger per l'ID di correlazione e per la rimozione dei dati personali; `just logs --dry-run` stampa la query senza eseguirla.
- [ ] 7.2 README brevi per `packages/engine`, `rules-data/` e ogni cartella di `src/`. Controllo: uno script in CI fallisce se una di queste cartelle non ha README.
- [ ] 7.3 Diagrammi `archify` aggiornati: mappa dei moduli obiettivo, percorso di un evento, pipeline di CI e deploy, linkati dal README. Controllo: il controllo dei link trova ogni diagramma.
- [ ] 7.4 `docs/ARCHITECTURE.md` riscritto sull'architettura reale a ogni gruppo chiuso. Controllo: la revisione della PR di chiusura di ogni gruppo lo confronta con il codice.
