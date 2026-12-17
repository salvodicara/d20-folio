# Tasks

Questa modifica si costruisce prima di qualsiasi codice delle altre modifiche attive.

## 1. Scenario con il suo test

- [ ] 1.1 Convenzione: ogni scenario ha l'identificatore qualificato `capacità/requisito/scenario`; un test lo cita per intero. Test: un esempio documentato in `CLAUDE.md`.
- [ ] 1.2 Mappa scenario-test registrata nel repository, generata dai test e rivista: ogni cambio della mappa nella pull request richiede una riga di revisione. Test: una mappa cambiata senza revisione fa fallire la CI.
- [ ] 1.3 Controllo in CI: fallisce quando uno scenario di `openspec/specs/` o di una modifica attiva non ha nessun test, o quando un test cita uno scenario che non esiste. Le specifiche dell'app classica partono da un elenco di eccezioni che può solo scendere. Test: togliere apposta il test di uno scenario fa fallire il controllo; un test con un identificatore inventato lo fa fallire.

## 2. Commit con la sua modifica

- [ ] 2.1 Il controllo del messaggio di commit rifiuta un commit che tocca codice eseguibile (`src/`, `packages/`, `functions/`, `scripts/`, `content-pack/`, regole di Firestore e Storage, configurazione di build e test, `.github/workflows/`, `.githooks/`) senza nominare una modifica OpenSpec esistente (attiva o archiviata). Test: un commit di prova per ciascuna radice, senza nome, è rifiutato; uno con il nome passa.
- [ ] 2.2 Lo stesso controllo gira in CI su ogni commit della pull request. Test: una pull request con un commit senza nome fallisce.
