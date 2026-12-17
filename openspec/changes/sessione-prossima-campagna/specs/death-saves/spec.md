## MODIFIED Requirements

### Requirement: Caduta a 0 PF

Quando i PF arrivano a 0 e il personaggio non muore subito, la scheda SHALL aggiungere Privo di Sensi, azzerare i tiri contro la morte, mostrare «0 PF · Morente» accanto ai PF e tenere visibili i tiri contro la morte finché il personaggio è a 0 PF.

#### Scenario: Colpo che manda a 0

- **WHEN** il personaggio ha 6 PF su 24 e prende 9 danni
- **THEN** ha 0 PF, è Privo di Sensi, mostra «0 PF · Morente» e 0 successi e 0 fallimenti

### Requirement: Tiro contro la morte con il dado vero

All'inizio del turno a 0 PF la scheda SHALL dire cosa tirare: «1d20, CD 10» più bonus, dadi e vantaggio che valgono per i tiri salvezza (per esempio «1d20+1d4, CD 10» con Benedizione). Il giocatore scrive la faccia del d20 e, se ci sono, gli altri dadi. Un 1 sulla faccia del d20 vale due fallimenti e un 20 ridà 1 PF, qualunque siano i bonus; altrimenti un totale di 10 o più è un successo. I conteggi seguono la soglia della campagna e si correggono a mano.

#### Scenario: Venti naturale

- **WHEN** con la soglia di base 3 il personaggio morente ha 1 successo e 2 fallimenti e il giocatore scrive 20
- **THEN** il personaggio torna a 1 PF ed è sveglio

#### Scenario: Uno naturale

- **WHEN** con la soglia di base 3 il personaggio morente ha 0 successi e 1 fallimento e il giocatore scrive 1
- **THEN** il personaggio ha 3 fallimenti ed è morto

#### Scenario: Tiro con Benedizione

- **WHEN** il personaggio morente è sotto Benedizione, la scheda chiede «1d20+1d4, CD 10» e il giocatore scrive 8 sul d20 e 3 sul d4
- **THEN** il totale 11 è un successo e la spiegazione cita Benedizione

#### Scenario: Uno naturale con bonus

- **WHEN** il personaggio morente è sotto Benedizione e il giocatore scrive 1 sul d20 e 4 sul d4
- **THEN** il tiro vale due fallimenti, perché conta la faccia del d20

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

### Requirement: Soglia dei tiri contro la morte

La soglia dei tiri contro la morte SHALL essere una sola per la campagna e valere sia per i successi (stabile) sia per i fallimenti (morto). La soglia di base è 3, come nella regola ufficiale; una soglia diversa è una regola della casa della campagna, segnata come tale nella spiegazione.

#### Scenario: Soglia della casa

- **WHEN** la campagna usa la soglia 5 e il personaggio morente arriva a 3 fallimenti
- **THEN** è ancora morente, mostra 3 fallimenti su 5 e la spiegazione segna la soglia come regola della casa

### Requirement: Stabilizzato

Il giocatore SHALL poter segnare il personaggio morente come stabilizzato, per quando un alleato o un effetto lo stabilizza al tavolo; raggiungere la soglia di successi lo rende stabile allo stesso modo. Il personaggio smette di tirare, resta a 0 PF Privo di Sensi, i successi e i fallimenti tornano a zero e la scheda mostra «0 PF · Stabile»; il cambio si può annullare.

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

Un personaggio morto SHALL tornare in vita solo con un'azione apposita, «Riporta in vita», che dice come (un incantesimo che riporta in vita o una decisione del DM), chiede conferma e si può annullare. Ogni altra azione, come azzerare i tiri contro la morte, lascia il personaggio morto.

#### Scenario: Azzerare i tiri da morto

- **WHEN** il personaggio è morto e il giocatore azzera i tiri contro la morte
- **THEN** i tiri tornano a zero e il personaggio resta morto

#### Scenario: Riportato in vita

- **WHEN** il personaggio è morto e il giocatore sceglie «Riporta in vita», indica l'incantesimo lanciato su di lui e conferma
- **THEN** il personaggio torna in vita con i PF che l'incantesimo indica, e il ritorno si può annullare
