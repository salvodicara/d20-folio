## RENAMED Requirements

- FROM: `### Requirement: Usi come pallini o contatori`
- TO: `### Requirement: Usi limitati`

## MODIFIED Requirements

### Requirement: Usi limitati

Per ogni risorsa con usi limitati il giocatore SHALL vedere gli usi rimasti sul totale e quando si ricarica, come dice la descrizione della risorsa (riposo breve, riposo lungo, alba…), e poter spendere o ripristinare un uso. Ogni cambio va nel diario e si può annullare.

#### Scenario: Risorsa con 3 usi

- **WHEN** una risorsa ha 3 usi su 3 e il giocatore ne spende uno
- **THEN** restano 2 usi su 3, il diario lo registra e la spesa si può annullare

### Requirement: Riserve spese a quantità e conversioni

Per una riserva spesa a quantità la scheda SHALL chiedere quanto spendere (1 di base). Per una riserva convertibile la scheda SHALL offrire le conversioni possibili in quel momento, che si applicano subito, vanno nel diario e si possono annullare.

#### Scenario: Imposizione delle mani

- **WHEN** il paladino ha 25 punti di Imposizione delle mani e ne spende 7
- **THEN** restano 18 punti

#### Scenario: Punti stregoneria in slot

- **WHEN** lo stregone ha 4 punti stregoneria e li converte in uno slot di 2° livello (costo 3)
- **THEN** resta 1 punto e c'è uno slot di 2° livello in più

### Requirement: Recupero arcano

Il mago SHALL poter scegliere quali slot recuperare con Recupero arcano, per un totale di livelli pari a metà del livello da mago arrotondata per eccesso, nessuno sopra il 5°. Come ogni privilegio che vale «al termine di un riposo breve», si offre durante il riposo breve; fuori dal riposo la scheda spiega la regola e offre «Usa comunque», che il diario segna come eccezione alla regola.

#### Scenario: Mago di 6° livello

- **WHEN** il mago di 6° livello fa un riposo breve e usa Recupero arcano
- **THEN** può recuperare slot per un totale di 3 livelli, per esempio uno di 2° e uno di 1°

#### Scenario: Fuori dal riposo

- **WHEN** il mago è in combattimento e prova a usare Recupero arcano
- **THEN** la scheda spiega «Si usa al termine di un riposo breve» e offre «Usa comunque»; se il giocatore lo sceglie, il recupero avviene e il diario lo segna come eccezione alla regola

### Requirement: Privilegi da accendere

Usare un privilegio che dura mentre è attivo (come Ira) SHALL accenderlo da solo, spendendo il suo uso; acceso, la scheda aggiunge i suoi effetti (resistenze, CA, vantaggi) e li spiega. Il privilegio si spegne quando finisce la sua durata o accade ciò che, secondo la sua descrizione, lo termina, oppure a mano. Anche l'incantesimo a concentrazione in corso risulta attivo. Il giocatore può accendere o spegnere a mano qualsiasi privilegio attivo.

#### Scenario: Ira accesa

- **WHEN** il barbaro usa Ira
- **THEN** l'Ira si accende da sola, spende un uso e la scheda gli dà resistenza ai danni contundenti, perforanti e taglienti

#### Scenario: Ira spenta a mano

- **WHEN** il barbaro in Ira spegne l'Ira a mano
- **THEN** le resistenze dell'Ira spariscono e l'uso resta speso

### Requirement: Ispirazione Eroica

Il giocatore SHALL poter segnare l'Ispirazione Eroica ricevuta e spenderla; ogni cambio va nel diario e si può annullare.

#### Scenario: Spendere l'ispirazione

- **WHEN** il personaggio ha l'Ispirazione Eroica e il giocatore la spende
- **THEN** l'ispirazione è spesa e la spesa si può annullare

### Requirement: Ricarica all'alba

Gli oggetti e i privilegi che si ricaricano all'alba SHALL ricaricarsi solo quando l'alba è passata nella campagna. Il giocatore può segnare l'alba; quando l'ora del giorno non è impostata e un riposo lungo finisce, la scheda chiede se è passata l'alba prima di ricaricarli.

#### Scenario: Arriva l'alba

- **WHEN** il personaggio ha una bacchetta con cariche all'alba e il giocatore segna l'alba
- **THEN** le cariche della bacchetta si ricaricano

#### Scenario: Alba sconosciuta

- **WHEN** l'ora del giorno non è impostata e il personaggio con una bacchetta a cariche all'alba finisce un riposo lungo
- **THEN** la scheda chiede se è passata l'alba prima di ricaricare la bacchetta
