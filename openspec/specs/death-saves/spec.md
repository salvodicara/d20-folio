# Tiri contro la morte

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

Quando il personaggio scende a 0 PF la scheda lo segue fino a quando si stabilizza, si risveglia o muore. Il giocatore tira il dado vero e scrive il risultato; la scheda applica le regole.

## Requirements

### Requirement: Caduta a 0 PF

Quando i PF arrivano a 0, la scheda SHALL aggiungere Privo di Sensi, azzerare i tiri contro la morte, mostrare «0 PF · Morente» in testata e un riquadro dei tiri contro la morte su ogni scheda.

#### Scenario: Colpo che manda a 0

- **WHEN** il personaggio ha 6 PF su 24 e prende 9 danni
- **THEN** ha 0 PF, è Privo di Sensi e compare il riquadro con 0 successi e 0 fallimenti

### Requirement: Tiro contro la morte con il dado vero

Nel riquadro il giocatore SHALL scrivere la faccia del d20 e confermare. È un tiro salvezza con CD 10: un 1 vale due fallimenti, un 20 ridà 1 PF. Tre successi rendono stabile, tre fallimenti morto. I pallini si possono anche toccare a mano.

> Nota: il dado parte da 10, quindi confermare senza cambiarlo registra un successo.

#### Scenario: Venti naturale

- **WHEN** il personaggio morente ha 1 successo e 2 fallimenti e il giocatore scrive 20
- **THEN** il personaggio torna a 1 PF ed è sveglio

#### Scenario: Uno naturale

- **WHEN** il personaggio morente ha 0 successi e 1 fallimento e il giocatore scrive 1
- **THEN** il personaggio è morto

### Requirement: Danni mentre si è a 0 PF

Un danno preso a 0 PF SHALL aggiungere un fallimento, o due se il giocatore segna il colpo come critico.

> Nota: probabile errore: il danno azzera sempre anche i successi già fatti, non solo quando il personaggio era stabile.

#### Scenario: Colpo critico a terra

- **WHEN** il personaggio a 0 PF ha 0 fallimenti e prende un colpo critico
- **THEN** ha 2 fallimenti

### Requirement: Morte istantanea

Se il danno che avanza dopo PF e PF temporanei è pari o superiore al massimo dei PF, la scheda SHALL segnare subito il personaggio come morto.

#### Scenario: Colpo enorme

- **WHEN** il personaggio ha 8 PF, 2 temporanei e massimo 20, e prende 30 danni
- **THEN** è morto; con 29 danni sarebbe invece solo a 0 PF e morente

### Requirement: Nessun pulsante «Stabilizza»

La scheda SHALL rendere stabile un personaggio solo con tre successi segnati o con un oggetto magico che lo stabilizza da sé; non esiste un pulsante per la prova di Medicina o per Salvare i morenti.

> Nota: con una regola di campagna diversa da 3 i pallini restano 3; e «Reimposta» riporta in vita un morto con un tocco.

#### Scenario: Un alleato stabilizza il personaggio

- **WHEN** un alleato stabilizza il personaggio al tavolo
- **THEN** il giocatore segna a mano i successi mancanti fino a 3 e la testata mostra «0 PF · Stabile»
