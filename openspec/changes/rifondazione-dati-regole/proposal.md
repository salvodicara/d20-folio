# Rifondazione dei dati delle regole

**In breve, per il proprietario.**

1. Riscriviamo tutte le regole di D&D in un unico formato pulito, preso da Foundry (il più maturo, licenza libera), invece dei 5-6 formati di oggi.
2. Un controllo automatico confronta i nostri numeri con le regole ufficiali; gli errori trovati si correggono (per esempio Guarigione e Arma Spirituale).
3. Nessun personaggio salvato si perde; i contenuti 2014 restano, con l'etichetta «Legacy».

## Perché

Il controllo del 2026-12-17 (`research/audit.md`) dice che i dati sono tanti e quasi tutti giusti, ma scritti in 5-6 «dialetti» diversi, ognuno con il suo codice dedicato: 161 tipi di regola, 8 modi diversi di dire «cresce con lo slot», fatti duplicati (l'Attacco Furtivo in 3 posti), circa 90 incantesimi base solo come testo, nessun test che confronti i numeri con il manuale. Per questo il motore è enorme (file da 10.000 righe) e i difetti sopravvivono. Il proprietario (2026-12-17) vuole ripartire dalla base: dati modellati bene, un motore generico e snello, l'app come vista dei dati.

## Cosa cambia

- **Un solo formato per tutte le regole**, sulla forma dei documenti di Foundry dnd5e (attività, avanzamento, effetti, fonte), con poche aggiunte nostre (eventi, scelte al momento dell'uso). La prova su 11 casi difficili (`research/spike.md`) mostra che circa il 97% dei tipi di regola diventa puro dato con 18 mattoni.
- **Numeri verificati**: ogni dato SRD si confronta in automatico con i dati SRD 5.2 di Foundry e di 5e-bits; il controllo gira a ogni modifica.
- **Edizione dichiarata**: ogni elemento dice libro, pagina, edizione e licenza. Il 2024 è il default; un contenuto 2014 entra solo se manca la versione 2024, con l'etichetta «Legacy» (decisione del proprietario, 2026-12-17).
- **Una sola fonte per ogni fatto**: niente doppioni, niente etichette inglesi dentro i dati.
- **Motore generico**: un solo calcolo della scheda, a fasi, che legge i 18 mattoni. Il codice dedicato a singole regole sparisce, tranne pochi casi motivati (trasformazioni, oggetti creati al volo, reazioni ai tiri degli altri).
- **Restiamo in TypeScript** (`research/survey.md`).

## Cosa il giocatore vede

Quasi nulla di nuovo: le stesse schede, con alcuni numeri corretti (per esempio Guarigione a livello 7 cura 80 invece di 70) e l'etichetta «Legacy» sui contenuti 2014.

## Fuori da questa proposta

La nuova interfaccia e lo stile; le regole nuove della scheda (proposta `sessione-prossima-campagna`, che si costruirà su questi dati); qualsiasi cambio dei dati salvati in produzione senza la scala di sicurezza e il sì del proprietario.

## Stato

Approvata dal proprietario il 2026-12-17: «copia da formati già esistenti… e fai anche di meglio»; obiettivo facile da mantenere, debuggare ed espandere, secondo gli standard dell'industria.
