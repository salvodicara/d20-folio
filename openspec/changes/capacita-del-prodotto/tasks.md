# Tasks

Questa modifica contiene solo specifiche. Ogni compito qui scrive la modifica OpenSpec di una capacità: proposta con il riassunto in italiano, le domande al proprietario, requisiti con scenari e, dentro quella modifica, i compiti di codice test-first. Nessun codice parte prima che quella modifica sia approvata. Approva il proprietario quando la capacità cambia ciò che il giocatore vede, i costi o la privacy; altrimenti il coordinatore. Test di ogni compito: `openspec validate --strict` passa sulla modifica nuova e l'approvazione è scritta nella sua proposta.

## 0. Prima di tutto

- [ ] 0.1 Matrice di copertura del primo giorno: per ogni frase della visione e per ogni capacità, quale requisito la copre, cosa manca e quale modifica lo porterà. Pubblicata in `openspec/changes/capacita-del-prodotto/coverage.md` e aggiornata a ogni modifica di capacità. Test: ogni capacità di questa modifica e ogni sezione della visione compaiono nella matrice.

## 1. Scheda del giocatore

- [ ] 1.1 Modifica `overrides-and-undo`, prima di tutte: serve a `sessione-prossima-campagna` (gruppi 4 e 8) e va approvata prima di rifo 4 (la fetta verticale), che ne usa gli scenari. Domande: nessuna; la regola è decisa (scenari «Annullare più tardi nella stessa sessione», «Senza la cura il colpo porta a 0»; la finestra d'annullamento e «Correggi» sono approvate dal proprietario il 2026-12-17).
- [ ] 1.2 Modifica `rule-explanations`. Prima: rifo 6. Domande: quali valori mostrano la spiegazione già aperta su telefono e su computer.
- [ ] 1.3 Modifica `character-creation`. Domande: metodi per le caratteristiche (serie standard, acquisto a punti, tiri al tavolo); aumenti dal background; scelte rinviabili; personaggi oltre il 1° livello.
- [ ] 1.4 Modifica `level-up`. Domande: PF fissi o tirati al tavolo; prerequisiti dei talenti e del multiclasse; scelta degli incantesimi preparati; scambi di scelte a ogni livello.
- [ ] 1.5 Modifica `inventory-and-equipment`. Domande: quantità e munizioni; sintonia (limite e avviso); peso e ingombro; monete.
- [ ] 1.6 Modifica `companions-and-forms`. Domande: cosa tiene il personaggio in una forma (PF, caratteristiche, privilegi); più creature evocate insieme; chi le controlla in campagna.
- [ ] 1.7 Modifica `catalogue-browser`. Domande: filtri principali; cosa si apre in breve e cosa per intero.
- [ ] 1.8 Modifiche `localization`, `accounts-and-sync`, `data-safety`, `content-licensing`. La parte di `accounts-and-sync` sull'ordine dei cambi e i cambi fuori linea va approvata prima di rifo 4.6, che ne usa gli scenari. Prima: le regole già decise qui (cambi che si sommano, fuori linea, conflitti, versione vecchia, accesso tolto). Domande: cosa resta leggibile senza connessione; per quanto.

## 2. Tavolo

- [ ] 2.1 Modifiche `campaign-and-table` e `shared-combat`, con i permessi già decisi. Prima: 1.1. Domande: chi può aggiungere mostri e compagni senza app; cosa vede un giocatore dei PF dei mostri; attacchi con bersaglio e danni su un altro personaggio (dal requisito tolto «Attacco con bersagli»).
- [ ] 2.2 Modifica `session-recap`. Domande: cosa entra nel resoconto oltre agli scontri.

## 3. DM

- [ ] 3.1 Modifica `dm-tools`. Domande: preparazione degli scontri; note private del DM.
- [ ] 3.2 Modifica `homebrew` con moduli semplici e revisioni. Domande: cosa succede a un homebrew condiviso quando l'autore lo cancella.

## 4. Chiusura

- [ ] 4.1 Quando ogni capacità ha la sua modifica approvata, chiudere questa con `openspec archive --skip-specs`: le specifiche arrivano in `openspec/specs/` solo con le modifiche per capacità, insieme al loro codice. Test: `openspec validate --all --strict` passa e nessuna specifica di questa modifica manca dalla matrice 0.1.
