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

**Goals:** un solo percorso di scrittura; nessun codice privilegiato sul percorso normale del gioco (solo la funzione del punto 3b, per le azioni oltre il limite delle regole); un'azione ad area su 8 personaggi più lo scontro deve riuscire; ordine definitivo e senza buchi per soggetto, controllato dalle regole di sicurezza; tutto provabile sull'emulatore di Firestore; gratis senza istanze sempre accese; sotto 1 s al tavolo.

**Non-Goals:** il formato degli eventi e il motore (`rifondazione-dati-regole`); le altre parti dell'architettura (`architettura-dell-app`); azioni condivise senza rete (escluse dal proprietario).

## Decisions

### 1. Meccanismo: transazione in linea controllata dalle regole, numeri al ritorno della rete

**Scelta.** Ogni commit si scrive con **una transazione di Firestore** che legge la testa di ogni soggetto toccato, scrive una riga per soggetto con il numero successivo e incrementa la testa. Le regole di sicurezza controllano che il numero sia esattamente il successivo. Un cambio al proprio personaggio fatto senza rete aspetta nella coda d'invio e, al ritorno della rete, passa dalla **stessa** transazione. Nessuna funzione d'ordine, nessuna passata programmata; solo un commit oltre il limite delle regole (un'azione ad area su più di 5 personaggi) passa da una funzione chiamata che fa la stessa transazione sul server (punto 3b).

**Valutazione contro il sequenziatore** (ADR-0013):

| Criterio                                    | Sequenziatore (funzione d'ordine)                                                                                                | Transazione + numeri al ritorno                                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Gratis senza istanza sempre accesa          | Gratis, ma l'avvio a freddo supera 1 s; un'istanza sempre accesa costa (era la domanda 3 al proprietario)                        | Sì: nessuna funzione, solo letture e scritture nella quota gratuita                                                                 |
| Sotto 1 s al tavolo                         | Non provato: trigger «almeno una volta», avvio a freddo; l'evento resta provvisorio finché la funzione non gira                  | Una transazione: una lettura e un commit, due viaggi verso europe-west1 (stima 150–400 ms); il numero arriva con la conferma        |
| Tutto provabile sull'emulatore di Firestore | No: consegna dei trigger e avvio a freddo non si emulano; le anteprime Spark non hanno Functions                                 | Sì: transazioni e regole girano uguali sull'emulatore e sul progetto di prova Spark; la funzione del punto 3b sull'emulatore        |
| Codice privilegiato                         | Circa 500 righe (funzione, passata, eccezioni nelle regole), più manifesti, indice delle sorgenti e controlli per i punti aperti | Circa 80 righe di regole; una funzione chiamata di circa 150 righe solo per i commit oltre il limite delle regole (punto 3b)        |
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

Un solo percorso: **coda d'invio → transazione**, in linea e fuori linea. Un commit oltre il limite delle regole passa dalla funzione chiamata del punto 3b, con le stesse righe.

1. L'azione crea un commit (ID `dispositivo:contatore`) con le righe per ogni soggetto toccato e lo salva nella coda d'invio in IndexedDB **prima** di inviarlo. La scheda lo mostra subito come provvisorio.
2. La coda si svuota **in ordine**, un commit alla volta. Per ogni commit una transazione: legge `entries/{commit}` nel primo soggetto (il SDK legge solo per riferimento, perciò l'ID della riga è l'ID del commit); se c'è, il commit è già accettato. Altrimenti legge le teste, scrive ogni riga con `n = next` e porta ogni testa a `next + 1` con `lastCommit` uguale al commit. La transazione legge un documento per richiesta, mai più documenti insieme.
3. Se la transazione è rifiutata dalle regole, il commit resta come intento _rifiutato_ («Cambi non salvati», con «Riprova» e «Scarta») e la coda si ferma lì: i commit dopo aspettano, per non cambiare l'ordine del giocatore.
4. Un commit è **condiviso** quando cambia un altro personaggio o lo stato dello scontro (turni, iniziativa, mostri). La riga di riferimento che un cambio al proprio personaggio scrive nel diario dello scontro durante una lotta non lo rende condiviso: quel commit resta in coda come gli altri, e la transazione aggiunge la riga dello scontro solo se la testa del personaggio, letta al momento dell'invio, nomina ancora uno scontro valido (il giocatore può esserne entrato o uscito mentre era senza rete). Un commit condiviso parte solo in linea: senza rete l'app non lo crea e mostra «Serve la connessione per lo scontro condiviso».
5. **Esito sconosciuto.** Se la conferma di un commit inviato non arriva (la rete cade, scade il tempo), il commit resta in IndexedDB come _in verifica_: l'app non lo rimanda da sola e lo segna «in verifica». Finché un commit condiviso del dispositivo è in verifica, il dispositivo non avvia nessuna altra azione condivisa, così il giocatore non può ripeterla con un ID nuovo; i cambi al proprio personaggio vanno in coda dietro di lui. Appena c'è la rete, anche dopo una chiusura dell'app, la coda legge `entries/{commit}` del primo soggetto **dal server, non dalla cache**: se c'è, il commit è accettato; se manca, è _non accettato_ e il giocatore sceglie «Riprova» (stesso ID: se l'invio vecchio arrivasse tardi, la transazione lo trova e non scrive doppioni) o «Scarta». I commit dopo aspettano, come per un rifiuto.
6. Un cambio al proprio personaggio che, al ritorno, tocca anche altri (per esempio la concentrazione persa che toglie un effetto a un compagno) diventa al momento dell'invio un commit condiviso: il motore calcola gli effetti sugli altri sullo stato appena letto.

**Regole** (nuova raccolta di primo livello `journals`, quindi fuori dal permesso generico `campaigns/{campId}/{subcol}/{docId}`, punto 1 della prima revisione):

- **riga**: solo creazione; ID del documento uguale a `commitId`; `by == request.auth.uid`; `acceptedAt == request.time`; forma dagli schemi Zod; `getAfter(testa).next == n + 1` e `getAfter(testa).lastCommit == commitId`; aggiornamento e cancellazione negati a tutti.
- **testa, creazione**: per un personaggio solo il proprietario del documento `users/{uid}/characters/{id}` con lo stesso ID, con `ownerUid == request.auth.uid` e `next == 0`; per uno scontro solo il DM della campagna (`dmUid`). `ownerUid` e il tipo non cambiano mai.
- **testa, aggiornamento**: solo con `next == next precedente + 1` e `getAfter(riga lastCommit).n == next precedente`. Le due condizioni insieme rendono impossibili un numero ripetuto, un buco o una riga senza testa.
- **chi scrive**: per un personaggio il proprietario, oppure un membro della campagna in `campaignId` **se il proprietario ne è ancora membro** (lo stesso documento della campagna); per uno scontro un membro della sua campagna; `blocked` letto dal documento dell'utente. Chi legge: le stesse persone. La revoca passa sempre da questi due documenti, letti a ogni richiesta: vale subito.
- **delega allo scontro**: quando il commit scrive anche nello scontro, campagna e utente li legge una volta sola la regola della testa dello scontro. La testa del personaggio controlla con `getAfter(testa dello scontro)` che il commit sia lo stesso e che lo scontro elenchi il personaggio con il suo proprietario. La testa dello scontro tiene i partecipanti per proprietario (proprietario → personaggi) e controlla che ogni proprietario toccato sia ancora membro. Non è un permesso copiato: `ownerUid` non cambia mai e l'appartenenza si legge dalla campagna.
- **collegamento allo scontro, prima e dopo**: la regola della testa del personaggio legge `encounterId` prima (`resource`, ciò che darebbe `get`) e dopo (`request.resource`, ciò che darebbe `getAfter`). Per ognuno dei due che c'è, la testa di quello scontro dopo il commit deve avere tipo `encounter`, lo stesso `campaignId` del personaggio e `lastCommit == commitId`. Così entrare, uscire e passare da uno scontro all'altro scrivono una riga in **ogni** scontro coinvolto, nella stessa transazione. Cambiare `encounterId` può solo il DM. La testa dello scontro accetta al più un partecipante in più o in meno per commit, e controlla con `getAfter` la testa di quel personaggio: tipo `character`, stessa campagna e `encounterId` che punta allo scontro (se entra) o non più (se esce).
- **togliere un giocatore dalla campagna**: il DM, in una transazione di dimensione fissa, toglie il giocatore dai membri della campagna e, in ogni scontro aperto dove il giocatore ha personaggi (di solito uno), scrive una riga «giocatore tolto» che toglie dai partecipanti la voce di quel proprietario; la testa dello scontro lo accetta solo se il proprietario non è più tra i membri dopo il commit. I diari dei personaggi non si toccano. Da quel momento ogni regola che passa da `campaignId` trova il proprietario fuori: gli ex compagni non leggono né scrivono più quei diari, e i riferimenti `campaignId` ed `encounterId` rimasti nelle teste non valgono più. Il dispositivo del proprietario li cancella al primo invio di ogni personaggio (il proprietario può azzerarli entrambi quando non è membro: una lettura della campagna); i cambi in coda si salvano senza riga dello scontro. Fuori da questo caso, togliere `encounterId` senza una riga nello scontro è rifiutato.
- **annullare la riga di un altro**: solo il DM (una lettura della riga annullata; nello scontro la fa una volta la regola dello scontro).

**Limite delle regole.** La documentazione di Firebase fissa 10 accessi ai documenti per una richiesta di un solo documento e 20 per una transazione, sommati su tutte le sue scritture; alcune letture ripetute «possono» stare in cache, senza garanzia. Il conto sotto non conta mai sulla cache.

| Commit                                     | Scritture | Accessi contati                                                                                                  |
| ------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------- |
| Proprio personaggio, fuori dallo scontro   | 2         | 3: riga → testa; testa → riga, utente                                                                            |
| Proprio personaggio nello scontro          | 4         | 7: personaggio 3 (riga → testa; testa → riga, scontro); scontro 4 (riga → testa; testa → riga, campagna, utente) |
| Solo lo scontro (passare il turno)         | 2         | 4                                                                                                                |
| Entrare o uscire, un personaggio           | 4         | 8: personaggio 3; scontro 5 (in più la testa del personaggio)                                                    |
| Passare da uno scontro a un altro          | 6         | 14: personaggio 4 (due scontri); ogni scontro 5                                                                  |
| k personaggi più lo scontro                | 2k + 2    | 3k + 4, più 1 per annullare: **5 personaggi = 19 (20)**; 8 personaggi = 28                                       |
| k personaggi senza scontro                 | 2k        | 4k, più k per annullare: 4 personaggi = 16, annullamento di 3 = 15                                               |
| Togliere un giocatore (uno scontro aperto) | 3         | 5: campagna 1 (utente); scontro 4                                                                                |
| Pulizia del proprietario tolto             | 2         | 4: il commit del proprio personaggio più la campagna                                                             |
| Letture della transazione                  | —         | una richiesta per documento, limite 10 ciascuna: la riga del commit 3 (testa, campagna, utente), ogni testa 2    |

Il motore calcola il conto dalla tabella prima di scrivere: fino a 20 la transazione del client, oltre la funzione del punto 3b.

### 3b. Oltre il limite: una funzione chiamata

**Il massimo funzionale** è un'azione ad area su **8 personaggi** (il gruppo più grande realistico) più lo scontro, con autorizzazione e annullamento. Con le sole regole non si garantisce: ogni personaggio costa almeno 2 accessi per legare testa e riga in tutte e due le direzioni (senza, un membro potrebbe creare un buco o un numero doppio) più 1 per l'autorizzazione, quindi 8 personaggi e lo scontro fanno 28 accessi su 20. Garantiti con le sole regole: 5 personaggi più lo scontro.

**Scelta: (b), una sola funzione chiamata** (`commitJournal`, europe-west1), usata solo per i commit oltre 20 accessi: in pratica un'azione ad area su 6–8 personaggi e il suo annullamento. Riceve lo stesso commit che il client scriverebbe e, con l'Admin SDK, in una transazione del server: controlla l'account e `blocked`, l'appartenenza e il DM dal documento della campagna, ogni testa (tipo, campagna, scontro prima e dopo, partecipanti), la forma con gli stessi schemi Zod, il doppione per ID del commit e i numeri; poi scrive le stesse righe, con `by` uguale a chi chiama. La revoca legge gli stessi documenti a ogni chiamata, quindi vale subito: nessun permesso copiato. Oltre 8 personaggi il motore rifiuta il commit prima di scrivere, con un errore registrato. Per la conferma persa vale il passo 5 (stesso ID, «in verifica»). Una sola tabella di test negativi gira contro i due scrittori, regole e funzione: non possono divergere senza un test rosso. Avvio a freddo: il dispositivo del DM chiama la funzione a vuoto quando apre uno scontro e ogni 10 minuti finché è aperto, senza istanze sempre accese (nessun costo); il compito 1.3 misura avvio a freddo e a caldo contro 1 s.

**Compromesso.** Torna un po' di codice privilegiato (circa 150 righe, nessuna regola di gioco, ADR-0004) che ripete i controlli delle regole, su un percorso raro e non provabile nelle anteprime Spark (sì sull'emulatore e sul progetto vero, già su Blaze). In cambio il modello dei dati non cambia: un diario per soggetto, lo stesso fold, le stesse istantanee.

**Scartate.** (a) Una sola riga nel diario dello scontro per l'azione ad area, letta da ogni bersaglio: 5 accessi per qualunque numero di bersagli e niente funzione, ma lo stato di un personaggio dipenderebbe da due diari (ordine fuso per numero dello scontro, chiave delle istantanee con il cursore dello scontro, copia nel diario del personaggio all'uscita, chi legge quella storia dopo un cambio di campagna o una rimozione). Riapre R1.5, R2.2 e R2.5; resta il piano di riserva se la funzione non regge il compito 1.3. (c) Dividere l'azione in un commit per bersaglio con un blocco sullo scontro: l'azione non sarebbe più intera e il blocco chiede una scadenza. Copiare nelle teste chi può scrivere: è un permesso copiato e chiede una revoca a parte; non serve più.

### 4. Carico, letture e costo

**Carico rappresentativo**: 6 giocatori più il DM (7 dispositivi), sessione di 4 ore, uno scontro di 3 ore; circa 900 eventi a sessione (750 nello scontro); 2 gruppi, circa 8 sessioni al mese. **Carico osservato oggi** (30 giorni, sola lettura): letture al giorno mediana circa 300, punta 32.000, su 50.000 gratuite; scritture al giorno mediana 1, punta 472.

**Stima per sessione** (circa 750 commit; 750 righe dei soggetti e circa 600 righe dello scontro):

| Voce                                                  | Transazione + numeri al ritorno | Sequenziatore (stima precedente) |
| ----------------------------------------------------- | ------------------------------- | -------------------------------- |
| Ascolti (7 dispositivi × righe ricevute)              | circa 10.000                    | circa 11.600                     |
| Transazioni (riga del commit e teste)                 | circa 2.300                     | —                                |
| Regole (circa 6 accessi per commit, punto 3)          | circa 4.500                     | circa 1.800                      |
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
- **Limite di letture nelle regole** (garantiti lo scontro e 5 personaggi per commit, senza cache) → oltre, la funzione chiamata del punto 3b, con codice privilegiato che ripete i controlli delle regole; una sola tabella di test negativi gira contro entrambi; il cancello chiede che un'azione reale su 8 personaggi riesca.
- **Avvio a freddo della funzione** → chiamata di riscaldamento quando si apre uno scontro; il compito 1.3 la misura; se non regge 1 s, piano di riserva (a) del punto 3b, con un cambio a questo design.
- **Conferma persa di un'azione condivisa** → il commit resta «in verifica», mai rimandato da solo né ripetuto con un ID nuovo; la verifica legge dal server lo stesso ID (punto 3, passo 5).
- **Un dispositivo a lungo fuori linea** rimescola esiti già mostrati del proprio personaggio → il rigioco mostra cosa è cambiato (`overrides-and-undo`).
- **Coda d'invio nostra** invece di quella di Firestore → circa 150 righe sopra il registro di stato che ogni opzione aveva; provata con riavvio, conferma persa (anche di un'azione condivisa) e rifiuto.
