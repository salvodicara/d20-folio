## ADDED Requirements

### Requirement: SRD pubblico, pacchetto privato solo per i gruppi

Il contenuto SRD 5.2.1 SHALL essere disponibile a tutti. Il contenuto del pacchetto privato SHALL essere disponibile solo alle persone autorizzate dei gruppi del proprietario e MUST NOT raggiungere il repository pubblico.

#### Scenario: Utente esterno

- **WHEN** una persona fuori dai gruppi apre l'app
- **THEN** vede solo contenuto SRD e i propri contenuti homebrew

### Requirement: Accesso tolto

Quando una persona perde l'accesso al pacchetto privato, l'app SHALL smettere di mostrarle il contenuto privato e il suo testo dalla prima volta che si collega dopo la revoca, anche dalle copie salvate sul suo dispositivo.

#### Scenario: Accesso revocato

- **WHEN** una persona che aveva accesso lo perde e riapre l'app con la connessione
- **THEN** non vede più il testo del contenuto privato, nemmeno dalle copie sul dispositivo, e vede solo il nome del libro

### Requirement: Ricerca senza contenuto privato

La ricerca SHALL trovare il contenuto privato solo per chi ha accesso al pacchetto.

#### Scenario: Ricerca di una persona esterna

- **WHEN** una persona senza accesso cerca il nome di un incantesimo che esiste solo nel pacchetto privato
- **THEN** la ricerca non lo trova

### Requirement: Diario e resoconto condivisi

Nel diario e nel resoconto condivisi, una riga che riguarda contenuto privato SHALL mostrarsi a chi non ha accesso solo con una descrizione generica e il nome del libro.

#### Scenario: Riga di un incantesimo privato

- **WHEN** in una campagna un personaggio lancia un incantesimo del pacchetto privato e un membro senza accesso apre il diario
- **THEN** quel membro vede «incantesimo da un manuale» con il nome del libro, e non il nome né il testo dell'incantesimo
