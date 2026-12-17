## ADDED Requirements

### Requirement: Esito calcolato dal d20

Per attacchi e prove scrivere il d20 SHALL essere facoltativo. Se il giocatore lo scrive, la scheda calcola il totale e l'esito contro una CA o una CD nota, lo spiega e lo mette nel diario.

#### Scenario: Attacco contro una CA nota

- **WHEN** il bersaglio ha CA 15, il personaggio attacca con +5 e il giocatore scrive 9
- **THEN** la scheda mostra «14: mancato» e lo scrive nel diario

## MODIFIED Requirements

### Requirement: La scheda non tira i dadi

I dadi si tirano al tavolo o sul tavolo virtuale; la scheda SHALL dire sempre cosa tirare e cosa sommare (per esempio «1d20+5» o «2d6+3 taglienti») e MUST NOT tirare al posto del giocatore. La scheda chiede il risultato solo quando le serve per aggiornare il personaggio: tiri contro la morte, tiri salvezza su concentrazione, Dadi Vita in un riposo, danni presi, cure ricevute. Il campo parte vuoto e si conferma solo con un numero da 1 a 20.

#### Scenario: Nascondersi

- **WHEN** il personaggio ha Furtività +5, sceglie Nascondersi e il giocatore scrive 11
- **THEN** il totale 16 supera la CD 15 e il personaggio diventa Invisibile, e l'azione si può annullare

#### Scenario: Prova senza d20

- **WHEN** il DM chiede una prova di Atletica e il personaggio ha +4
- **THEN** la scheda mostra «1d20+4» e non chiede nessun numero

#### Scenario: Numero fuori dal d20

- **WHEN** il giocatore scrive 25 nel campo del d20
- **THEN** la scheda non lo accetta finché il numero non è tra 1 e 20

### Requirement: Iniziativa scritta dal giocatore

La scheda SHALL dire cosa tirare per l'iniziativa (per esempio «1d20+3») e chiedere il d20 grezzo, da 1 a 20; mostra il bonus e il totale. Il primo tiro di iniziativa apre un combattimento in solitario, oppure scrive nell'ordine di iniziativa della campagna.

#### Scenario: Tiro di iniziativa

- **WHEN** il personaggio ha iniziativa +3 e il giocatore scrive 14
- **THEN** la scheda mostra +3 e il totale 17

#### Scenario: Iniziativa fuori dal d20

- **WHEN** il giocatore scrive 99 nel campo dell'iniziativa
- **THEN** la scheda non lo accetta e aspetta un numero da 1 a 20
