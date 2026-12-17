## RENAMED Requirements

- FROM: `### Requirement: Reazione dopo un colpo`
- TO: `### Requirement: Reazioni a un colpo`

## ADDED Requirements

### Requirement: Colpo annullato da una reazione

Quando una reazione alza la CA dopo che il personaggio è stato colpito (come Scudo), la scheda SHALL confrontare la nuova CA con il totale dell'attacco detto dal DM: se il totale è inferiore, il colpo diventa mancato e nessun danno si applica.

#### Scenario: Scudo prima del danno

- **WHEN** il mago con CA 13 segna di essere colpito da un attacco con totale 16 e accetta Scudo
- **THEN** la CA diventa 18, il colpo è mancato, nessun danno si applica e la Reazione è spesa

## MODIFIED Requirements

### Requirement: Danni e PF temporanei

Il giocatore SHALL poter scrivere un numero e applicarlo come danno, cura o PF temporanei; il danno è la scelta predefinita, si vede come tale e si applica anche con Invio. I PF temporanei assorbono i danni per primi, i PF non scendono mai sotto 0 e i PF temporanei non si sommano: vale il valore più alto. Ogni cambio apre a richiesta la sua spiegazione.

#### Scenario: Danni assorbiti in parte dai temporanei

- **WHEN** il personaggio ha 20 PF e 10 PF temporanei e prende 12 danni
- **THEN** restano 18 PF e 0 PF temporanei

#### Scenario: Nuovi PF temporanei più bassi

- **WHEN** il personaggio ha 8 PF temporanei e ne riceve 5
- **THEN** restano 8 PF temporanei

#### Scenario: Invio applica il danno

- **WHEN** il giocatore scrive 7 e preme Invio
- **THEN** la scheda toglie 7 PF come danno

### Requirement: Reazioni a un colpo

La scheda SHALL proporre solo le reazioni davvero usabili in quel momento, e solo se la Reazione e le risorse sono libere. Le reazioni che scattano quando il personaggio è colpito (come Scudo) si propongono prima di scrivere il danno; quelle che cambiano il danno (come Schivata prodigiosa) dopo. La proposta MUST essere un piccolo suggerimento che si può ignorare, mai una finestra che blocca la scheda.

#### Scenario: Schivata prodigiosa

- **WHEN** un ladro prende 13 danni da un attacco e accetta Schivata prodigiosa
- **THEN** il danno diventa 6 e la Reazione è spesa

#### Scenario: Danno da tiro salvezza

- **WHEN** il mago prende danni da un'esplosione che chiedeva un tiro salvezza
- **THEN** la scheda non propone Scudo

#### Scenario: Reazione già spesa

- **WHEN** il personaggio ha già usato la Reazione in questo round e prende un colpo
- **THEN** non compare nessun suggerimento di reazione

### Requirement: Annullare un cambio di PF

Ogni danno, cura o cambio di PF temporanei o del massimo SHALL potersi annullare subito e anche più tardi, dal diario, pure dopo aver ricaricato la pagina. Annullare riporta PF, PF temporanei e tiri contro la morte com'erano prima di quel cambio.

#### Scenario: Annullare un colpo che manda a 0

- **WHEN** il personaggio ha 5 PF, 4 temporanei e 1 successo / 2 fallimenti, prende un colpo che lo porta a 0 e il giocatore annulla
- **THEN** tornano 5 PF, 4 temporanei e 1 successo / 2 fallimenti

#### Scenario: Annullare dopo aver ricaricato

- **WHEN** il giocatore ricarica la pagina e poi annulla dal diario una cura di 6 PF di dieci minuti prima
- **THEN** il personaggio perde quei 6 PF e la riga resta nel diario, barrata
