## In breve (per il proprietario)

Le specifiche di oggi coprono solo la scheda in sessione; qui fissiamo le altre capacità che servono per la prossima campagna, solo come specifiche.
Ognuna avrà poi una sua modifica, con le tue domande, prima di qualsiasi codice; qui stanno già le regole decise: annullare, spiegazioni, gioco condiviso, contenuti privati.
Ordine se il tempo non basta: prima la scheda del giocatore, poi lo scontro condiviso, poi il DM.

**Stato:** da approvare dal proprietario (cambia ciò che il giocatore vede). Le regole su annullare, eccezioni del tavolo e gioco condiviso sono decisioni del coordinatore del 2026-12-17, dalla regola guida. La finestra d'annullamento («Fino a fine scontro»: dentro lo scontro aperto, fuori fino a fine sessione, poi «Correggi») è approvata dal proprietario il 2026-12-17. Da confermare dal proprietario: «Riduzioni registrate dopo un annullamento» (se l'azione annullata aveva dato una Resistenza usata dopo, quel danno resta come registrato, segnato «da rivedere», e il DM lo sistema con «Correggi»).

**Approvato dal proprietario (2026-12-17):** `accounts-and-sync` «Scontri giocati dopo una rimozione», con la risposta «Sì, solo gli scontri»: dopo che il DM toglie un giocatore, i compagni vedono ancora i risultati dei suoi personaggi negli scontri già giocati, ma non la loro scheda né la loro storia.

## Why

La visione (`openspec/vision.md`) chiede giocatore, tavolo e DM per la prossima campagna, ma 16 capacità non hanno nessuna specifica. La lamentela principale del gruppo, «non si capisce da dove vengono i valori», diventa una capacità a sé.

## What Changes

- **Solo specifiche.** Questa modifica non autorizza codice: ogni capacità avrà una sua modifica OpenSpec, con le domande al proprietario, che la approfondisce e si archivia con il suo codice.
- **Scheda del giocatore**: `rule-explanations` (ogni valore spiegato, anche gli eventi passati, con tre tipi di fonte), `overrides-and-undo` (l'unica regola per annullare: la scheda come se l'azione non fosse mai successa), `catalogue-browser`, `character-creation`, `level-up`, `inventory-and-equipment`, `companions-and-forms`, `localization`, `accounts-and-sync` (cambi che si sommano, fuori linea, conflitti), `data-safety`, `content-licensing` (accesso tolto, ricerca, diario condiviso).
- **Tavolo**: `campaign-and-table` (chi cambia quale personaggio), `shared-combat`, `session-recap`.
- **DM**: `dm-tools`, `homebrew` (dell'autore, con revisioni, moduli semplici).

Esempio: il giocatore annulla una cura di un'ora fa, nella stessa sessione e fuori dagli scontri; rigiocando, un colpo successivo ora lo porta a 0 PF, e l'app lo dice e lo scrive nel diario. Una cura di ieri, o di uno scontro già chiuso, non si annulla più: si usa «Correggi», una correzione registrata come azione nuova (decisione del proprietario del 2026-12-17, «Fino a fine scontro»).

Fuori ambito: le regole della scheda in sessione (`sessione-prossima-campagna`); i dati delle regole (`rifondazione-dati-regole`); lo stile; la mappa; l'IA; i dadi nell'app. Unire o rinominare le capacità di oggi si decide più avanti.

## Capabilities

### New Capabilities

- `rule-explanations`, `overrides-and-undo`, `catalogue-browser`, `character-creation`, `level-up`, `inventory-and-equipment`, `companions-and-forms`, `campaign-and-table`, `shared-combat`, `dm-tools`, `homebrew`, `accounts-and-sync`, `data-safety`, `localization`, `content-licensing`, `session-recap`

### Modified Capabilities

Nessuna.

## Impact

Nessun codice da questa modifica. Le modifiche per capacità cambieranno i dati salvati (homebrew condiviso, scontro condiviso, diario per eventi): ognuna passerà dalla scala `live-data-migration` con il tuo sì.
