## ADDED Requirements

### Requirement: Esito calcolato dal d20

Per attacchi e prove scrivere il d20 SHALL essere facoltativo. Se il giocatore lo scrive, la scheda calcola il totale e l'esito contro una CA o una CD nota, lo spiega e lo mette nel diario. Per un tiro per colpire, un 20 sulla faccia del d20 colpisce e un 1 manca, qualunque siano bonus e CA. Per prove e tiri salvezza la faccia del d20 non decide da sola: conta il totale, salvo i casi che la regola nomina (come i tiri contro la morte).

#### Scenario: Attacco contro una CA nota

- **WHEN** il bersaglio ha CA 15, il personaggio attacca con +5 e il giocatore scrive 9
- **THEN** la scheda mostra «14: mancato» e lo scrive nel diario

#### Scenario: Uno naturale contro una CA bassa

- **WHEN** il bersaglio ha CA 10, il personaggio attacca con +12 e il giocatore scrive 1
- **THEN** la scheda mostra «mancato: 1 naturale», anche se il totale 13 supera la CA

#### Scenario: Venti naturale contro una CA alta

- **WHEN** il bersaglio ha CA 30, il personaggio attacca con +5 e il giocatore scrive 20
- **THEN** la scheda mostra «colpito: 20 naturale» e il colpo è critico

#### Scenario: Prova con venti naturale

- **WHEN** il DM fissa CD 25 per una prova di Atletica con +4 e il giocatore scrive 20
- **THEN** la scheda mostra «24: fallita», perché per una prova il 20 non riesce da solo

### Requirement: Campo del d20

Ogni campo in cui il giocatore scrive la faccia di un d20 SHALL partire vuoto e accettare solo un numero intero da 1 a 20.

#### Scenario: Numero fuori dal d20

- **WHEN** il giocatore scrive 25 nel campo del d20
- **THEN** la scheda non lo accetta finché il numero non è tra 1 e 20

### Requirement: Nascondersi

Scegliendo Nascondersi, la scheda SHALL ricordare le condizioni della regola: un'area pesantemente oscurata o una copertura di tre quarti o totale, e nessun nemico che lo vede. Il giocatore le conferma; senza conferma la scheda avvisa e offre «Fai comunque», segnato nel diario come eccezione. Con un totale di Furtività di 15 o più il personaggio diventa Invisibile mentre è nascosto, e la scheda registra il totale come CD per trovarlo con una prova di Percezione.

#### Scenario: Nascosto dietro copertura

- **WHEN** il personaggio ha Furtività +5, il giocatore conferma di essere dietro copertura e fuori vista, sceglie Nascondersi e scrive 11
- **THEN** il totale 16 supera la CD 15, il personaggio diventa Invisibile, la scheda registra 16 come CD per trovarlo e l'azione si può annullare

#### Scenario: Senza copertura

- **WHEN** il giocatore sceglie Nascondersi senza confermare copertura o oscurità
- **THEN** la scheda ricorda la condizione della regola e offre «Fai comunque»

### Requirement: Fine del nascondersi

L'Invisibile dato da Nascondersi SHALL finire da solo quando il personaggio fa un tiro per colpire o lancia un incantesimo con componente verbale. Il giocatore lo toglie a mano quando il personaggio fa un rumore più forte di un sussurro o un nemico lo trova.

#### Scenario: Attacco da nascosto

- **WHEN** il personaggio nascosto fa un tiro per colpire
- **THEN** Invisibile finisce da solo e la spiegazione cita la regola di Nascondersi

## MODIFIED Requirements

### Requirement: La scheda non tira i dadi

I dadi si tirano al tavolo o sul tavolo virtuale; la scheda SHALL dire sempre cosa tirare e cosa sommare (per esempio «1d20+5» o «2d6+3 taglienti») e MUST NOT tirare al posto del giocatore. La scheda chiede il risultato solo quando le serve per aggiornare il personaggio: tiri contro la morte, tiri salvezza su concentrazione, Dadi Vita in un riposo, danni presi, cure ricevute.

#### Scenario: Nascondersi

- **WHEN** il personaggio ha Furtività +5 e sceglie Nascondersi
- **THEN** la scheda dice «1d20+5, Furtività, CD 15» e non tira nessun dado

#### Scenario: Prova senza d20

- **WHEN** il DM chiede una prova di Atletica e il personaggio ha +4
- **THEN** la scheda mostra «1d20+4» e non chiede nessun numero

### Requirement: Vantaggio e svantaggio con due dadi

Quando un tiro ha solo vantaggio o solo svantaggio, la scheda SHALL dirlo («2d20, tieni il più alto») e, quando il giocatore scrive i dadi, chiedere le facce di due dadi e tenere la migliore o la peggiore; se ci sono entrambi si annullano e chiede un solo dado. Più fonti di vantaggio non danno un terzo dado.

#### Scenario: Tiro salvezza con vantaggio

- **WHEN** un tiro salvezza su concentrazione ha vantaggio e il giocatore scrive 4 e 15
- **THEN** la scheda usa il 15

#### Scenario: Attacco con vantaggio

- **WHEN** il personaggio attacca con vantaggio contro CA 15 con +5 e il giocatore scrive 3 e 12
- **THEN** la scheda tiene il 12 e mostra «17: colpito»

#### Scenario: Vantaggio e svantaggio insieme

- **WHEN** il personaggio ha vantaggio da due fonti e svantaggio da una
- **THEN** la scheda dice di tirare un solo d20, perché vantaggio e svantaggio si annullano

### Requirement: Iniziativa scritta dal giocatore

La scheda SHALL dire cosa tirare per l'iniziativa (per esempio «1d20+3») e chiedere il d20 grezzo, da 1 a 20; mostra il bonus e il totale. Il primo tiro di iniziativa apre un combattimento in solitario, oppure scrive nell'ordine di iniziativa della campagna.

#### Scenario: Tiro di iniziativa

- **WHEN** il personaggio ha iniziativa +3 e il giocatore scrive 14
- **THEN** la scheda mostra +3 e il totale 17

#### Scenario: Iniziativa fuori dal d20

- **WHEN** il giocatore scrive 99 nel campo dell'iniziativa
- **THEN** la scheda non lo accetta e aspetta un numero da 1 a 20
