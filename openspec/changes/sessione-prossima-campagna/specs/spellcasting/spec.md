## MODIFIED Requirements

### Requirement: Lanciare e scegliere il livello

Toccando «Lancia», la scheda SHALL lanciare subito se c'è un solo modo di pagare, altrimenti chiedere il livello dello slot dal livello base in su, con gli slot rimasti e l'anteprima dei danni o delle cure. Se resta un solo slot di livello più alto, lancia con quello e lo dice nell'avviso, con «Annulla». I trucchetti non spendono slot. Senza slot rimasti appare un avviso e non si lancia nulla.

#### Scenario: Due livelli disponibili

- **WHEN** il mago ha 2 slot di 1° livello e 1 di 2° e lancia Dardo incantato
- **THEN** la scheda chiede se usare uno slot di 1° o di 2° livello

#### Scenario: Resta solo uno slot più alto

- **WHEN** il mago non ha più slot di 1° livello, ha 1 slot di 2° e lancia Dardo incantato
- **THEN** l'avviso dice «Slot di 2° livello usato» e offre «Annulla»

### Requirement: Slot sul pannello delle risorse

Il pannello delle risorse SHALL mostrare gli slot come gemme, una riga per livello (gli slot del patto separati). Toccare una gemma piena spende uno slot e toccare una gemma vuota lo ripristina, ogni volta con un avviso «Annulla». Il totale per livello si cambia a mano nella scheda «Incantesimi».

#### Scenario: Slot speso a mano

- **WHEN** il personaggio ha 3 slot di 1° livello e il giocatore tocca una gemma piena
- **THEN** restano 2 slot e il registro scrive una riga per lo slot speso

#### Scenario: Slot ripristinato a mano

- **WHEN** il giocatore tocca una gemma vuota
- **THEN** lo slot torna disponibile e compare l'avviso con «Annulla»

### Requirement: Uno slot per turno in combattimento

In combattimento ogni incantesimo SHALL spegnere la moneta del suo tempo di lancio (Azione, Bonus o Reazione), e la scheda SHALL bloccare un secondo incantesimo con slot nello stesso turno, con un avviso. Fuori combattimento non c'è limite e nessuna moneta si spegne.

#### Scenario: Secondo incantesimo nel turno

- **WHEN** in combattimento il mago ha già lanciato un incantesimo di 1° livello e prova a lanciarne un altro con slot
- **THEN** la scheda lo blocca con un avviso

#### Scenario: Incantesimo da azione bonus

- **WHEN** in combattimento il chierico lancia un incantesimo con tempo di lancio di un'azione bonus
- **THEN** la moneta Bonus si spegne e Azione resta libera
