## MODIFIED Requirements

### Requirement: Aggiungere e togliere condizioni

Il giocatore SHALL poter aggiungere una condizione da un elenco e toglierla; aggiungere e togliere si possono entrambi annullare. Una condizione che deriva da un'altra (Prono e Incapacitato da Privo di Sensi) indica la sua fonte. Quando la fonte finisce, si tolgono le condizioni che esistono solo per essa (Incapacitato); una condizione che descrive uno stato che resta (Prono) resta finché il personaggio non lo cambia.

#### Scenario: Privo di Sensi

- **WHEN** il personaggio diventa Privo di Sensi
- **THEN** compaiono anche Prono e Incapacitato, segnati come derivati da Privo di Sensi

#### Scenario: Risveglio

- **WHEN** il personaggio Privo di Sensi viene curato e si risveglia
- **THEN** spariscono Privo di Sensi e Incapacitato; Prono resta, perché il personaggio è ancora a terra

#### Scenario: Condizione aggiunta

- **WHEN** il giocatore aggiunge Avvelenato
- **THEN** la scheda la applica e l'aggiunta si può annullare

### Requirement: Effetti delle condizioni

La scheda SHALL applicare gli effetti delle condizioni (svantaggio, vantaggio, fallimento automatico dei tiri salvezza su Forza e Destrezza, velocità 0) e spiegarli con la regola della condizione. Quando una condizione vieta un'azione, la scheda lo dice e offre «Fai comunque», che il diario segna come eccezione alla regola.

#### Scenario: Avvelenato

- **WHEN** il personaggio è Avvelenato
- **THEN** i suoi attacchi e le prove di caratteristica mostrano lo svantaggio, spiegato con la regola di Avvelenato

### Requirement: Indebolimento

Il giocatore SHALL poter impostare il livello di Indebolimento (sfinimento) da 0 a 6. Ogni livello toglie 2 a ogni tiro di d20 (prove, attacchi e tiri salvezza, compresi i tiri contro la morte) e 1,5 metri alla velocità; il livello 6 è la morte. Ogni cambio va nel diario e si può annullare.

#### Scenario: Indebolimento 2

- **WHEN** il personaggio con velocità 9 metri arriva a Indebolimento 2
- **THEN** i tiri di d20 hanno −4 e la velocità è 6 metri

### Requirement: Durate e tiri salvezza ripetuti

Ogni tiro salvezza ripetuto SHALL seguire l'effetto che lo crea: quando scatta (inizio o fine del turno, quando il personaggio prende danni…), a quale condizione (per esempio senza linea di vista) e cosa toglie la riuscita (tutto l'effetto o una parte). La scheda dice cosa tirare e contro quale CD; il giocatore scrive il d20 o segna riuscito o fallito, e conferma le condizioni che la scheda non può sapere. Le richieste in attesa restano anche ricaricando la pagina.

#### Scenario: Spaventato con tiro ripetuto

- **WHEN** a fine turno il personaggio è Spaventato da un incantesimo con CD 14 che concede il tiro senza linea di vista, il giocatore conferma che non vede chi lo ha spaventato e scrive 13 sul d20 di «1d20+2 su Saggezza, CD 14»
- **THEN** il totale 15 riesce e l'incantesimo finisce per il personaggio

#### Scenario: Tiro ripetuto quando prende danni

- **WHEN** il personaggio è sotto un incantesimo che concede un nuovo tiro salvezza a fine turno e ogni volta che prende danni, con vantaggio quando il tiro viene dai danni, e prende 5 danni
- **THEN** la scheda chiede subito il tiro salvezza con vantaggio, senza aspettare la fine del turno

#### Scenario: Tiro a inizio turno

- **WHEN** un effetto concede il tiro salvezza ripetuto all'inizio del turno del personaggio
- **THEN** la scheda lo chiede all'inizio del turno e non alla fine

#### Scenario: Pagina ricaricata

- **WHEN** c'è un tiro ripetuto in attesa e il giocatore ricarica la pagina
- **THEN** la richiesta è ancora lì

## ADDED Requirements

### Requirement: Immunità alle condizioni

Una condizione a cui il personaggio è immune SHALL NOT applicarsi nel gioco normale: la scheda dice da dove viene l'immunità e offre un'eccezione del tavolo registrata («applica comunque»).

#### Scenario: Immunità rispettata

- **WHEN** un paladino di 10° livello, immune a Spaventato grazie alla sua Aura di Coraggio, subisce un effetto che lo spaventerebbe
- **THEN** la condizione non si applica e la scheda dice «Immune a Spaventato: Aura di Coraggio»

#### Scenario: Eccezione del tavolo sull'immunità

- **WHEN** il DM decide che quella paura ignora l'immunità e il giocatore sceglie «applica comunque»
- **THEN** Spaventato si applica come eccezione registrata nel diario, si annulla come ogni evento e, rigiocando, resta un'eccezione senza nuove domande

### Requirement: Durate legate al turno di un altro

Una durata SHALL scadere all'evento che il suo effetto nomina. Quando l'evento è il turno di un'altra creatura (per esempio «fino alla fine del prossimo turno» di chi l'ha creata), la durata scade quando quel turno finisce nello scontro condiviso; in solitario la scheda la mostra come «finisce nel turno di chi l'ha creata» e il giocatore la toglie a mano.

#### Scenario: Durata nel turno di chi l'ha creata

- **WHEN** in solitario il personaggio subisce un effetto che dura fino alla fine del prossimo turno di chi l'ha creato
- **THEN** l'effetto non scade alla fine del turno del personaggio, e la scheda dice che finisce nel turno di chi l'ha creato
