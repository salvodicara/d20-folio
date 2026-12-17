## ADDED Requirements

### Requirement: I personaggi salvati non si perdono mai

I personaggi e le campagne SHALL restare intatti a ogni aggiornamento dell'app; nessun cambio ai dati salvati dei giocatori avviene senza il sì del proprietario.

#### Scenario: Nuova versione

- **WHEN** esce una nuova versione dell'app
- **THEN** ogni personaggio esistente si apre con livello, inventario e note di prima

### Requirement: Una versione vecchia non sovrascrive dati nuovi

Quando la forma dei dati salvati cambia, una scheda aperta con la versione precedente dell'app, o un suo cambio in coda fuori linea, MUST NOT sovrascrivere i dati nella forma nuova: l'app chiede di ricaricare e nessun cambio del giocatore va perso.

#### Scenario: Scheda rimasta aperta

- **WHEN** un giocatore ha la scheda aperta da ieri, i dati salvati passano alla forma nuova e lui segna 5 danni
- **THEN** l'app chiede di ricaricare, e dopo il ricaricamento i 5 danni sono applicati alla scheda nella forma nuova
