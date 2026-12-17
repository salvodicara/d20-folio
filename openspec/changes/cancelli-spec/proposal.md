## In breve (per il proprietario)

Due controlli automatici che oggi mancano tengono allineati specifiche, test e codice, e si accendono prima di scrivere codice nuovo.
Il primo blocca una specifica il cui scenario ha perso il suo test; il secondo blocca un commit di codice che non nomina la sua modifica OpenSpec.
Per te e per i giocatori non cambia nulla nell'app.

**Stato:** approvata dal coordinatore (non cambia ciò che il giocatore vede, i costi o la privacy). Si costruisce per prima: è il compito 0.1 di `rifondazione-dati-regole` e lo 0.2 di `sessione-prossima-campagna`, prima di qualsiasi codice di quelle modifiche.

## Why

La regola di lavoro del proprietario (2026-12-11) chiede che specifiche, test e codice restino allineati e che lo controllino le macchine. Oggi la CI valida le specifiche in modo rigoroso, ma nessun controllo vede uno scenario senza test, e il controllo dei messaggi di commit cerca solo testo privato. Accesi dopo il codice, non lo proteggerebbero.

## What Changes

- **Scenario con il suo test**: ogni scenario ha un identificatore qualificato `capacità/scenario`, unico nella sua capacità. Una mappa rivista collega ogni identificatore ai test che lo provano. La CI fallisce se uno scenario di `openspec/specs/` resta senza test, se lo resta lo scenario di una modifica attiva il cui compito è segnato fatto, se un test cita uno scenario che non esiste o se la mappa non è stata rivista. Il nome prova l'associazione, non il comportamento: per questo la mappa si rivede quando cambia.
- **Commit con la sua modifica**: un commit che tocca codice eseguibile nomina la modifica OpenSpec che implementa, attiva, approvata e con compiti aperti; il controllo prima del commit e la CI lo rifiutano altrimenti. Un lavoro archiviato si corregge con una piccola modifica nuova. Codice eseguibile è ogni radice che gira: `src/`, `packages/`, `functions/`, `scripts/`, `content-pack/`, le regole di Firestore e Storage, i file di configurazione del build e dei test, `.github/workflows/` e `.githooks/`.

Esempio: un agente cancella il test di `death-saves` «Venti naturale»; la CI dice quale scenario ha perso il test e si ferma.

Fuori ambito: cambiare le specifiche; misurare la copertura del codice.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: la modifica riguarda gli strumenti di lavoro, non il comportamento dell'app (`skip_specs`).

## Impact

La CI (`.github/workflows/ci.yml`), il controllo del messaggio di commit (`.githooks/commit-msg`), il modo di nominare i test e una mappa scenario-test registrata nel repository.
