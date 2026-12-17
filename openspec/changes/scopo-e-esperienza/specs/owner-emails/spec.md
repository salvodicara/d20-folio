## ADDED Requirements

### Requirement: Email leggibili, con il riassunto in cima

Ogni email che l'app manda SHALL avere un oggetto che dice cosa c'è dentro, una frase di riassunto in cima e poi i dettagli in blocchi brevi; SHALL portare il marchio di d20 Folio e SHALL leggersi bene su telefono e su computer, anche con le immagini bloccate.

#### Scenario: Riassunto giornaliero del proprietario

- **WHEN** dall'ultimo riassunto ci sono 2 account nuovi e 1 errore
- **THEN** l'oggetto dice «2 account nuovi, 1 errore» e la prima riga dell'email lo ripete in una frase, prima dei dettagli

#### Scenario: Immagini bloccate

- **WHEN** il programma di posta non mostra le immagini
- **THEN** l'email resta leggibile e completa, con il nome d20 Folio in testo

### Requirement: Nella lingua di chi la riceve

Ogni email SHALL essere scritta in italiano o in inglese, nella lingua scelta da chi la riceve, con i termini ufficiali D&D 2024 di quella lingua.

#### Scenario: Destinatario in inglese

- **WHEN** chi riceve l'email ha scelto l'inglese
- **THEN** oggetto e testo sono in inglese

### Requirement: Smettere di ricevere un tipo di email

Ogni email SHALL avere in fondo un collegamento per non ricevere più quel tipo di email, che funziona con un solo tocco e senza accedere; dopo, l'app MUST NOT mandare più quel tipo di email a quella persona finché non lo riaccende.

#### Scenario: Disiscrizione

- **WHEN** chi riceve il riassunto giornaliero tocca «Non ricevere più questo riassunto»
- **THEN** vede una conferma in parole semplici e non riceve più il riassunto giornaliero

### Requirement: Nessuna email vuota

L'app MUST NOT mandare un'email quando non c'è niente di nuovo da dire.

#### Scenario: Giorno senza novità

- **WHEN** dall'ultimo riassunto non ci sono account nuovi né errori
- **THEN** quel giorno non arriva nessuna email
