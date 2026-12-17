## ADDED Requirements

### Requirement: Ogni valore ha una spiegazione

Ogni valore che l'app mostra o cambia (CA, bonus per colpire, CD, un cambio di PF, una risorsa spesa, una condizione aggiunta o tolta, vantaggio, critico, effetti di un riposo) SHALL avere una spiegazione che si apre a richiesta. Questa è l'unica regola per le spiegazioni; le altre capacità aggiungono solo i loro scenari.

#### Scenario: Condizione aggiunta dall'app

- **WHEN** il personaggio scende a 0 PF e l'app aggiunge Privo di Sensi
- **THEN** la spiegazione della condizione cita la regola dei 0 PF e la sua fonte

### Requirement: Cosa contiene una spiegazione

Una spiegazione SHALL mostrare le parti del calcolo, ciascuna con il suo nome; la fonte di ogni parte con il suo testo breve leggibile sul posto; ogni correzione a mano o regola della casa, segnata come tale.

#### Scenario: Da dove viene la CA

- **WHEN** il giocatore tocca la CA 18
- **THEN** si apre «cotta di maglia 16 + scudo 2», con «Regole base 2024 · Classe Armatura» e il testo breve della regola

### Requirement: Tre tipi di fonte

Ogni fonte SHALL essere di uno di tre tipi. Ufficiale: libro, sezione o pagina, edizione, licenza e testo breve in italiano e in inglese. Homebrew: autore e revisione, con il testo nella lingua in cui l'autore l'ha scritto. Correzione a mano: chi l'ha fatta e quando.

#### Scenario: Fonte homebrew

- **WHEN** il giocatore apre la spiegazione del bonus della «Spada del gelo»
- **THEN** legge «Homebrew del DM · revisione 2» e il testo scritto dal DM, nella sua lingua

#### Scenario: Correzione a mano

- **WHEN** il giocatore apre una CA corretta a mano
- **THEN** la spiegazione dice chi l'ha corretta e quando, invece di una regola ufficiale

### Requirement: Spiegazione di un evento passato

La spiegazione di un evento passato (un danno, una condizione, una risorsa spesa) SHALL mostrare ciò che è stato salvato con l'evento: la revisione della regola applicata, i dati di partenza, le alternative scelte e il risultato. Una correzione successiva dei dati delle regole MUST NOT cambiare la spiegazione di un evento già avvenuto.

#### Scenario: Regola corretta dopo l'evento

- **WHEN** il chierico ha lanciato Guarigione ieri, poi i dati dell'incantesimo vengono corretti, e il giocatore apre la riga di ieri
- **THEN** la spiegazione mostra la regola come era quando la cura è avvenuta, con la sua revisione, e i PF di allora

### Requirement: Fonti private citate solo per nome

Per il contenuto del pacchetto privato, la spiegazione SHALL mostrare il testo della regola solo a chi ha accesso al pacchetto; il resto dell'app cita il libro solo per nome (`content-licensing`).

#### Scenario: Persona fuori dai gruppi

- **WHEN** una persona senza accesso al pacchetto apre una spiegazione
- **THEN** vede solo fonti e testi SRD o homebrew

### Requirement: Ogni valore dice quando si usa

La spiegazione di ogni valore della scheda SHALL dire anche, in una riga, quando quel valore si usa nel gioco, con parole semplici e senza spiegare i meccanismi dell'app.

#### Scenario: Quando si usa la Percezione

- **WHEN** il giocatore apre la spiegazione di «Percezione +4»
- **THEN** legge, oltre al calcolo e alla regola, una riga come «La usi quando il DM chiede se noti qualcosa»

#### Scenario: Quando si usa la CA

- **WHEN** il giocatore apre la spiegazione della CA
- **THEN** legge una riga come «Chi ti attacca deve ottenere almeno questo valore per colpirti»
