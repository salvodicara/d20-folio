## MODIFIED Requirements

### Requirement: Cosa finisce nel diario

La scheda SHALL scrivere nel diario lanci e usi, condizioni prese o perse, concentrazione, Indebolimento, slot e risorse spesi o ripristinati, ispirazione, Azione, Azione bonus e Reazione spese o ridate, riposi, tiri contro la morte ed esiti degli attacchi. Ogni riga resta salvata e apre la spiegazione del cambio; il diario non si cancella.

#### Scenario: Uno slot speso

- **WHEN** il mago lancia Dardo incantato con uno slot di 1° livello
- **THEN** il diario mostra una riga con l'incantesimo e lo slot speso

#### Scenario: Niente cancellazione

- **WHEN** il giocatore cerca un modo di svuotare il diario
- **THEN** non lo trova: il diario si può solo correggere barrando righe

### Requirement: Annullare dal diario

Annullare un'azione, subito o più tardi, SHALL barrare la sua riga nel diario e togliere il suo effetto dalla scheda. La riga barrata resta leggibile e si può ripristinare, e ripristinarla rimette l'effetto.

#### Scenario: Lancio annullato

- **WHEN** il giocatore lancia Dardo incantato e poi lo annulla
- **THEN** lo slot torna disponibile e la riga resta nel diario, barrata

## ADDED Requirements

### Requirement: Diario per sessione

Il diario SHALL essere diviso per sessione di gioco. Si vede l'ultima sessione; le sessioni precedenti si aprono a richiesta, ciascuna con la sua data, e restano salvate.

#### Scenario: Sessione della settimana scorsa

- **WHEN** il giocatore apre il diario all'inizio di una nuova sessione
- **THEN** vede la sessione in corso e può aprire quella della settimana scorsa con tutte le sue righe

### Requirement: Righe sbagliate barrate

Qualsiasi riga sbagliata, non solo l'ultima, SHALL potersi barrare: resta leggibile e il suo effetto sparisce dalla scheda. Una riga barrata si può ripristinare.

#### Scenario: Cura registrata per errore

- **WHEN** il giocatore barra una cura da 6 PF registrata per errore tre azioni prima
- **THEN** la riga resta visibile barrata e il personaggio perde quei 6 PF
