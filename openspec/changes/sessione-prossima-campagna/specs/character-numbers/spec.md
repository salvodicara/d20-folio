## RENAMED Requirements

- FROM: `### Requirement: Modalità modifica e valori a mano`
- TO: `### Requirement: Valori scritti a mano`

## MODIFIED Requirements

### Requirement: Copertura

Il giocatore SHALL poter segnare la copertura del personaggio: nessuna, mezza (+2 alla CA e ai tiri salvezza su Destrezza), tre quarti (+5) o totale (non può essere bersaglio diretto di attacchi e incantesimi). La copertura dura fino al prossimo turno del personaggio e ogni cambio si può annullare.

#### Scenario: Riparo dietro un muretto

- **WHEN** il giocatore segna mezza copertura
- **THEN** la CA sale di 2 fino al suo prossimo turno e la spiegazione della CA lo dice

#### Scenario: Copertura totale

- **WHEN** il giocatore segna copertura totale
- **THEN** la scheda mostra che il personaggio non può essere bersaglio diretto fino al suo prossimo turno

### Requirement: Caratteristiche, tiri salvezza e abilità

La scheda SHALL mostrare le sei caratteristiche con modificatore, punteggio e tiro salvezza, le 18 abilità con competenza o Maestria, e la Percezione, Intuizione e Indagine passive. Per ogni tiro salvezza e abilità la scheda dice cosa tirare (per esempio «1d20+5»); ognuno apre la sua spiegazione, scritta tutta nella lingua scelta.

#### Scenario: Tiro salvezza con competenza

- **WHEN** il personaggio di 5° livello ha FOR 14 ed è competente nei tiri salvezza su Forza
- **THEN** il tiro salvezza su Forza è +5 e la scheda dice «1d20+5»

#### Scenario: Maestria in un'abilità

- **WHEN** il personaggio di 5° livello ha DES 14 e Maestria in Furtività
- **THEN** Furtività è +8, e la sua spiegazione mostra «Destrezza +2, Maestria +6»

#### Scenario: Spiegazione in italiano

- **WHEN** la lingua è l'italiano e il giocatore apre la spiegazione di un tiro salvezza senza competenza
- **THEN** la spiegazione usa solo parole italiane, per esempio «Forza +2»

### Requirement: Valori scritti a mano

Il giocatore SHALL poter scrivere a mano CA, iniziativa, velocità (in metri in italiano), tiri salvezza e valori passivi, e cambiare la competenza nelle abilità; può sempre tornare al valore calcolato. Un valore scritto a mano è segnato come tale ovunque compaia, e la sua spiegazione dice «scritto a mano». L'Indebolimento si applica allo stesso modo ai valori calcolati e a quelli scritti a mano.

#### Scenario: CA scritta a mano

- **WHEN** il giocatore scrive 18 come CA e poi torna al valore calcolato
- **THEN** la CA torna al valore dato dall'equipaggiamento

#### Scenario: Competenza data dalla classe

- **WHEN** una competenza in un'abilità viene dalla classe
- **THEN** il giocatore può alzarla a Maestria ma non toglierla

#### Scenario: Valore a mano con Indebolimento

- **WHEN** il giocatore ha scritto a mano +6 nel tiro salvezza su Saggezza e il personaggio arriva a Indebolimento 1
- **THEN** il tiro salvezza mostra +4, segnato come scritto a mano

## ADDED Requirements

### Requirement: Ogni numero apre la sua spiegazione

Toccare un numero della scheda (CA, iniziativa, velocità, PF, caratteristiche, tiri salvezza, abilità, passivi, bonus per colpire, danni e CD) o il suo nome SHALL aprire sul posto la sua spiegazione: le parti che lo compongono, ciascuna con il suo nome, la regola ufficiale da cui viene con la fonte, e i valori scritti a mano segnati come tali.

#### Scenario: Velocità ridotta

- **WHEN** il personaggio con velocità 9 metri è a Indebolimento 1 e il giocatore apre la velocità
- **THEN** la spiegazione mostra «9 m − 1,5 m (Indebolimento 1) = 7,5 m» e cita la regola dell'Indebolimento

#### Scenario: Percezione passiva

- **WHEN** il giocatore tocca il nome «Percezione passiva»
- **THEN** la spiegazione mostra «10 + Percezione +4» e la regola dei valori passivi
