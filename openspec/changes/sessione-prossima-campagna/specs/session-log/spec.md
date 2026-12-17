## MODIFIED Requirements

### Requirement: Cosa finisce nel diario

La scheda SHALL scrivere nel diario lanci e usi, condizioni prese o perse, concentrazione, Indebolimento, slot e risorse spesi o ripristinati, ispirazione, monete del turno, riposi, tiri contro la morte ed esiti degli attacchi. Ogni riga resta salvata; non esiste un pulsante per cancellare il diario.

#### Scenario: Uno slot speso

- **WHEN** il mago lancia Dardo incantato con uno slot di 1° livello
- **THEN** il diario mostra una riga con l'incantesimo e lo slot speso

#### Scenario: Niente cancellazione

- **WHEN** il giocatore apre il diario
- **THEN** non trova nessun «Cancella Registro»

## ADDED Requirements

### Requirement: Diario per sessione

Il diario SHALL essere diviso per sessione di gioco. Si vede l'ultima sessione; le sessioni precedenti si aprono a richiesta, ciascuna con la sua data, e restano salvate.

#### Scenario: Sessione della settimana scorsa

- **WHEN** il giocatore apre il diario all'inizio di una nuova sessione
- **THEN** vede la sessione in corso e può aprire quella della settimana scorsa con tutte le sue righe

### Requirement: Righe sbagliate barrate

Una riga sbagliata SHALL essere barrata, non cancellata: resta leggibile e annulla il suo effetto sulla scheda. Una riga barrata si può ripristinare.

#### Scenario: Cura registrata per errore

- **WHEN** il giocatore barra una cura da 6 PF registrata per errore
- **THEN** la riga resta visibile barrata e il personaggio perde quei 6 PF
