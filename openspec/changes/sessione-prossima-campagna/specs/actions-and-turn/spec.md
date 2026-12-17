## MODIFIED Requirements

### Requirement: Elenco delle azioni

La scheda «Combattimento» SHALL elencare le azioni del personaggio divise in Fissate, Azioni, Azioni bonus, Azioni gratuite, Reazioni e Azioni base (Scatto, Schivata, Lottare…), con filtri per tipo, una ricerca che trova i nomi in italiano e in inglese e una stella per fissare in cima qualsiasi azione, reazioni comprese. Su telefono e computer la scheda si apre sullo stesso elenco completo, con le fissate in cima.

#### Scenario: Ricerca in inglese

- **WHEN** il giocatore cerca «dash»
- **THEN** compare l'azione «Scatto»

#### Scenario: Reazione fissata

- **WHEN** il giocatore tocca la stella di una reazione
- **THEN** la reazione compare tra le Fissate

### Requirement: Attacco senza bersagli

Dopo aver usato un attacco senza scegliere un bersaglio, la scheda SHALL chiedere il d20 (dado nell'app o dado vero), sommare il bonus e proporre Colpito, Mancato e Critico; poi chiede il totale dei danni o li tira nell'app. L'esito finisce nel diario, non tocca i PF di nessuno e si può annullare come ogni altra azione.

#### Scenario: Colpo a segno

- **WHEN** il giocatore usa la spada lunga (+5), scrive 12 sul d20, tocca «Colpito» e scrive 9
- **THEN** il diario registra «17 per colpire, 9 danni» e l'avviso offre «Annulla»

### Requirement: Contatore del turno

In cima alla scheda «Combattimento» il contatore SHALL mostrare il round, le monete Azione, Bonus e Reazione (con il numero quando sono più di una), il movimento a passi di 1,5 metri e «Fine Turno», che libera tutto, aggiunge 1 al round e si può annullare. Ogni moneta spenta si riaccende anche a mano. Fuori combattimento le monete non si spendono. In solitario c'è «Fine Combattimento».

#### Scenario: Fine del turno

- **WHEN** in solitario, al round 2, il giocatore ha usato Azione e Reazione e tocca «Fine Turno»
- **THEN** inizia il round 3 con Azione, Bonus, Reazione e movimento di nuovo liberi

#### Scenario: Moneta riaccesa a mano

- **WHEN** il DM concede di rifare un'azione e il giocatore tocca la moneta Azione spenta
- **THEN** la moneta torna libera e il diario lo registra

### Requirement: Reazioni

Ogni reazione SHALL avere un pulsante per usarla; quelle che agiscono sul tiro di un altro chiedono prima su chi e su quale tiro. Una riga «Segna usata» registra una reazione risolta a voce. Quando la Reazione è spesa, tutte le reazioni, incantesimi compresi, sono segnate «Usata» e disattivate.

#### Scenario: Reazione già spesa

- **WHEN** il personaggio in combattimento ha già usato la reazione in questo round
- **THEN** tutte le reazioni, anche quelle da incantesimo, sono segnate «Usata» e disattivate

## ADDED Requirements

### Requirement: Critico automatico

Un 20 naturale in un attacco, tirato nell'app o scritto, SHALL rendere il colpo critico da solo, e la scheda SHALL raddoppiare i dadi del danno (non il bonus), sia senza bersagli sia nel vassoio dei danni. Il giocatore può correggere l'esito a mano.

#### Scenario: Venti naturale con la spada lunga

- **WHEN** il guerriero attacca con la spada lunga (1d8+3) e il d20 fa 20
- **THEN** la scheda segna «Critico» e chiede o tira 2d8+3 danni

#### Scenario: Correzione del DM

- **WHEN** il DM dice che quel 20 non è critico e il giocatore tocca «Colpito»
- **THEN** il danno torna 1d8+3
