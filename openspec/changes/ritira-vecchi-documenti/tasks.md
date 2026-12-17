# Tasks

## 1. Documenti del repository

- [ ] 1.1 Per ogni documento da accorciare, elencare le decisioni ancora valide e aprire una modifica OpenSpec per la specifica della sua area (`hit-points`, `actions-and-turn`, `session-log`, e nuove aree come `campaign` e `character-creation`)
- [ ] 1.2 Spostare le regole di `docs/GOLDEN_RULES.md` in `DESIGN.md` e `CLAUDE.md`
- [ ] 1.3 Riscrivere `PRODUCT.md` e il «Purpose» di `README.md` da `openspec/vision.md`, tenendo la regola «l'app non tira mai i dadi». Verifica: `PRODUCT.md` contiene quella regola
- [ ] 1.4 Cancellare i documenti ritirati e correggere ogni link che li cita (`CLAUDE.md`, `README.md`, `docs/`)

## 2. Note di memoria degli agenti

- [ ] 2.1 Cancellare le note ritirate e accorciare quelle parziali
- [ ] 2.2 Unire le cinque note su chi decide cosa in una sola
- [ ] 2.3 Aggiornare l'indice della memoria

## 3. Verifica

- [ ] 3.1 Cercare nel repository i nomi dei documenti ritirati: nessun risultato
- [ ] 3.2 `pnpm spec:validate` passa
