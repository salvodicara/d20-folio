## ADDED Requirements

### Requirement: Accessibile secondo WCAG 2.2 AA

Ogni schermata dell'app, il pannello del proprietario, l'avviso sulle statistiche e ogni email SHALL rispettare WCAG 2.2 livello AA. Questa è l'unica regola sull'accessibilità; i requisiti che seguono ne fissano i punti più a rischio, e le altre capacità aggiungono solo i loro scenari.

#### Scenario: Zoom al 200%

- **WHEN** un giocatore ingrandisce la pagina al 200% sul computer
- **THEN** la scheda, la ricerca e il pannello restano completi e leggibili, senza testo tagliato né scorrimento orizzontale, con il contrasto AA

### Requirement: Tutto con la tastiera

Ogni azione SHALL essere possibile con la sola tastiera, con il focus sempre visibile e senza trappole del focus.

#### Scenario: Avviso sulle statistiche con la tastiera

- **WHEN** una persona che usa solo la tastiera o il lettore di schermo incontra l'avviso sulle statistiche d'uso
- **THEN** lo raggiunge, ne sente il testo e sceglie con la tastiera; l'avviso non intrappola il focus e non copre la scheda

### Requirement: Nomi per il lettore di schermo

Ogni comando e ogni valore SHALL avere un nome letto dal lettore di schermo, che dice cosa è e non solo il numero.

#### Scenario: Lettore di schermo sulla scheda

- **WHEN** un giocatore con il lettore di schermo arriva sulla CA
- **THEN** sente «Classe Armatura 18» e che c'è una spiegazione da aprire, non solo «18»

### Requirement: Il focus nei dettagli aperti sul posto

Un dettaglio aperto sul posto SHALL ricevere il focus, chiudersi con Esc e restituire il focus al punto da cui è stato aperto.

#### Scenario: Dettaglio aperto con la tastiera

- **WHEN** un giocatore che usa solo la tastiera attiva «Percezione +4» e poi preme Esc
- **THEN** il focus entra nella spiegazione mentre è aperta e, alla chiusura, torna su «Percezione +4»
