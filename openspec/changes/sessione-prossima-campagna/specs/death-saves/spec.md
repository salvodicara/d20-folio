## RENAMED Requirements

- FROM: `### Requirement: Tiro contro la morte con il dado vero`
- TO: `### Requirement: Tiro contro la morte`

## MODIFIED Requirements

### Requirement: Tiro contro la morte

Nel riquadro il giocatore SHALL tirare il d20 nell'app oppure scrivere la faccia del dado vero; il campo parte vuoto e accetta solo da 1 a 20. È un tiro salvezza con CD 10: un 1 vale due fallimenti, un 20 ridà 1 PF. Tanti successi quanti ne chiede la regola della campagna (3 di base) rendono stabile, altrettanti fallimenti morto; i pallini seguono quel numero e si possono toccare a mano.

#### Scenario: Venti naturale

- **WHEN** il personaggio morente ha 1 successo e 2 fallimenti e il giocatore scrive 20
- **THEN** il personaggio torna a 1 PF ed è sveglio

#### Scenario: Uno naturale

- **WHEN** il personaggio morente ha 0 successi e 1 fallimento e il giocatore scrive 1
- **THEN** il personaggio è morto

#### Scenario: Campo vuoto

- **WHEN** il giocatore apre il tiro e conferma senza scrivere nulla
- **THEN** la scheda non registra nessun tiro e aspetta un numero da 1 a 20

### Requirement: Danni mentre si è a 0 PF

Un danno preso a 0 PF SHALL aggiungere un fallimento, o due se il colpo è critico; un 20 naturale dell'attaccante conta come critico da solo, e il giocatore può correggerlo a mano. I successi già fatti restano. Se il personaggio era stabile, smette di esserlo e ricomincia i tiri da zero, con il nuovo fallimento.

#### Scenario: Colpo critico a terra

- **WHEN** il personaggio a 0 PF ha 0 fallimenti e prende un colpo critico
- **THEN** ha 2 fallimenti

#### Scenario: I successi restano

- **WHEN** il personaggio morente ha 2 successi e 0 fallimenti e prende un colpo normale
- **THEN** ha 2 successi e 1 fallimento

#### Scenario: Colpo da stabile

- **WHEN** il personaggio stabile a 0 PF prende un colpo normale
- **THEN** torna morente con 0 successi e 1 fallimento

## REMOVED Requirements

### Requirement: Nessun pulsante «Stabilizza»

**Reason**: Il proprietario ha scelto un pulsante «Stabilizzato» (D7, 2026-12-11).
**Migration**: Vedi i requisiti «Stabilizzato» e «Ritorno dalla morte».

## ADDED Requirements

### Requirement: Stabilizzato

Il riquadro dei tiri contro la morte SHALL avere un pulsante «Stabilizzato», per quando un alleato o un effetto stabilizza il personaggio al tavolo. Il personaggio smette di tirare, resta a 0 PF Privo di Sensi e la testata mostra «0 PF · Stabile». Il cambio si può annullare. Tre successi rendono stabile allo stesso modo.

#### Scenario: Un alleato stabilizza il personaggio

- **WHEN** il personaggio morente ha 1 successo e 1 fallimento e il giocatore tocca «Stabilizzato»
- **THEN** il riquadro smette di chiedere tiri e la testata mostra «0 PF · Stabile»

### Requirement: Ritorno dalla morte

Un personaggio morto SHALL tornare in vita solo con una scelta esplicita (un incantesimo che riporta in vita o una correzione a mano), sempre con conferma e con «Annulla». Nessun tocco singolo, come «Reimposta», riporta in vita un morto.

#### Scenario: Reimposta su un morto

- **WHEN** il personaggio è morto e il giocatore tocca «Reimposta» nel riquadro
- **THEN** la scheda chiede conferma prima di riportarlo in vita e poi mostra «Annulla»
