## ADDED Requirements

### Requirement: Una campagna riunisce il tavolo

Il DM SHALL poter creare una campagna e invitare i giocatori; ogni giocatore porta il suo personaggio nella campagna e il tavolo condivide diario e scontri.

#### Scenario: Invito accettato

- **WHEN** un giocatore accetta l'invito alla campagna con il suo personaggio
- **THEN** il personaggio compare nella campagna e le sue azioni finiscono nel diario comune

### Requirement: Chi cambia quale personaggio

Ogni giocatore SHALL poter cambiare il proprio personaggio. Il DM di una campagna SHALL poter cambiare ogni personaggio della campagna, e ogni suo cambio va nel diario con il suo nome. Chi non è il suo giocatore né il DM della campagna MUST NOT poter cambiare un personaggio.

#### Scenario: Il DM corregge una scheda

- **WHEN** il DM toglie 6 PF al personaggio di un giocatore
- **THEN** il cambio si applica e il diario lo registra come fatto dal DM

#### Scenario: Personaggio di un altro giocatore

- **WHEN** un giocatore prova a cambiare il personaggio di un compagno
- **THEN** l'app non lo permette

### Requirement: Uscita dalla campagna

Un giocatore tolto da una campagna SHALL tenere il suo personaggio e perdere l'accesso ai contenuti della campagna.

#### Scenario: Giocatore tolto

- **WHEN** il DM toglie un giocatore dalla campagna
- **THEN** il giocatore ha ancora il suo personaggio, ma non vede più il diario, gli scontri e l'homebrew condivisi in quella campagna
