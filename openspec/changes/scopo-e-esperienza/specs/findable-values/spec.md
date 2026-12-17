## ADDED Requirements

### Requirement: Come si contano le azioni

Ogni limite di azioni di questa capacità SHALL contarsi dalla prima schermata della scheda, come si apre, senza niente aperto sopra. Un'azione è un tocco, un clic o un tasto che attiva qualcosa (Invio, Spazio); scorrere la pagina non conta. Aprire la ricerca e scrivere la parola contano insieme come una sola azione; scegliere un risultato conta come un'altra.

#### Scenario: Cercare conta due azioni

- **WHEN** il giocatore apre la ricerca, scrive «Percezione» e sceglie il primo risultato
- **THEN** il conteggio è 2 azioni, e lo scorrimento fatto prima sulla scheda non si conta

### Requirement: Ogni valore si trova in pochi secondi

Il conteggio delle azioni misura solo le attivazioni; lo affianca una prova di trovabilità. Un campione di 20 valori del personaggio, almeno uno per ogni parte della scheda, SHALL essere trovato da un giocatore alla prima campagna entro 10 secondi ciascuno. La prova parte dalla scheda appena aperta, in cima, senza niente aperto sopra, e si fa con il tocco su un telefono e con la sola tastiera su un computer.

#### Scenario: Un valore in fondo alla pagina

- **WHEN** nel campione c'è il peso trasportato e un giocatore nuovo, sul telefono, dalla scheda appena aperta in cima, lo cerca
- **THEN** lo trova entro 10 secondi, con la ricerca o con un passaggio diretto, senza dover scorrere tutta la scheda

#### Scenario: Lo stesso campione con la tastiera

- **WHEN** lo stesso giocatore cerca la CD degli incantesimi con la sola tastiera su un computer, dalla scheda appena aperta
- **THEN** la trova entro 10 secondi

### Requirement: Lo stesso limite con la tastiera

Ogni limite di azioni SHALL valere uguale con il tocco, con il mouse e con la sola tastiera; spostare il focus con Tab o con le frecce non conta come azione.

#### Scenario: Stesso percorso con la tastiera

- **WHEN** un giocatore usa solo la tastiera e cerca la sua Percezione dalla scheda appena aperta
- **THEN** la legge con al massimo 2 azioni, come chi usa il tocco, e gli spostamenti con Tab non si contano

### Requirement: Il valore che il DM chiede, in al massimo 2 azioni

Ogni valore che il DM può chiedere durante il gioco (caratteristiche, tiri salvezza, abilità, valori passivi, CA, iniziativa, velocità, PF, CD degli incantesimi, bonus per colpire e danni di ogni attacco) SHALL essere leggibile con al massimo 2 azioni dalla scheda del personaggio, su telefono e su computer, senza lasciare la scheda. La sua spiegazione, che con la riga «quando si usa» appartiene a `rule-explanations`, SHALL aprirsi con al massimo un'azione in più.

#### Scenario: Il DM chiede la Percezione

- **WHEN** il DM chiede «Che Saggezza (Percezione) hai?» e il giocatore ha la scheda aperta
- **THEN** il giocatore legge «Percezione +4» con al massimo 2 azioni, senza cercare in un'altra schermata

#### Scenario: Il DM chiede un tiro salvezza

- **WHEN** il DM dice «fai un tiro salvezza su Costituzione»
- **THEN** il giocatore legge il suo bonus al tiro salvezza su Costituzione con al massimo 2 azioni dalla scheda

#### Scenario: Da dove vengono i modificatori di questo attacco

- **WHEN** il giocatore vuole sapere perché la sua spada lunga ha +5 per colpire
- **THEN** dalla scheda trova l'attacco, attiva «+5» e legge «Forza +3, competenza +2» con la regola, con al massimo 3 azioni in tutto

### Requirement: Cercare un valore del personaggio

La ricerca unica di `catalogue-browser`, aperta dalla scheda, SHALL trovare anche i valori del personaggio per nome, in italiano o in inglese, e SHALL mostrare il valore insieme al punto della scheda dove si trova. Non esiste una seconda ricerca.

#### Scenario: Cercare la CD

- **WHEN** il giocatore di un chierico non sa dove sia la CD dei suoi incantesimi e cerca «CD»
- **THEN** il primo risultato è «CD degli incantesimi 13», e sceglierlo porta al valore sulla scheda: 2 azioni in tutto

#### Scenario: Nessun risultato

- **WHEN** il giocatore cerca una parola che non corrisponde a nessun valore né a nessuna voce del catalogo
- **THEN** la ricerca dice «Nessun risultato per …» e propone di controllare l'ortografia o di cercare in inglese, senza una lista vuota

#### Scenario: Personaggio senza quel valore

- **WHEN** il giocatore di un guerriero senza incantesimi cerca «CD degli incantesimi»
- **THEN** la ricerca dice che questo personaggio non ha una CD degli incantesimi, non un numero inventato né un risultato vuoto

#### Scenario: Tornare dalla ricerca

- **WHEN** il giocatore apre la ricerca mentre legge la sezione degli incantesimi, poi la chiude senza scegliere nulla
- **THEN** torna alla stessa sezione, allo stesso punto, con gli stessi dettagli aperti di prima

### Requirement: Incantesimi usati e slot a colpo d'occhio

Per un incantatore, la scheda in sessione SHALL mostrare senza nessuna azione gli slot rimasti per livello e l'incantesimo su cui il personaggio è concentrato; con al massimo un'azione SHALL mostrare gli incantesimi lanciati dall'ultimo riposo lungo.

#### Scenario: Quali incantesimi ho già usato

- **WHEN** il chierico ha lanciato Guarigione e Benedizione da quando si è svegliato e il giocatore se lo chiede
- **THEN** con un'azione vede le due righe, in ordine, e quanti slot di ogni livello gli restano

### Requirement: Cosa fa questa cosa, sul posto

Attivare sulla scheda il nome di un privilegio, un oggetto, un incantesimo, un'azione o una condizione SHALL mostrare sul posto il suo testo breve, con la fonte, senza lasciare la schermata; il testo intero SHALL essere a un'azione in più.

#### Scenario: Cosa fa una condizione

- **WHEN** il personaggio è Prono e il giocatore attiva «Prono» sulla scheda
- **THEN** legge sul posto cosa cambia per lui e per chi lo attacca, con la fonte, e la scheda resta aperta dietro
