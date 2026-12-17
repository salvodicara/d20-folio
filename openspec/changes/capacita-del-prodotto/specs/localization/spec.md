## ADDED Requirements

### Requirement: Italiano e inglese

Ogni testo dell'app e ogni contenuto ufficiale SHALL esistere in italiano e in inglese, con i termini ufficiali D&D 2024 di ciascuna lingua; i testi scritti dagli utenti (nomi, note, testi homebrew) restano nella lingua dell'autore, dentro un'interfaccia comunque bilingue. Cambiare lingua MUST NOT cambiare il personaggio.

#### Scenario: Cambio lingua

- **WHEN** il giocatore passa dall'italiano all'inglese
- **THEN** ogni etichetta cambia lingua e il personaggio resta identico

#### Scenario: Homebrew non tradotto

- **WHEN** il giocatore passa all'inglese e possiede la «Spada del gelo» scritta dal DM in italiano
- **THEN** etichette e spiegazioni dell'app sono in inglese, mentre nome e testo della spada restano in italiano come li ha scritti il DM
