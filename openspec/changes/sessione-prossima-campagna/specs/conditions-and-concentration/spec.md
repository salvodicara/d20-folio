## MODIFIED Requirements

### Requirement: Aggiungere e togliere condizioni

Dal pannello delle risorse il giocatore SHALL poter aggiungere una condizione da un elenco e toglierla con la ×; aggiungere e togliere mostrano entrambi l'avviso con «Annulla». Le condizioni che derivano da un'altra (Prono e Incapacitato da Privo di Sensi) indicano da dove vengono; togliendo la condizione di origine si tolgono anche quelle derivate. Una condizione a cui il personaggio è immune resta nascosta.

#### Scenario: Privo di Sensi

- **WHEN** il personaggio diventa Privo di Sensi
- **THEN** compaiono anche Prono e Incapacitato, segnati come derivati e senza ×

#### Scenario: Risveglio

- **WHEN** il personaggio Privo di Sensi viene curato e si risveglia
- **THEN** spariscono Privo di Sensi e Incapacitato; Prono resta, perché il personaggio è ancora a terra

#### Scenario: Condizione aggiunta

- **WHEN** il giocatore aggiunge Avvelenato
- **THEN** compare l'avviso con «Annulla»

### Requirement: Durate e tiri salvezza ripetuti

Le durate in round SHALL scendere a ogni «Fine Turno». A fine turno, in solitario e in campagna, la scheda chiede il tiro salvezza ripetuto per le condizioni con una fonte nota (dado nell'app o dado vero); un tiro riuscito toglie la condizione. Le richieste in attesa restano anche ricaricando la pagina.

#### Scenario: Spaventato con tiro ripetuto

- **WHEN** a fine turno il personaggio è Spaventato da un incantesimo e il tiro salvezza riesce
- **THEN** la condizione Spaventato viene tolta

#### Scenario: Pagina ricaricata

- **WHEN** a fine turno c'è un tiro ripetuto in attesa e il giocatore ricarica la pagina
- **THEN** la richiesta è ancora lì
