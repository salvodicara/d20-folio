## MODIFIED Requirements

### Requirement: Riposo breve

Nel riposo breve il giocatore SHALL scegliere quanti Dadi Vita spendere e tirarli nell'app o scrivere il totale; la scheda aggiunge la Costituzione per ogni dado (almeno 1 PF per dado), si ferma al massimo e ricarica le risorse da riposo breve e gli slot del patto. Nella stessa finestra si usano i privilegi «al termine di un riposo breve», come Recupero arcano. Si può riposare anche con 0 dadi.

#### Scenario: Due Dadi Vita

- **WHEN** il personaggio con COS +2 spende 2 Dadi Vita e il giocatore scrive 9
- **THEN** recupera 13 PF

#### Scenario: Recupero arcano nella finestra

- **WHEN** il mago apre il riposo breve
- **THEN** la finestra offre Recupero arcano, se l'uso è ancora disponibile

### Requirement: Riposo lungo

Il riposo lungo SHALL riportare i PF al massimo, azzerare i PF temporanei, restituire tutti i Dadi Vita, gli slot e le risorse, azzerare i tiri contro la morte, terminare la concentrazione, togliere un livello di Indebolimento e la riduzione del massimo dei PF. La scheda SHALL chiedere quali condizioni togliere, proponendo già scelte quelle scadute.

#### Scenario: Dopo una giornata dura

- **WHEN** il personaggio di 8° livello ha speso 5 Dadi Vita, ha 12 PF su 60 ed è Avvelenato per un'ora con Indebolimento 2
- **THEN** dopo il riposo lungo ha 60/60, 8 Dadi Vita, Indebolimento 1, e Avvelenato è proposto già scelto per essere tolto

### Requirement: Limiti ed effetti del riposo

La scheda SHALL rifiutare il riposo da morto e il riposo lungo a 0 PF; da stabile a 0 PF si può fare il riposo breve. Un riposo chiude il combattimento in corso, fa avanzare l'orologio della campagna (1 ora o 8 ore) e si annulla con un tocco. Gli oggetti che si ricaricano all'alba si ricaricano solo se è passata l'alba; senza un'ora del giorno impostata la scheda lo chiede.

#### Scenario: Riposo da stabile

- **WHEN** il personaggio è stabile a 0 PF e il giocatore fa un riposo breve
- **THEN** la scheda lo permette e applica i Dadi Vita spesi

#### Scenario: Riposo annullato

- **WHEN** il giocatore finisce un riposo lungo e tocca «Annulla»
- **THEN** PF, slot, risorse e condizioni tornano com'erano prima

#### Scenario: Alba sconosciuta

- **WHEN** l'ora del giorno non è impostata e il personaggio con una bacchetta a cariche all'alba fa un riposo lungo
- **THEN** la scheda chiede se è passata l'alba prima di ricaricare la bacchetta
