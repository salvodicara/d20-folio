## In breve (per il proprietario)

GitHub segnala 67 avvisi di sicurezza su librerie che l'app usa. Questa modifica porta quelle librerie alle versioni corrette, con i salti più piccoli possibili.
Per te e per i giocatori l'app resta identica: stesse schermate, stessi dati, stesso comportamento.

**Stato:** approvata dal coordinatore (correzione di sicurezza: non cambia ciò che il giocatore vede, i costi o la privacy).

## Why

Alcune librerie arrivano ai giocatori dentro l'app (per esempio `react-router`, che sceglie la pagina da mostrare, e `i18next`, che traduce i testi). Altre girano sul server nelle Cloud Functions (per esempio `websocket-driver`, `fast-xml-parser`, `semver`). Le altre servono solo a costruire e controllare il codice sul computer o in CI (per esempio `tar`, `cross-spawn`, `minimatch`). Ogni libreria con un avviso aperto è un rischio noto, e le correzioni esistono.

## What Changes

- Prima le librerie che arrivano ai giocatori o al server, poi quelle solo di sviluppo.
- Una dipendenza diretta sale con `pnpm up` dentro la stessa versione principale; una indiretta sale con una regola di override che tocca solo le copie vulnerabili.
- Le Cloud Functions (`functions/`, con il loro file di blocco npm) ricevono le stesse correzioni.
- Un avviso senza una correzione sicura resta aperto e la pull request scrive perché (per esempio: «nessuna versione corretta» o «solo sviluppo, nessun giocatore esposto»).

Esempio: oggi `react-router` è alla 8.3.0, che ha tre avvisi gravi; dopo la modifica è alla 8.5.5 e il giocatore apre le stesse pagine allo stesso modo.

Fuori ambito: nuove funzioni, salti di versione principale che chiedono di riscrivere codice dell'app, e la pubblicazione (il rilascio segue la sua procedura).

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: è una correzione di sicurezza che non cambia il comportamento dell'app (`skip_specs`).

## Impact

`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `functions/package.json`, `functions/package-lock.json`.
