## In breve (per il proprietario)

Abbiamo controllato l'architettura e fissato dove deve arrivare, con strumenti maturi.
Restiamo su Firebase: ogni cosa che succede in gioco diventa un evento salvato; una piccola funzione del server gli dà un numero d'ordine uguale per tutti, così nessun cambio si perde e tutti vedono lo stesso ordine.
Le tue due risposte sono applicate: senza rete aspettano solo le azioni sugli altri; il pacchetto privato si scarica da solo dopo l'accesso, e prima tutti gli amici ricevono l'accesso.

**Stato:** da approvare dal coordinatore; i comportamenti visibili sono requisiti di `capacita-del-prodotto`, da approvare dal proprietario.

## Why

Intorno al motore (`rifondazione-dati-regole`) l'app è cresciuta senza un disegno unico (`research/architecture-review.md`): 149.000 righe in `src/lib`, la nuova interfaccia che importa 230 volte la vecchia, Firebase chiamato da 21 file, 743 KB compressi prima della scheda, scontri in cui vince l'ultimo che scrive. Il piano del motore ordina gli eventi con una transazione, che non funziona senza rete.

## What Changes

- **Repository in quattro parti** con confini controllati dalle macchine.
- **Interfaccia come vista**: tre tipi di stato; React Compiler; prima schermata molto più leggera.
- **Diario di eventi su Firestore con una funzione d'ordine**: numeri senza buchi per personaggio e scontro, istantanee definitive, eventi provvisori finché non hanno il numero. Corregge il punto 4.6 di `rifondazione-dati-regole`. Confronto con altri backend gratuiti: `research/backend-options.md`.
- **Motore sul telefono**, nucleo sincrono; Web Worker solo se la misura lo chiede.
- **Pacchetto privato solo con accesso**, prima della prossima campagna.
- **Qualità e sicurezza**: anteprime, deploy senza chiavi, revoche immediate, log leggibili dagli agenti.
- Cinque ADR proposti (0012–0016).

Esempio: il giocatore senza rete prende 4 danni; al ritorno della rete il danno riceve il suo numero dopo la cura del DM, e tutti vedono lo stesso ordine.

Fuori ambito: formato dei dati delle regole; regole di gioco; stile; lasciare Firebase.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna in questa modifica (`skip_specs` vale per confini, strumenti e struttura interna). I comportamenti visibili (ordine, fuori linea, revoca, accesso al pacchetto) sono requisiti in `capacita-del-prodotto` (`accounts-and-sync`, `content-licensing`), compito 1.5.

## Impact

Codice: `src/`, `packages/`, `functions/`, regole, `firebase.json`, CI e deploy. Dati salvati: diario con `rifondazione-dati-regole` e claim del pacchetto, con la scala `live-data-migration`. Costo: zero ai nostri due gruppi, meno di un dollaro al mese a dieci volte tanto (stima, poi misura).
