# Dadi veri

## Purpose

Il gruppo tira dadi veri al tavolo. La scheda non tira mai al posto del giocatore: chiede la faccia del dado, aggiunge i bonus e giudica il risultato.

## Requirements

### Requirement: La scheda non tira i dadi

Ogni tiro gestito dalla scheda (tiri contro la morte, tiri salvezza su concentrazione, Nascondersi, Cercare e simili) SHALL chiedere al giocatore la faccia del d20 tirato, da 1 a 20, poi aggiungere il bonus e mostrare l'esito in un avviso e nel diario.

> Nota: il numero parte da 10, quindi confermare senza cambiarlo registra un 10.

#### Scenario: Nascondersi

- **WHEN** il personaggio ha Furtività +5, sceglie Nascondersi e il giocatore scrive 11
- **THEN** il totale 16 supera la CD 15 e il personaggio diventa Invisibile, con «Annulla»

### Requirement: Vantaggio e svantaggio con due dadi

Quando un tiro ha solo vantaggio o solo svantaggio, la scheda SHALL chiedere le facce di due dadi e tenere la migliore o la peggiore; se ci sono entrambi si annullano e chiede un solo dado.

#### Scenario: Tiro salvezza con vantaggio

- **WHEN** un tiro salvezza su concentrazione ha vantaggio e il giocatore scrive 4 e 15
- **THEN** la scheda usa il 15

### Requirement: Iniziativa scritta dal giocatore

Il giocatore SHALL scrivere il d20 grezzo dell'iniziativa; la scheda mostra «+bonus = totale». Il primo tiro di iniziativa apre un combattimento in solitario, oppure scrive nella tabella di iniziativa della campagna.

> Nota: il campo accetta qualsiasi numero (anche 25 o 99), mentre gli altri tiri sono limitati a 1–20.

#### Scenario: Tiro di iniziativa

- **WHEN** il personaggio ha iniziativa +3 e il giocatore scrive 14
- **THEN** la scheda mostra «+3 = 17»

### Requirement: Attacchi giudicati dal giocatore

Per gli attacchi la scheda SHALL chiedere solo l'esito (Colpito, Mancato, Critico) e il totale dei danni tirati, senza chiedere la faccia del d20 e senza raddoppiare i dadi del critico.

#### Scenario: Critico con la spada lunga

- **WHEN** il giocatore attacca, tocca «Critico» e scrive 18
- **THEN** il diario registra un critico da 18 danni
