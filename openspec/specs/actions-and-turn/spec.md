# Azioni e turno

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

La scheda «Combattimento» raccoglie tutto quello che il personaggio può fare nel suo turno e tiene il conto di azione, azione bonus, reazione e movimento. Il giocatore registra quello che succede al tavolo; la scheda tiene i conti.

## Requirements

### Requirement: Elenco delle azioni

La scheda «Combattimento» SHALL elencare le azioni del personaggio divise in Fissate, Azioni, Azioni bonus, Azioni gratuite, Reazioni e Azioni base (Scatto, Schivata, Lottare…), con filtri per tipo, una ricerca che trova i nomi in italiano e in inglese e una stella per fissare un'azione in cima.

> Nota: le reazioni non si possono fissare, e sul telefono la scheda si apre sulle azioni fissate.

#### Scenario: Ricerca in inglese

- **WHEN** il giocatore cerca «dash»
- **THEN** compare l'azione «Scatto»

### Requirement: Scheda di un'azione

Ogni azione SHALL mostrare in breve danno, gittata, bonus per colpire con vantaggio o svantaggio, CD e usi rimasti; aperta mostra i dettagli, le proprietà e le padronanze dell'arma. Un'azione senza usi rimasti è disattivata; una bloccata da una condizione è oscurata con il motivo.

#### Scenario: Spada lunga

- **WHEN** il guerriero apre la sua spada lunga
- **THEN** vede +5 per colpire e 1d8+3 taglienti, 1d10+3 se la impugna a due mani

### Requirement: Attacco senza bersagli

Dopo aver usato un attacco senza scegliere un bersaglio, la scheda SHALL proporre Colpito, Mancato e Critico; per Colpito e Critico chiede il totale dei danni tirati. Non chiede la faccia del d20 e non raddoppia i dadi del critico. L'esito finisce solo nel diario e non tocca i PF di nessuno.

> Nota: a differenza delle altre azioni, questo esito non si può annullare.

#### Scenario: Colpo a segno

- **WHEN** il giocatore usa la spada lunga, tocca «Colpito» e scrive 9
- **THEN** il diario registra un colpo da 9 danni

### Requirement: Attacco con bersagli

In un incontro, la scheda SHALL chiedere «Su chi?» e poi aprire il vassoio dei danni: un totale tirato e, per ogni bersaglio, esito, moltiplicatore (×0, ¼, ½, ×1, ×2) e se ha superato il tiro salvezza. Confermando, la scheda scrive sui PF propri o di un altro personaggio giocante; sui mostri scrive solo una riga di diario.

#### Scenario: Critico nel vassoio dei danni

- **WHEN** il giocatore sceglie un bersaglio, tocca «Critico» e scrive 14
- **THEN** il vassoio mostra «−14» e il danno viene registrato

### Requirement: Contatore del turno

In cima alla scheda «Combattimento» il contatore SHALL mostrare il round, le monete Azione, Bonus e Reazione (con il numero quando sono più di una), il movimento a passi di 1,5 metri e «Fine Turno», che libera tutto, aggiunge 1 al round e si può annullare. In solitario c'è anche «Fine Combattimento».

> Nota: fuori da un combattimento le azioni non consumano le monete; un combattimento in solitario inizia solo scrivendo l'iniziativa.

#### Scenario: Fine del turno

- **WHEN** in solitario, al round 2, il giocatore ha usato Azione e Reazione e tocca «Fine Turno»
- **THEN** inizia il round 3 con Azione, Bonus, Reazione e movimento di nuovo liberi

### Requirement: Situazioni del turno

La scheda SHALL offrire delle etichette di situazione (bersaglio non visto, a distanza in mischia, gittata lunga, sott'acqua, in sella, luce fioca, buio…) che, accese, cambiano il vantaggio o lo svantaggio mostrato sugli attacchi. Alcune durano fino alla fine del turno, altre per tutto il combattimento.

#### Scenario: Tiro a gittata lunga

- **WHEN** il giocatore accende l'etichetta della gittata lunga
- **THEN** gli attacchi con armi a distanza mostrano lo svantaggio fino alla fine del turno

### Requirement: Reazioni

Ogni reazione SHALL avere un pulsante per usarla; quelle che agiscono sul tiro di un altro chiedono prima su chi e su quale tiro. Una riga «Segna usata» registra una reazione risolta a voce.

> Nota: dopo aver speso la reazione, le reazioni da incantesimo restano attive ma il pulsante non fa nulla.

#### Scenario: Reazione già spesa

- **WHEN** il personaggio in combattimento ha già usato la reazione in questo round
- **THEN** le reazioni che non sono incantesimi sono segnate «Usata» e disattivate
