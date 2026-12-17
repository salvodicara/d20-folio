## ADDED Requirements

### Requirement: I propri personaggi su ogni dispositivo

Una persona SHALL accedere con il suo account e trovare i suoi personaggi e le sue campagne su telefono e computer, aggiornati.

#### Scenario: Dal telefono al computer

- **WHEN** il giocatore cambia i PF dal telefono e poi apre il computer
- **THEN** il computer mostra gli stessi PF

### Requirement: Cambi di PF e risorse che si sommano

I cambi di PF e di risorse SHALL essere eventi: due cambi fatti nello stesso momento da persone o dispositivi diversi si applicano entrambi, senza che uno cancelli l'altro.

#### Scenario: Danni da due dispositivi

- **WHEN** il giocatore segna 5 danni dal telefono e nello stesso momento il DM segna 3 danni allo stesso personaggio
- **THEN** il personaggio perde 8 PF e il diario ha due righe

### Requirement: Cambi fuori linea

Senza connessione, i cambi di un giocatore al proprio personaggio SHALL restare in coda e applicarsi in ordine al ritorno della connessione.

#### Scenario: Partita senza rete

- **WHEN** il giocatore senza connessione spende uno slot e prende 4 danni, poi la connessione torna
- **THEN** lo slot e i 4 danni compaiono sulla scheda condivisa e nel diario, nell'ordine in cui sono avvenuti

### Requirement: Conflitto sullo stesso valore

Quando due cambi fuori linea scrivono lo stesso valore (per esempio una CA scritta a mano), l'app SHALL mostrare entrambi i valori, tenere il più recente e permettere di annullare la scelta.

#### Scenario: Due CA scritte a mano

- **WHEN** il giocatore fuori linea scrive 17 come CA e intanto il DM scrive 18, poi la connessione torna
- **THEN** l'app mostra 17 e 18, tiene quello scritto per ultimo e l'altro si può riprendere annullando
