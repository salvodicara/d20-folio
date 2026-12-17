# Owner questions

Only decisions that change cost, licensing or privacy, something hard to undo, or what players see.
Everything else in `design.md` is decided by the coordinator. Each question is written in Italian for
the owner; the recommendation comes first.

## 1. Azioni condivise senza rete

**Domanda.** Senza rete, un giocatore può già segnare cambi al **proprio** personaggio (specifica `accounts-and-sync`). Può anche fare azioni che toccano **altri** (colpire il personaggio di un compagno, far avanzare il turno dello scontro)?

- **A (consigliata): no.** Le azioni condivise chiedono la rete e l'app dice «Serve la connessione per lo scontro condiviso». Come oggi. Esempio: il DM senza rete non può passare il turno; lo fa appena torna la rete.
- **B: sì, in coda.** L'azione si vede subito sul dispositivo e arriva agli altri al ritorno della rete; se intanto il tavolo è andato avanti, l'ordine cambia e tutti vedono cosa è cambiato. Esempio: il DM passa tre turni senza rete; al ritorno, i colpi dei giocatori fatti nel frattempo vengono prima.

Perché A: al tavolo la rete torna in pochi secondi, e un turno rimescolato confonde più di un messaggio. Il sistema degli eventi supporta anche B: si può cambiare idea dopo.

## 2. Coda di merge: spostare il repository in un'organizzazione GitHub gratuita

**Domanda.** Le PR aspettano fino a 8 ore prima di entrare, perché ogni merge rifà tutta la CI. La coda di merge di GitHub, che risolve questo, esiste solo per i repository di un'organizzazione.

- **A (consigliata): spostare il repository** in un'organizzazione gratuita e accendere la coda di merge. Costo zero; i vecchi indirizzi vengono reindirizzati; forse vanno rigenerati due token. Difficile da annullare.
- **B: restare sul tuo account** e togliere la regola «ramo aggiornato» (più veloce, ma un errore può entrare in `main` e si corregge dopo).
- **C: restare così** e costruire un nostro «treno» di merge (circa 150 righe di codice nostro da mantenere).

Dettagli: `docs/architecture/2026-12-restructure-proposal.md` §4b.

## 3. Quando accendere la consegna protetta del pacchetto privato

**Domanda.** Il pacchetto privato può arrivare ai giocatori in due modi: dentro il codice del sito (come avviene di default oggi) o scaricato solo dopo l'accesso, da un account autorizzato (il modo protetto, già pronto e provato). La visione dice di accendere il modo protetto prima di aprire l'app ad altri.

- **A (consigliata): accenderlo adesso**, prima della prossima campagna. Il sito è pubblico su internet già oggi. Per i gruppi cambia solo il primo avvio dopo l'accesso: un download, poi funziona anche senza rete.
- **B: accenderlo all'apertura**, come scritto nella visione.

Costo: zero in entrambi i casi.
