## MODIFIED Requirements

### Requirement: Aggiungere e togliere condizioni

Il giocatore SHALL poter aggiungere una condizione da un elenco e toglierla; aggiungere e togliere si possono entrambi annullare. Una condizione che deriva da un'altra (Prono e Incapacitato da Privo di Sensi) indica la sua fonte. Quando la fonte finisce, si tolgono le condizioni che esistono solo per essa (Incapacitato); una condizione che descrive uno stato che resta (Prono) resta finché il personaggio non lo cambia. Una condizione a cui il personaggio è immune non si applica.

#### Scenario: Privo di Sensi

- **WHEN** il personaggio diventa Privo di Sensi
- **THEN** compaiono anche Prono e Incapacitato, segnati come derivati da Privo di Sensi

#### Scenario: Risveglio

- **WHEN** il personaggio Privo di Sensi viene curato e si risveglia
- **THEN** spariscono Privo di Sensi e Incapacitato; Prono resta, perché il personaggio è ancora a terra

#### Scenario: Condizione aggiunta

- **WHEN** il giocatore aggiunge Avvelenato
- **THEN** la scheda la applica e l'aggiunta si può annullare

### Requirement: Durate e tiri salvezza ripetuti

Le durate in round SHALL scendere a ogni fine turno. A fine turno, in solitario e in campagna, la scheda chiede il tiro salvezza ripetuto per le condizioni con una fonte nota, dicendo cosa tirare e contro quale CD; il giocatore scrive il d20 o segna riuscito o fallito. Un tiro riuscito toglie la condizione. Le richieste in attesa restano anche ricaricando la pagina.

#### Scenario: Spaventato con tiro ripetuto

- **WHEN** a fine turno il personaggio è Spaventato da un incantesimo con CD 14, la scheda chiede «1d20+2 su Saggezza, CD 14» e il giocatore scrive 13
- **THEN** il totale 15 riesce e la condizione Spaventato viene tolta

#### Scenario: Pagina ricaricata

- **WHEN** a fine turno c'è un tiro ripetuto in attesa e il giocatore ricarica la pagina
- **THEN** la richiesta è ancora lì
