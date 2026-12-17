## ADDED Requirements

### Requirement: Statistiche d'uso in parole semplici

Il pannello del proprietario SHALL mostrare le statistiche d'uso come poche cifre, ciascuna con un'etichetta in parole semplici e il confronto con il periodo precedente, e una frase di riassunto in cima. Nessuna cifra SHALL richiedere di conoscere il codice o il database per essere capita.

#### Scenario: Riassunto della settimana

- **WHEN** il proprietario apre il pannello
- **THEN** in cima legge una frase come «Questa settimana hanno giocato 9 persone in 2 campagne (una settimana fa: 7)», e sotto le cifre con la loro etichetta

#### Scenario: Nessun dato nel periodo

- **WHEN** nel periodo scelto nessuno ha usato l'app
- **THEN** il pannello dice «Nessuna attività in questo periodo» invece di mostrare grafici vuoti o zeri senza spiegazione

### Requirement: Solo conteggi aggregati

Le statistiche SHALL essere solo conteggi aggregati (per esempio persone attive, personaggi creati, sessioni giocate, errori). Le statistiche MUST NOT mostrare chi ha fatto cosa né il contenuto dei personaggi. La gestione degli account del pannello di oggi resta com'è e non fa parte delle statistiche.

#### Scenario: Una cifra non porta a una persona

- **WHEN** il proprietario tocca la cifra «12 personaggi creati questo mese»
- **THEN** vede come si divide nel tempo, ma non i nomi delle persone né dei personaggi

### Requirement: Google Analytics solo con consenso

L'app SHALL usare Google Analytics 4 (gratuito, tramite Firebase) solo dopo il consenso della persona, chiesto con un banner discreto in basso che non copre la scheda; senza consenso MUST NOT caricarlo. Per chi ha un account la scelta SHALL restare salvata nell'account e il banner MUST NOT ricomparire su altri dispositivi. Le cifre principali del pannello SHALL venire dai conteggi dell'app, esatti anche quando un blocco pubblicità ferma Google Analytics.

#### Scenario: Primo accesso

- **WHEN** un giocatore apre l'app per la prima volta
- **THEN** vede in basso «Statistiche anonime per migliorare l'app? Accetta / No grazie», può usare la scheda senza rispondere, e Google Analytics parte solo se tocca «Accetta»

#### Scenario: Altro dispositivo

- **WHEN** lo stesso giocatore, che aveva già risposto, entra con il suo account dal tablet
- **THEN** il banner non compare e vale la scelta salvata

#### Scenario: Cambiare idea

- **WHEN** il giocatore apre le impostazioni
- **THEN** trova «Statistiche anonime» e può accenderle o spegnerle con un tocco

### Requirement: A prova di errore e solo per il proprietario

Solo il proprietario SHALL vedere il pannello. Le statistiche SHALL essere solo da leggere: nessuna cifra o grafico SHALL avere un'azione che cambia dati. Il pannello SHALL essere completo su telefono e su computer.

#### Scenario: Un giocatore prova ad aprire il pannello

- **WHEN** un giocatore senza il ruolo di proprietario apre l'indirizzo del pannello
- **THEN** non vede nessuna statistica

#### Scenario: Tocco per sbaglio

- **WHEN** il proprietario tocca per sbaglio un grafico sul telefono
- **THEN** al massimo si apre il dettaglio di quella cifra; nessun dato cambia
