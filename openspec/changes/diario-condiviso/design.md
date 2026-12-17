# Design

## Context

`rifondazione-dati-regole` (punto 4.6) chiede un diario di eventi con un solo ordine del server per personaggio e per scontro. `architettura-dell-app` aveva proposto una funzione del server che numerava gli eventi dopo l'arrivo (il «sequenziatore»), perché una transazione di Firestore non si mette in coda senza rete. La seconda revisione indipendente ha trovato sei problemi gravi in quel protocollo; correggerli voleva dire aggiungere codice privilegiato (manifesti dei gruppi, indici delle sorgenti, controlli dei riferimenti). Nel frattempo il proprietario ha deciso (2026-12-17, domanda 1: A) che **le azioni condivise aspettano la rete**: senza rete funzionano solo i cambi al proprio personaggio. La ragione principale del sequenziatore non c'è più.

Questa modifica sostituisce il protocollo del diario di `architettura-dell-app` (ex decisione 3a e 3b) con il meccanismo più semplice che regge le specifiche. Le prove delle due revisioni sono nella cartella di lavoro del coordinatore; ogni loro punto ha un test in `tasks.md`.

Termini:

- **soggetto**: ciò di cui si calcola lo stato: un personaggio o uno scontro (iniziativa, turni, mostri);
- **diario di un soggetto**: l'unico elenco numerato delle righe di quel soggetto;
- **riga**: ciò che un commit scrive in un diario: gli eventi di quel commit per quel soggetto;
- **commit**: un segmento d'azione tra due pause (rifondazione §4.6, «Atomicità»), scritto in una sola transazione;
- **coda d'invio**: i commit del dispositivo non ancora accettati, in IndexedDB.

## Goals / Non-Goals

**Goals:** un solo percorso di scrittura; nessun codice privilegiato sul percorso del gioco; ordine definitivo e senza buchi per soggetto, controllato dalle regole di sicurezza; tutto provabile sull'emulatore di Firestore; gratis senza istanze sempre accese; sotto 1 s al tavolo.

**Non-Goals:** il formato degli eventi e il motore (`rifondazione-dati-regole`); le altre parti dell'architettura (`architettura-dell-app`); azioni condivise senza rete (escluse dal proprietario).

## Decisions

### 1. Meccanismo: transazione in linea controllata dalle regole, numeri al ritorno della rete

**Scelta.** Ogni commit si scrive con **una transazione di Firestore** che legge la testa di ogni soggetto toccato, scrive una riga per soggetto con il numero successivo e incrementa la testa. Le regole di sicurezza controllano che il numero sia esattamente il successivo. Un cambio al proprio personaggio fatto senza rete aspetta nella coda d'invio e, al ritorno della rete, passa dalla **stessa** transazione. Nessuna Cloud Function, nessuna passata programmata.

**Valutazione contro il sequenziatore** (ADR-0013):

| Criterio                                    | Sequenziatore (funzione d'ordine)                                                                                                | Transazione + numeri al ritorno                                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Gratis senza istanza sempre accesa          | Gratis, ma l'avvio a freddo supera 1 s; un'istanza sempre accesa costa (era la domanda 3 al proprietario)                        | Sì: nessuna funzione, solo letture e scritture nella quota gratuita                                                                 |
| Sotto 1 s al tavolo                         | Non provato: trigger «almeno una volta», avvio a freddo; l'evento resta provvisorio finché la funzione non gira                  | Una transazione: una lettura e un commit, due viaggi verso europe-west1 (stima 150–400 ms); il numero arriva con la conferma        |
| Tutto provabile sull'emulatore di Firestore | No: consegna dei trigger e avvio a freddo non si emulano; le anteprime Spark non hanno Functions                                 | Sì: transazioni e regole girano uguali sull'emulatore e sul progetto di prova Spark                                                 |
| Codice privilegiato                         | Circa 500 righe (funzione, passata, eccezioni nelle regole), più manifesti, indice delle sorgenti e controlli per i punti aperti | Zero: ogni scrittura è del client, con il suo account, controllata dalle regole (circa 80 righe di regole)                          |
| Punti aperti delle due revisioni            | Sei gravi (seconda revisione)                                                                                                    | Nessuno di protocollo: ognuno sparisce o diventa un test (tabella in `tasks.md`)                                                    |
| Fuori linea                                 | Coda di scrittura di Firestore                                                                                                   | Coda d'invio nostra (circa 150 righe sopra il registro di stato che serviva comunque); solo per il proprio personaggio, come deciso |

Perché la coda di Firestore non serve più: le azioni condivise non partono senza rete, quindi senza rete si scrive solo nel diario del proprio personaggio. Quei commit possono aspettare sul dispositivo e prendere il numero al ritorno: il risultato è lo stesso che dava il sequenziatore, che numerava anche lui all'arrivo.

**Caso difficile «Cura al massimo e danno fuori linea».** Il personaggio ha 18 PF su 20. Il giocatore perde la rete e segna 8 danni: il suo telefono mostra 10 PF, con il danno segnato «In attesa della connessione». Intanto il DM, in linea, segna 5 di cura: la transazione la accetta subito come riga 41 del personaggio; il DM vede 20 PF (3 PF di cura oltre il massimo non contano). La rete torna: il telefono riceve la riga 41, poi la coda d'invio esegue la transazione del danno, che legge la testa (42) e scrive la riga 42. Ordine definitivo: cura, poi danno: 18 → 20 → 12 PF su ogni dispositivo. Il telefono passa da 10 a 12 e mostra cosa è cambiato: «La cura del DM è arrivata prima del tuo danno: eri a 18 su 20, quindi 3 PF di cura non contano» (`overrides-and-undo`). È ciò che chiede `accounts-and-sync` («Partita senza rete»: la cura del DM viene prima). Il sequenziatore avrebbe dato lo stesso ordine e lo stesso risultato; la transazione ci arriva senza funzione. Il caso in linea («Cura e danno al massimo»: 20 PF, il DM segna 8 danni, poi il giocatore 5 di cura) dà 17 PF: due transazioni sulla stessa testa si serializzano nell'ordine in cui il server le accetta.

**Ordine di accettazione.** L'ordine di un soggetto è l'ordine in cui il server **accetta** le transazioni che lo toccano. «Il primo lancio arrivato» delle specifiche vuol dire il primo accettato. Un cambio fatto senza rete è accettato quando la rete torna. Lo dicono in chiaro i requisiti di `accounts-and-sync`.

**Alternative scartate.** Il sequenziatore (sopra). Le scritture semplici nella coda di Firestore con l'ordine per ora d'arrivo: nessuna prova di completezza (prima revisione). Una funzione chiamata che scrive l'evento: costo e avvio a freddo a ogni tocco. Durable Objects o un altro backend: `architettura-dell-app/research/backend-options.md`.

### 2. Una sola storia per soggetto

**Scelta.** Ogni soggetto ha **un solo diario**, fuori dal sotto-albero di qualunque utente:

| Percorso                               | Contiene                                                                                                                               | Chi scrive                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `journals/{soggetto}`                  | la testa: `next` (il prossimo numero), `lastCommit`, il tipo, il proprietario (personaggio), `campaignId`, `encounterId` (personaggio) | chi può scrivere nel diario, solo insieme a una riga nuova                                       |
| `journals/{soggetto}/entries/{commit}` | una riga: `n`, `commitId`, `actionId`, `by`, `acceptedAt`, `subjects` del commit, gli eventi per questo soggetto                       | personaggio: il proprietario e i membri della sua campagna; scontro: i membri della sua campagna |

L'ID della riga è l'ID del commit, uguale in ogni diario che il commit tocca. Il personaggio resta in `users/{uid}/characters/{id}` per le scelte di costruzione, come oggi. Le regole leggono chi può scrivere dalla testa del soggetto (proprietario, poi `campaignId` → membri della campagna): nessun indice di sorgenti, nessun instradamento, nessuna scrittura nel sotto-albero di un altro (ADR-0005).

**Lo scontro.** Il diario dello scontro tiene iniziativa, turni, mostri e l'elenco dei partecipanti. Mentre la testa di un personaggio ha `encounterId`, ogni commit che lo tocca scrive anche una riga nel diario dello scontro (con gli eventi dello scontro, o solo il riferimento al commit e i suoi soggetti). Le regole lo impongono. Così il diario dello scontro è l'ordine unico di tutta la lotta, senza buchi; la vista dello scontro unisce le sue righe con le righe dei partecipanti per `commitId`; lo stato di ogni partecipante è sempre la scheda del personaggio, calcolata dal suo diario. La reazione e il danno che interrompe, l'effetto e la fine del turno del bersaglio toccano lo stesso personaggio, quindi stanno nel suo diario in un solo ordine. Unirsi a uno scontro o lasciarlo è un commit che scrive nei due diari e cambia `encounterId`.

**Completezza.** Un diario è completo quando ha le righe da 0 a `next − 1`, senza buchi. La vista dello scontro è completa quando lo è il suo diario e, per ogni riga, ha la riga del partecipante con lo stesso `commitId`; se manca, un ascolto è in ritardo e la vista aspetta o rilegge.

**Cambio di campagna.** Il diario resta del personaggio: il proprietario lo legge sempre; i membri della nuova campagna lo leggono quando cambia `campaignId` (un commit del proprietario). Nelle righe chiuse della vecchia campagna, chi non lo legge più vede «personaggio non più al tavolo».

**Istantanee: solo cache sul dispositivo.** Un'istantanea è in IndexedDB, mai in Firestore, con la chiave _soggetto + N + versione del motore + impronta degli ingressi_ (scelte di costruzione e catalogo, rifondazione §4.7). Una chiave diversa non si usa: si ricalcola dalle righe. Annullare una riga k ≤ N (l'annullamento è una riga nuova che la cita) cancella le istantanee da k in su e riparte dall'ultima sotto k, o da zero. Un'istantanea non è mai un'autorità: due dispositivi con motori diversi tengono ciascuno la propria. Un dispositivo nuovo legge il diario dall'inizio una volta; poi l'ascolto chiede solo `n > N`.

**Alternative scartate.** Tre diari per personaggio (personale, campagna, scontro), come nel sequenziatore: servono indice delle sorgenti e instradamento, causa di tre punti delle revisioni. Tutto nel diario dello scontro durante la lotta: la storia di un personaggio si spezza tra diari diversi. Istantanee in Firestore: un membro potrebbe avvelenarle e l'identità per numero non regge un motore nuovo.

### 3. La transazione e le regole

Un solo percorso: **coda d'invio → transazione**, in linea e fuori linea.

1. L'azione crea un commit (ID `dispositivo:contatore`) con le righe per ogni soggetto toccato e lo mette nella coda d'invio in IndexedDB. La scheda lo mostra subito come provvisorio.
2. La coda si svuota **in ordine**, un commit alla volta. Per ogni commit una transazione: legge `entries/{commit}` nel primo soggetto (il SDK legge solo per riferimento, perciò l'ID della riga è l'ID del commit); se c'è, il commit è già accettato. Altrimenti legge le teste, scrive ogni riga con `n = next` e porta ogni testa a `next + 1` con `lastCommit` uguale al commit.
3. Se la transazione è rifiutata dalle regole, il commit resta come intento _rifiutato_ («Cambi non salvati», con «Riprova» e «Scarta») e la coda si ferma lì: i commit dopo aspettano, per non cambiare l'ordine del giocatore.
4. Un commit è **condiviso** quando cambia un altro personaggio o lo stato dello scontro (turni, iniziativa, mostri). La riga di riferimento che un cambio al proprio personaggio scrive nel diario dello scontro durante una lotta non lo rende condiviso: quel commit resta in coda come gli altri, e la transazione aggiunge la riga dello scontro solo se la testa del personaggio, letta al momento dell'invio, nomina ancora uno scontro (il giocatore può esserne entrato o uscito mentre era senza rete). Un commit condiviso parte solo in linea; se la rete cade prima della conferma, non resta in coda: la scheda dice «Serve la connessione per lo scontro condiviso» e «Riprova» esegue lo stesso commit (stesso ID, quindi nessun doppione).
5. Un cambio al proprio personaggio che, al ritorno, tocca anche altri (per esempio la concentrazione persa che toglie un effetto a un compagno) diventa al momento dell'invio un commit condiviso: il motore calcola gli effetti sugli altri sullo stato appena letto.

**Regole** (nuova raccolta di primo livello `journals`, quindi fuori dal permesso generico `campaigns/{campId}/{subcol}/{docId}`, punto 1 della prima revisione):

- riga: solo creazione; ID del documento uguale a `commitId`; `by == request.auth.uid`; `acceptedAt == request.time`; forma dagli schemi Zod; `getAfter(testa).next == n + 1` e `getAfter(testa).lastCommit == commitId`; se `getAfter(testa).encounterId` c'è, anche `getAfter(testa dello scontro).lastCommit == commitId`; aggiornamento e cancellazione negati a tutti;
- testa, creazione: per un personaggio solo il proprietario del documento `users/{uid}/characters/{id}` con lo stesso ID, con `ownerUid == request.auth.uid` e `next == 0`; per uno scontro solo il DM della campagna (`dmUid`). `ownerUid` e il tipo non cambiano mai;
- testa, aggiornamento: solo con `next == next precedente + 1` e `getAfter(riga lastCommit).n == next precedente`; `campaignId` lo cambia solo il proprietario, verso una campagna di cui è membro; `encounterId` lo cambia solo il DM della campagna (entrare o uscire dallo scontro);
- chi scrive una riga: per un personaggio il proprietario, oppure un membro della campagna in `campaignId` **se il proprietario ne è ancora membro** (lo stesso documento della campagna, nessuna lettura in più); per uno scontro un membro della sua campagna; `blocked` letto dal documento dell'utente (revoca, `architettura-dell-app` §4). Chi legge: le stesse persone;
- togliere un giocatore dalla campagna: il DM, in una transazione, scrive in ogni personaggio di quel giocatore una riga «lascia la campagna» che toglie `campaignId` e `encounterId`, poi lo toglie dai membri. Da quel momento gli ex compagni non leggono né scrivono più quei diari; i cambi che il giocatore aveva in coda al proprio personaggio si salvano al ritorno nel suo diario, senza riga dello scontro;
- annullare la riga di un altro: solo il DM (una lettura della riga annullata).

Le due condizioni insieme rendono impossibili un numero ripetuto, un buco o una riga senza testa.

**Limite delle regole.** Le letture di documenti nelle regole si contano per ogni scrittura e si sommano: al massimo 10 per scrittura e 20 per transazione; la documentazione dice che alcune letture ripetute «possono» stare in cache e allora non contano, senza garanzia. Conto senza cache: la riga di un personaggio legge la sua testa, la testa dello scontro, la campagna e l'utente (4), la sua testa legge la riga (1): 5 per personaggio; lo scontro 4. Garantito: **lo scontro più 3 personaggi** per commit (19). Con la cache delle letture uguali (campagna, utente, testa dello scontro contate una volta): 2 per personaggio più 4, quindi fino a 8 personaggi. Il motore controlla il limite prima di scrivere e rifiuta un commit troppo grande con un errore registrato, mai una scrittura a metà. Il prototipo misura il limite vero sull'emulatore **e** sul progetto di prova Spark. Piano di riserva se la cache non c'è e un'azione reale tocca più di 3 personaggi: copiare nella testa di ogni personaggio chi può scriverci (aggiornata dal DM quando cambiano i membri) e controllare `blocked` e la riga dello scontro una sola volta, nella riga dello scontro: 2 letture per personaggio, fino a 8 personaggi.

### 4. Carico, letture e costo

**Carico rappresentativo**: 6 giocatori più il DM (7 dispositivi), sessione di 4 ore, uno scontro di 3 ore; circa 900 eventi a sessione (750 nello scontro); 2 gruppi, circa 8 sessioni al mese. **Carico osservato oggi** (30 giorni, sola lettura): letture al giorno mediana circa 300, punta 32.000, su 50.000 gratuite; scritture al giorno mediana 1, punta 472.

**Stima per sessione** (circa 750 commit; 750 righe dei soggetti e circa 600 righe dello scontro):

| Voce                                                  | Transazione + numeri al ritorno | Sequenziatore (stima precedente) |
| ----------------------------------------------------- | ------------------------------- | -------------------------------- |
| Ascolti (7 dispositivi × righe ricevute)              | circa 10.000                    | circa 11.600                     |
| Transazioni (riga del commit e teste)                 | circa 2.300                     | —                                |
| Regole (2 per soggetto più 2 per commit)              | circa 4.500                     | circa 1.800                      |
| Funzione d'ordine e passata                           | —                               | circa 3.600 più 1.440 al giorno  |
| **Letture a sessione**                                | **circa 16.800**                | **circa 17.000**                 |
| **Scritture a sessione** (righe e teste)              | **circa 2.700**                 | **circa 3.600**                  |
| Giorno di punta, due sessioni, più la punta osservata | circa 65.600 letture            | circa 67.500 letture             |
| Chiamate di funzioni                                  | nessuna                         | circa 50.000 al mese             |

**Apertura da un dispositivo nuovo** (le istantanee stanno solo sul dispositivo): alla sessione 30 un personaggio ha circa 3.300 righe; il DM che apre i 6 personaggi del tavolo da un telefono nuovo legge circa 20.000 righe, una volta sola; poi la cache di Firestore e l'istantanea locale tengono le letture a quelle nuove. Un giorno così con una sessione resta sotto la quota (circa 37.000). Il test del budget lo conta.

Il giorno di punta peggiore (due sessioni nello stesso giorno della punta osservata di oggi) supera la quota gratuita di circa 15.600 letture: meno di un centesimo di dollaro (0,03 USD ogni 100.000 letture). Un giorno di sessione normale (16.800 più circa 300) resta gratuito. A 10 volte tanto (80 sessioni al mese, fino a 6 in un giorno): circa 1,4 milioni di letture al mese; solo i giorni con più sessioni superano la quota, per meno di un dollaro al mese. Il test del compito 3.3 sostituisce la stima con la misura.

### 5. Migrazione

Nessun big bang. Un personaggio passa al diario con la scala `live-data-migration` (copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica), dopo il recinto di scrittura di rifondazione 4.5. La prima riga del diario è un'istantanea del personaggio di oggi, scritta dal proprietario.

## Risks / Trade-offs

- **Un cambio che tocca altri aspetta la rete**, anche quando parte dal proprio personaggio → è la regola decisa dal proprietario; i cambi solo al proprio personaggio funzionano senza rete.
- **Contesa sulla testa dello scontro** (ogni commit della lotta la tocca) → circa 0,07 commit al secondo, ben sotto il limite di una scrittura al secondo per documento; il SDK ripete la transazione in contesa; un test con 7 dispositivi per 60 s lo prova.
- **Limite di letture nelle regole** (garantiti lo scontro e 3 personaggi per commit) → un incantesimo ad area su più di 3 compagni è raro; il prototipo misura la cache sul progetto vero; piano di riserva nel punto 3.
- **Un dispositivo a lungo fuori linea** rimescola esiti già mostrati del proprio personaggio → il rigioco mostra cosa è cambiato (`overrides-and-undo`).
- **Coda d'invio nostra** invece di quella di Firestore → circa 150 righe sopra il registro di stato che ogni opzione aveva; provata con riavvio, conferma persa e rifiuto.
