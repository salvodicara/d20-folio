## ADDED Requirements

### Requirement: Il primo accesso porta alla prima azione

Chi apre d20 Folio per la prima volta SHALL trovare un percorso chiaro in tre passi: entrare, creare un personaggio (`character-creation`) o portarne uno in una campagna con un invito (`campaign-and-table`), e fare una prima azione sulla scheda con un risultato visibile. Il percorso SHALL esistere sia con un invito sia senza, e non SHALL passare da schermate vuote.

#### Scenario: Primo accesso con un invito

- **WHEN** un giocatore che non ha mai giocato apre il link d'invito del suo DM, entra per la prima volta e crea il suo chierico per quella campagna
- **THEN** arriva alla scheda del chierico dentro la campagna; quando il DM chiede «Che Percezione hai?», tocca il valore della Percezione, legge «+4 = Saggezza +2, competenza +2» e risponde al DM

#### Scenario: Primo accesso senza invito

- **WHEN** una persona apre d20 Folio dalla pagina iniziale, senza un invito, entra per la prima volta e crea un guerriero
- **THEN** arriva alla scheda del guerriero; tocca l'attacco con la spada lunga e legge «+5 per colpire = Forza +3, competenza +2» e i danni, senza che l'app le chieda prima una campagna

### Requirement: L'aiuto al primo accesso è facoltativo

Un aiuto contestuale al primo accesso SHALL essere facoltativo e si SHALL poter saltare in ogni momento. L'aiuto parla del gioco e del passo da fare, mai dei meccanismi dell'app accanto ai valori. Un aiuto saltato non SHALL ripresentarsi da solo.

#### Scenario: Saltare l'aiuto

- **WHEN** un giocatore esperto, al primo accesso, sceglie «Salta»
- **THEN** l'aiuto sparisce, non si ripresenta, e il giocatore arriva subito alla creazione del personaggio

### Requirement: Riprendere da dove si era

Chi esce a metà del primo accesso e torna SHALL ritrovare le scelte già fatte e riprendere dal passo successivo, con o senza invito.

#### Scenario: Uscire a metà e tornare

- **WHEN** un giocatore nuovo ha scelto classe e specie, chiude l'app e la riapre il giorno dopo
- **THEN** ritrova classe e specie già scelte e riprende dal passo successivo

#### Scenario: Tornare dopo un invito

- **WHEN** un giocatore arrivato con un invito chiude l'app a metà della creazione e la riapre dal browser senza il link
- **THEN** ritrova il personaggio a metà, ancora legato alla campagna dell'invito
