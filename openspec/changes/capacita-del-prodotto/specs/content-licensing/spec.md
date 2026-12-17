## ADDED Requirements

### Requirement: SRD pubblico, pacchetto privato solo per i gruppi

Il contenuto SRD 5.2.1 SHALL essere disponibile a tutti. Il contenuto del pacchetto privato SHALL essere disponibile solo alle persone autorizzate dei gruppi del proprietario e MUST NOT raggiungere il repository pubblico.

#### Scenario: Utente esterno

- **WHEN** una persona fuori dai gruppi apre l'app
- **THEN** vede solo contenuto SRD e i propri contenuti homebrew

### Requirement: Accesso tolto

Quando una persona perde l'accesso al pacchetto privato, il server MUST rifiutarle ogni download del pacchetto dalla richiesta successiva, anche con una sessione già aperta; l'app SHALL smettere di mostrarle il contenuto privato e il suo testo dalla prima volta che si collega dopo la revoca, anche dalle copie salvate sul suo dispositivo.

#### Scenario: Accesso revocato

- **WHEN** una persona che aveva accesso lo perde e riapre l'app con la connessione
- **THEN** non vede più il testo del contenuto privato, nemmeno dalle copie sul dispositivo, e vede solo il nome del libro

#### Scenario: Revoca con la sessione aperta

- **WHEN** l'accesso di una persona è revocato mentre ha l'app aperta, e l'app prova a scaricare una nuova versione del pacchetto senza un nuovo accesso
- **THEN** il server rifiuta il download

### Requirement: Pacchetto scaricato dopo l'accesso

Per una persona dei gruppi con accesso, il pacchetto privato SHALL scaricarsi da solo subito dopo l'accesso, senza passi in più, e restare sul dispositivo per giocare senza connessione.

#### Scenario: Primo avvio di un amico

- **WHEN** un giocatore del gruppo con accesso entra con il suo account su un telefono nuovo
- **THEN** il contenuto del pacchetto è disponibile senza che lui faccia altro, e resta disponibile quando il telefono è senza connessione

#### Scenario: Accesso appena concesso

- **WHEN** il proprietario concede l'accesso a un giocatore che ha già l'app aperta, e il giocatore riapre la schermata del pacchetto
- **THEN** il pacchetto si scarica senza che il giocatore debba uscire e rientrare

### Requirement: Accesso mancante

Un membro di una campagna il cui DM ha accesso al pacchetto, se non ha accesso, SHALL vedere un messaggio chiaro e un pulsante «Richiedi accesso»; la richiesta SHALL arrivare al proprietario. Chi non è membro di una campagna così non vede nulla del pacchetto.

#### Scenario: Richiesta di accesso

- **WHEN** un amico, membro di una campagna il cui DM ha l'accesso, entra con un account che non ha l'accesso e tocca «Richiedi accesso»
- **THEN** l'app gli dice che la richiesta è partita, e il proprietario la vede con il nome dell'account

#### Scenario: Persona esterna senza richiesta

- **WHEN** una persona che non è membro di nessuna campagna con il pacchetto entra nell'app
- **THEN** non vede né il messaggio né «Richiedi accesso»

### Requirement: Ricerca senza contenuto privato

La ricerca SHALL trovare il contenuto privato solo per chi ha accesso al pacchetto.

#### Scenario: Ricerca di una persona esterna

- **WHEN** una persona senza accesso cerca il nome di un incantesimo che esiste solo nel pacchetto privato
- **THEN** la ricerca non lo trova

### Requirement: Diario e resoconto condivisi

Nel diario e nel resoconto condivisi, una riga che riguarda contenuto privato SHALL mostrarsi a chi non ha accesso solo con una descrizione generica e il nome del libro. Il suo effetto sulle schede (danni, PF, risorse, condizioni) SHALL essere lo stesso per chi ha l'accesso e per chi non lo ha.

#### Scenario: Riga di un incantesimo privato

- **WHEN** in una campagna un personaggio lancia un incantesimo del pacchetto privato e un membro senza accesso apre il diario
- **THEN** quel membro vede «incantesimo da un manuale» con il nome del libro, e non il nome né il testo dell'incantesimo

#### Scenario: Stesso effetto senza il pacchetto

- **WHEN** un incantesimo del pacchetto privato toglie 9 PF a un goblin, e un membro senza accesso apre lo scontro
- **THEN** quel membro vede il goblin con gli stessi PF che vede chi ha l'accesso
