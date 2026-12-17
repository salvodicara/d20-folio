## MODIFIED Requirements

### Requirement: Tiro contro la morte con il dado vero

La scheda SHALL dire «1d20, CD 10» e chiedere la faccia del d20 tirato al tavolo; il campo parte vuoto e accetta solo da 1 a 20. Un 1 vale due fallimenti, un 20 ridà 1 PF. Tanti successi quanti ne chiede la regola della campagna (3 di base) rendono stabile, altrettanti fallimenti morto; il conteggio segue quel numero e si corregge a mano.

#### Scenario: Venti naturale

- **WHEN** il personaggio morente ha 1 successo e 2 fallimenti e il giocatore scrive 20
- **THEN** il personaggio torna a 1 PF ed è sveglio

#### Scenario: Uno naturale

- **WHEN** il personaggio morente ha 0 successi e 1 fallimento e il giocatore scrive 1
- **THEN** il personaggio è morto

#### Scenario: Campo vuoto

- **WHEN** il giocatore conferma senza scrivere nulla
- **THEN** la scheda non registra nessun tiro e aspetta un numero da 1 a 20

### Requirement: Danni mentre si è a 0 PF

Un danno preso a 0 PF SHALL aggiungere un fallimento, o due se il colpo è critico. Un colpo da un attaccante entro 1,5 metri è critico da solo, perché il personaggio è Privo di Sensi; la scheda chiede solo se l'attaccante era entro 1,5 metri, e il giocatore può correggere l'esito a mano. Se il danno è pari o superiore al massimo dei PF, il personaggio muore. I successi già fatti restano. Se il personaggio era stabile, smette di esserlo e ricomincia i tiri da zero, con il nuovo fallimento.

#### Scenario: Colpo critico a terra

- **WHEN** il personaggio a 0 PF ha 0 fallimenti e prende un colpo da un attaccante entro 1,5 metri
- **THEN** il colpo è critico e il personaggio ha 2 fallimenti

#### Scenario: I successi restano

- **WHEN** il personaggio morente ha 2 successi e 0 fallimenti e prende un colpo a distanza non critico
- **THEN** ha 2 successi e 1 fallimento

#### Scenario: Danno enorme a 0 PF

- **WHEN** il personaggio a 0 PF con massimo 20 PF prende 20 danni
- **THEN** il personaggio è morto

#### Scenario: Colpo da stabile

- **WHEN** il personaggio stabile a 0 PF prende un colpo a distanza non critico
- **THEN** torna morente con 0 successi e 1 fallimento

## REMOVED Requirements

### Requirement: Nessun pulsante «Stabilizza»

**Reason**: Il proprietario ha scelto di poter segnare il personaggio come stabilizzato (D7, 2026-12-11, corretta il 2026-12-17).
**Migration**: Vedi i requisiti «Stabilizzato» e «Ritorno dalla morte».

## ADDED Requirements

### Requirement: Stabilizzato

Il giocatore SHALL poter segnare il personaggio morente come stabilizzato, per quando un alleato o un effetto lo stabilizza al tavolo; tre successi lo rendono stabile allo stesso modo. Il personaggio smette di tirare, resta a 0 PF Privo di Sensi e la scheda mostra «0 PF · Stabile»; il cambio si può annullare.

#### Scenario: Un alleato stabilizza il personaggio

- **WHEN** il personaggio morente ha 1 successo e 1 fallimento e il giocatore lo segna come stabilizzato
- **THEN** la scheda smette di chiedere tiri e mostra «0 PF · Stabile»

### Requirement: Risveglio da stabile

Un personaggio stabile a 0 PF SHALL recuperare 1 PF dopo 1d4 ore, come dice la regola ufficiale: la scheda chiede il d4 tirato e gli ridà 1 PF quando quel tempo della campagna è passato. Il giocatore può ridarlo prima a mano, su decisione del DM.

#### Scenario: Risveglio dopo qualche ora

- **WHEN** il personaggio è stabile, il giocatore scrive 3 sul d4 e passano 3 ore nella campagna
- **THEN** il personaggio torna a 1 PF ed è sveglio

#### Scenario: Il DM anticipa il risveglio

- **WHEN** il DM dice che il personaggio stabile si sveglia subito
- **THEN** il giocatore gli ridà 1 PF a mano e la scheda lo segna come correzione a mano

### Requirement: Ritorno dalla morte

Un personaggio morto SHALL tornare in vita solo con una scelta esplicita (un incantesimo che riporta in vita o una correzione a mano), sempre con conferma e con la possibilità di annullare. Nessuna azione singola, come azzerare i tiri contro la morte, riporta in vita un morto.

#### Scenario: Azzerare i tiri da morto

- **WHEN** il personaggio è morto e il giocatore azzera i tiri contro la morte
- **THEN** la scheda chiede conferma prima di riportarlo in vita, e il ritorno si può annullare
