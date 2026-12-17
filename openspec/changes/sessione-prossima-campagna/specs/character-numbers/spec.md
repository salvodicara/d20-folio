## RENAMED Requirements

- FROM: `### Requirement: Modalità modifica e valori a mano`
- TO: `### Requirement: Valori scritti a mano`

## MODIFIED Requirements

### Requirement: Classe armatura con dettaglio

La scheda SHALL calcolare la CA dall'equipaggiamento indossato e dai privilegi. Quando più privilegi danno modi diversi di calcolare la CA base, ne vale uno solo: la scheda usa il più alto e il giocatore può sceglierne un altro. La spiegazione della CA si apre sempre, anche quando la CA ha una sola parte.

#### Scenario: Armatura di cuoio e scudo

- **WHEN** il personaggio ha DES 14, indossa un'armatura di cuoio e imbraccia uno scudo
- **THEN** la CA è 15 e la spiegazione mostra 11 + 2 + 2

#### Scenario: Senza armatura

- **WHEN** il personaggio ha DES 14 e nessuna armatura
- **THEN** la CA è 12 e la spiegazione mostra «10 + Destrezza +2» con la regola della CA base

#### Scenario: Due modi di calcolare la CA

- **WHEN** il personaggio senza armatura ha DES 14, COS 16 e Difesa senza armatura
- **THEN** la CA è 15 (10 + 2 + 3) invece di 12, e la spiegazione dice che vale un solo calcolo della CA base

### Requirement: Copertura

La copertura dipende da dove arriva l'attacco o l'effetto, e la scheda non conosce le posizioni. Il giocatore SHALL poter segnare la copertura contro un attacco o un effetto: mezza (+2 alla CA e ai tiri salvezza su Destrezza), tre quarti (+5) o totale (non può essere bersaglio diretto). La copertura segnata resta finché il giocatore non la toglie; la spiegazione dice che vale solo contro ciò che arriva dall'altro lato dell'ostacolo. Ogni cambio si può annullare.

#### Scenario: Riparo dietro un muretto

- **WHEN** il giocatore segna mezza copertura
- **THEN** la CA mostra +2 per la copertura, finché il giocatore non la toglie, e la spiegazione dice che vale solo contro attacchi dall'altro lato del muretto

#### Scenario: Copertura totale

- **WHEN** il giocatore segna copertura totale
- **THEN** la scheda mostra che il personaggio non può essere bersaglio diretto di ciò che arriva dall'altro lato

### Requirement: Caratteristiche, tiri salvezza e abilità

La scheda SHALL mostrare le sei caratteristiche con modificatore, punteggio e tiro salvezza, le 18 abilità con competenza o Maestria, e la Percezione, Intuizione e Indagine passive. Per ogni tiro salvezza e abilità la scheda dice cosa tirare (per esempio «1d20+5»).

#### Scenario: Tiro salvezza con competenza

- **WHEN** il personaggio di 5° livello ha FOR 14 ed è competente nei tiri salvezza su Forza
- **THEN** il tiro salvezza su Forza è +5 e la scheda dice «1d20+5»

#### Scenario: Maestria in un'abilità

- **WHEN** il personaggio di 5° livello ha DES 14 e Maestria in Furtività
- **THEN** Furtività è +8, e la sua spiegazione mostra «Destrezza +2, Maestria +6»

### Requirement: Valori scritti a mano

Il giocatore SHALL poter scrivere a mano CA, iniziativa, velocità, tiri salvezza e valori passivi, e cambiare la competenza nelle abilità; può sempre tornare al valore calcolato. Un valore a mano è segnato come tale ovunque compaia. L'Indebolimento vale anche sui valori a mano. Togliere una competenza data dalla classe mostra la regola e chiede conferma.

#### Scenario: CA scritta a mano

- **WHEN** il giocatore scrive 18 come CA e poi torna al valore calcolato
- **THEN** la CA torna al valore dato dall'equipaggiamento

#### Scenario: Competenza data dalla classe

- **WHEN** il giocatore toglie una competenza in un'abilità che viene dalla classe
- **THEN** la scheda dice che la classe la dà e chiede conferma; confermando, la competenza sparisce, segnata come scritta a mano, e il diario lo registra

#### Scenario: Valore a mano con Indebolimento

- **WHEN** il giocatore ha scritto a mano +6 nel tiro salvezza su Saggezza e il personaggio arriva a Indebolimento 1
- **THEN** il tiro salvezza mostra +4, segnato come scritto a mano

## ADDED Requirements

### Requirement: Ogni numero della scheda apre la sua spiegazione

Come stabilisce `rule-explanations`, toccare un numero della scheda (CA, iniziativa, velocità, PF, caratteristiche, tiri salvezza, abilità, passivi, bonus per colpire, danni e CD) o il suo nome SHALL aprire sul posto la sua spiegazione, scritta tutta nella lingua scelta.

#### Scenario: Velocità ridotta

- **WHEN** il personaggio con velocità 9 metri è a Indebolimento 1 e il giocatore apre la velocità
- **THEN** la spiegazione mostra «9 m − 1,5 m (Indebolimento 1) = 7,5 m» e cita la regola dell'Indebolimento

#### Scenario: Percezione passiva

- **WHEN** il giocatore tocca il nome «Percezione passiva»
- **THEN** la spiegazione mostra «10 + Percezione +4» e la regola dei valori passivi

#### Scenario: Spiegazione in italiano

- **WHEN** la lingua è l'italiano e il giocatore apre la spiegazione di un tiro salvezza senza competenza
- **THEN** la spiegazione usa solo parole italiane, per esempio «Forza +2»
