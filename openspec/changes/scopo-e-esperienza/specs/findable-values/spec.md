## ADDED Requirements

### Requirement: Il valore che il DM chiede, in al massimo 2 tocchi

Ogni valore che il DM può chiedere durante il gioco (caratteristiche, tiri salvezza, abilità, valori passivi, CA, iniziativa, velocità, PF, CD degli incantesimi, bonus per colpire e danni di ogni attacco) SHALL essere leggibile in al massimo 2 tocchi dalla scheda del personaggio, su telefono e su computer, senza lasciare la scheda. La sua spiegazione (`rule-explanations`) SHALL aprirsi con al massimo un tocco in più.

#### Scenario: Il DM chiede la Percezione

- **WHEN** il DM chiede «Che Saggezza (Percezione) hai?» e il giocatore ha la scheda aperta
- **THEN** il giocatore legge «Percezione +4» in al massimo 2 tocchi, senza cercare in un'altra schermata

#### Scenario: Il DM chiede un tiro salvezza

- **WHEN** il DM dice «fai un tiro salvezza su Costituzione»
- **THEN** il giocatore legge il suo bonus al tiro salvezza su Costituzione in al massimo 2 tocchi dalla scheda

#### Scenario: Da dove vengono i modificatori di questo attacco

- **WHEN** il giocatore vuole sapere perché la sua spada lunga ha +5 per colpire
- **THEN** dalla scheda trova l'attacco, tocca «+5» e legge «Forza +3, competenza +2» con la regola, in al massimo 3 tocchi in tutto

### Requirement: Cercare un valore del personaggio

La ricerca raggiungibile dalla scheda SHALL trovare anche i valori del personaggio per nome, in italiano o in inglese, e SHALL mostrare il valore insieme al punto della scheda dove si trova.

#### Scenario: Cercare la CD

- **WHEN** il giocatore non sa dove sia la CD dei suoi incantesimi e cerca «CD»
- **THEN** il primo risultato è «CD degli incantesimi 13», e sceglierlo porta al valore sulla scheda

### Requirement: Ogni valore dice quando si usa

La spiegazione di ogni valore della scheda SHALL dire anche, in una riga, quando quel valore si usa nel gioco, con parole semplici e senza spiegare come funziona l'app.

#### Scenario: Quando si usa la Percezione

- **WHEN** il giocatore apre la spiegazione di «Percezione +4»
- **THEN** legge, oltre al calcolo e alla regola, una riga come «La usi quando il DM chiede se noti qualcosa»

#### Scenario: Quando si usa la CA

- **WHEN** il giocatore apre la spiegazione della CA
- **THEN** legge una riga come «Chi ti attacca deve ottenere almeno questo valore per colpirti»

### Requirement: Incantesimi usati e slot a colpo d'occhio

Per un incantatore, la scheda in sessione SHALL mostrare senza tocchi gli slot rimasti per livello e l'incantesimo su cui il personaggio è concentrato; con al massimo un tocco SHALL mostrare gli incantesimi lanciati dall'ultimo riposo lungo.

#### Scenario: Quali incantesimi ho già usato

- **WHEN** il chierico ha lanciato Guarigione e Benedizione da quando si è svegliato e il giocatore se lo chiede
- **THEN** con un tocco vede le due righe, in ordine, e quanti slot di ogni livello gli restano

### Requirement: Cosa fa questa cosa, sul posto

Toccare sulla scheda il nome di un privilegio, un oggetto, un incantesimo, un'azione o una condizione SHALL mostrare sul posto il suo testo breve, con la fonte, senza lasciare la schermata; il testo intero SHALL essere a un tocco in più.

#### Scenario: Cosa fa una condizione

- **WHEN** il personaggio è Prono e il giocatore tocca «Prono» sulla scheda
- **THEN** legge sul posto cosa cambia per lui e per chi lo attacca, con la fonte, e la scheda resta aperta dietro
