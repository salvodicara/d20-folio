## ADDED Requirements

### Requirement: Email chiare, con il riassunto in cima

Ogni email che l'app manda SHALL avere un oggetto che dice cosa c'è dentro, una frase di riassunto in cima e poi i dettagli in blocchi brevi. L'aspetto (marchio, modello unico, leggibilità nei programmi di posta e con le immagini bloccate) è di `brand-touchpoints`.

#### Scenario: Riassunto giornaliero del proprietario

- **WHEN** dall'ultimo riassunto ci sono 2 account nuovi e 1 errore
- **THEN** l'oggetto dice «2 account nuovi, 1 errore» e la prima riga dell'email lo ripete in una frase, prima dei dettagli

### Requirement: Nella lingua di chi la riceve

Ogni email SHALL essere scritta in italiano o in inglese, nella lingua scelta da chi la riceve, con i termini ufficiali D&D 2024 di quella lingua.

#### Scenario: Destinatario in inglese

- **WHEN** chi riceve l'email ha scelto l'inglese
- **THEN** oggetto e testo sono in inglese

### Requirement: Smettere di ricevere un riassunto facoltativo

Ogni riassunto facoltativo (per esempio il riassunto giornaliero) SHALL avere in fondo un collegamento per non riceverlo più, che funziona con un solo tocco e senza accedere; dopo, l'app MUST NOT mandare più quel riassunto a quella persona finché non lo riaccende. I messaggi essenziali (sicurezza dell'account, recupero dell'accesso) SHALL arrivare sempre e non hanno questo collegamento.

#### Scenario: Disiscrizione

- **WHEN** chi riceve il riassunto giornaliero tocca «Non ricevere più questo riassunto»
- **THEN** vede una conferma in parole semplici e non riceve più il riassunto giornaliero

#### Scenario: Messaggio essenziale dopo la disiscrizione

- **WHEN** chi si è disiscritto dal riassunto chiede di recuperare l'accesso al suo account
- **THEN** l'email di recupero arriva comunque

### Requirement: Nessuna email vuota

L'app MUST NOT mandare un riassunto quando non c'è niente di nuovo da dire.

#### Scenario: Giorno senza novità

- **WHEN** dall'ultimo riassunto non ci sono account nuovi né errori
- **THEN** quel giorno non arriva nessuna email
