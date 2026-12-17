## ADDED Requirements

### Requirement: Ogni valore si corregge a mano

Ogni valore calcolato SHALL potersi correggere a mano; la correzione resta finché il giocatore non la toglie ed è segnata come tale ovunque compaia.

#### Scenario: Regola della casa sulla CA

- **WHEN** il DM concede +1 alla CA e il giocatore la corregge
- **THEN** la CA resta corretta, segnata come scritta a mano, finché lui non la toglie

### Requirement: Ogni azione si annulla, anche più tardi

Ogni azione registrata SHALL potersi annullare subito o più tardi, anche dopo aver ricaricato; annullare toglie il suo effetto e lascia la riga barrata nel diario.

#### Scenario: Annullare il giorno dopo

- **WHEN** il giocatore annulla una cura registrata nella sessione precedente
- **THEN** i PF tornano come se la cura non fosse avvenuta e la riga resta barrata
