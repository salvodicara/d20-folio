## MODIFIED Requirements

### Requirement: Riposo breve

Nel riposo breve il giocatore SHALL scegliere quanti Dadi Vita spendere; la scheda dice cosa tirare (per esempio «2d8+4») e chiede il totale tirato. Aggiunge la Costituzione per ogni dado (almeno 1 PF per dado), si ferma al massimo e ricarica le risorse da riposo breve e gli slot del patto. Durante il riposo breve si usano i privilegi «al termine di un riposo breve», come Recupero arcano. Si può riposare anche con 0 dadi.

#### Scenario: Due Dadi Vita

- **WHEN** il personaggio con COS +2 spende 2 Dadi Vita e il giocatore scrive 9
- **THEN** recupera 13 PF

#### Scenario: Recupero arcano nel riposo

- **WHEN** il mago fa un riposo breve
- **THEN** la scheda offre Recupero arcano, se l'uso è ancora disponibile

### Requirement: Riposo lungo

Il riposo lungo SHALL riportare i PF al massimo, azzerare i PF temporanei, restituire tutti i Dadi Vita, gli slot e le risorse, azzerare i tiri contro la morte, terminare la concentrazione, togliere un livello di Indebolimento e la riduzione del massimo dei PF. Le condizioni con una fine nota che scade durante il riposo finiscono da sole; la scheda chiede solo delle condizioni senza una fine nota. Ogni effetto del riposo si spiega con la sua regola.

#### Scenario: Dopo una giornata dura

- **WHEN** il personaggio di 8° livello ha speso 5 Dadi Vita, ha 12 PF su 60 ed è Avvelenato per un'ora con Indebolimento 2
- **THEN** dopo il riposo lungo ha 60/60, 8 Dadi Vita, Indebolimento 1 e non è più Avvelenato, senza domande

#### Scenario: Condizione senza fine nota

- **WHEN** il personaggio è Affascinato da un effetto senza durata nota e fa un riposo lungo
- **THEN** la scheda chiede se togliere Affascinato

### Requirement: Limiti ed effetti del riposo

La scheda SHALL rifiutare ogni riposo da morto o a 0 PF, anche da stabile, spiegando la regola: serve almeno 1 PF per iniziare un riposo. Un riposo chiude il combattimento in corso, fa avanzare l'orologio della campagna (1 ora o 8 ore) e si può annullare. Gli oggetti che si ricaricano all'alba si ricaricano solo se è passata l'alba; senza un'ora del giorno impostata la scheda lo chiede.

#### Scenario: Riposo da stabile

- **WHEN** il personaggio è stabile a 0 PF e il giocatore prova un riposo breve
- **THEN** la scheda lo rifiuta spiegando che serve almeno 1 PF, e ricorda che un personaggio stabile recupera 1 PF dopo 1d4 ore

#### Scenario: Riposo annullato

- **WHEN** il giocatore finisce un riposo lungo e lo annulla
- **THEN** PF, slot, risorse e condizioni tornano com'erano prima

#### Scenario: Alba sconosciuta

- **WHEN** l'ora del giorno non è impostata e il personaggio con una bacchetta a cariche all'alba fa un riposo lungo
- **THEN** la scheda chiede se è passata l'alba prima di ricaricare la bacchetta
