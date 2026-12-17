## In breve (per il proprietario)

Abbiamo controllato tutta l'architettura e fissato dove deve arrivare, con strumenti maturi invece di codice nostro.
Restiamo su Firebase: ogni cosa che succede in gioco diventa un evento salvato, ordinato dal server e utilizzabile anche senza rete, così nessun cambio si perde.
Per te nell'app non cambia niente subito; tre scelte restano a te (`research/owner-questions.md`).

**Stato:** da approvare dal coordinatore (non cambia ciò che il giocatore vede). Tre domande al proprietario: licenza, coda di merge, azioni senza rete.

## Why

Intorno al motore, che ha già il suo piano (`rifondazione-dati-regole`), l'app è cresciuta senza un disegno unico. Il controllo del 2026-12-17 (`research/architecture-review.md`) misura il problema: 149.000 righe in una cartella piatta (`src/lib`), la nuova interfaccia che importa 230 volte la vecchia, Firebase chiamato da 21 file, 743 KB compressi da scaricare prima di vedere la scheda, e uno scontro condiviso in cui a volte vince l'ultimo che scrive. Inoltre il piano del motore ordina gli eventi con una transazione, che Firestore non esegue senza rete.

## What Changes

- **Repository in quattro parti** con confini controllati dalle macchine: dati delle regole, motore, app, funzioni del server.
- **Interfaccia come vista**: tre tipi di stato in tre posti (dati condivisi, valori calcolati dal motore, stato dello schermo); React Compiler; prima schermata sotto 250 KB.
- **Diario di eventi su Firestore**: un documento per evento, ordinato dall'ora del server, scritture in coda fuori linea; nessuno scrive più nella scheda di un altro giocatore. Corregge il punto 4.6 di `rifondazione-dati-regole`.
- **Motore sul telefono**, pronto per un Web Worker quando la misura lo chiede.
- **Qualità, sicurezza e anteprime**: progetto di prova per le anteprime, deploy senza chiavi salvate, intestazioni di sicurezza, log leggibili dagli agenti.
- Cinque ADR proposti (0012–0016).

Esempio: il giocatore senza rete prende 4 danni; quando la rete torna, l'evento arriva dopo la cura che il DM aveva già segnato, e tutti vedono lo stesso ordine.

Fuori ambito: il formato dei dati delle regole; le regole di gioco; lo stile; lasciare Firebase.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: cambia come è costruita l'app, non cosa fa (`skip_specs`).

## Impact

Codice: `src/`, `packages/`, regole, `firebase.json`, CI e deploy. Dati salvati: solo con `rifondazione-dati-regole` (diario degli eventi), dopo la stima unica di costo (rifo 0.2) e la scala `live-data-migration`. Costo in più: zero (progetto di prova gratuito).
