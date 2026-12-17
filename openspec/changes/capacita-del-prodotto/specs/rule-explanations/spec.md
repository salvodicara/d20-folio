## ADDED Requirements

### Requirement: Ogni valore spiegato con la sua regola

Ogni valore che l'app mostra o cambia (CA, bonus per colpire, CD, un cambio di PF, una risorsa spesa, una condizione aggiunta o tolta, vantaggio, critico, effetti di un riposo) SHALL aprirsi a richiesta in una spiegazione con: le parti del calcolo, ciascuna con il suo nome; la regola ufficiale da cui viene, citata con fonte e sezione o pagina e con il suo testo breve leggibile sul posto; ogni correzione a mano o regola della casa, segnata come tale. Nessun valore MUST restare senza spiegazione.

#### Scenario: Da dove viene la CA

- **WHEN** il giocatore tocca la CA 18
- **THEN** si apre «cotta di maglia 16 + scudo 2», con «Regole base 2024 · Classe Armatura» e il testo breve della regola

#### Scenario: Condizione aggiunta dall'app

- **WHEN** il personaggio scende a 0 PF e l'app aggiunge Privo di Sensi
- **THEN** la spiegazione della condizione cita la regola dei 0 PF e la sua fonte

### Requirement: Fonti private citate solo per nome

Per il contenuto del pacchetto privato, la spiegazione SHALL mostrare il testo della regola solo a chi ha accesso al pacchetto; il resto dell'app cita il libro solo per nome.

#### Scenario: Persona fuori dai gruppi

- **WHEN** una persona senza accesso al pacchetto apre una spiegazione
- **THEN** vede solo fonti e testi SRD o homebrew
