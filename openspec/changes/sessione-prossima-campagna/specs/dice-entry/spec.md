## RENAMED Requirements

- FROM: `### Requirement: La scheda non tira i dadi`
- TO: `### Requirement: Dado nell'app o dado vero`
- FROM: `### Requirement: Iniziativa scritta dal giocatore`
- TO: `### Requirement: Tiro di iniziativa`

## MODIFIED Requirements

### Requirement: Dado nell'app o dado vero

Ogni tiro della scheda (prove, tiri salvezza, attacchi, tiri contro la morte, concentrazione, Nascondersi e simili) SHALL offrire due strade: il dado animato nell'app con un tocco, oppure la faccia del dado vero scritta dal giocatore. Il campo parte vuoto con la tastiera numerica aperta e si conferma solo con un numero da 1 a 20. Poi la scheda aggiunge il bonus e mostra l'esito in un avviso e nel diario.

#### Scenario: Nascondersi

- **WHEN** il personaggio ha Furtività +5, sceglie Nascondersi e il giocatore scrive 11
- **THEN** il totale 16 supera la CD 15 e il personaggio diventa Invisibile, con un avviso per annullare

#### Scenario: Tiro nell'app

- **WHEN** il giocatore tocca Furtività +5 e sceglie il dado dell'app, che fa 9
- **THEN** la scheda mostra il dado animato, poi il totale 14 nell'avviso e nel diario

#### Scenario: Numero fuori dal d20

- **WHEN** il giocatore scrive 25 nel campo del d20
- **THEN** il pulsante di conferma resta spento finché il numero non è tra 1 e 20

### Requirement: Tiro di iniziativa

Il giocatore SHALL tirare l'iniziativa nell'app o scrivere il d20 grezzo, da 1 a 20; la scheda mostra il bonus e il totale. Il primo tiro di iniziativa apre un combattimento in solitario, oppure scrive nella tabella di iniziativa della campagna.

#### Scenario: Tiro di iniziativa

- **WHEN** il personaggio ha iniziativa +3 e il giocatore scrive 14
- **THEN** la scheda mostra +3 e il totale 17

#### Scenario: Iniziativa fuori dal d20

- **WHEN** il giocatore scrive 99 nel campo dell'iniziativa
- **THEN** la scheda non lo accetta e aspetta un numero da 1 a 20
