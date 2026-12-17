## In breve (per il proprietario)

Ogni cosa che succede in gioco diventa una riga numerata nel diario del personaggio o dello scontro.
Il numero lo dà il database stesso quando accetta il cambio, senza costi in più. Solo un'azione su più di 2 personaggi (per esempio una Palla di fuoco sul gruppo) passa da una piccola funzione del server.
Senza rete funzionano solo i cambi al tuo personaggio, come hai deciso: aspettano sul telefono e prendono il numero quando la rete torna.

Esempio: hai 18 PF su 20, perdi la rete e segni 8 danni. Intanto il DM ti cura di 5, ma conta solo 2. Quando la rete torna, il danno arriva dopo la cura e tutti vedono 12 PF, con la spiegazione.

Cosa cambia per chi gioca: gli altri vedono un cambio già al suo posto definitivo; se la rete cade mentre il DM passa il turno, l'azione resta «in verifica» finché l'app non sa se è arrivata, così il turno non passa due volte; se il DM ti toglie dalla campagna, vale subito per tutti i tuoi personaggi e i tuoi cambi in coda si salvano.

Annullare vale fino a fine scontro, come hai deciso: dentro lo scontro aperto si annulla tutto e l'app ricalcola; fuori dagli scontri fino a fine sessione; dopo si usa «Correggi», una riga nuova che non cambia la storia.

Annullare scrive una riga «riga N annullata» e ogni telefono ricalcola senza quella riga. Esempio: 18 PF su 20, 8 danni, cura 5, annulli il danno: 20 PF. Se l'annullamento cambia di un personaggio qualcosa oltre ai PF (per esempio torna attiva una Resistenza al fuoco), ogni azione dopo che tocca quel personaggio resta com'era registrata, segnata «da rivedere» con la spiegazione, e il DM o chi l'aveva registrata la sistema con «Correggi»; se poi un altro annullamento cambia di nuovo quel personaggio, il segno torna. Un'azione lasciata a metà (per esempio una Palla di fuoco che aspetta un tiro) va completata o annullata prima di chiudere lo scontro; il DM può annullarla, anche quella di un giocatore tolto dalla campagna, e l'app dice «azione annullata» solo quando l'annullamento è salvato.

**Stato:** da approvare dal coordinatore; i comportamenti visibili sono requisiti di `capacita-del-prodotto` (`accounts-and-sync`), da approvare dal proprietario.

## Why

`architettura-dell-app` ordinava il diario con una funzione del server. La seconda revisione ha trovato sei problemi gravi in quella funzione. Il suo motivo era la coda senza rete delle azioni condivise, che il proprietario ha escluso.

## What Changes

- **Una transazione di Firestore numera ogni cambio**; le regole di sicurezza controllano che il numero sia il successivo. Una funzione chiamata solo per i commit oltre il limite delle regole (8 personaggi più lo scontro devono riuscire).
- **Un solo diario per personaggio e per scontro**.
- **Coda d'invio sul dispositivo** per i cambi al proprio personaggio fatti senza rete, numerati al ritorno dalla stessa transazione.
- Corregge il punto 4.6 di `rifondazione-dati-regole` e riscrive ADR-0013.
- **Un prototipo sull'emulatore fa da cancello**: ogni punto delle revisioni ha un test con nome.

Fuori ambito: il resto di `architettura-dell-app`, il formato degli eventi.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna (`skip_specs`): i comportamenti visibili sono requisiti di `accounts-and-sync` in `capacita-del-prodotto`.

## Impact

Codice: `src/sync/journal/`, `firestore.rules`, `functions/`. Dati: scala `live-data-migration`. Costo: zero in un giorno di sessione, meno di un centesimo nel giorno peggiore (stima, poi misura).
