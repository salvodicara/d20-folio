# Riposi

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

Con il pulsante luna in testata il giocatore fa un riposo breve o lungo. La scheda mostra cosa recupererà, applica tutto in un colpo e alla fine mostra un riepilogo.

## Requirements

### Requirement: Riposo breve

Nel riposo breve il giocatore SHALL scegliere quanti Dadi Vita spendere e scrivere il totale tirato; la scheda aggiunge la Costituzione per ogni dado (almeno 1 PF per dado), si ferma al massimo e ricarica le risorse da riposo breve e gli slot del patto. Si può riposare anche con 0 dadi.

#### Scenario: Due Dadi Vita

- **WHEN** il personaggio con COS +2 spende 2 Dadi Vita e il giocatore scrive 9
- **THEN** recupera 13 PF

### Requirement: Riposo lungo

Il riposo lungo SHALL riportare i PF al massimo, azzerare i PF temporanei, restituire tutti i Dadi Vita, gli slot e le risorse, azzerare i tiri contro la morte, terminare la concentrazione, togliere un livello di Indebolimento e la riduzione del massimo dei PF. Le condizioni restano.

#### Scenario: Dopo una giornata dura

- **WHEN** il personaggio di 8° livello ha speso 5 Dadi Vita, ha 12 PF su 60 ed è Avvelenato con Indebolimento 2
- **THEN** dopo il riposo lungo ha 60/60, 8 Dadi Vita, Indebolimento 1 ed è ancora Avvelenato

### Requirement: Limiti ed effetti del riposo

La scheda SHALL rifiutare il riposo a 0 PF o da morto («Per riposare devi essere in vita e avere almeno 1 PF.»). Un riposo chiude il combattimento in corso, fa avanzare l'orologio della campagna (1 ora o 8 ore) e non si può annullare.

> Nota: senza un'ora del giorno impostata il riposo lungo conta sempre come alba e ricarica anche gli oggetti all'alba.

#### Scenario: Riposo da stabile

- **WHEN** il personaggio è stabile a 0 PF e il giocatore prova un riposo breve
- **THEN** la scheda lo rifiuta con il messaggio sui PF
