## In breve (per il proprietario)

Riscriviamo tutte le regole di D&D in un unico formato preso da Foundry invece dei 5-6 formati di oggi.
Ogni regola porta la sua fonte ufficiale e un testo breve; l'autorità è il testo SRD 5.2.1.
Nessun personaggio salvato si perde; ogni tipo di dato rifatto va in produzione appena verificato.

**Stato:** approvata dal proprietario il 2026-12-17 («copia da formati già esistenti… e fai anche di meglio»). Due fasi: subito il contratto, provato sui casi difficili; il catalogo si converte solo dopo la revisione del contratto (coordinatore e GPT).

## Why

Il controllo del 2026-12-17 (`research/audit.md`): dati quasi tutti giusti, ma in 5-6 «dialetti», con fatti duplicati, circa 90 incantesimi solo testo e nessuna fonte per spiegare un numero.

## What Changes

- **Un solo formato**: un file YAML per elemento, sulla forma di Foundry dnd5e, con 18 mattoni chiusi e un contratto scritto (tipi, fasi, cumulo, eventi), validato anche su pacchetto privato e homebrew.
- **Fonte e testo su tutto**: ogni elemento e regola di calcolo dice libro, sezione o pagina, licenza e un testo breve in italiano e inglese; l'homebrew dice autore e revisione.
- **Base delle regole perfetta**: esempi d'oro scritti dal testo SRD 5.2.1; Foundry e 5e-bits, fissati, come controllo secondario.
- **Ordine sicuro**: base registrata prima di cancellare il kernel; poi una fetta verticale (attacco → danno → PF → morte → diario → annullamento) prima dei tipi di dato.
- **Edizione dichiarata**: un contenuto 2014 entra solo senza versione 2024, con l'etichetta «Legacy».
- **Motore piccolo**: sette moduli, test di estensione e di prestazioni; circa 50.000 righe cancellate.
- **Homebrew salvato**: passa al nuovo formato con la scala di sicurezza e il tuo sì; un personaggio che non si converte identico resta com'è.

## Capabilities

### New Capabilities

- `rules-data`: numeri fedeli, fonte e testo di ogni regola, contenuti Legacy, personaggi identici.

### Modified Capabilities

Nessuna.

## Impact

Stesse schede, con numeri corretti (Guarigione con slot di 7° cura 80, non 70) e l'etichetta «Legacy». Codice: `src/lib`, `src/data`, il pacchetto privato. Dati salvati: le regole homebrew dei personaggi (`live-data-migration`) e dati nuovi (eventi, tracce, attività in attesa, ordine del server), salvati o rilasciati solo dopo il tuo sì sulla stima di spazio e costo (compito 0.2).

Fuori ambito: la nuova interfaccia e lo stile; le regole nuove della scheda (`sessione-prossima-campagna`); la spiegazione mostrata al giocatore (`capacita-del-prodotto`).
