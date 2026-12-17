## ADDED Requirements

### Requirement: Statistiche d'uso in parole semplici

Il pannello del proprietario SHALL mostrare le statistiche d'uso come poche cifre, ciascuna con un'etichetta in parole semplici e il confronto con il periodo precedente, e una frase di riassunto in cima. Nessuna cifra SHALL richiedere di conoscere il codice o il database per essere capita.

#### Scenario: Riassunto della settimana

- **WHEN** il proprietario apre il pannello
- **THEN** in cima legge una frase come «Questa settimana: 9 persone attive, 2 sessioni giocate (la settimana scorsa: 7 persone, 2 sessioni)», e sotto le cifre con la loro etichetta

### Requirement: Periodi delle statistiche

Ogni cifra SHALL riferirsi a un periodo: la settimana da lunedì a domenica o il mese di calendario, nel fuso orario Europe/Rome.

#### Scenario: Sessione a cavallo della mezzanotte di domenica

- **WHEN** una sessione ha righe dalle 21 di domenica all'1 di lunedì, ora italiana
- **THEN** conta come sessione giocata sia nella settimana che finisce sia in quella che comincia

### Requirement: Persone attive

Le persone attive di un periodo SHALL essere gli account distinti che nel periodo hanno salvato almeno un cambio a un personaggio, a una campagna o al diario. Aprire l'app senza cambiare nulla MUST NOT contare.

#### Scenario: Un account che apre e basta

- **WHEN** nella settimana un giocatore apre la sua scheda senza cambiare nulla e un altro toglie 3 PF al suo personaggio
- **THEN** le persone attive della settimana sono 1

### Requirement: Sessioni giocate

Le sessioni giocate di un periodo SHALL essere le sessioni del diario (`session-log`, «Diario per sessione») con almeno una riga nel periodo; ogni sessione conta una volta per periodo.

#### Scenario: Due giocatori nella stessa sessione

- **WHEN** nella stessa sessione di campagna sei giocatori scrivono righe nel diario
- **THEN** le sessioni giocate aumentano di 1, non di 6

### Requirement: Personaggi creati

I personaggi creati di un periodo SHALL essere i personaggi salvati per la prima volta nel periodo, anche se eliminati dopo.

#### Scenario: Personaggio creato ed eliminato

- **WHEN** un giocatore crea un personaggio lunedì e lo elimina mercoledì
- **THEN** i personaggi creati della settimana lo contano

### Requirement: Nessuna attività o dati non disponibili

Il pannello SHALL distinguere un periodo senza attività da un periodo in cui i dati non si possono leggere. Senza attività mostra «Nessuna attività in questo periodo»; senza dati mostra «Dati non disponibili» e il motivo in parole semplici, mai uno zero.

#### Scenario: Nessuna attività

- **WHEN** nel periodo scelto nessuno ha salvato cambi
- **THEN** il pannello dice «Nessuna attività in questo periodo» invece di grafici vuoti o zeri senza spiegazione

#### Scenario: Dati non leggibili

- **WHEN** il pannello non riesce a leggere i conteggi del periodo
- **THEN** dice «Dati non disponibili» con il motivo, e non mostra «0 persone attive»

### Requirement: Solo conteggi aggregati, mai una persona

Le statistiche SHALL essere solo conteggi aggregati (per esempio persone attive, personaggi creati, sessioni giocate, errori). Con due gruppi piccoli un aggregato non è anonimo: per questo le statistiche MUST NOT mostrare chi ha fatto cosa né il contenuto dei personaggi, e nessuna cifra sotto 3 persone SHALL essere divisa ulteriormente. La gestione degli account del pannello di oggi resta com'è e non fa parte delle statistiche.

#### Scenario: Una cifra non porta a una persona

- **WHEN** il proprietario apre il dettaglio di «12 personaggi creati questo mese»
- **THEN** vede come si divide nel tempo, ma non i nomi delle persone né dei personaggi

#### Scenario: Meno di 3 persone

- **WHEN** in un giorno le persone attive sono 2 e il proprietario apre il dettaglio di quel giorno
- **THEN** il pannello mostra «meno di 3» senza dividere il numero per campagna o per ora

### Requirement: Avviso prima della scelta sulle statistiche

Prima di caricare Google Analytics 4 l'app SHALL mostrare un avviso breve e discreto in basso, che non copre la scheda, con lo scopo (capire come si usa l'app per migliorarla), il destinatario (Google), per quanto tempo si tengono i dati e un collegamento alla pagina sulla privacy. «Accetta» e «No grazie» SHALL avere lo stesso peso. L'interruttore nelle impostazioni si chiama «Statistiche d'uso facoltative».

#### Scenario: Primo accesso

- **WHEN** una persona apre l'app per la prima volta
- **THEN** vede in basso «Statistiche d'uso facoltative», con scopo, destinatario, conservazione e il collegamento alla privacy, e i pulsanti «Accetta» e «No grazie»; può usare la scheda senza rispondere, e Google Analytics parte solo se sceglie «Accetta»

### Requirement: Google Analytics spento senza consenso

Google Analytics MUST NOT caricarsi finché non c'è una scelta valida: nessuna risposta vale come no. Google Analytics MUST NOT usare funzioni pubblicitarie. Spegnere le statistiche SHALL fermare subito la raccolta successiva su quel dispositivo.

#### Scenario: Rifiuto

- **WHEN** la persona sceglie «No grazie»
- **THEN** Google Analytics non si carica e l'avviso non si ripresenta finché l'avviso non cambia in modo sostanziale

#### Scenario: Nessuna risposta

- **WHEN** la persona usa l'app per un'ora senza rispondere all'avviso
- **THEN** Google Analytics resta spento per tutto quel tempo

#### Scenario: Revoca

- **WHEN** il giocatore che aveva accettato spegne «Statistiche d'uso facoltative» nelle impostazioni
- **THEN** da quel momento il dispositivo non manda più dati a Google Analytics

### Requirement: Dove vale la scelta sulle statistiche

La scelta SHALL valere per l'account quando la persona ha fatto l'accesso, e per il dispositivo quando non l'ha fatto; una revoca fatta su un dispositivo SHALL spegnere anche la scelta di quel dispositivo. Ogni scelta SHALL essere salvata con la scelta stessa, la versione dell'avviso e la data.

#### Scenario: Altro dispositivo

- **WHEN** un giocatore che ha già risposto entra con il suo account dal tablet
- **THEN** l'avviso non compare e vale la scelta salvata nell'account

#### Scenario: Cambio di account su un dispositivo condiviso

- **WHEN** sul tablet di famiglia Anna, che aveva accettato, esce e Marco, che aveva rifiutato, entra con il suo account
- **THEN** per Marco Google Analytics resta spento; dopo l'uscita di Marco vale di nuovo la scelta del dispositivo

#### Scenario: Revoca e poi uscita

- **WHEN** sul telefono il giocatore aveva accettato senza accesso, poi entra, revoca il consenso nelle impostazioni ed esce dall'account
- **THEN** Google Analytics resta spento anche dopo l'uscita, perché una revoca su un dispositivo spegne anche la scelta di quel dispositivo

### Requirement: Quando l'avviso chiede di nuovo

Una versione editoriale dell'avviso (correzione del testo, traduzione, nuova impaginazione) SHALL conservare la scelta già fatta, accettazione o rifiuto. Solo un cambiamento sostanziale di scopo, di destinatari o del trattamento SHALL chiedere di nuovo; finché la persona non risponde, Google Analytics resta spento.

#### Scenario: Avviso con uno scopo nuovo

- **WHEN** l'avviso cambia in modo sostanziale perché le statistiche hanno uno scopo nuovo
- **THEN** chi aveva accettato la versione precedente rivede l'avviso, e Google Analytics resta spento finché non risponde

#### Scenario: Una correzione del testo conserva il rifiuto

- **WHEN** l'avviso esce in una versione editoriale che corregge un errore di battitura e la traduzione inglese, e il giocatore aveva scelto «No grazie»
- **THEN** l'avviso non si ripresenta, il rifiuto resta valido e Google Analytics resta spento

### Requirement: La scelta si verifica prima di partire

A ogni apertura dell'app e a ogni cambio di account Google Analytics SHALL restare spento finché l'app non ha verificato la scelta che vale in quel momento (dell'account, o del dispositivo senza accesso); una scelta vecchia conservata sul dispositivo non basta.

#### Scenario: Cambio di account prima della verifica

- **WHEN** sul tablet di famiglia Anna, che aveva accettato, esce e Marco entra con il suo account
- **THEN** Google Analytics resta spento dal momento del cambio finché l'app non ha letto la scelta di Marco, e non manda dati con la scelta di Anna

### Requirement: Scelta che non si riesce a leggere

Se la verifica non riesce, Google Analytics SHALL restare spento e l'avviso MUST NOT ricomparire: una scelta illeggibile non è una scelta mancante, e le impostazioni dicono «Preferenza non disponibile». Solo se la scelta non esiste l'avviso SHALL comparire, al massimo una volta per sessione.

#### Scenario: La verifica non riesce

- **WHEN** il telefono del giocatore conserva un vecchio «Accetta», l'app si apre senza rete e non riesce a leggere la scelta dell'account
- **THEN** Google Analytics resta spento per tutta la sessione e l'avviso non compare

#### Scenario: Rifiuto salvato e rete instabile

- **WHEN** il giocatore aveva rifiutato e l'app, con rete instabile, non riesce a leggere la sua scelta
- **THEN** nessun nuovo avviso compare, Google Analytics resta spento e le impostazioni mostrano «Preferenza non disponibile»

#### Scenario: Nessuna scelta salvata

- **WHEN** un giocatore entra con un account che non ha mai risposto all'avviso
- **THEN** Google Analytics resta spento, l'avviso compare una sola volta in quella sessione anche se il giocatore cambia schermata o ricarica la pagina, e la scheda si usa senza rispondere

### Requirement: Una revoca altrove ferma la raccolta

Un dispositivo già aperto quando la scelta viene ritirata da un altro dispositivo SHALL fermare la raccolta appena riceve il cambio. Finché non lo riceve, non SHALL far ripartire Google Analytics senza la verifica che avviene a ogni apertura.

#### Scenario: Revoca mentre un altro dispositivo è aperto

- **WHEN** il giocatore spegne le statistiche dal telefono mentre la scheda è aperta anche sul computer
- **THEN** il computer ferma la raccolta appena riceve il cambio; se non lo riceve, alla sua prossima apertura verifica la scelta e Google Analytics non riparte

### Requirement: Le cifre del pannello vengono dall'app

Le cifre principali del pannello SHALL venire dai conteggi dell'app, non da Google Analytics, così restano esatte anche quando una persona rifiuta le statistiche o un blocco pubblicità ferma Google Analytics.

#### Scenario: Blocco pubblicità

- **WHEN** un giocatore attivo ha rifiutato le statistiche o usa un blocco pubblicità
- **THEN** il pannello lo conta comunque tra le persone attive

### Requirement: Solo il proprietario vede il pannello

Solo il proprietario SHALL vedere il pannello e le sue statistiche.

#### Scenario: Un giocatore prova ad aprire il pannello

- **WHEN** un giocatore senza il ruolo di proprietario apre l'indirizzo del pannello
- **THEN** non vede nessuna statistica

### Requirement: Statistiche solo da leggere

Nessuna cifra o grafico del pannello SHALL avere un'azione che cambia dati.

#### Scenario: Tocco per sbaglio

- **WHEN** il proprietario tocca per sbaglio un grafico sul telefono
- **THEN** al massimo si apre il dettaglio di quella cifra; nessun dato cambia

### Requirement: Pannello completo su telefono e computer

Il pannello SHALL mostrare le stesse cifre e offrire le stesse funzioni su telefono e su computer.

#### Scenario: Stesse cifre sui due dispositivi

- **WHEN** il proprietario apre il pannello prima sul telefono e poi sul computer, nello stesso minuto
- **THEN** vede le stesse cifre e può aprire gli stessi dettagli, impaginati per ciascuno schermo
