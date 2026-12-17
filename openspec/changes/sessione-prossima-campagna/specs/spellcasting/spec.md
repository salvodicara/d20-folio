## RENAMED Requirements

- FROM: `### Requirement: Slot sul pannello delle risorse`
- TO: `### Requirement: Slot spesi e ripristinati a mano`

## MODIFIED Requirements

### Requirement: Lanciare e scegliere il livello

Lanciando un incantesimo, la scheda SHALL lanciare subito se c'è un solo modo di pagare, altrimenti chiedere il livello dello slot dal livello base in su, con gli slot rimasti e cosa tirare per danni o cure a quel livello. Se resta un solo slot di livello più alto, lancia con quello, lo dice e il lancio si può annullare. I trucchetti non spendono slot. Senza slot rimasti la scheda lo dice e offre «Lancia comunque», che non spende nulla e che il diario segna come eccezione alla regola.

#### Scenario: Due livelli disponibili

- **WHEN** il mago ha 2 slot di 1° livello e 1 di 2° e lancia Dardo incantato
- **THEN** la scheda chiede se usare uno slot di 1° o di 2° livello

#### Scenario: Resta solo uno slot più alto

- **WHEN** il mago non ha più slot di 1° livello, ha 1 slot di 2° e lancia Dardo incantato
- **THEN** la scheda dice «Slot di 2° livello usato» e il lancio si può annullare

#### Scenario: Senza slot

- **WHEN** il mago non ha più slot e prova a lanciare Dardo incantato
- **THEN** la scheda dice che non restano slot e offre «Lancia comunque»; se il giocatore lo sceglie, il diario segna il lancio come eccezione alla regola

### Requirement: Incantesimi preparati

Per le classi che preparano gli incantesimi, un incantesimo non preparato SHALL essere segnato come tale; lanciarlo mostra la regola e offre «Lancia comunque», che il diario segna come eccezione alla regola. Superare il numero di incantesimi preparati mostra solo un avviso e non blocca nulla.

#### Scenario: Incantesimo non preparato

- **WHEN** il chierico non ha preparato Cura ferite e prova a lanciarlo
- **THEN** la scheda dice che l'incantesimo non è preparato e offre «Lancia comunque»

### Requirement: Rituali

Un incantesimo rituale preparato SHALL potersi lanciare come rituale senza spendere slot, ricordando i 10 minuti in più. Il mago può lanciare come rituale anche un incantesimo rituale del suo libro che non ha preparato.

#### Scenario: Rituale senza slot

- **WHEN** il mago ha finito gli slot e lancia Individuazione del magico come rituale
- **THEN** l'incantesimo viene lanciato e nessuno slot cambia

#### Scenario: Rituale dal libro del mago

- **WHEN** il mago non ha preparato Identificare, che è nel suo libro, e lo lancia come rituale
- **THEN** l'incantesimo viene lanciato senza slot

### Requirement: Slot spesi e ripristinati a mano

Il giocatore SHALL vedere gli slot rimasti per livello (quelli del patto a parte) e poter spendere o ripristinare uno slot a mano; ogni cambio scrive una riga nel diario e si può annullare. Il totale per livello si corregge a mano.

#### Scenario: Slot speso a mano

- **WHEN** il personaggio ha 3 slot di 1° livello e il giocatore ne spende uno a mano
- **THEN** restano 2 slot e il diario scrive una riga per lo slot speso

#### Scenario: Slot ripristinato a mano

- **WHEN** il giocatore ripristina uno slot a mano
- **THEN** lo slot torna disponibile e il cambio si può annullare

### Requirement: Uno slot per turno in combattimento

In combattimento ogni incantesimo SHALL spendere l'elemento del turno del suo tempo di lancio (Azione, Azione bonus o Reazione). Quando il giocatore prova un secondo incantesimo con slot nello stesso turno, la scheda SHALL avvisare con la regola («in un turno si spende un solo slot») e offrire «Lancia comunque»; il lancio forzato va nel diario come eccezione alla regola. Fuori combattimento non c'è limite e nulla del turno si spende.

#### Scenario: Secondo incantesimo nel turno

- **WHEN** in combattimento il mago ha già lanciato un incantesimo di 1° livello e prova a lanciarne un altro con slot
- **THEN** la scheda avvisa che la regola permette un solo slot per turno e offre «Lancia comunque»

#### Scenario: Lancio forzato

- **WHEN** il giocatore sceglie «Lancia comunque»
- **THEN** l'incantesimo si lancia, lo slot si spende e il diario segna il lancio come eccezione alla regola

#### Scenario: Incantesimo da azione bonus

- **WHEN** in combattimento il chierico lancia un incantesimo con tempo di lancio di un'azione bonus
- **THEN** l'Azione bonus è spesa e l'Azione resta libera
