# Numeri del personaggio

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

La scheda calcola e mostra i numeri che servono al tavolo: classe armatura (CA), iniziativa, velocità, caratteristiche, tiri salvezza, abilità e valori passivi. Il giocatore vede da dove viene ogni numero e può sempre scriverne uno a mano.

## Requirements

### Requirement: Classe armatura con dettaglio

La scheda SHALL calcolare la CA dall'equipaggiamento indossato e, toccando il numero, mostrare le parti che la compongono (con il nome dell'oggetto) quando le parti sono almeno due.

#### Scenario: Armatura di cuoio e scudo

- **WHEN** il personaggio ha DES 14, indossa un'armatura di cuoio e imbraccia uno scudo
- **THEN** la CA è 15 e il dettaglio mostra 11 + 2 + 2

### Requirement: Copertura

Un pulsante sulla CA SHALL far passare la copertura da nessuna a metà, a tre quarti e di nuovo a nessuna. La copertura dura fino al prossimo turno del personaggio e ogni cambio si può annullare.

#### Scenario: Riparo dietro un muretto

- **WHEN** il giocatore tocca una volta il pulsante copertura
- **THEN** la CA segna mezza copertura fino al suo prossimo turno

### Requirement: Iniziativa

La scheda SHALL mostrare il bonus di iniziativa con il suo dettaglio e un segno di vantaggio o svantaggio calcolato da privilegi e condizioni (se ci sono entrambi si annullano).

#### Scenario: Iniziativa con Allerta

- **WHEN** il personaggio di 1° livello ha DES 16 e il talento Allerta
- **THEN** l'iniziativa è +5

### Requirement: Caratteristiche, tiri salvezza e abilità

La scheda SHALL mostrare le sei caratteristiche con modificatore, punteggio e tiro salvezza, le 18 abilità con competenza o Maestria, e la Percezione, Intuizione e Indagine passive. Passando o toccando un tiro salvezza si apre il suo dettaglio.

> Nota: le abilità non hanno un dettaglio in modalità gioco, e il dettaglio di un tiro salvezza semplice mostra parole inglesi («mod», «PB») anche in italiano.

#### Scenario: Tiro salvezza con competenza

- **WHEN** il personaggio di 5° livello ha FOR 14 ed è competente nei tiri salvezza su Forza
- **THEN** il tiro salvezza su Forza è +5

#### Scenario: Maestria in un'abilità

- **WHEN** il personaggio di 5° livello ha DES 14 e Maestria in Furtività
- **THEN** Furtività è +8

### Requirement: Modalità modifica e valori a mano

In modalità modifica (la matita) il giocatore SHALL poter scrivere a mano CA, iniziativa, velocità (in metri in italiano), tiri salvezza e valori passivi, e cambiare la competenza nelle abilità; una freccia riporta il valore calcolato.

> Nota: lo sfinimento tocca i valori scritti a mano in modo incoerente, e in gioco un valore a mano non ha alcun segno.

#### Scenario: CA scritta a mano

- **WHEN** il giocatore scrive 18 come CA e poi tocca la freccia
- **THEN** la CA torna al valore calcolato dall'equipaggiamento

#### Scenario: Competenza data dalla classe

- **WHEN** una competenza in un'abilità viene dalla classe
- **THEN** il giocatore può alzarla a Maestria ma non toglierla
