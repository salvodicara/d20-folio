## ADDED Requirements

### Requirement: Uno stile solo, ovunque si veda d20 Folio

Ogni punto in cui qualcuno vede d20 Folio fuori dalla scheda (email, anteprima di un link condiviso, icona dell'app installata, schermata d'accesso, pagina di errore o «non trovato», pagina di caricamento) SHALL usare lo stesso stile dell'app: logo, colori, caratteri e tono. Nessuno di questi punti SHALL mostrare la grafica predefinita di un servizio esterno.

#### Scenario: Pagina che non esiste

- **WHEN** qualcuno apre un indirizzo di d20 Folio che non esiste
- **THEN** vede una pagina nello stile dell'app che dice «Questa pagina non c'è» e un pulsante per tornare alla home, non una pagina di errore generica del server

### Requirement: Anteprima curata dei link condivisi

Un link a d20 Folio condiviso su WhatsApp, Telegram, Discord o un social SHALL mostrare un'anteprima curata: titolo, una frase di descrizione e un'immagine nello stile dell'app, nella lingua della pagina. L'anteprima MUST NOT mostrare dati privati di un personaggio o di una campagna, né contenuti del pacchetto privato.

#### Scenario: Link all'app su WhatsApp

- **WHEN** il proprietario incolla il link di d20 Folio in una chat WhatsApp
- **THEN** la chat mostra l'immagine di d20 Folio, il titolo «d20 Folio» e la frase che dice in breve cosa fa, non un riquadro vuoto o il solo indirizzo

#### Scenario: Link d'invito a una campagna

- **WHEN** un DM condivide su Discord il link d'invito alla sua campagna
- **THEN** l'anteprima dice «Invito a una campagna su d20 Folio» con l'immagine dell'app, senza nome della campagna né dei personaggi

### Requirement: Le email hanno lo stile dell'app

Ogni email dell'app SHALL usare l'impaginazione, il logo e i colori dell'app, con un modello unico condiviso da tutte le email, e SHALL restare leggibile e completa nei principali programmi di posta (Gmail, Apple Mail, Outlook) su telefono e su computer, anche con le immagini bloccate. Questa è l'unica regola sull'aspetto delle email; `owner-emails` ne fissa il contenuto.

#### Scenario: Email di errore del giorno

- **WHEN** il proprietario apre in Gmail l'email giornaliera degli errori
- **THEN** vede l'intestazione con il logo di d20 Folio, il riassunto in una frase e gli errori in blocchi ordinati, non testo grezzo o tabelle sformattate

#### Scenario: Immagini bloccate

- **WHEN** il programma di posta non mostra le immagini
- **THEN** l'email resta leggibile e completa, con il nome d20 Folio in testo
