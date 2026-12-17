## In breve (per il proprietario)

Riscriviamo tutte le regole di D&D in un unico formato pulito, preso da Foundry, invece dei 5-6 formati di oggi.
Ogni regola porta la sua fonte ufficiale e un testo breve, così l'app spiega ogni numero; un controllo automatico confronta i numeri SRD con le regole ufficiali.
Nessun personaggio salvato si perde; ogni tipo di dato rifatto va in produzione appena verificato.

**Stato:** approvata dal proprietario il 2026-12-17 («copia da formati già esistenti… e fai anche di meglio»).

## Why

Il controllo del 2026-12-17 (`research/audit.md`): i dati sono quasi tutti giusti, ma scritti in 5-6 «dialetti», ognuno con il suo codice: 161 tipi di regola, fatti duplicati, circa 90 incantesimi solo testo, nessun confronto con il manuale e nessuna fonte per spiegare un numero. Per questo il motore è enorme e i difetti sopravvivono. Il gruppo non capiva da dove venissero i valori.

## What Changes

- **Un solo formato**: un file YAML per elemento, sulla forma di Foundry dnd5e, con 18 mattoni chiusi; schema unico (Zod) che valida anche il pacchetto privato e l'homebrew.
- **Fonte e testo su tutto**: ogni elemento e ogni regola di calcolo (formula della CA, Difesa senza armatura, competenza…) dice libro, sezione o pagina, licenza e un testo breve in italiano e inglese.
- **Base delle regole perfetta**: confronto automatico con i dati SRD di Foundry e 5e-bits, ed esempi d'oro scritti dal testo SRD.
- **Edizione dichiarata**: un contenuto 2014 entra solo se manca la versione 2024, con l'etichetta «Legacy».
- **Motore piccolo**: circa 6 moduli con un limite di righe, circa 50.000 righe di codice cancellate.
- **Homebrew salvato**: le regole homebrew dentro i personaggi passano al nuovo formato con la scala di sicurezza e il tuo sì.

## Capabilities

### New Capabilities

- `rules-data`: numeri fedeli, fonte e testo di ogni regola, contenuti Legacy, personaggi identici.

### Modified Capabilities

Nessuna.

## Impact

Il giocatore vede le stesse schede, con alcuni numeri corretti (per esempio Guarigione con slot di 7° cura 80 invece di 70) e l'etichetta «Legacy». Ogni tipo rifatto va in produzione appena verificato (proprietario, 2026-12-17). Codice: `src/lib` (motore), `src/data`, il pacchetto privato. Dati salvati: solo le regole homebrew dei personaggi, con la scala `live-data-migration`.

Fuori ambito: la nuova interfaccia e lo stile; le regole nuove della scheda (`sessione-prossima-campagna`); la spiegazione mostrata al giocatore (`capacita-del-prodotto`), che usa questi dati.
