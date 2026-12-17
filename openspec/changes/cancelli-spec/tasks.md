# Tasks

Questa modifica si costruisce prima di qualsiasi codice delle altre modifiche attive.

## 1. Scenario con il suo test

- [ ] 1.1 Convenzione: ogni scenario ha l'identificatore qualificato `capacità/scenario`, unico nella sua capacità (resta lo stesso se il requisito cambia nome); un test lo cita per intero. Test: un esempio documentato in `CLAUDE.md`; due scenari con lo stesso nome nella stessa capacità fanno fallire il controllo.
- [ ] 1.2 Mappa scenario-test registrata nel repository, generata dai test e rivista: ogni cambio della mappa nella pull request richiede una riga di revisione. Test: una mappa cambiata senza revisione fa fallire la CI.
- [ ] 1.3 Controllo in CI: fallisce quando uno scenario di `openspec/specs/` non ha nessun test; quando lo scenario di una modifica attiva non ha test ma il compito che lo nomina è segnato fatto; o quando un test cita uno scenario che non esiste. Gli scenari di compiti non ancora fatti, e quelli di una modifica di sole specifiche, non bloccano. Le specifiche dell'app classica partono da un elenco di eccezioni che può solo scendere. Test: togliere apposta il test di uno scenario fa fallire il controllo; segnare fatto un compito senza il test del suo scenario lo fa fallire; un test con un identificatore inventato lo fa fallire.

## 2. Commit con la sua modifica

- [ ] 2.1 Il controllo del messaggio di commit rifiuta un commit che tocca codice eseguibile (`src/`, `packages/`, `functions/`, `scripts/`, `content-pack/`, regole di Firestore e Storage, configurazione di build e test, `.github/workflows/`, `.githooks/`) se non nomina una modifica OpenSpec attiva, approvata (lo stato nella proposta) e con almeno un compito aperto. Una correzione a un lavoro già archiviato passa da una piccola modifica nuova. Test: un commit di prova per ciascuna radice, senza nome, è rifiutato; sono rifiutati anche un commit che nomina una modifica archiviata, una non approvata e una con tutti i compiti fatti; uno che nomina una modifica attiva, approvata e con compiti aperti passa.
- [ ] 2.2 Lo stesso controllo gira in CI su ogni commit della pull request. Test: una pull request con un commit senza nome fallisce.
