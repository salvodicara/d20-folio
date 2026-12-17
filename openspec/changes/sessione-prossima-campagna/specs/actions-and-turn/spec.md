## RENAMED Requirements

- FROM: `### Requirement: Contatore del turno`
- TO: `### Requirement: Economia del turno`
- FROM: `### Requirement: Elenco delle azioni`
- TO: `### Requirement: Ricerca delle azioni`

## MODIFIED Requirements

### Requirement: Ricerca delle azioni

Il giocatore SHALL poter cercare un'azione per nome in italiano o in inglese.

#### Scenario: Ricerca in inglese

- **WHEN** il giocatore cerca «dash»
- **THEN** compare l'azione «Scatto»

### Requirement: Scheda di un'azione

Ogni azione SHALL mostrare in breve danno, gittata, bonus per colpire con vantaggio o svantaggio, CD e usi rimasti; aperta mostra i dettagli, le proprietà e le padronanze dell'arma. Quando un'azione non ha usi rimasti o una condizione la vieta, la scheda SHALL dire il motivo con la sua regola e offrire «Usa comunque»; l'uso forzato va nel diario come eccezione alla regola.

#### Scenario: Spada lunga

- **WHEN** il guerriero apre la sua spada lunga
- **THEN** vede +5 per colpire e 1d8+3 taglienti, 1d10+3 se la impugna a due mani

#### Scenario: Azione vietata da una condizione

- **WHEN** il personaggio è Incapacitato e il giocatore sceglie un attacco
- **THEN** la scheda dice che un personaggio Incapacitato non può compiere azioni e offre «Usa comunque»; se il giocatore lo sceglie, il diario segna l'attacco come eccezione alla regola

### Requirement: Attacco senza bersagli

Quando il giocatore usa un attacco senza scegliere un bersaglio, la scheda SHALL dire cosa tirare (per esempio «1d20+5» e «1d8+3 taglienti»). Il giocatore può scrivere il d20 per avere il totale, oppure segnare solo Colpito, Mancato o Critico; può scrivere il totale dei danni. L'esito finisce nel diario, non tocca i PF di nessuno e si può annullare come ogni altra azione.

#### Scenario: Colpo a segno

- **WHEN** il giocatore usa la spada lunga (+5), scrive 12 sul d20, segna «Colpito» e scrive 9
- **THEN** il diario registra «17 per colpire, 9 taglienti» e l'azione si può annullare

#### Scenario: Senza scrivere il d20

- **WHEN** il giocatore usa la spada lunga e segna solo «Colpito», senza scrivere né d20 né danni
- **THEN** il diario registra il colpo con la spada lunga e la scheda non chiede altro

### Requirement: Economia del turno

In combattimento la scheda SHALL tenere il round, l'Azione, l'Azione bonus e la Reazione (con il numero quando sono più di una) e il movimento rimasto, in passi di 1,5 metri. Ogni elemento del turno già speso si può ridare a mano, e il diario lo registra. Fuori combattimento nulla si spende. In solitario il giocatore può chiudere il combattimento.

#### Scenario: Fine del turno

- **WHEN** il personaggio ha usato Azione e Reazione e il giocatore finisce il turno
- **THEN** Azione e Reazione restano spese fino all'inizio del suo prossimo turno, e la fine del turno si può annullare

#### Scenario: Azione ridata a mano

- **WHEN** il DM concede di rifare un'azione e il giocatore ridà l'Azione spesa
- **THEN** l'Azione torna libera e il diario lo registra

### Requirement: Reazioni

Ogni reazione SHALL potersi usare direttamente; quelle che agiscono sul tiro di un altro chiedono prima su chi e su quale tiro. Il giocatore può anche segnare come usata una reazione risolta a voce. Quando la Reazione è spesa, tutte le reazioni, incantesimi compresi, risultano «Usata»; provarne una mostra la regola («una sola Reazione fino all'inizio del tuo prossimo turno») e offre «Usa comunque», che il diario segna come eccezione alla regola.

#### Scenario: Reazione già spesa

- **WHEN** il personaggio in combattimento ha già usato la Reazione e il giocatore prova Scudo
- **THEN** tutte le reazioni, anche quelle da incantesimo, risultano «Usata» e la scheda offre «Usa comunque» con la regola

#### Scenario: Reazione forzata

- **WHEN** il DM concede una seconda reazione e il giocatore sceglie «Usa comunque»
- **THEN** la reazione si usa e il diario la segna come eccezione alla regola

## ADDED Requirements

### Requirement: Gruppi delle azioni

Il giocatore SHALL vedere tutte le azioni del personaggio divise in Azioni, Azioni bonus, Azioni gratuite, Reazioni e Azioni base (Scatto, Schivata, Lottare…) e poterle filtrare per tipo.

#### Scenario: Filtro per tipo

- **WHEN** il giocatore filtra le Azioni bonus
- **THEN** vede solo le azioni che spendono l'Azione bonus

### Requirement: Azioni preferite

Il giocatore SHALL poter segnare come preferita qualsiasi azione, reazioni comprese; le preferite vengono prima dell'elenco completo.

#### Scenario: Reazione preferita

- **WHEN** il giocatore segna come preferita una reazione
- **THEN** la reazione compare tra le preferite, prima dell'elenco completo

### Requirement: Inizio del turno

All'inizio del turno del personaggio la scheda SHALL rendere di nuovo liberi Azione, Azione bonus, Reazione e movimento, e chiedere ciò che la regola fa accadere a inizio turno (per esempio il tiro contro la morte a 0 PF o un tiro salvezza ripetuto che vale a inizio turno). La Reazione torna solo qui, non alla fine del turno.

#### Scenario: Reazione usata nel turno dei nemici

- **WHEN** il personaggio finisce il suo turno con la Reazione libera e la usa per Scudo nel turno di un nemico
- **THEN** la Reazione resta spesa fino all'inizio del suo prossimo turno, e lì torna libera

#### Scenario: Reazione usata nel proprio turno

- **WHEN** il personaggio usa la Reazione durante il suo turno e poi finisce il turno
- **THEN** nei turni dei nemici di quel round la Reazione resta spesa

### Requirement: Fine del turno

Alla fine del turno del personaggio la scheda SHALL applicare ciò che la regola fa accadere a fine turno: tiri salvezza ripetuti e durate che scadono a fine turno, come stabilisce `conditions-and-concentration`. Finire il turno non rende liberi gli elementi del turno e si può annullare.

#### Scenario: Durata che scade a fine turno

- **WHEN** il personaggio ha un effetto che dura «fino alla fine del tuo turno» e il giocatore finisce il turno
- **THEN** l'effetto finisce e il diario lo registra

### Requirement: Avanzare del round

Il round SHALL avanzare quando ogni partecipante ha avuto il suo turno. In solitario la scheda conosce solo il personaggio: l'inizio del suo turno successivo apre il round seguente. In uno scontro condiviso il round avanza quando l'ordine di iniziativa ricomincia, e lo fa avanzare chi guida lo scontro (`shared-combat`).

#### Scenario: Round in solitario

- **WHEN** in solitario, al round 2, il personaggio finisce il turno e il giocatore inizia il turno successivo
- **THEN** inizia il round 3 con Azione, Azione bonus, Reazione e movimento liberi

### Requirement: Critico automatico

Quando il giocatore scrive il d20 di un attacco, la scheda SHALL segnare il colpo come critico da sola se il numero cade nell'intervallo di critico del personaggio (20, oppure più ampio con privilegi come Critico migliorato) e SHALL dire di raddoppiare i dadi del danno, non il bonus. Il giocatore può correggere l'esito a mano, e la spiegazione dice perché il colpo è critico.

#### Scenario: Venti naturale con la spada lunga

- **WHEN** il guerriero attacca con la spada lunga (1d8+3) e scrive 20 sul d20
- **THEN** la scheda segna «Critico» e dice di tirare 2d8+3 danni

#### Scenario: Intervallo di critico allargato

- **WHEN** un guerriero con Critico migliorato scrive 19 sul d20 di un attacco con arma
- **THEN** la scheda segna «Critico» e la spiegazione cita il privilegio

#### Scenario: Correzione del DM

- **WHEN** il DM dice che quel 20 non è critico e il giocatore lo segna come «Colpito»
- **THEN** il danno da tirare torna 1d8+3

### Requirement: Critico contro un bersaglio inerme vicino

Un attacco che colpisce un bersaglio Privo di Sensi o Paralizzato da entro 1,5 metri SHALL essere critico. La scheda chiede se il bersaglio ha una di queste condizioni ed è entro 1,5 metri, quando non lo sa già.

#### Scenario: Bersaglio Paralizzato vicino

- **WHEN** il giocatore segna che il bersaglio è Paralizzato ed entro 1,5 metri, e il suo attacco colpisce
- **THEN** la scheda segna «Critico» e la spiegazione cita la condizione Paralizzato

## REMOVED Requirements

### Requirement: Attacco con bersagli

**Reason**: Bersagli, vassoio dei danni e scrittura sui PF di un altro personaggio dipendono da chi può cambiare quale scheda: li definisce `shared-combat`, con una sua modifica, secondo i permessi del tavolo.
**Migration**: Fino ad allora l'attacco usa «Attacco senza bersagli»; il danno si applica sulla scheda del bersaglio da chi la può cambiare (il suo giocatore o il DM).
