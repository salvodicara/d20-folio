## In breve (per il proprietario)

Due controlli automatici che oggi mancano tengono allineati specifiche, test e codice.
Il primo blocca una specifica il cui scenario ha perso il suo test; il secondo blocca un commit di codice che non nomina la sua modifica OpenSpec.
Per te e per i giocatori non cambia nulla nell'app.

**Stato:** approvata dal coordinatore (non cambia ciò che il giocatore vede, i costi o la privacy). Solo proposta: si costruisce più avanti.

## Why

La regola di lavoro del proprietario (2026-12-11) chiede che specifiche, test e codice restino allineati e che lo controllino le macchine. Oggi la CI valida le specifiche in modo rigoroso, ma nessun controllo vede uno scenario senza test, e il controllo dei messaggi di commit cerca solo testo privato.

## What Changes

- **Scenario con il suo test**: ogni scenario di `openspec/specs/` ha almeno un test che porta il suo nome; la CI fallisce se uno scenario resta senza test.
- **Commit con la sua modifica**: un commit che tocca il codice nomina la modifica OpenSpec che implementa; il controllo prima del commit e la CI lo rifiutano altrimenti.

Esempio: un agente cancella il test «Venti naturale»; la CI dice quale scenario ha perso il test e si ferma.

Fuori ambito: costruire i due controlli adesso; cambiare le specifiche.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: la modifica riguarda gli strumenti di lavoro, non il comportamento dell'app (`skip_specs`).

## Impact

La CI (`.github/workflows/ci.yml`), il controllo del messaggio di commit (`.githooks/commit-msg`) e il modo di nominare i test.
