# Design

## Context

Fonti: `research/audit.md` (stato dei nostri dati), `research/survey.md` (modelli esistenti), `research/spike.md` (11 casi difficili nel modello scelto). Decisione di modello: `docs/adr/0011-rules-data-on-foundry-dnd5e-shape.md`, che sostituisce la parte «Grant come formato salvato» di ADR-0010. Dove i file di `research/` danno numeri diversi (per esempio 14 voci contro 18 mattoni, 95% contro 97%), vale questo design.

Termine usato qui: **R1** è la decisione del proprietario del 2026-12-17 sui contenuti 2014: un contenuto 2014 entra solo se manca la versione 2024, mostra «Legacy», usa le meccaniche 2024 ed è nascosto quando esiste la versione 2024.

## Goals / Non-Goals

**Goals:**

- Un solo formato dei dati delle regole, validato, con fonte e testo breve su ogni elemento e su ogni regola di calcolo.
- Una base delle regole perfetta: numeri SRD verificati contro due riferimenti indipendenti ed esempi d'oro scritti dal testo SRD.
- Un motore piccolo e generico, con un limite di righe misurabile e una definizione di «fatto».
- Personaggi salvati identici, tranne le correzioni elencate.

**Non-Goals:**

- La nuova interfaccia e lo stile; il modo in cui la spiegazione appare al giocatore (`capacita-del-prodotto`).
- Le regole nuove della scheda in sessione (`sessione-prossima-campagna`).
- Un'API pubblica del motore.

## Decisions

### 1. Forma e formato dei dati

Documenti in stile Foundry dnd5e (codice MIT, dati SRD 5.2 CC-BY-4.0): `type`, `source`, `activities`, `advancement`, `effects[].changes {key, type, value, phase}`, `uses`/`consumption`, `duration`. Un file YAML per elemento, come le fonti di Foundry e pf2e. Lo schema si scrive una volta in Zod (sostituisce `grant-schema.ts`, riprende le idee di `exact-schema.ts`), si esporta come JSON Schema per gli editor e valida a runtime il pacchetto privato e l'homebrew. Il YAML si compila in JSON al build, con un hash registrato nel repository. Non importiamo codice Foundry. Il motore resta in TypeScript (`research/survey.md` §6).

### 1b. Disposizione dei dati: i dati sono il centro

I dati delle regole vivono in **file di dati, mai nel codice**: un file YAML per elemento, in un albero di cartelle per tipo, come le fonti di Foundry e pf2e. Il motore e l'app sono lettori sottili di questi dati. Ogni fatto ha **una sola fonte**: gli elementi si **collegano per ID stabili**, non si copiano. Le traduzioni restano cataloghi per lingua con chiave lo stesso ID.

```
rules-data/                     (pubblico, solo SRD 5.2.1)
  rules/        armor-class.yaml, proficiency-bonus.yaml, death-saves.yaml, …   (regole di calcolo)
  conditions/   prone.yaml, unconscious.yaml, …
  classes/      wizard.yaml
  subclasses/   wizard-evoker.yaml
  features/     wizard-arcane-recovery.yaml, …
  species/  backgrounds/  feats/
  spells/       fireball.yaml, …
  items/        weapons/longsword.yaml  armor/  gear/  magic-items/
  monsters/     goblin-warrior.yaml, …
  i18n/         it/<tipo>.yaml, en/<tipo>.yaml   (nomi e testi, chiave = ID)
content-pack/rules-data/        (privato, stesso albero, stesso schema)
```

Un record d'esempio per tipo (ID e campi illustrativi; i nomi esatti li fissa il compito 3.1). Ogni record ha anche `source` e `ruleText`, mostrati per intero solo nel primo:

```yaml
# rules/armor-class.yaml: regola di calcolo
id: armor-class
type: rule
formula: "10 + @abilities.dex.mod"
source: { book: Regole base 2024, section: Classe Armatura, page: null, rules: "2024", license: CC-BY-4.0 (SRD 5.2.1) }
ruleText: armor-class            # chiave nei cataloghi i18n/it e i18n/en

# conditions/prone.yaml
id: prone
type: condition
effects: [{ changes: [{ key: movement.crawl, type: override, value: true }] }]

# classes/wizard.yaml
id: wizard
type: class
hitDie: d6
advancement: [{ type: ItemGrant, level: 1, items: [wizard-arcane-recovery] }]

# subclasses/wizard-evoker.yaml
id: wizard-evoker
type: subclass
class: wizard                    # collegamento, non copia

# features/wizard-arcane-recovery.yaml
id: wizard-arcane-recovery
type: feature
uses: { max: 1, recovery: long-rest }
activities: [{ type: utility, restore: { resource: spell-slots, budget: "ceil(@classes.wizard.levels / 2)", maxLevel: 5 } }]

# species/dwarf.yaml
id: dwarf
type: species
effects: [{ changes: [{ key: traits.dr, type: add, value: poison }] }]

# backgrounds/acolyte.yaml
id: acolyte
type: background
advancement: [{ type: ItemGrant, level: 0, items: [magic-initiate-cleric] }]   # collegamento al talento

# feats/alert.yaml
id: alert
type: feat
effects: [{ changes: [{ key: initiative.bonus, type: add, value: "@prof" }] }]

# spells/fireball.yaml
id: fireball
type: spell
level: 3
activities: [{ type: save, ability: dex, damage: { formula: "8d6", type: fire, scaling: "1d6" }, onSave: half }]

# items/weapons/longsword.yaml
id: longsword
type: weapon
damage: { formula: "1d8", type: slashing, versatile: "1d10" }
mastery: sap                     # collegamento a rules/weapon-mastery-sap.yaml

# items/magic-items/cloak-of-protection.yaml
id: cloak-of-protection
type: magic-item
attunement: true
effects: [{ changes: [{ key: attributes.ac.bonus, type: add, value: 1 }, { key: saves.all.bonus, type: add, value: 1 }] }]

# monsters/goblin-warrior.yaml
id: goblin-warrior
type: monster
activities: [{ type: attack, damage: { formula: "1d6 + 2", type: slashing } }]
statuses: [prone]                # collegamento a conditions/prone.yaml
```

Un test di integrità controlla ogni collegamento (`class`, `items`, `mastery`, `statuses`, le chiavi `ruleText`): nessun ID può puntare al vuoto.

### 2. Fonte e testo della regola, ovunque

Ogni elemento porta `source {book, section, page, rules: "2014"|"2024", license}` e `ruleText`, la chiave del testo breve della regola nei cataloghi `i18n/it` e `i18n/en` (stesso ID dell'elemento). Lo stesso vale per **ogni regola di calcolo del motore**: formula della CA, Difesa senza armatura, bonus di competenza, CD degli incantesimi, tiri contro la morte, riposi, condizioni. Queste regole di calcolo sono anch'esse record di dati (tipo `rule`), non costanti nel codice, così ogni parte di un valore derivato punta a un record con fonte. Il testo delle regole del pacchetto privato resta nel pacchetto; i dati pubblici citano un libro privato solo per nome.

### 3. I 18 mattoni (lista canonica)

1. `activity`, di dieci tipi: attack, save, check, damage, heal (con PF temporanei), utility, cast, summon, transform, enchant.
2. `change {key, type, value, phase}`: tipi add, override, upgrade, downgrade, multiply e regole di tiro; chiavi da una lista chiusa (compito 3.2).
3. `conditions`: il filtro `{k, v, o}` di dnd5e, più `roll.advantage`, `target.*` e interruttori del giocatore.
4. `advancement`: HitPoints, ItemGrant, ItemChoice, ScaleValue, Trait, ASI, Subclass.
5. `uses` e `consumption`, con periodi di ricarica: turno, round, riposo breve, riposo lungo, alba, salita di livello.
6. `duration`: fissa, in round, fino a un evento o da formula; `renewOn`, `endsOn`, massimo e concentrazione.
7. `trigger`: `on` da una lista chiusa di eventi (applicato, terminato, inizio e fine turno, attacco a segno o critico, danno preso o inflitto, PF a zero, incantesimo lanciato, iniziativa tirata, riposo finito, prima di un tiro di d20).
8. `statuses`: applica o toglie condizioni.
9. `choice`: N scelte da un insieme filtrato, all'avanzamento o all'uso, con periodo per cambiare scelta.
10. `restore`: ricarica una risorsa entro un budget, con scelta.
11. `formula`: la grammatica chiusa qui sotto.
12. `snapshot`: valore fissato al momento dell'applicazione (`replacement: origin` di dnd5e).
13. operazione `effect`;
14. operazione `roll`;
15. operazione `reroll`;
16. operazione `disable`;
17. operazione `swap`;
18. `narrative: true`, per gli effetti decisi dal DM.

La spike contava le cinque operazioni come una voce sola (14 voci); qui ciascuna è un mattone. Ogni mattone nuovo richiede una modifica a questo design; la guardia del compito 11.4 lo impone.

**Quota «solo dati»: 157 dei 161 tipi di regola di oggi (97%)**, contata a mano per tipo; si riconta per elemento dopo il primo tipo migrato (`research/spike.md`).

### 4. Grammatica chiusa delle formule

```
formula := term (("+" | "-") term)*
term    := factor (("*" | "/") factor)*
factor  := int | dice | path | call | "(" formula ")"
dice    := [int] "d" int
call    := ("floor" | "ceil" | "min" | "max") "(" formula ("," formula)* ")"
         | "step" "(" formula ";" int ":" formula (";" int ":" formula)* ")"
path    := "@prof" | "@mod" | "@abilities." ABILITY ".mod" | "@classes." ID ".levels"
         | "@scale." ID "." ID | "@scaling" | "@cast.level" | "@item." FIELD
         | "@target." FIELD | "@summon." FIELD | "@choice." ID | "@trigger." FIELD
         | "@consumed." FIELD | "@slot." FIELD
```

`step(x; s1:v1; s2:v2…)` dà il valore della soglia più alta non superiore a `x`. Nient'altro è una formula valida: il parser rifiuta il resto con un errore che nomina il record. Un solo linguaggio sostituisce `tracker-formula`, `scalar` e `integer-expression`.

### 5. Architettura del motore (obiettivo)

Sei moduli con un compito ciascuno e un limite di righe (codice, test esclusi):

| Modulo            | Compito                                                                                                                 | Limite |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ------ |
| `schema`          | lo schema Zod dei 18 mattoni, l'export JSON Schema                                                                      | 2.000  |
| `catalogue`       | indice per ID, pacchetto privato caricato a richiesta, validazione                                                      | 800    |
| `formula`         | la grammatica del punto 4                                                                                               | 600    |
| `derive`          | `derive(personaggio, catalogo) → scheda` a fasi, ogni valore con le sue parti e la fonte di ognuna                      | 2.500  |
| `activity-runner` | esegue un'attività, spende risorse, scrive eventi nel diario                                                            | 1.500  |
| `triggers`        | eventi, durate e scadenze sopra il diario delle azioni                                                                  | 1.000  |
| `engine-hooks/`   | solo i 5 casi con codice: trasformazione, oggetti creati, reazioni ai tiri altrui, pipeline del danno, scambio d'azione | 1.200  |

Fasi di `derive`: base → avanzamento → effetti per fase → valori derivati → attività; memorizzato per versione del personaggio. Nessun file del motore supera 600 righe. Il diagramma `archify` si aggiunge in `docs/` con il compito 2.3.

### 6. Codice da cancellare

| Codice                                    | Righe       |
| ----------------------------------------- | ----------- |
| kernel `mechanics-*`                      | ~25.700     |
| `smart-tracker.ts`                        | 10.595      |
| `grants.ts`                               | 4.002       |
| `grant-schema.ts` (diventa lo schema Zod) | 3.098       |
| `compute.ts` (riscritto in `derive`)      | 3.319       |
| moduli per singolo privilegio             | ~1.700      |
| `condition-effects.ts`                    | 452         |
| `activities/from-*`, `catalogue-effects`  | da contare  |
| **Totale**                                | **~50.000** |

«~» = stima dai totali dell'audit.

### 7. Definizione di «motore semplificato»

Il motore è semplificato quando: 0 dati delle regole nel codice TypeScript (guardia); 0 fatti duplicati (guardia dove si può); 0 collegamenti rotti (test di integrità); tutto il codice della tabella 6 è cancellato; restano 0 tipi Grant; 0 rami per ID di entità in `src/lib` (guardia); nessun file del motore sopra 600 righe; il motore sta sotto 10.000 righe, schema e dati esclusi; il bundle di folio-core senza il catalogo inglese sta sotto 150 KB gzip; il corpus di 304 casi è verde; `derived-digest` mostra solo le differenze elencate; un incantesimo SRD nuovo non richiede codice, provato da un test che ne aggiunge uno; ogni valore derivato ha una fonte (guardia).

### 8. Edizione e ID

Gli ID attuali non cambiano mai (i personaggi salvati li usano); una guardia confronta gli ID con la mappa registrata. Un ID nuovo prende il suffisso `-legacy` solo quando un nome 2014 e uno 2024 coincidono. Secondo R1, il 2014 usa le meccaniche 2024, quindi il motore non ramifica per edizione. `reprintedAs` serve ai record 2014 tenuti solo perché un personaggio salvato li usa: punta alla versione 2024 e il record resta nascosto nella consultazione.

### 9. Base di partenza e oracolo

I nostri dati sono la base (italiano, pacchetto privato, ID). Foundry e 5e-bits sono un riferimento fissato a una versione, con attribuzione, mai scaricato in CI, con una tabella di corrispondenza degli ID e un elenco esplicito di «nessun equivalente». Nessun dato da 5etools. Il testo in prosa italiano non ripete i numeri: i numeri si mostrano dai dati.

### 10. Esempi d'oro senza circolarità

Un esempio d'oro copiato dall'oracolo non prova nulla. Per l'SRD gli esempi d'oro si scrivono dal testo SRD 5.2.1, e il confronto con Foundry e 5e-bits è un secondo controllo indipendente. Per il pacchetto privato non c'è oracolo: esempi d'oro mirati, controllati a mano sui libri del proprietario, in un compito successivo fatto con lui.

### 11. Ordine e rilascio

L'ordine segue le dipendenze, non i tipi più visibili: prima si cancella il kernel `mechanics-*` (già deciso da ADR-0003 e ADR-0010, usato da 2 soli file), poi uno scheletro completo (schema, caricatore, `derive`, condizioni ed equipaggiamento, che provano effetti, condizioni e CA), poi classi e avanzamento, specie, background e talenti, incantesimi, oggetti, mostri, pacchetto privato. Ogni tipo va in produzione appena verificato (proprietario, 2026-12-17), come correzione: personaggi identici tranne le correzioni elencate.

**Ponte verso il vecchio codice.** Finché un vecchio lettore esiste, legge i dati nuovi attraverso un ponte che produce le forme vecchie; ogni passo cancella i lettori che non servono più e la parte di ponte corrispondente. Il ponte ha un limite di righe e sparisce con l'ultimo tipo. Non esiste mai un secondo motore completo.

### 12. Homebrew salvato

Oggi un privilegio homebrew salva le sue regole come `Grant[]` dentro il personaggio (`CustomFeature.grants`). Questi dati cambiano forma: passano dalla scala `live-data-migration` (copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica), con lo stesso schema Zod che valida l'homebrew a runtime.

## Risks / Trade-offs

- La quota del 97% è contata per tipo, a mano → si riconta per elemento dopo il primo tipo.
- Le formule Foundry usano percorsi `@...` → si mappano sulla grammatica chiusa del punto 4.
- Il corpus di 304 casi chiama l'API del motore di oggi → si riscrive il suo harness, non solo le attese.
- Ogni tipo rilasciato cambia numeri visibili prima della nuova interfaccia → solo correzioni elencate, ognuna con la sua regola citata.
- Il codemod da TypeScript a YAML (circa 78.000 righe, 48.000 pubbliche e 30.000 del pacchetto) è generato, mai scritto a mano, e verificato dal `derived-digest`.
