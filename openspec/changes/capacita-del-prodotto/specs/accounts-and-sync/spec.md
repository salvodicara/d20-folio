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

Due cambi allo stesso personaggio SHALL applicarsi nell'ordine in cui il server li accetta (ordine di accettazione); un cambio fatto senza rete è accettato quando la connessione torna. Ogni dispositivo mostra lo stesso risultato e il diario lo stesso ordine. Quando l'ordine cambia un esito con un limite (PF massimi, PF temporanei, l'ultimo uso di una risorsa), tutti vedono cosa è cambiato.

#### Scenario: Cura e danno al massimo

- **WHEN** il personaggio ha 20 PF su 20, il DM segna 8 danni e un attimo dopo il giocatore segna 5 di cura dal telefono
- **THEN** il personaggio ha 17 PF su entrambi i dispositivi (20 − 8 + 5), e il diario ha il danno prima della cura

#### Scenario: PF temporanei sostituiti

- **WHEN** il personaggio ha 5 PF temporanei, il DM segna 3 danni e un attimo dopo, da un altro dispositivo, arrivano 8 PF temporanei che il giocatore sceglie al posto di quelli che ha
- **THEN** il danno toglie 3 dei 5 temporanei e poi i nuovi li sostituiscono: il personaggio ha 8 PF temporanei e gli stessi PF, su entrambi i dispositivi

#### Scenario: Ultimo uso da due dispositivi

- **WHEN** il mago ha un solo slot di 3° livello e lo spende dal telefono e dal computer quasi insieme
- **THEN** il primo lancio accettato dal server spende lo slot; il secondo resta nel diario come eccezione alla regola («lo slot non c'era più») ed entrambi i dispositivi lo mostrano tra ciò che è cambiato

### Requirement: Cambi fuori linea

Senza connessione, i cambi di un giocatore al proprio personaggio SHALL restare in coda, anche durante uno scontro, e, al ritorno della connessione, aggiungersi dopo i cambi che la scheda condivisa ha già, nell'ordine in cui il giocatore li ha fatti. Se così cambia un esito già mostrato, tutti vedono cosa è cambiato.

#### Scenario: Partita senza rete

- **WHEN** il giocatore senza connessione spende uno slot e prende 4 danni, mentre il DM segna una cura di 6, poi la connessione torna
- **THEN** nel diario la cura del DM viene prima, poi lo slot e i 4 danni nell'ordine in cui il giocatore li ha fatti, e la scheda condivisa mostra il risultato di quell'ordine

### Requirement: Conflitto sullo stesso valore

Quando due cambi scrivono lo stesso valore (per esempio una CA scritta a mano), l'app SHALL mostrare entrambi i valori, tenere quello accettato per ultimo dal server e permettere di annullare la scelta.

#### Scenario: Due CA scritte a mano

- **WHEN** il giocatore fuori linea scrive 17 come CA e intanto il DM scrive 18, poi la connessione torna
- **THEN** il 17 arriva dopo il 18: l'app mostra 17 e 18, tiene 17 e il 18 si può riprendere annullando

### Requirement: Azioni condivise senza rete

Senza connessione, un'azione che tocca un altro personaggio o lo scontro condiviso (colpire un compagno, curarlo, passare il turno) MUST NOT partire: l'app SHALL dire «Serve la connessione per lo scontro condiviso» e non salvare nulla. I cambi al proprio personaggio restano possibili.

#### Scenario: Il DM senza rete

- **WHEN** il DM è senza connessione durante uno scontro e tocca «Passa il turno»
- **THEN** il turno non cambia, l'app mostra «Serve la connessione per lo scontro condiviso», e appena la connessione torna il DM può passare il turno

#### Scenario: Il proprio personaggio senza rete durante lo scontro

- **WHEN** il giocatore senza connessione segna 4 danni al proprio personaggio durante uno scontro
- **THEN** la sua scheda mostra subito i 4 danni, e al ritorno della connessione il danno entra nel diario dello scontro dopo gli eventi che il tavolo ha già

### Requirement: Azione condivisa in verifica

Se la connessione cade dopo l'invio di un'azione condivisa, prima della risposta del server, l'azione SHALL restare «in verifica» finché l'app non sa se il server l'ha accettata, anche dopo una chiusura dell'app. Nel frattempo l'app MUST NOT rimandarla da sola, e quel dispositivo MUST NOT avviare altre azioni condivise. Se il server non l'ha accettata, il giocatore sceglie se rimandarla.

#### Scenario: Conferma persa di un'azione condivisa

- **WHEN** il DM tocca «Passa il turno», il server accetta il cambio ma la conferma si perde perché la connessione cade, e il DM chiude e riapre l'app
- **THEN** finché manca la connessione l'azione è «in verifica» e il DM non può passare di nuovo il turno; al ritorno della connessione l'app trova il cambio accettato e il turno risulta passato una volta sola, senza chiedere nulla

#### Scenario: Azione condivisa non arrivata

- **WHEN** il DM tocca «Passa il turno» e la connessione cade prima che il cambio arrivi al server
- **THEN** l'azione è «in verifica»; al ritorno della connessione l'app la mostra come non salvata, con «Riprova» e «Scarta», e «Riprova» passa il turno una volta sola

### Requirement: Un'azione resta intera nell'ordine

Le righe di una stessa azione (per esempio un incantesimo ad area su più bersagli) SHALL stare insieme nel diario, nell'ordine dei loro passi, anche quando un'altra azione arriva nello stesso istante.

#### Scenario: Palla di fuoco e colpo nello stesso istante

- **WHEN** il mago lancia Palla di fuoco su due goblin e nello stesso istante il guerriero segna un colpo a uno dei due
- **THEN** il diario mostra i due danni della Palla di fuoco uno dopo l'altro, e il colpo del guerriero prima o dopo entrambi, mai in mezzo, uguale su ogni dispositivo

### Requirement: Ordine provvisorio e ordine definitivo

Un cambio SHALL vedersi subito sul dispositivo di chi lo fa. Finché il server non lo ha accettato, quel dispositivo SHALL segnarlo come provvisorio, con «In attesa della connessione» quando manca la rete. Gli altri dispositivi SHALL vederlo appena il server lo accetta, già nel suo posto definitivo. Quando il posto definitivo cambia un esito già mostrato, tutti vedono cosa è cambiato.

#### Scenario: Due ultimi slot quasi insieme

- **WHEN** il telefono mostra lo slot di 3° livello speso da un lancio segnato come provvisorio, e il server accetta prima un lancio fatto dal computer
- **THEN** su entrambi i dispositivi il lancio del computer spende lo slot, quello del telefono resta nel diario come eccezione («lo slot non c'era più») e la scheda lo mostra tra ciò che è cambiato

#### Scenario: Danno in attesa della connessione

- **WHEN** il giocatore senza connessione segna 4 danni al proprio personaggio
- **THEN** il suo telefono mostra subito i 4 danni con «In attesa della connessione», il DM non li vede ancora, e al ritorno della connessione entrambi li vedono nello stesso posto del diario

### Requirement: Cambi non salvati

Un cambio in coda che il server rifiuta (per esempio perché nel frattempo l'account è stato bloccato) MUST NOT sparire: l'app SHALL mostrarlo come non salvato, con «Riprova» e «Scarta».

#### Scenario: Campagna lasciata con cambi in coda

- **WHEN** un giocatore fa tre cambi al proprio personaggio senza connessione, e intanto il DM lo toglie dalla campagna
- **THEN** al ritorno della connessione i tre cambi si salvano nel diario del suo personaggio e nessuno sparisce; il tavolo della campagna non vede più quel personaggio

#### Scenario: Account bloccato con cambi in coda

- **WHEN** un giocatore fa tre cambi al proprio personaggio senza connessione, e intanto l'amministratore blocca il suo account
- **THEN** al ritorno della connessione l'app mostra «3 cambi non salvati» con «Riprova» e «Scarta», e nessun cambio sparisce senza una scelta del giocatore

#### Scenario: Conferma persa

- **WHEN** un cambio arriva al server ma la conferma si perde perché la connessione cade, e poi l'app si riapre
- **THEN** il cambio compare una volta sola nel diario e non come non salvato

### Requirement: Giocatore tolto dal DM

Quando il DM toglie un giocatore dalla campagna, la rimozione SHALL valere subito per tutti i personaggi di quel giocatore, anche in uno scontro aperto: da quel momento i compagni MUST NOT vedere la loro scheda e la loro storia né cambiarli, e lo scontro aperto non li elenca più (gli scontri già giocati: requisito sotto). Il giocatore SHALL tenere i suoi personaggi con tutta la loro storia e i cambi in coda; le sue azioni lasciate a metà nello scontro si annullano.

#### Scenario: Giocatore tolto durante lo scontro

- **WHEN** un giocatore ha tre personaggi nella campagna, uno in uno scontro aperto, ed è senza connessione con due cambi in coda quando il DM lo toglie dalla campagna
- **THEN** subito dopo nessun compagno vede o cambia i tre personaggi e lo scontro non elenca più il suo; al ritorno della connessione i due cambi si salvano nei diari dei suoi personaggi, e il giocatore vede ancora tutta la loro storia

### Requirement: Scontri giocati dopo una rimozione

Uno scontro già giocato SHALL restare intero per il tavolo anche dopo che il DM ha tolto un giocatore: mostra i risultati dei suoi personaggi turno per turno, e «dettaglio non disponibile» al posto della loro scheda e della loro storia.

#### Scenario: Scontro chiuso con un giocatore tolto

- **WHEN** il DM apre da un telefono nuovo uno scontro chiuso a cui partecipava il personaggio di un giocatore poi tolto dalla campagna
- **THEN** lo scontro si mostra subito intero, con i PF e le condizioni di quel personaggio a ogni turno come erano in gioco, e «dettaglio non disponibile» al posto della sua scheda e della sua storia

### Requirement: Account bloccato

Un account bloccato dall'amministratore SHALL vedersi rifiutare ogni scrittura, ogni lettura e ogni nuovo ascolto dalla sua richiesta successiva al server, anche con una sessione già aperta e senza un nuovo accesso; gli aggiornamenti in tempo reale già aperti SHALL fermarsi al più tardi quando l'app riceve il blocco.

#### Scenario: Blocco con l'app aperta

- **WHEN** l'amministratore blocca un account mentre quella persona ha l'app aperta in una campagna
- **THEN** il suo cambio successivo è rifiutato dal server e l'app le mostra che l'account è bloccato
