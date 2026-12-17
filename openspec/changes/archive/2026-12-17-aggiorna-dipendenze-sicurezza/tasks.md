# Tasks

## 1. Librerie che arrivano ai giocatori o al server

- [x] 1.1 `react-router` (8.5.5), `i18next` (26.3.6) e `vite` (8.1.7) salgono alla versione corretta dentro la stessa versione principale. Controllo: `just ci` verde senza avvisi, e il test end-to-end di base passa.
- [x] 1.2 Override per `websocket-driver`, `protobufjs` e `terser` nell'app. Controllo: `pnpm why` mostra solo versioni corrette, e `just ci` è verde.
- [x] 1.3 Override per `websocket-driver`, `protobufjs`, `fast-xml-parser`, `semver`, `glob` e `minimatch` nelle Cloud Functions. Controllo: `npm ls` mostra solo versioni corrette, e `just test-functions` e la build delle funzioni sono verdi.

## 2. Librerie solo di sviluppo

- [x] 2.1 Override per `cross-spawn`, `glob`, `minimatch` e `tar` (attraverso il genitore `skills`), nell'app e nelle Cloud Functions. Controllo: il lint controlla gli stessi file di prima, il manifesto di precache del service worker è identico a prima, e `openspec validate --all --strict` passa.

## 3. Chiusura

- [x] 3.1 Uno script confronta ogni avviso aperto con le versioni nei file di blocco. Controllo: la pull request elenca gli avvisi chiusi per gravità e quelli che restano aperti, ciascuno con il motivo.
