# Tasks

## 1. Scenario con il suo test

- [ ] 1.1 Convenzione: un test nomina lo scenario che prova (capacità e nome dello scenario). Test: un esempio documentato in `CLAUDE.md`.
- [ ] 1.2 Controllo in CI che fallisce quando uno scenario di `openspec/specs/` non ha nessun test con il suo nome; le specifiche dell'app classica partono da un elenco di eccezioni che può solo scendere. Test: togliere apposta il test di uno scenario fa fallire il controllo.

## 2. Commit con la sua modifica

- [ ] 2.1 Il controllo del messaggio di commit rifiuta un commit che tocca `src/` senza nominare una modifica OpenSpec esistente (attiva o archiviata). Test: un commit di prova senza nome è rifiutato, uno con il nome passa.
- [ ] 2.2 Lo stesso controllo gira in CI su ogni commit della pull request. Test: una pull request con un commit senza nome fallisce.
