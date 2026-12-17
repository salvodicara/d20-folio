## RENAMED Requirements

- FROM: `### Requirement: Contatore del turno`
- TO: `### Requirement: Economia del turno`

## MODIFIED Requirements

### Requirement: Elenco delle azioni

Il giocatore SHALL vedere tutte le azioni del personaggio divise in Azioni, Azioni bonus, Azioni gratuite, Reazioni e Azioni base (Scatto, Schivata, Lottare…), filtrarle per tipo, cercarle per nome in italiano o in inglese e segnarne qualsiasi come preferita, reazioni comprese. Le preferite vengono per prime, su telefono e su computer, seguite dall'elenco completo.

#### Scenario: Ricerca in inglese

- **WHEN** il giocatore cerca «dash»
- **THEN** compare l'azione «Scatto»

#### Scenario: Reazione preferita

- **WHEN** il giocatore segna come preferita una reazione
- **THEN** la reazione compare tra le preferite

### Requirement: Attacco senza bersagli

Quando il giocatore usa un attacco senza scegliere un bersaglio, la scheda SHALL dire cosa tirare (per esempio «1d20+5» e «1d8+3 taglienti»). Il giocatore può scrivere il d20 per avere il totale, oppure segnare solo Colpito, Mancato o Critico; può scrivere il totale dei danni. L'esito finisce nel diario, non tocca i PF di nessuno e si può annullare come ogni altra azione.

#### Scenario: Colpo a segno

- **WHEN** il giocatore usa la spada lunga (+5), scrive 12 sul d20, segna «Colpito» e scrive 9
- **THEN** il diario registra «17 per colpire, 9 taglienti» e l'azione si può annullare

#### Scenario: Senza scrivere il d20

- **WHEN** il giocatore usa la spada lunga e segna solo «Colpito», senza scrivere né d20 né danni
- **THEN** il diario registra il colpo con la spada lunga e la scheda non chiede altro

### Requirement: Economia del turno

In combattimento la scheda SHALL tenere il round, l'Azione, l'Azione bonus e la Reazione (con il numero quando sono più di una) e il movimento rimasto, in passi di 1,5 metri. Finire il turno libera tutto, aggiunge 1 al round e si può annullare. Ogni elemento del turno già speso si può ridare a mano, e il diario lo registra. Fuori combattimento nulla si spende. In solitario il giocatore può chiudere il combattimento.

#### Scenario: Fine del turno

- **WHEN** in solitario, al round 2, il giocatore ha usato Azione e Reazione e finisce il turno
- **THEN** inizia il round 3 con Azione, Azione bonus, Reazione e movimento di nuovo liberi

#### Scenario: Azione ridata a mano

- **WHEN** il DM concede di rifare un'azione e il giocatore ridà l'Azione spesa
- **THEN** l'Azione torna libera e il diario lo registra

### Requirement: Reazioni

Ogni reazione SHALL potersi usare direttamente; quelle che agiscono sul tiro di un altro chiedono prima su chi e su quale tiro. Il giocatore può anche segnare come usata una reazione risolta a voce. Quando la Reazione è spesa, tutte le reazioni, incantesimi compresi, risultano «Usata» e non si possono usare finché la Reazione non torna.

#### Scenario: Reazione già spesa

- **WHEN** il personaggio in combattimento ha già usato la reazione in questo round
- **THEN** tutte le reazioni, anche quelle da incantesimo, risultano «Usata» e non si possono usare

## ADDED Requirements

### Requirement: Critico automatico

Quando il giocatore scrive il d20 di un attacco, la scheda SHALL segnare il colpo come critico da sola se il numero cade nell'intervallo di critico del personaggio (20, oppure più ampio con privilegi come Critico migliorato) e SHALL dire di raddoppiare i dadi del danno, non il bonus. Un attacco che colpisce un bersaglio Privo di Sensi da entro 1,5 metri SHALL essere critico allo stesso modo. Il giocatore può correggere l'esito a mano, e la spiegazione dice perché il colpo è critico.

#### Scenario: Venti naturale con la spada lunga

- **WHEN** il guerriero attacca con la spada lunga (1d8+3) e scrive 20 sul d20
- **THEN** la scheda segna «Critico» e dice di tirare 2d8+3 danni

#### Scenario: Intervallo di critico allargato

- **WHEN** un guerriero con Critico migliorato scrive 19 sul d20 di un attacco con arma
- **THEN** la scheda segna «Critico» e la spiegazione cita il privilegio

#### Scenario: Correzione del DM

- **WHEN** il DM dice che quel 20 non è critico e il giocatore lo segna come «Colpito»
- **THEN** il danno da tirare torna 1d8+3
