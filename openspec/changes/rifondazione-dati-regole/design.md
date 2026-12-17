# Design: rifondazione dei dati delle regole

Fonti: `research/audit.md` (stato dei nostri dati), `research/survey.md` (modelli esistenti), `research/spike.md` (11 casi difficili nel modello scelto). Decisione di modello: `docs/adr/0011-rules-data-on-foundry-dnd5e-shape.md`.

## Decisioni

1. **Forma dei dati: documenti in stile Foundry dnd5e** (codice MIT, dati SRD 5.2 CC-BY-4.0). Per ogni elemento: `type`, `source {book, page, rules: "2014"|"2024", license}`, `activities` (attack, save, check, damage, heal, utility, cast, summon, transform, enchant), `advancement` (HitPoints, ItemGrant, ItemChoice, ScaleValue, Trait, ASI, Subclass), `effects[].changes {key, type, value, phase}`, `uses`/`consumption`, `duration`. Ridichiariamo lo schema in TypeScript con validazione a runtime (riuso di `exact-schema.ts`); non importiamo codice Foundry.
2. **Estensioni nostre, chiuse**: le condizioni `{k, v, o}` di dnd5e con alcune chiavi in più (`roll.advantage`, `target.*`, interruttori del giocatore); `trigger` su una lista chiusa di eventi; `choice` al momento dell'avanzamento o dell'uso; `restore` con budget; `step()` nelle formule; operazioni `roll`/`reroll`/`disable`/`swap`; `narrative: true` per gli effetti decisi dal DM. Totale: 18 mattoni (`research/spike.md`). Ogni mattone nuovo richiede una modifica a questo design.
3. **Casi con codice motore, motivati**: `transform` (forma selvatica, metamorfosi: un'unica fusione generica di blocchi statistiche), `create-item`, aggancio ai tiri di altre creature, operazioni sulla pipeline del danno, scambio dell'azione. Niente codice per singola capacità.
4. **Edizione**: gli ID attuali restano (i personaggi salvati li usano); si aggiungono `source.rules` e `reprintedAs`. Il contenuto 2014 usa le meccaniche 2024 (decisione R1), quindi il motore non ramifica per edizione. L'interfaccia mostra «Legacy» e propone il 2024 per primo.
5. **Base di partenza: i nostri dati**, non un'importazione. Il nostro catalogo ha l'italiano, il pacchetto privato e gli ID che i personaggi usano; Foundry e 5e-bits servono come riferimento per il controllo automatico dei numeri SRD. Nessun dato da 5etools (testi senza licenza).
6. **Una fonte per fatto**: tabelle di classe come `ScaleValue` uniche; bestie e mostri in un solo formato; etichette fuori dai dati (solo ID); gittata e area come campi, non come testo.
7. **Motore**: una funzione pura `derive(personaggio, catalogo) → scheda` a fasi fisse (base → avanzamento → effetti per fase → valori derivati → attività), memorizzata per versione del personaggio; indice per ID; pacchetto privato caricato a richiesta; catalogo inglese fuori dal bundle del motore.
8. **Migrazione a tipi, mai un motore parallelo**: un tipo di elemento alla volta (incantesimi, poi privilegi, talenti, oggetti, mostri), ognuno protetto da: il corpus di 304 casi, i fixture d'oro, e il confronto `derived-digest` sulle schede vere con una lista esplicita di differenze attese (gli errori corretti). Il vecchio lettore di quel tipo si cancella nello stesso passo. La riscrittura `v2` archiviata è il precedente da non ripetere.

9. **Standard dell'industria, oltre Foundry**: i dati diventano file di dati (YAML, un file per elemento, come le fonti di Foundry e pf2e) invece di oggetti TypeScript; lo schema si scrive una volta (Zod) e si esporta come JSON Schema, così editor e strumenti esterni validano e completano i file; ogni elemento ha un test d'oro generato dal confronto SRD; gli ID sono stabili e leggibili; le traduzioni restano cataloghi separati per lingua.

## Rischi

- Il 97% è contato per tipi di regola, a mano; si riverifica per elementi dopo il primo tipo migrato.
- Le formule Foundry usano percorsi `@...`: si mappano su un vocabolario chiuso nostro.
- I dati in produzione non cambiano forma: i personaggi salvano solo ID e scelte. Se un passo lo richiedesse, si ferma e passa dalla scala `live-data-migration`.
