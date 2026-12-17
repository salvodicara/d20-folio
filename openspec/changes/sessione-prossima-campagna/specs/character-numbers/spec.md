## MODIFIED Requirements

### Requirement: Caratteristiche, tiri salvezza e abilità

La scheda SHALL mostrare le sei caratteristiche con modificatore, punteggio e tiro salvezza, le 18 abilità con competenza o Maestria, e la Percezione, Intuizione e Indagine passive. Ogni tiro salvezza e ogni abilità si può tirare (dado nell'app o dado vero) e apre il suo dettaglio, scritto tutto nella lingua scelta.

#### Scenario: Tiro salvezza con competenza

- **WHEN** il personaggio di 5° livello ha FOR 14 ed è competente nei tiri salvezza su Forza
- **THEN** il tiro salvezza su Forza è +5

#### Scenario: Maestria in un'abilità

- **WHEN** il personaggio di 5° livello ha DES 14 e Maestria in Furtività
- **THEN** Furtività è +8, e il suo dettaglio mostra «Destrezza +2, Maestria +6»

#### Scenario: Dettaglio in italiano

- **WHEN** la lingua è l'italiano e il giocatore apre il dettaglio di un tiro salvezza senza competenza
- **THEN** il dettaglio usa solo parole italiane, per esempio «Forza +2»

### Requirement: Modalità modifica e valori a mano

In modalità modifica (la matita) il giocatore SHALL poter scrivere a mano CA, iniziativa, velocità (in metri in italiano), tiri salvezza e valori passivi, e cambiare la competenza nelle abilità; una freccia riporta il valore calcolato. In gioco un valore scritto a mano ha un segno visibile e il suo dettaglio dice «scritto a mano». L'Indebolimento si applica allo stesso modo ai valori calcolati e a quelli scritti a mano.

#### Scenario: CA scritta a mano

- **WHEN** il giocatore scrive 18 come CA e poi tocca la freccia
- **THEN** la CA torna al valore calcolato dall'equipaggiamento

#### Scenario: Competenza data dalla classe

- **WHEN** una competenza in un'abilità viene dalla classe
- **THEN** il giocatore può alzarla a Maestria ma non toglierla

#### Scenario: Valore a mano con Indebolimento

- **WHEN** il giocatore ha scritto a mano +6 nel tiro salvezza su Saggezza e il personaggio arriva a Indebolimento 1
- **THEN** il tiro salvezza mostra +4 con il segno del valore a mano

## ADDED Requirements

### Requirement: Ogni numero apre il suo dettaglio

Ogni numero della scheda (CA, iniziativa, velocità, PF, caratteristiche, tiri salvezza, abilità, passivi, bonus per colpire, danni e CD) SHALL aprire in loco il suo dettaglio: le parti che lo compongono, con il nome della fonte, e i valori scritti a mano. I numeri che si tirano offrono sia il tiro sia il dettaglio.

#### Scenario: Velocità ridotta

- **WHEN** il personaggio con velocità 9 metri è a Indebolimento 1 e il giocatore apre la velocità
- **THEN** il dettaglio mostra «9 m − 1,5 m (Indebolimento 1) = 7,5 m»

#### Scenario: Percezione passiva

- **WHEN** il giocatore apre la Percezione passiva 14
- **THEN** il dettaglio mostra «10 + Percezione +4»
