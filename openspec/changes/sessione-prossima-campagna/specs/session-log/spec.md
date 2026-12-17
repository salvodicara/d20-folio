## MODIFIED Requirements

### Requirement: Cosa finisce nel diario

La scheda SHALL scrivere nel diario lanci e usi, condizioni prese o perse, concentrazione, Indebolimento, slot e risorse spesi o ripristinati, ispirazione, Azione, Azione bonus e Reazione spese o ridate, riposi, tiri contro la morte, esiti degli attacchi e ogni eccezione alla regola scelta dal tavolo («Usa comunque», «Lancia comunque», «Riposa comunque»). Ogni riga resta salvata e apre la spiegazione del cambio; il diario non si cancella.

#### Scenario: Uno slot speso

- **WHEN** il mago lancia Dardo incantato con uno slot di 1° livello
- **THEN** il diario mostra una riga con l'incantesimo e lo slot speso

#### Scenario: Niente cancellazione

- **WHEN** il giocatore cerca un modo di svuotare il diario
- **THEN** non lo trova: il diario si può solo correggere barrando righe

### Requirement: Annullare dal diario

Qualsiasi riga del diario, non solo l'ultima, SHALL potersi annullare subito o più tardi, dentro la finestra d'annullamento e con il comportamento stabilito da `overrides-and-undo`: la riga resta leggibile e barrata, il suo effetto sparisce dalla scheda e una riga barrata si può ripristinare, rimettendo l'effetto.

#### Scenario: Lancio annullato

- **WHEN** il giocatore lancia Dardo incantato e poi lo annulla
- **THEN** lo slot torna disponibile e la riga resta nel diario, barrata

#### Scenario: Cura registrata per errore

- **WHEN** il giocatore barra una cura da 6 PF registrata per errore tre azioni prima, e nessuna delle azioni seguenti ha cambiato i PF
- **THEN** la riga resta visibile barrata e il personaggio perde quei 6 PF

#### Scenario: Riga ripristinata

- **WHEN** il giocatore ripristina la riga barrata della cura da 6 PF
- **THEN** la riga non è più barrata e il personaggio riprende quei 6 PF

### Requirement: Diario condiviso in campagna

In una campagna il diario del tavolo SHALL raccogliere le righe di tutti i personaggi. Ogni giocatore può annullare le righe del proprio personaggio; il DM può annullare qualsiasi riga della campagna. Ogni annullamento segue `overrides-and-undo` e la riga barrata dice chi l'ha barrata.

#### Scenario: Colpo barrato

- **WHEN** il DM barra la riga di un colpo da 8 danni subito da un personaggio che aveva 15 PF su 24 e ora ne ha 7, senza altri cambi di PF dopo
- **THEN** il personaggio torna a 15/24 e la riga barrata dice che l'ha barrata il DM

#### Scenario: Riga di un altro giocatore

- **WHEN** un giocatore prova ad annullare una riga del personaggio di un altro giocatore
- **THEN** la scheda non lo permette e dice che possono farlo solo il suo giocatore o il DM

## ADDED Requirements

### Requirement: Diario per sessione

Il diario SHALL essere diviso per sessione di gioco. Si vede l'ultima sessione; le sessioni precedenti si aprono a richiesta, ciascuna con la sua data, e restano salvate.

#### Scenario: Sessione della settimana scorsa

- **WHEN** il giocatore apre il diario all'inizio di una nuova sessione
- **THEN** vede la sessione in corso e può aprire quella della settimana scorsa con tutte le sue righe
