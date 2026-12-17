## RENAMED Requirements

- FROM: `### Requirement: Limiti ed effetti del riposo`
- TO: `### Requirement: Inizio del riposo`

## MODIFIED Requirements

### Requirement: Riposo breve

Nel riposo breve il giocatore SHALL spendere i Dadi Vita uno alla volta: la scheda dice cosa tirare (per esempio «1d8+2»), il giocatore scrive la faccia del dado e la scheda aggiunge la Costituzione, con un minimo di 1 PF per dado e fino al massimo, prima di offrire un altro dado. Con Dadi Vita di taglie diverse il giocatore sceglie quale spendere. Si può riposare anche con 0 dadi.

#### Scenario: Due Dadi Vita

- **WHEN** il personaggio con COS +2 spende un Dado Vita, il giocatore scrive 5, poi ne spende un altro e scrive 4
- **THEN** recupera 7 e poi 6 PF, 13 in tutto

#### Scenario: Minimo di 1 PF per dado

- **WHEN** il personaggio con COS −1 spende un Dado Vita e il giocatore scrive 1
- **THEN** recupera 1 PF, non 0

#### Scenario: Dadi Vita di taglie diverse

- **WHEN** il personaggio multiclasse ha un d10 e un d6 da spendere
- **THEN** la scheda chiede quale spendere e dice «1d10+2» o «1d6+2» di conseguenza

### Requirement: Riposo lungo

Alla fine del riposo lungo la scheda SHALL riportare i PF al massimo, togliere i PF temporanei, restituire tutti i Dadi Vita, riportare al normale il massimo dei PF e le caratteristiche ridotte (salvo un effetto che dica altrimenti) e togliere un livello di Indebolimento. Le condizioni con una fine nota che scade durante il riposo finiscono da sole; la scheda chiede solo di quelle senza una fine nota.

#### Scenario: Dopo una giornata dura

- **WHEN** il personaggio di 8° livello ha speso 5 Dadi Vita, ha 12 PF su 60 ed è Avvelenato per un'ora con Indebolimento 2
- **THEN** dopo il riposo lungo ha 60/60, 8 Dadi Vita, Indebolimento 1 e non è più Avvelenato, senza domande

#### Scenario: Condizione senza fine nota

- **WHEN** il personaggio è Affascinato da un effetto senza durata nota e fa un riposo lungo
- **THEN** la scheda chiede se togliere Affascinato

### Requirement: Inizio del riposo

Per iniziare un riposo SHALL servire almeno 1 PF; un riposo lungo SHALL iniziare solo 16 ore dopo la fine del precedente. Quando una di queste regole non è rispettata (anche a 0 PF da stabile o da morto) la scheda lo dice con la regola e offre «Riposa comunque», per quando il DM lo concede; il diario segna il riposo forzato come eccezione alla regola.

#### Scenario: Riposo da stabile

- **WHEN** il personaggio è stabile a 0 PF e il giocatore prova un riposo breve
- **THEN** la scheda spiega che serve almeno 1 PF, ricorda che un personaggio stabile recupera 1 PF dopo 1d4 ore e offre «Riposa comunque»

#### Scenario: Riposo lungo troppo presto

- **WHEN** il personaggio ha finito un riposo lungo 10 ore fa nella campagna e il giocatore ne prova un altro
- **THEN** la scheda spiega che servono 16 ore tra due riposi lunghi e offre «Riposa comunque»

## ADDED Requirements

### Requirement: Sonno e concentrazione nel riposo lungo

Quando il personaggio dorme durante il riposo lungo SHALL avere la condizione Privo di Sensi, quindi la concentrazione finisce. Chi riposa senza dormire (come con Trance) non perde la concentrazione per il sonno.

#### Scenario: Concentrazione e sonno

- **WHEN** il personaggio è concentrato su un incantesimo e fa un riposo lungo dormendo
- **THEN** la concentrazione finisce e la spiegazione cita il sonno (Privo di Sensi, quindi Incapacitato)

#### Scenario: Riposo in trance

- **WHEN** un elfo concentrato su un incantesimo fa un riposo lungo in trance
- **THEN** la concentrazione non finisce per il sonno

### Requirement: Ricarica delle risorse nel riposo

Alla fine di un riposo ogni risorsa SHALL ricaricarsi come dice la sua descrizione: con il riposo breve quelle da riposo breve e gli slot del patto, con il riposo lungo anche gli slot e quelle da riposo lungo, all'alba solo se l'alba è passata (`class-resources`). Durante il riposo breve si offrono i privilegi «al termine di un riposo breve», come Recupero arcano.

#### Scenario: Recupero arcano nel riposo

- **WHEN** il mago fa un riposo breve
- **THEN** la scheda offre Recupero arcano, se l'uso è ancora disponibile

#### Scenario: Ira nel riposo breve

- **WHEN** il barbaro ha speso tutti gli usi di Ira e fa un riposo breve
- **THEN** recupera un solo uso, come dice la descrizione di Ira, e la spiegazione la cita; il riposo lungo li ridà tutti

### Requirement: Riposo interrotto

Il giocatore SHALL poter segnare un riposo come interrotto, dicendo quanto è durato. Interrompono un riposo: tirare l'iniziativa, lanciare un incantesimo che non sia un trucchetto, prendere danni e, per il riposo lungo, un'ora di cammino o di sforzo fisico. Un riposo breve interrotto non dà benefici; un riposo lungo interrotto dopo almeno un'ora dà i benefici di un riposo breve. Quando la scheda vede da sola un'interruzione, chiede se il riposo è interrotto.

#### Scenario: Riposo breve interrotto

- **WHEN** durante un riposo breve il personaggio prende danni e il giocatore conferma l'interruzione
- **THEN** il riposo non dà benefici e i Dadi Vita restano non spesi

#### Scenario: Riposo lungo interrotto dopo tre ore

- **WHEN** il giocatore segna un riposo lungo interrotto dopo 3 ore e non lo riprende
- **THEN** la scheda applica i benefici di un riposo breve, compresa la spesa di Dadi Vita

### Requirement: Riposo lungo ripreso

Dopo un'interruzione il giocatore SHALL poter riprendere subito il riposo lungo; ogni interruzione aggiunge un'ora alla sua durata.

#### Scenario: Riposo lungo ripreso

- **WHEN** il giocatore segna un'interruzione e riprende subito il riposo lungo
- **THEN** il riposo richiede un'ora in più e alla fine dà tutti i benefici del riposo lungo

### Requirement: Riposo, orologio e annullamento

Un riposo SHALL chiudere il combattimento in corso, far avanzare l'orologio della campagna della sua durata (1 ora, 8 ore, più le ore aggiunte dalle interruzioni) e potersi annullare.

#### Scenario: Riposo annullato

- **WHEN** il giocatore finisce un riposo lungo e lo annulla
- **THEN** PF, slot, risorse, condizioni e ora della campagna tornano com'erano prima
