## ADDED Requirements

### Requirement: Il primo accesso porta alla prima azione

Chi apre d20 Folio per la prima volta SHALL trovare un percorso chiaro in tre passi: entrare, creare un personaggio (`character-creation`) o portarne uno in una campagna con un invito (`campaign-and-table`), e fare una prima azione sulla scheda. Un aiuto contestuale SHALL essere facoltativo e si SHALL poter saltare in ogni momento; l'aiuto parla del gioco e del passo da fare, mai dei meccanismi dell'app accanto ai valori. Chi esce a metà e torna SHALL ritrovare le scelte già fatte.

#### Scenario: Primo accesso con un invito

- **WHEN** un giocatore che non ha mai giocato apre il link d'invito del suo DM ed entra per la prima volta
- **THEN** l'app gli propone di creare il personaggio per quella campagna e, alla fine, lo porta alla scheda pronta per la prima azione, senza passare da schermate vuote

#### Scenario: Saltare l'aiuto

- **WHEN** un giocatore esperto, al primo accesso, sceglie «Salta»
- **THEN** l'aiuto sparisce, non si ripresenta, e il giocatore arriva subito alla creazione del personaggio

#### Scenario: Uscire a metà e tornare

- **WHEN** un giocatore nuovo ha scelto classe e specie, chiude l'app e la riapre il giorno dopo
- **THEN** ritrova classe e specie già scelte e riprende dal passo successivo
