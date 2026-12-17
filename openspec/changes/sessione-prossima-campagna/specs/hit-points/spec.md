## RENAMED Requirements

- FROM: `### Requirement: Reazione dopo un colpo`
- TO: `### Requirement: Reazioni a un colpo`

## ADDED Requirements

### Requirement: Inserire un cambio di PF

Il giocatore SHALL poter scrivere un numero e applicarlo come danno, cura o PF temporanei; il danno è la scelta predefinita, si vede come tale e si applica anche con Invio.

#### Scenario: Invio applica il danno

- **WHEN** il giocatore scrive 7 e preme Invio
- **THEN** la scheda toglie 7 PF come danno

### Requirement: PF temporanei non cumulabili

I PF temporanei SHALL non sommarsi. Quando il personaggio ne ha già e ne riceve altri, il giocatore sceglie se tenere quelli che ha o prendere i nuovi; la scheda propone il valore più alto e dice che la scelta è sua. I PF temporanei finiscono quando si esauriscono o con un riposo lungo, e riceverli a 0 PF non risveglia il personaggio.

#### Scenario: Sostituire con un valore più basso

- **WHEN** il personaggio ha 10 PF temporanei da un effetto e ne riceve 6 da un altro, e il giocatore sceglie i nuovi
- **THEN** il personaggio ha 6 PF temporanei, dal secondo effetto, e il diario registra la scelta

### Requirement: Colpo annullato da una reazione

Quando una reazione alza la CA dopo che il personaggio è stato colpito (come Scudo), la scheda SHALL confrontare la nuova CA con il totale dell'attacco detto dal DM: se il totale è inferiore, il colpo diventa mancato e nessun danno si applica. Un colpo con un 20 naturale resta a segno qualunque sia la CA, e la scheda lo dice prima che il giocatore spenda la reazione.

#### Scenario: Scudo prima del danno

- **WHEN** il mago con CA 13 segna di essere colpito da un attacco con totale 16 e accetta Scudo
- **THEN** la CA diventa 18, il colpo è mancato, nessun danno si applica e la Reazione è spesa

#### Scenario: Scudo contro un 20 naturale

- **WHEN** il mago con CA 13 segna di essere colpito da un attacco con 20 naturale
- **THEN** la scheda dice che Scudo non trasforma il colpo in un mancato; se il giocatore usa Scudo lo stesso, la CA sale a 18 fino al suo prossimo turno e il danno si applica

## MODIFIED Requirements

### Requirement: PF sempre visibili

La scheda SHALL mostrare sempre i PF come «attuali/massimi», insieme ai PF temporanei quando ci sono, e il segno «Sanguinante» quando i PF sono a metà del massimo o meno.

#### Scenario: Personaggio ferito

- **WHEN** il personaggio ha 10 PF su 24
- **THEN** la scheda mostra «10/24» e «Sanguinante»

### Requirement: Danni e PF temporanei

Un danno SHALL togliere prima i PF temporanei e poi i PF; i PF non scendono mai sotto 0. Ricevere PF temporanei segue «PF temporanei non cumulabili».

#### Scenario: Danni assorbiti in parte dai temporanei

- **WHEN** il personaggio ha 20 PF e 10 PF temporanei e prende 12 danni
- **THEN** restano 18 PF e 0 PF temporanei

#### Scenario: Nuovi PF temporanei più bassi

- **WHEN** il personaggio ha 8 PF temporanei, ne riceve 5 e accetta la proposta della scheda
- **THEN** restano 8 PF temporanei

### Requirement: Cure

La cura SHALL fermarsi al massimo dei PF. Solo un vero recupero sopra 0 PF risveglia il personaggio: toglie il Privo di Sensi che viene dall'essere a 0 PF e azzera i tiri contro la morte. Una cura che non fa recuperare PF (per esempio per un effetto che lo vieta) non cambia nulla. Un Privo di Sensi che viene da un altro effetto resta, con la sua fonte, finché quell'effetto non finisce.

#### Scenario: Cura oltre il massimo

- **WHEN** il personaggio ha 18 PF su 20 e riceve 10 di cura
- **THEN** arriva a 20/20

#### Scenario: Cura che non fa recuperare PF

- **WHEN** il personaggio è a 0 PF, Privo di Sensi e con un fallimento contro la morte, è stato colpito da Tocco gelido (non può recuperare PF fino alla fine del prossimo turno di chi l'ha lanciato) e riceve 7 di cura
- **THEN** resta a 0 PF, Privo di Sensi e con il fallimento; la scheda dice che Tocco gelido impedisce la cura

#### Scenario: Privo di Sensi da un altro effetto

- **WHEN** il personaggio è a 0 PF e Privo di Sensi anche per un effetto che dura 1 minuto, e riceve 4 di cura
- **THEN** sale a 4 PF e i tiri contro la morte si azzerano; Privo di Sensi resta, segnato come dovuto a quell'effetto, finché l'effetto non finisce

### Requirement: Riduzione del massimo dei PF

Il giocatore SHALL poter ridurre il massimo dei PF; i PF attuali scendono per starci dentro. Riportare il massimo non cura. Il riposo lungo riporta il massimo al normale, salvo un effetto la cui descrizione dice che la riduzione dura di più (per esempio finché una maledizione non viene tolta); il riposo breve no.

#### Scenario: Massimo ridotto

- **WHEN** il personaggio ha 120 PF su 120 e il massimo viene ridotto di 20
- **THEN** la scheda mostra 100/100

#### Scenario: Riduzione che resta dopo il riposo

- **WHEN** il massimo è ridotto di 10 da un effetto che dura finché non viene tolto e il personaggio finisce un riposo lungo
- **THEN** il massimo resta ridotto di 10 e la spiegazione cita l'effetto

### Requirement: Annullare un cambio di PF

Ogni danno, cura o cambio di PF temporanei o del massimo SHALL potersi annullare subito e anche più tardi, dal diario, pure dopo aver ricaricato la pagina, dentro la finestra d'annullamento e con il comportamento stabilito da `overrides-and-undo`: il risultato è la scheda come se il cambio non fosse mai avvenuto.

#### Scenario: Annullare un colpo che manda a 0

- **WHEN** il personaggio ha 5 PF e 4 temporanei, prende 12 danni che lo portano a 0 PF, Privo di Sensi e morente, e il giocatore annulla il colpo
- **THEN** tornano 5 PF e 4 temporanei, senza Privo di Sensi e senza tiri contro la morte

#### Scenario: Annullare dopo aver ricaricato

- **WHEN** il giocatore ricarica la pagina e poi annulla dal diario una cura di 6 PF di dieci minuti prima, senza altri cambi di PF dopo
- **THEN** il personaggio perde quei 6 PF e la riga resta nel diario, barrata

#### Scenario: Annullare una cura fermata dal massimo

- **WHEN** il personaggio con 18 PF su 20 riceve 10 di cura (arriva a 20), poi prende 5 danni (15) e il giocatore annulla la cura
- **THEN** il personaggio ha 13 PF, cioè 18 − 5, come se la cura non ci fosse mai stata

### Requirement: Reazioni a un colpo

La scheda SHALL proporre solo le reazioni davvero usabili in quel momento, e solo se la Reazione e le risorse sono libere. Le reazioni che scattano quando il personaggio è colpito (come Scudo) si propongono prima di scrivere il danno; quelle che cambiano il danno (come Schivata prodigiosa) dopo. Il giocatore può ignorare la proposta e continuare a usare la scheda.

#### Scenario: Schivata prodigiosa

- **WHEN** un ladro prende 13 danni da un attacco e accetta Schivata prodigiosa
- **THEN** il danno diventa 6 e la Reazione è spesa

#### Scenario: Danno da tiro salvezza

- **WHEN** il mago prende danni da un'esplosione che chiedeva un tiro salvezza
- **THEN** la scheda non propone Scudo

#### Scenario: Reazione già spesa

- **WHEN** il personaggio ha usato la Reazione dopo l'inizio del suo ultimo turno e prende un colpo
- **THEN** non compare nessuna proposta di reazione

#### Scenario: Reazione tornata nello stesso round

- **WHEN** nel round 3 il personaggio usa Scudo nel turno di un nemico che agisce prima di lui, poi inizia il suo turno e, ancora nel round 3, un nemico che agisce dopo lo colpisce
- **THEN** la Reazione è di nuovo libera e la scheda propone Scudo
