# Condizioni e concentrazione

## Purpose

La scheda tiene le condizioni del personaggio (Prono, Avvelenato…), lo sfinimento e la concentrazione, e mostra che effetto hanno sui tiri. Chiede i tiri salvezza quando servono.

## Requirements

### Requirement: Aggiungere e togliere condizioni

Dal pannello delle risorse il giocatore SHALL poter aggiungere una condizione da un elenco e toglierla con la ×, con «Annulla». Le condizioni che derivano da un'altra (Prono e Incapacitato da Privo di sensi) mostrano «da …» e non si tolgono da sole. Una condizione a cui il personaggio è immune resta nascosta.

> Nota: aggiungere una condizione non mostra l'avviso con «Annulla», toglierla sì.

#### Scenario: Privo di sensi

- **WHEN** il personaggio diventa Privo di sensi
- **THEN** compaiono anche Prono e Incapacitato con «da Privo di sensi», senza ×

### Requirement: Effetti delle condizioni

La scheda SHALL applicare gli effetti delle condizioni e mostrarli come etichette sotto il contatore del turno (un tocco mostra il testo completo): svantaggio, vantaggio, azioni bloccate, fallimento automatico dei tiri salvezza su Forza e Destrezza, velocità 0.

#### Scenario: Avvelenato

- **WHEN** il personaggio è Avvelenato
- **THEN** i suoi attacchi e le prove di caratteristica mostrano «Svantaggio»

### Requirement: Sfinimento

Lo sfinimento SHALL essere una fila di 6 pallini: toccarne uno imposta quel livello. Ogni livello toglie 2 ai tiri di d20 e 5 piedi alla velocità; il livello 6 è «Morto». Ogni cambio va nel diario e si può annullare.

#### Scenario: Sfinimento 2

- **WHEN** il personaggio con velocità 30 piedi arriva a sfinimento 2
- **THEN** i tiri di d20 hanno −4 e la velocità è 20 piedi

### Requirement: Durate e tiri salvezza ripetuti

Le durate in round SHALL scendere a ogni «Fine turno». In solitario, a fine turno la scheda chiede «Salvato» o «Fallito» per le condizioni con un tiro salvezza ripetuto e una fonte nota; «Salvato» toglie la condizione.

> Nota: queste richieste vivono solo in memoria: ricaricando la pagina si perdono.

#### Scenario: Spaventato con tiro ripetuto

- **WHEN** a fine turno il personaggio è Spaventato da un incantesimo e il giocatore tocca «Salvato»
- **THEN** la condizione Spaventato viene tolta

### Requirement: Inizio e cambio della concentrazione

Lanciare un incantesimo a concentrazione SHALL avviare la concentrazione. Lanciarne un altro chiede prima conferma («questo terminerà …»); dopo il cambio un avviso permette di annullare e riavere il primo.

#### Scenario: Secondo incantesimo a concentrazione

- **WHEN** il chierico è concentrato su Benedizione e lancia Blocca persone
- **THEN** la scheda chiede conferma prima di terminare Benedizione

### Requirement: Tiro salvezza su concentrazione

Ogni colpo preso mentre si è concentrati SHALL mettere in coda un tiro salvezza con CD pari al massimo tra 10 e metà del danno (al massimo 30). Il giocatore scrive il d20; se fallisce, la scheda propone i ritiri disponibili, poi termina la concentrazione. Scendere a 0 PF o diventare Incapacitato termina la concentrazione senza tiro.

#### Scenario: Colpo da 22 danni

- **WHEN** il personaggio concentrato prende 22 danni
- **THEN** compare un tiro salvezza su Costituzione con CD 11

#### Scenario: Colpo da 12 danni

- **WHEN** il personaggio concentrato prende 12 danni
- **THEN** la CD è 10
