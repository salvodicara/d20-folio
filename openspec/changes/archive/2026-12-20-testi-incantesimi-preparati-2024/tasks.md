# Tasks

## 1. Test

- [x] 1.1 Un test legge il testo e la riga «In breve» del privilegio «Incantesimi» delle otto classi, in inglese e in italiano. Il test chiede la colonna «Incantesimi Preparati» e il momento giusto per cambiare gli incantesimi, e rifiuta le formule 2014. Controllo: prima della correzione il test fallisce su Bardo, Stregone e Mago (formula 2014) e su tutte le classi (colonna e momento mancanti).

## 2. Testi

- [x] 2.1 Si riscrivono i testi inglesi (`en/srd` e `en/srd-prose`) e italiani (`it/srd`) delle otto classi secondo SRD 5.2.1. Controllo: il test del punto 1.1 passa, e passano anche il test delle righe «In breve» (al massimo 90 caratteri) e `just ci`.

## 3. Chiusura

- [x] 3.1 Si archivia la modifica nella stessa pull request. Controllo: `openspec validate --all --strict` passa.
