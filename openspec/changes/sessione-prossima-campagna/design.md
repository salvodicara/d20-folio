# Design

## Context

Questa modifica porta le dieci specifiche della scheda in sessione dall'app classica alla prossima campagna. La revisione indipendente del 2026-12-17 ha trovato errori di regole, blocchi rigidi e note dell'app classica che sarebbero sopravvissute all'archiviazione. Questo documento dice come sono stati corretti e cosa succede a ogni requisito e nota della base.

## Goals / Non-Goals

**Goals:**

- Regole fedeli al testo ufficiale SRD 5.2.1, con la flessibilità del tavolo.
- Una sola regola per annullare, una sola per spiegare.
- Specifiche archiviate senza note dell'app classica né comportamenti superati.

**Non-Goals:**

- Scontro condiviso, permessi del tavolo nel dettaglio, aspetto grafico (`capacita-del-prodotto`).
- I dati delle regole e il motore (`rifondazione-dati-regole`).

## Decisions

### 1. Regole verificate sul testo ufficiale

L'autorità è l'SRD 5.2.1. Le regole toccate qui (Reazione, round, PF temporanei, Dadi Vita, riposi (durata, sonno, attività leggera, interruzioni, Trance), copertura, Nascondersi, critici, 1 e 20 naturali, tiri contro la morte, Scudo, Paralizzato, Privo di Sensi, un solo slot per turno) sono state lette nel testo SRD riportato da Foundry dnd5e (`packs/_source/content24`, `spells24`, commit `75750bf`). Il confronto con il PDF ufficiale SRD 5.2.1 si ripete quando si scrivono gli esempi d'oro (`rifondazione-dati-regole`).

### 2. Annullare: una regola sola

Annullare segue `overrides-and-undo` (capacità `capacita-del-prodotto`): l'evento esce dal calcolo, gli eventi dopo si rigiocano e la riga resta barrata e ripristinabile. `hit-points` e `session-log` aggiungono solo i loro scenari.

### 3. Eccezioni del tavolo

Ogni limite di gioco è un avviso con «… comunque», scritto nel diario come eccezione alla regola. Restano rigidi solo i limiti di sicurezza, privacy e licenza (per esempio annullare la riga di un altro giocatore).

### 4. Prerequisiti e approvazioni

Ogni gruppo di compiti nomina il passo di `rifondazione-dati-regole` e la modifica di capacità che lo precedono (`tasks.md`). La stima dei costi è una sola, quella di `rifondazione-dati-regole` (compito 0.2, richiamato dal nostro 0.1): precede ogni compito che cambia i dati salvati, perché il diario per eventi li cambia tutti.

### 5. Revisione della base: ogni requisito e nota

«Resta» = il requisito della base resta com'è. Ogni nota della base sparisce con il requisito che la contiene.

| Capacità                       | Requisito della base                       | Decisione                                                                                         |
| ------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `actions-and-turn`             | Elenco delle azioni (e nota)               | Rinominato «Ricerca delle azioni»; gruppi e preferite separati                                    |
| `actions-and-turn`             | Scheda di un'azione                        | Cambiato: azione vietata con «Usa comunque»                                                       |
| `actions-and-turn`             | Attacco senza bersagli (e nota)            | Cambiato: si annulla, d20 facoltativo                                                             |
| `actions-and-turn`             | Attacco con bersagli                       | Tolto: passa a `shared-combat`                                                                    |
| `actions-and-turn`             | Contatore del turno (e nota)               | Rinominato «Economia del turno»; inizio, fine e round separati                                    |
| `actions-and-turn`             | Situazioni del turno                       | Resta                                                                                             |
| `actions-and-turn`             | Reazioni (e nota)                          | Cambiato: tutte «Usata», «Usa comunque»                                                           |
| `character-numbers`            | Classe armatura con dettaglio              | Cambiato: spiegazione sempre, un solo calcolo base                                                |
| `character-numbers`            | Copertura                                  | Cambiato: contro un attacco, senza scadenza a turno                                               |
| `character-numbers`            | Iniziativa                                 | Resta                                                                                             |
| `character-numbers`            | Caratteristiche, tiri salvezza (e nota)    | Cambiato: cosa tirare; spiegazione in `rule-explanations`                                         |
| `character-numbers`            | Modalità modifica e valori a mano (nota)   | Rinominato «Valori scritti a mano»; competenza di classe con conferma                             |
| `class-resources`              | Usi come pallini o contatori               | Rinominato «Usi limitati», senza forma grafica                                                    |
| `class-resources`              | Riserve spese a quantità e conversioni     | Cambiato: senza forma grafica, nel diario                                                         |
| `class-resources`              | Recupero arcano (e nota)                   | Cambiato: nel riposo breve, fuori con «Usa comunque»                                              |
| `class-resources`              | Privilegi da accendere                     | Cambiato: si accendono usandoli                                                                   |
| `class-resources`              | Ispirazione Eroica                         | Cambiato: senza forma grafica                                                                     |
| `class-resources`              | Ricarica all'alba                          | Cambiato: alba chiesta se l'ora non è impostata                                                   |
| `conditions-and-concentration` | Aggiungere e togliere condizioni (e nota)  | Cambiato: entrambi annullabili, derivate                                                          |
| `conditions-and-concentration` | Effetti delle condizioni                   | Cambiato: «Fai comunque», senza forma grafica                                                     |
| `conditions-and-concentration` | Indebolimento                              | Cambiato: vale su ogni d20, senza forma grafica                                                   |
| `conditions-and-concentration` | Durate e tiri salvezza ripetuti (e nota)   | Cambiato: tempi ed esiti dall'effetto; durate di altri in un requisito                            |
| `conditions-and-concentration` | Inizio e cambio della concentrazione       | Resta                                                                                             |
| `conditions-and-concentration` | Tiro salvezza su concentrazione            | Resta                                                                                             |
| `death-saves`                  | Caduta a 0 PF                              | Cambiato: senza forma grafica                                                                     |
| `death-saves`                  | Tiro contro la morte (e nota)              | Cambiato: bonus dei tiri salvezza, soglia unica                                                   |
| `death-saves`                  | Danni mentre si è a 0 PF (e nota)          | Cambiato: i successi restano                                                                      |
| `death-saves`                  | Morte istantanea                           | Resta                                                                                             |
| `death-saves`                  | Nessun pulsante «Stabilizza» (e nota)      | Tolto: «Stabilizzato», «Soglia», «Ritorno dalla morte»                                            |
| `dice-entry`                   | La scheda non tira i dadi (e nota)         | Cambiato: chiede solo quando serve; campo e Nascondersi a parte                                   |
| `dice-entry`                   | Vantaggio e svantaggio con due dadi        | Cambiato: anche per gli attacchi                                                                  |
| `dice-entry`                   | Iniziativa scritta dal giocatore (nota)    | Cambiato: limitata a 1–20                                                                         |
| `hit-points`                   | PF sempre visibili                         | Cambiato: senza soglie di colore                                                                  |
| `hit-points`                   | Danni e PF temporanei (e nota)             | Cambiato: scelta dei PF temporanei; Invio in «Inserire un cambio di PF»                           |
| `hit-points`                   | Resistenze, immunità e vulnerabilità       | Resta                                                                                             |
| `hit-points`                   | Cure                                       | Cambiato: risveglia solo un vero recupero sopra 0 PF; un Privo di Sensi da un altro effetto resta |
| `hit-points`                   | Riduzione del massimo dei PF               | Cambiato: eccezioni dichiarate dall'effetto                                                       |
| `hit-points`                   | Annullare un cambio di PF                  | Cambiato: segue `overrides-and-undo`                                                              |
| `hit-points`                   | Reazione dopo un colpo (e nota)            | Rinominato «Reazioni a un colpo»: solo se usabili                                                 |
| `rests`                        | Riposo breve                               | Cambiato: un dado alla volta, taglie diverse                                                      |
| `rests`                        | Riposo lungo                               | Cambiato: caratteristiche, sonno, condizioni; ricarica a parte                                    |
| `rests`                        | Limiti ed effetti del riposo (e nota)      | Rinominato «Inizio del riposo»; interruzioni, orologio e alba a parte                             |
| `session-log`                  | Cosa finisce nel diario (e nota)           | Cambiato: eccezioni alla regola, niente cancellazione                                             |
| `session-log`                  | Annullare dal diario                       | Cambiato: segue `overrides-and-undo`, riga barrata e ripristinabile                               |
| `session-log`                  | Diario condiviso in campagna               | Cambiato: chi può annullare cosa                                                                  |
| `spellcasting`                 | Lanciare e scegliere il livello (e nota)   | Cambiato: slot più alto detto e annullabile; senza slot «Lancia comunque»                         |
| `spellcasting`                 | Incantesimi preparati                      | Cambiato: «Lancia comunque» invece del pulsante disattivato                                       |
| `spellcasting`                 | Rituali                                    | Cambiato: anche dal libro del mago                                                                |
| `spellcasting`                 | Slot sul pannello delle risorse (e nota)   | Rinominato «Slot spesi e ripristinati a mano»                                                     |
| `spellcasting`                 | Uno slot per turno in combattimento (nota) | Cambiato: avviso e «Lancia comunque», spende l'elemento del turno                                 |

Restano da cambiare all'archiviazione le righe «Stato: app classica» e i paragrafi «Purpose» che descrivono l'interfaccia classica (compito 9.1).

## Risks / Trade-offs

- Più avvisi «… comunque» → ognuno dice la regola in poche parole e non ferma la scheda.
- La copertura senza posizioni resta un'approssimazione → la spiegazione lo dice.
- Rigiocare gli eventi costa calcolo → misurato nel motore (`rifondazione-dati-regole`).
