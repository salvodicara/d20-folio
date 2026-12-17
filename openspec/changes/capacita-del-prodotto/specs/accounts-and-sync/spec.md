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

### Requirement: Ordine dei cambi

Due cambi allo stesso personaggio SHALL applicarsi nell'ordine in cui arrivano alla scheda condivisa; ogni dispositivo mostra lo stesso risultato e il diario lo stesso ordine. Quando l'ordine cambia un esito con un limite (PF massimi, PF temporanei, l'ultimo uso di una risorsa), tutti vedono cosa è cambiato.

#### Scenario: Cura e danno al massimo

- **WHEN** il personaggio ha 20 PF su 20, il DM segna 8 danni e un attimo dopo il giocatore segna 5 di cura dal telefono
- **THEN** il personaggio ha 17 PF su entrambi i dispositivi (20 − 8 + 5), e il diario ha il danno prima della cura

#### Scenario: PF temporanei sostituiti

- **WHEN** il personaggio ha 5 PF temporanei, il DM segna 3 danni e un attimo dopo, da un altro dispositivo, arrivano 8 PF temporanei che il giocatore sceglie al posto di quelli che ha
- **THEN** il danno toglie 3 dei 5 temporanei e poi i nuovi li sostituiscono: il personaggio ha 8 PF temporanei e gli stessi PF, su entrambi i dispositivi

#### Scenario: Ultimo uso da due dispositivi

- **WHEN** il mago ha un solo slot di 3° livello e lo spende dal telefono e dal computer quasi insieme
- **THEN** il primo lancio arrivato spende lo slot; il secondo resta nel diario come eccezione alla regola («lo slot non c'era più») ed entrambi i dispositivi lo mostrano tra ciò che è cambiato

### Requirement: Cambi fuori linea

Senza connessione, i cambi di un giocatore al proprio personaggio SHALL restare in coda e, al ritorno della connessione, aggiungersi dopo i cambi che la scheda condivisa ha già, nell'ordine in cui il giocatore li ha fatti. Se così cambia un esito già mostrato, tutti vedono cosa è cambiato.

#### Scenario: Partita senza rete

- **WHEN** il giocatore senza connessione spende uno slot e prende 4 danni, mentre il DM segna una cura di 6, poi la connessione torna
- **THEN** nel diario la cura del DM viene prima, poi lo slot e i 4 danni nell'ordine in cui il giocatore li ha fatti, e la scheda condivisa mostra il risultato di quell'ordine

### Requirement: Conflitto sullo stesso valore

Quando due cambi scrivono lo stesso valore (per esempio una CA scritta a mano), l'app SHALL mostrare entrambi i valori, tenere quello arrivato per ultimo alla scheda condivisa e permettere di annullare la scelta.

#### Scenario: Due CA scritte a mano

- **WHEN** il giocatore fuori linea scrive 17 come CA e intanto il DM scrive 18, poi la connessione torna
- **THEN** il 17 arriva dopo il 18: l'app mostra 17 e 18, tiene 17 e il 18 si può riprendere annullando
