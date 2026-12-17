# Registro della sessione

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

In fondo alla scheda «Combattimento» il «Registro Azioni» elenca quello che il personaggio ha fatto: incantesimi, usi, condizioni, colpi, tiri salvezza. Serve a ricordare e a correggere.

## Requirements

### Requirement: Cosa finisce nel diario

La scheda SHALL scrivere nel diario lanci e usi, condizioni prese o perse, concentrazione, Indebolimento, slot e risorse spesi o ripristinati, ispirazione, tiri contro la morte ed esiti degli attacchi. Mostra le ultime 30 righe e ne conserva fino a 200; i riposi non lo cancellano.

> Nota: «Cancella Registro» cancella tutto subito, senza conferma e senza «Annulla».

#### Scenario: Uno slot speso

- **WHEN** il mago lancia Dardo incantato con uno slot di 1° livello
- **THEN** il diario mostra una riga con l'incantesimo e lo slot speso

### Requirement: Annullare dal diario

Annullare un'azione (avviso, pulsante in alto o ⌘Z) SHALL togliere insieme la riga del diario e il cambiamento sulla scheda.

#### Scenario: Lancio annullato

- **WHEN** il giocatore lancia Dardo incantato e poi tocca «Annulla»
- **THEN** lo slot torna disponibile e la riga sparisce dal diario

### Requirement: Diario condiviso in campagna

In una campagna il pannello SHALL mostrare il diario condiviso del tavolo, senza «Cancella Registro». Barrare una riga di colpo, cura o condizione nella Cronaca della campagna annulla il suo effetto sulla scheda.

#### Scenario: Colpo barrato

- **WHEN** il master barra la riga di un colpo da 8 danni subito da un personaggio che aveva 15 PF su 24 e ora ne ha 7
- **THEN** il personaggio torna a 15/24
