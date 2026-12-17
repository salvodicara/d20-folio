# Owner questions

Both questions are decided (2026-12-17); the text below keeps the original question for the record.
Only decisions that change cost, licensing or privacy, something hard to undo, or what players see.
Everything else in `design.md` is decided by the coordinator. Each question is written in Italian for
the owner; the recommendation comes first.

Not asked, on purpose: the GitHub merge queue (it needs moving the repository to an organization). With one agent at a time (owner, 2026-12-11) the merge wait matters less; the option stays open in `docs/architecture/2026-12-restructure-proposal.md` §4b.

## 1. Azioni condivise senza rete — decisa: A (proprietario, 2026-12-17)

**Decisione.** Le azioni che toccano altri chiedono la rete, come oggi; i cambi al proprio personaggio funzionano anche senza rete (anche durante uno scontro). Requisito «Azioni condivise senza rete» in `capacita-del-prodotto`, `accounts-and-sync`.

**Domanda.** Senza rete, un giocatore può già segnare cambi al **proprio** personaggio (specifica `accounts-and-sync`). Può anche fare azioni che toccano **altri** (colpire il personaggio di un compagno, far avanzare il turno dello scontro)?

- **A (consigliata): no.** Le azioni condivise chiedono la rete e l'app dice «Serve la connessione per lo scontro condiviso». Come oggi. Esempio: il DM senza rete non può passare il turno; lo fa appena torna la rete.
- **B: sì, in coda.** L'azione si vede subito sul dispositivo e arriva agli altri al ritorno della rete; se intanto il tavolo è andato avanti, l'ordine cambia e tutti vedono cosa è cambiato. Esempio: il DM passa tre turni senza rete; al ritorno, i colpi dei giocatori fatti nel frattempo vengono prima.

Perché A: al tavolo la rete torna in pochi secondi, e un turno rimescolato confonde più di un messaggio. Il sistema degli eventi supporta anche B: si può cambiare idea dopo.

## 2. Quando accendere la consegna protetta del pacchetto privato — decisa (proprietario, 2026-12-17)

**Risposta del proprietario.** «Fai la cosa migliore, basta che io e i miei amici abbiamo accesso facile a tutto.»

**Decisione del coordinatore.** La consegna protetta diventa l'unico modo prima della prossima campagna, senza attriti: download automatico subito dopo l'accesso; copia sul dispositivo per giocare senza rete; ogni account attuale dei gruppi riceve l'accesso **prima** del passaggio (elenco con `pack-access.ts list`, poi concessione con la scala dei dati vivi e il sì del proprietario sull'applicazione); un messaggio chiaro e il pulsante «Richiedi accesso» per chi non lo ha. Compiti 6.3–6.7; requisiti in `capacita-del-prodotto`, `content-licensing`.

**Domanda.** Il pacchetto privato può arrivare ai giocatori in due modi: dentro il codice del sito, o scaricato solo dopo l'accesso, da un account autorizzato (il modo protetto, già pronto e provato). Oggi il modo protetto va chiesto a ogni rilascio; il rilascio predefinito non lo usa. La visione dice di accendere il modo protetto prima di aprire l'app ad altri.

- **A (consigliata): renderlo l'unico modo adesso**, prima della prossima campagna, perché il sito è già raggiungibile da chiunque su internet. Per i gruppi cambia solo il primo avvio dopo l'accesso: un download, poi funziona anche senza rete.
- **B: accenderlo all'apertura**, come scritto nella visione.

Costo: zero in entrambi i casi.

## 3. Possibile in futuro: un'istanza sempre accesa per la funzione d'ordine

Non si chiede ora. Si chiede solo se la misura del compito 1.2 trova che, al tavolo, l'ordine definitivo arriva dopo più di 1 secondo per l'avvio a freddo della funzione. Un'istanza sempre accesa costa qualche euro al mese: è una scelta di costo, quindi del proprietario. Senza di essa nulla si perde: l'evento si vede subito, segnato come «provvisorio» per qualche secondo.
