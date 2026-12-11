# Visione del prodotto

## Purpose

d20 Folio è la scheda digitale e il compagno di sessione per giocare a D&D 2024, al tavolo vero o online accanto a un tavolo virtuale. Oggi serve i due gruppi del proprietario; la qualità è quella di un prodotto pubblico, che un giorno potrà anche guadagnare. La promessa: tu decidi cosa fare, Folio fa i conti, tiene la traccia di tutto e ti spiega ogni numero, così il tavolo pensa al gioco e al ruolo. Questa specifica è la visione: le specifiche delle singole aree la rendono concreta. Quando una specifica di area la contraddice, vince la frase datata più recente del proprietario e l'altra si corregge.

## Requirements

### Requirement: Giocatore, tavolo e DM, tutti pronti per la prossima campagna

Folio SHALL essere ottimo per un solo giocatore che lo usa da solo, con un DM che gioca con carta e penna, e SHALL migliorare a ogni persona del tavolo che lo usa. Tre livelli SHALL essere completi dal primo giorno della prossima campagna (proprietario, 2026-12-11): la scheda del giocatore (creare, giocare, salire di livello); l'aiutante del tavolo (scontro condiviso, iniziativa, danni fra personaggi, diario comune); il DM dentro l'app (tutte le schede, mostri e scontri, danni applicati ai mostri).

#### Scenario: Giocatore da solo

- **WHEN** il DM dice «prendi 8 danni da fuoco» e solo quel giocatore usa l'app
- **THEN** il giocatore scrive 8 e la scheda applica resistenze e PF temporanei senza bisogno di nessun altro

#### Scenario: Chi non usa l'app non blocca nessuno

- **WHEN** in uno scontro mancano i nemici o un compagno non tira l'iniziativa
- **THEN** gli altri continuano a giocare e nessuna schermata resta bloccata

#### Scenario: Compagno con la scheda di carta

- **WHEN** al tavolo c'è un giocatore senza app
- **THEN** il DM, o chiunque, lo aggiunge allo scontro con nome, iniziativa e PF indicativi; compare nei turni e nel diario, senza scheda completa

### Requirement: Compagno, non tavolo virtuale

Folio SHALL accompagnare il gioco al tavolo vero e accanto a qualsiasi tavolo virtuale, senza legarsi a un prodotto: mappe, segnalini e video restano agli altri strumenti. Folio MUST NOT avere una mappa propria nella prossima versione (proprietario, 2026-12-11). Il testo dell'app MUST NOT nominare prodotti di terzi.

#### Scenario: Gruppo online

- **WHEN** il gruppo gioca con la mappa su un tavolo virtuale e la voce su una chat esterna
- **THEN** ognuno usa Folio per scheda, turno e registro, e Folio non chiede di spostare la mappa al suo interno

### Requirement: Telefono e computer, entrambi completi

Ogni schermata SHALL essere completa e curata sia su telefono sia su computer, con composizioni pensate per ciascuno. Durante il gioco il telefono è il caso principale, perché il computer spesso tiene chat e mappa; creazione, preparazione e lettura calma favoriscono il computer.

#### Scenario: Stessa azione sui due schermi

- **WHEN** un giocatore lancia un incantesimo dal telefono e un altro dal computer
- **THEN** entrambi trovano tutte le opzioni, ciascuno in un'impaginazione fatta per il suo schermo

### Requirement: Regole fedeli, flessibilità del tavolo

Folio SHALL seguire le regole 2024 come sono scritte e SHALL lasciare al tavolo l'ultima parola: ogni valore calcolato si può correggere a mano, nulla è obbligatorio, ogni azione si annulla anche più tardi, e l'homebrew usa gli stessi meccanismi del contenuto ufficiale.

#### Scenario: Correzione a mano

- **WHEN** il DM concede +1 alla CA per una regola della casa
- **THEN** il giocatore corregge la CA, il valore resta finché lui non lo toglie e la scheda mostra che è stato cambiato a mano

### Requirement: Homebrew dentro la campagna

Il DM o un giocatore SHALL poter creare oggetti, incantesimi e mostri con un modulo semplice. Un contenuto homebrew è visibile solo nella sua campagna e funziona come quello ufficiale, calcoli compresi.

#### Scenario: Spada inventata

- **WHEN** il DM crea «Spada del gelo», +1 al colpire e 1d6 danni da freddo in più, e la dà a un giocatore
- **THEN** la scheda di quel giocatore la tratta come un'arma ufficiale e somma bonus e danni da sola

### Requirement: Automazione massima, il giocatore decide solo

Folio SHALL automatizzare tutto ciò che si può ricavare e SHALL chiedere al giocatore solo ciò che l'app non può sapere: cosa vuole fare, un tiro di dado, un numero detto dal DM. Spese di slot e risorse, effetti con durata, condizioni e ripristini avvengono da soli.

#### Scenario: Un tocco per lanciare

- **WHEN** il giocatore lancia un incantesimo di concentrazione di 1° livello
- **THEN** la scheda spende lo slot e l'Azione, avvia la concentrazione e la registra, senza altre domande se non servono

### Requirement: Trasparenza su ciò che l'app fa da sola

Ogni cosa che Folio fa da solo SHALL essere visibile e spiegata nel minor numero di parole chiare. Folio MUST NOT spiegare come funziona l'app (niente «tocca qui», «questo si azzera ogni round»): spiega la regola e il risultato, non i propri meccanismi.

#### Scenario: Effetto automatico

- **WHEN** il personaggio scende a 0 PF mentre si concentra
- **THEN** compare una riga breve come «Concentrazione persa: 0 PF», senza istruzioni sull'uso dell'app

### Requirement: L'essenziale a colpo d'occhio, il resto a richiesta

Ogni schermata SHALL mostrare senza tocchi solo ciò che serve più spesso e SHALL aprire il resto a richiesta. Toccare un numero o un termine apre in loco una piccola finestra con la spiegazione semplice e il calcolo; toccare un incantesimo, un'arma, un oggetto, un mostro, un privilegio o una regola apre il dettaglio completo (prima in breve, poi il testo intero e la storia). Una sola ricerca, raggiungibile da ogni schermata, trova tutto.

#### Scenario: Da dove viene la CA

- **WHEN** il giocatore tocca la CA 18
- **THEN** si apre accanto il calcolo, per esempio «cotta di maglia 16 + scudo 2», che si chiude toccando fuori

### Requirement: Aiuta il principiante, non frena l'esperto

Folio SHALL servire chi non ha mai giocato e chi è esperto. Per un nuovo personaggio una riga di consiglio discreta è accesa (per esempio «Consiglio: Pugnale sul nemico più vicino»); l'esperto la spegne con un tocco e la scelta resta. Il consiglio MUST NOT limitare: tutte le azioni restano raggiungibili e l'app non decide mai per il giocatore.

#### Scenario: Esperto

- **WHEN** un giocatore esperto spegne il consiglio
- **THEN** la riga sparisce su quel personaggio e la lista completa delle azioni resta identica

### Requirement: Dadi veri o dadi nell'app

Il giocatore SHALL poter tirare il dado vero e scrivere il risultato, oppure tirare nell'app con un tocco. In entrambi i casi l'app dice cosa tirare e cosa sommare, e il resto del calcolo è identico.

#### Scenario: Attacco con il dado vero

- **WHEN** il giocatore tocca la spada lunga e scrive 14 sul d20
- **THEN** la scheda somma il bonus e mostra cosa dire al DM, per esempio «19 per colpire, 9 taglienti»

### Requirement: La sessione si scrive da sola

Tutto ciò che i personaggi di una campagna fanno nell'app SHALL finire in ordine in un registro, senza che nessuno prenda appunti. Dal registro Folio SHALL costruire un resoconto deterministico, soprattutto degli scontri, da copiare per scrivere la cronaca; il racconto e i dialoghi li scrivono le persone.

#### Scenario: Fine sessione

- **WHEN** la sessione finisce dopo due scontri e un riposo breve
- **THEN** il resoconto elenca in ordine colpi, cure, incantesimi e riposi di chi usa l'app, pronto con un solo «Copia»

### Requirement: Bello, coinvolgente, coerente

Folio SHALL sembrare un client di gioco moderno, curato, rapido e divertente, con un solo sistema visivo. Stile: i client di MTG Arena e League of Legends; D&D Beyond vale per le funzioni, non per l'aspetto; Roll20 e Foundry sono da evitare. Ogni schermata copia uno schema già provato. Illustrazioni generate in un solo stile, icone da una libreria professionale.

#### Scenario: Prova a prima vista

- **WHEN** un giocatore apre una schermata nuova per la prima volta
- **THEN** la riconosce come parte della stessa app e trova l'azione principale senza leggere istruzioni

### Requirement: Italiano e inglese

Ogni testo visibile SHALL esistere in italiano e in inglese, con i termini ufficiali D&D 2024 di ciascuna lingua. I dati salvano identificatori, mai etichette tradotte.

#### Scenario: Cambio lingua

- **WHEN** il giocatore passa dall'italiano all'inglese
- **THEN** ogni etichetta cambia lingua e il personaggio resta identico

### Requirement: Contenuti SRD pubblici, pacchetto privato per il gruppo

Il contenuto SRD 5.2.1 SHALL essere pubblico e incluso. Tutto il resto delle regole e dei testi vive nel pacchetto privato, che SHALL restare completo e utilizzabile per i gruppi del proprietario e MUST NOT raggiungere il repository pubblico né persone non autorizzate. Le immagini sono originali, mai copiate.

#### Scenario: Utente esterno

- **WHEN** una persona fuori dai gruppi apre l'app
- **THEN** vede solo contenuto SRD e i propri contenuti homebrew

### Requirement: Nessuna IA dentro l'app

Folio MUST NOT chiamare servizi di intelligenza artificiale nella prossima versione (proprietario, 2026-12-11): nessun costo e nessun dato inviato fuori. Il resoconto della sessione si copia con un tocco per usarlo in un'IA esterna, se il giocatore vuole.

#### Scenario: Riassunto con un'IA

- **WHEN** il giocatore vuole un riassunto in prosa della sessione
- **THEN** copia il resoconto e lo incolla nell'assistente che preferisce, fuori da Folio

### Requirement: I personaggi salvati non si perdono mai

I personaggi e le campagne dei giocatori veri SHALL restare intatti a ogni aggiornamento. Ogni cambio ai dati salvati passa da copia di sicurezza, prova a secco, sì del proprietario, applicazione ripetibile e verifica. La versione in uso resta stabile finché la nuova non è completa.

#### Scenario: Nuova versione

- **WHEN** esce la versione per la prossima campagna
- **THEN** ogni personaggio esistente si apre con livello, inventario e note di prima

### Requirement: Per chi, oggi e dopo

Folio SHALL avere la qualità di un prodotto pubblico, chiaro anche a chi non conosce D&D, ma fino alla fine della prossima campagna lo usano solo i due gruppi del proprietario; l'apertura ad altri si decide dopo (proprietario, 2026-12-11). Il nome resta «d20 Folio» fino a un eventuale lancio. Un'API pubblica del motore è fuori dalla prossima campagna: il motore resta un modulo pulito che potrebbe diventarlo.

#### Scenario: Persona esterna

- **WHEN** qualcuno fuori dai gruppi chiede di provare Folio prima della fine della prossima campagna
- **THEN** la risposta è no finché il proprietario non decide l'apertura

### Requirement: Guadagnare un giorno, entro i limiti di licenza

Folio SHALL costare il meno possibile oggi (piano gratuito dei servizi, nessuna spesa senza il sì del proprietario) e SHALL poter diventare un prodotto che guadagna. Il modello (abbonamento, acquisto, chi paga) si decide dopo la prossima campagna (proprietario, 2026-12-11). Prima di qualsiasi apertura pubblica o a pagamento la consegna protetta del pacchetto privato SHALL essere accesa. Si può vendere solo ciò che è SRD o originale; il pacchetto privato MUST NOT stare mai dietro un pagamento né essere distribuito.

#### Scenario: Offerta pubblica

- **WHEN** si prepara una versione pubblica o a pagamento
- **THEN** contiene solo SRD, contenuti originali e l'homebrew dei singoli utenti, mai il pacchetto privato
