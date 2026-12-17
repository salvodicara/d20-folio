# Incantesimi e slot

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

Il giocatore lancia incantesimi dalla scheda «Incantesimi» o da «Combattimento». La scheda sceglie o chiede lo slot da spendere, controlla gli incantesimi preparati e tiene il conto degli slot.

## Requirements

### Requirement: Lanciare e scegliere il livello

Toccando «Lancia», la scheda SHALL lanciare subito se c'è un solo modo di pagare, altrimenti chiedere il livello dello slot dal livello base in su, con gli slot rimasti e l'anteprima dei danni o delle cure. I trucchetti non spendono slot. Senza slot rimasti appare un avviso e non si lancia nulla.

> Nota: se gli slot del livello base sono finiti e resta un solo livello più alto, la scheda lo spende senza chiedere.

#### Scenario: Due livelli disponibili

- **WHEN** il mago ha 2 slot di 1° livello e 1 di 2° e lancia Dardo incantato
- **THEN** la scheda chiede se usare uno slot di 1° o di 2° livello

### Requirement: Incantesimi preparati

Per le classi che preparano gli incantesimi, un incantesimo non preparato SHALL essere oscurato e senza «Lancia». Superare il numero di incantesimi preparati mostra solo un avviso e non blocca nulla.

#### Scenario: Incantesimo non preparato

- **WHEN** il chierico non ha preparato Cura ferite
- **THEN** la sua scheda è oscurata e il pulsante «Lancia» è disattivato

### Requirement: Rituali

Accanto a «Lancia» un pulsante «Rituale» SHALL lanciare un incantesimo rituale preparato senza spendere slot, ricordando i 10 minuti in più.

#### Scenario: Rituale senza slot

- **WHEN** il mago ha finito gli slot e lancia Individuazione del magico come rituale
- **THEN** l'incantesimo viene lanciato e nessuno slot cambia

### Requirement: Slot sul pannello delle risorse

Il pannello delle risorse SHALL mostrare gli slot come gemme, una riga per livello (gli slot del patto separati). Toccare una gemma piena spende uno slot con «Annulla»; toccare una gemma vuota lo ripristina. Il totale per livello si cambia a mano nella scheda «Incantesimi».

> Nota: ripristinare uno slot a mano non mostra l'avviso con «Annulla», spenderlo sì.

#### Scenario: Slot speso a mano

- **WHEN** il personaggio ha 3 slot di 1° livello e il giocatore tocca una gemma piena
- **THEN** restano 2 slot e il registro scrive una riga per lo slot speso

### Requirement: Uno slot per turno in combattimento

In combattimento la scheda SHALL bloccare un secondo incantesimo con slot nello stesso turno, con un avviso. Fuori combattimento non c'è limite.

> Nota: lanciare un incantesimo non consuma la moneta Azione o Bonus, nemmeno in combattimento.

#### Scenario: Secondo incantesimo nel turno

- **WHEN** in combattimento il mago ha già lanciato un incantesimo di 1° livello e prova a lanciarne un altro con slot
- **THEN** la scheda lo blocca con un avviso
