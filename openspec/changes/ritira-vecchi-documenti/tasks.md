# Tasks

Ogni compito nomina il controllo che lo prova. Sono controlli sui documenti, non test eseguibili.

## 1. Documenti del repository

- [ ] 1.0 Scrivere la mappa decisione → destinazione in `decision-map.md`, in questa cartella: per ogni documento e nota da ritirare o accorciare, ogni decisione ancora valida con la riga di origine e la sua destinazione (requisito di una specifica, `DESIGN.md`, `CLAUDE.md`, nota di memoria che resta) oppure «superata» con la decisione più recente che la sostituisce. Verifica: il coordinatore rivede la mappa e la approva nel file; nessuna riga ha la destinazione vuota.
- [ ] 1.1 Per ogni decisione della mappa che va in una specifica, aprire una modifica OpenSpec per la sua area (`hit-points`, `actions-and-turn`, `session-log`, e nuove aree come `campaign` e `character-creation`). Verifica: ogni riga della mappa con destinazione «specifica» nomina la modifica e il requisito; `pnpm exec openspec validate --changes --strict` passa.
- [ ] 1.2 Spostare le regole di `docs/GOLDEN_RULES.md` in `DESIGN.md` e `CLAUDE.md`, come dice la mappa. Verifica: per ogni riga della mappa con destinazione `DESIGN.md` o `CLAUDE.md`, la regola si trova nel file di destinazione (ricerca del testo o di una frase chiave scritta nella mappa).
- [ ] 1.3 Riscrivere `PRODUCT.md` e il «Purpose» di `README.md` da `openspec/vision.md`, tenendo la regola «l'app non tira mai i dadi». Verifica: `PRODUCT.md` contiene quella regola; `PRODUCT.md` non nomina BG3 come personalità.
- [ ] 1.4 Cancellare i documenti ritirati e correggere ogni link che li cita (`CLAUDE.md`, `README.md`, `docs/`). Verifica: ogni link relativo dei file `.md` del repository (fuori da `openspec/changes/`) punta a un file che esiste; la ricerca dei nomi dei documenti ritirati fuori da `openspec/changes/` non dà risultati.

## 2. Note di memoria degli agenti

Le note vivono nella cartella di memoria del progetto, fuori dal repository; i controlli si fanno lì.

- [ ] 2.1 Cancellare le note ritirate e accorciare quelle parziali, come dice la mappa. Verifica: nessuna nota ritirata esiste ancora; per ogni nota accorciata, ogni regola che la mappa dice di tenere si trova nella nota (frase chiave della mappa).
- [ ] 2.2 Unire le cinque note su chi decide cosa in una sola. Verifica: ogni regola delle cinque note è nella nota unica o, nella mappa, è segnata «superata» con la decisione che la sostituisce; le cinque note vecchie non esistono più.
- [ ] 2.3 Aggiornare l'indice della memoria (`MEMORY.md`). Verifica: ogni nota della cartella ha una riga nell'indice e ogni riga dell'indice punta a una nota che esiste.

## 3. Verifica finale

- [ ] 3.1 Cercare nel repository i nomi dei documenti ritirati, escludendo `openspec/changes/` (la modifica e la mappa li nominano apposta). Verifica: nessun risultato.
- [ ] 3.2 Controllare che ogni riga della mappa sia chiusa: destinazione presente, o «superata» con la decisione che la sostituisce. Verifica: il coordinatore segna la mappa come chiusa.
- [ ] 3.3 `pnpm spec:validate` passa.
