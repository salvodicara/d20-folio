## In breve (per il proprietario)

Ogni cosa che succede in gioco diventa una riga numerata nel diario del personaggio o dello scontro.
Il numero lo dà il database stesso quando accetta il cambio: niente funzione del server, niente costi in più.
Senza rete funzionano solo i cambi al tuo personaggio, come hai deciso: aspettano sul telefono e prendono il numero quando la rete torna.

Esempio: hai 18 PF su 20 e perdi la rete; segni 8 danni e il telefono mostra 10. Intanto il DM ti cura di 5: per lui eri a 18, quindi la cura conta solo 2. Quando la rete torna, il danno arriva dopo la cura e tutti vedono 12 PF, con la spiegazione.

Cosa cambia per chi gioca rispetto alla proposta di prima: gli altri vedono un cambio già al suo posto definitivo (prima poteva apparire «provvisorio» per qualche secondo); sparisce «Ordine in attesa del server»; resta «In attesa della connessione» sul telefono di chi ha fatto il cambio; se il DM ti toglie dalla campagna mentre sei senza rete, i cambi al tuo personaggio si salvano (prima restavano «non salvati»).

**Stato:** da approvare dal coordinatore; i comportamenti visibili sono requisiti di `capacita-del-prodotto` (`accounts-and-sync`), da approvare dal proprietario.

## Why

`architettura-dell-app` ordinava il diario con una funzione del server. La seconda revisione indipendente ha trovato sei problemi gravi in quella funzione; correggerli avrebbe aggiunto altro codice con privilegi. Il motivo della funzione era la coda senza rete delle azioni condivise, che il proprietario ha escluso.

## What Changes

- **Una transazione di Firestore numera ogni cambio**; le regole di sicurezza controllano che il numero sia il successivo. Nessuna Cloud Function.
- **Un solo diario per personaggio e per scontro**: la storia di un personaggio sta in un posto solo.
- **Coda d'invio sul dispositivo** per i cambi al proprio personaggio fatti senza rete, numerati al ritorno dalla stessa transazione.
- Corregge il punto 4.6 di `rifondazione-dati-regole` e riscrive ADR-0013.
- **Un prototipo sull'emulatore fa da cancello**: ogni punto delle due revisioni ha un test con nome.

Fuori ambito: il resto di `architettura-dell-app`, il formato degli eventi.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna (`skip_specs`): i comportamenti visibili sono requisiti di `accounts-and-sync` in `capacita-del-prodotto`.

## Impact

Codice: `src/sync/journal/`, `firestore.rules`. Dati: scala `live-data-migration`. Costo: zero in un giorno di sessione, meno di un centesimo nel giorno peggiore (stima, poi misura).
