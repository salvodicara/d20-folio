## MODIFIED Requirements

### Requirement: Danni e PF temporanei

Toccando i PF il giocatore SHALL poter scrivere un numero e premere «Danno», «Cura» o «Temp»; il tasto Invio applica «Danno». I PF temporanei assorbono i danni per primi, i PF non scendono mai sotto 0 e i PF temporanei non si sommano: vale il valore più alto.

#### Scenario: Danni assorbiti in parte dai temporanei

- **WHEN** il personaggio ha 20 PF e 10 PF temporanei e prende 12 danni
- **THEN** restano 18 PF e 0 PF temporanei

#### Scenario: Nuovi PF temporanei più bassi

- **WHEN** il personaggio ha 8 PF temporanei e ne riceve 5
- **THEN** restano 8 PF temporanei

#### Scenario: Invio applica il danno

- **WHEN** il giocatore scrive 7 e preme Invio
- **THEN** la scheda toglie 7 PF come se avesse toccato «Danno»

### Requirement: Reazione dopo un colpo

Dopo un danno, la scheda SHALL proporre solo le reazioni davvero usabili contro quel colpo (per esempio Scudo contro un attacco a segno, non contro un tiro salvezza) e solo se la Reazione e le risorse sono libere. La proposta MUST essere un piccolo suggerimento che si può ignorare, mai una finestra che blocca la scheda.

#### Scenario: Schivata prodigiosa

- **WHEN** un ladro prende 13 danni da un attacco e accetta Schivata prodigiosa
- **THEN** il danno diventa 6 e la moneta Reazione si spegne

#### Scenario: Danno da tiro salvezza

- **WHEN** il mago prende danni da un'esplosione che chiedeva un tiro salvezza
- **THEN** la scheda non propone Scudo

#### Scenario: Reazione già spesa

- **WHEN** il personaggio ha già usato la Reazione in questo round e prende un colpo
- **THEN** non compare nessun suggerimento di reazione
