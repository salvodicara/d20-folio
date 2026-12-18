# d20 Folio — screen map and key moments for the throwaway prototype

Derived from `openspec/vision.md`, `openspec/roadmap.md` (branch `docs/tabella-di-marcia`), the
active changes `sessione-prossima-campagna`, `capacita-del-prodotto` and `scopo-e-esperienza`, and
the baseline `openspec/specs/`. Read on 2026-12-18. Nothing here is a spec: where the specs are
silent, an item is marked **[proposal, spec silent]**. "Pattern source" entries name the screen to
copy; every one is **to confirm with captured screenshots (scopo-e-esperienza task 1.1)**, never
from memory.

Where this sits (roadmap, milestone **T3 · Design approvato**): research and throwaway prototypes
may start before T0 closes (owner, 2026-12-18). T3 closes only when clickable prototypes pass the
`scopo-e-esperienza` 2.1 protocol (20 values, each found within 10 s, touch and keyboard) with 3–5
friends, the WCAG 2.2 AA checks of 2.3 pass on the prototypes, and the owner says yes from
before/after screens. So the prototype must support **both** the video below **and** the 20-value
test of section 4, on phone and with keyboard only on desktop.

Spec references use `change capability › Requirement` (Italian names as in the specs). A bare
capability name with no change name means the baseline in `openspec/specs/`.

Reference captures (game clients and today's app) are **look-and-feel only** and are kept
outside the repo. There is **no D&D Beyond capture yet**, so every function pattern
source stays "to confirm".

---

## 0. Principles the prototype must visibly obey

| Principle (vision)                     | What it means on screen                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Essentials at a glance, details on tap | Few numbers per screen; any number or name opens a small popover **in place** (`capacita-del-prodotto rule-explanations › Ogni valore ha una spiegazione`, `scopo-e-esperienza findable-values › Cosa fa questa cosa, sul posto`).                                                                                                                 |
| Never caption the app's mechanics      | No «tocca qui», no hint text next to values. Only the first-access path may guide (`scopo-e-esperienza first-steps › L'aiuto al primo accesso è facoltativo`).                                                                                                                                                                                     |
| Dice at the table                      | The app shows «Tira 1d20+4»; it never rolls. It asks for a number only for death saves, concentration saves, Hit Dice, damage taken, healing received (`sessione-prossima-campagna dice-entry › La scheda non tira i dadi`). For attacks and checks the d20 field is optional (`sessione-prossima-campagna dice-entry › Esito calcolato dal d20`). |
| Support, never constrain               | Every game limit is a warning with «… comunque», logged as an exception (`capacita-del-prodotto overrides-and-undo › Eccezioni del tavolo`).                                                                                                                                                                                                       |
| Every value explained, with the rule   | Popover = named parts of the calculation + source line + short rule text + «quando si usa» line + manual-override marker (`capacita-del-prodotto rule-explanations › Cosa contiene una spiegazione`, `› Ogni valore dice quando si usa`).                                                                                                          |
| Table has the last word                | Any computed value can be corrected by hand and stays marked (`capacita-del-prodotto overrides-and-undo › Ogni valore si corregge a mano`).                                                                                                                                                                                                        |
| Automate, say the calculation          | Spends slots, turn elements, concentration, temp HP by itself, in few words: «Concentrazione persa: Invisibilità» (vision, «Automazione massima»).                                                                                                                                                                                                 |
| Beginner-proof                         | Optional one-line «Consiglio: …» for a new character, switched off by experts (vision only; no capability spec yet) **[proposal, spec silent]**.                                                                                                                                                                                                   |
| Accessible                             | WCAG 2.2 AA; popover takes focus, Esc closes, focus returns (`scopo-e-esperienza accessibility › Il focus nei dettagli aperti sul posto`); screen reader hears «Classe Armatura 14» plus "explanation available" (`scopo-e-esperienza accessibility › Nomi per il lettore di schermo`).                                                            |

**Action counting** (`scopo-e-esperienza findable-values › Come si contano le azioni`): an action is a tap, click
or activating key; scrolling and focus moves (Tab, arrows) are free; opening search + typing = 1;
picking a result = 1. Counted from the sheet's first screen with nothing open.

---

## 1. Screen map

### 1.1 Phone (the main in-game device)

```
┌───────────────────────────────┐
│ ‹  Mirel Vesk · Mago 5   🔍 ☰ 📜│  top bar: back · name · search · menu · diary
├───────────────────────────────┤
│ PF 24/37 +9 │ CA 14 │ Init +4 │ 9 m │  sticky header (always visible)
│ Slot 1° ●●●○ 2° ●●○ 3° ●● Lanciati│  slots strip + «Lanciati» link (every tab)
│ ◎ Invisibilità   ✦ Ispirazione │  concentration · conditions · inspiration
├───────────────────────────────┤
│ [combat bar, only in combat]   │  Round 1 · Azione · Az. bonus · Reazione · 9 m · Fine turno
├───────────────────────────────┤
│        tab content             │
├───────────────────────────────┤
│ Principale Azioni Incantesimi  │  bottom tabs (5)
│ Inventario Privilegi           │
└───────────────────────────────┘
```

| #   | Screen / panel                                                               | At a glance (0 actions)                                                                                                                                                                                                | On tap                                                                                                                                                                                                                                                                                                    | Spec served                                                                                                                                                                                                                                                                                                                        | Pattern source (to confirm, 1.1)                                     |
| --- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| P0  | **Primo accesso** (welcome → sign-in → create or join by invite → sheet)     | One message per step, «Salta» on the optional help                                                                                                                                                                     | Resume where left                                                                                                                                                                                                                                                                                         | `scopo-e-esperienza first-steps` (all 3 requirements); `capacita-del-prodotto character-creation › Creare un personaggio chiedendo il minimo`; `capacita-del-prodotto campaign-and-table › Una campagna riunisce il tavolo`                                                                                                        | D&D Beyond character builder (function); MTG Arena onboarding (look) |
| P1  | **I miei personaggi** (home)                                                 | Cards: portrait, name, class·level, campaign, PF                                                                                                                                                                       | Open sheet; «Nuovo personaggio»                                                                                                                                                                                                                                                                           | `capacita-del-prodotto character-creation`; `capacita-del-prodotto campaign-and-table`                                                                                                                                                                                                                                             | D&D Beyond "My Characters"                                           |
| P2  | **Sticky header** (on every sheet tab)                                       | PF «attuali/massimi» + temp, «Sanguinante» when ≤ half; CA; Iniziativa; Velocità; slots per level with a «Lanciati» link at the end of the strip; concentration spell; conditions; Ispirazione Eroica                  | Each number → explanation popover (E1). PF has a separate «Danni/Cure» control → HP panel (P9). Concentration chip → spell detail (E2). Condition chip → condition detail (E2). «Lanciati» → list of spells cast since the last long rest, in order, with the slot each used (**1 action from any tab**). | `sessione-prossima-campagna hit-points › PF sempre visibili`; `scopo-e-esperienza findable-values › Incantesimi usati e slot a colpo d'occhio`; `sessione-prossima-campagna character-numbers › Ogni numero della scheda apre la sua spiegazione`; `sessione-prossima-campagna class-resources › Ispirazione Eroica`               | D&D Beyond sheet header (function); LoL client top bar (look)        |
| P3  | **Combat bar** (only in combat)                                              | Round n; Azione / Azione bonus / Reazione (count when >1) as free/spent; movement left in 1,5 m steps; «Fine turno»; optional «Consiglio» line                                                                         | Spent element → «Ridai» (logged); «Fine turno» (undoable)                                                                                                                                                                                                                                                 | `sessione-prossima-campagna actions-and-turn › Economia del turno`, `› Inizio del turno`, `› Fine del turno`, `› Avanzare del round`; vision «Consiglio»                                                                                                                                                                           | MTG Arena phase bar (look)                                           |
| P4  | **Tab Principale**                                                           | 6 abilities (mod big, score small, save next to it); 18 skills with prof/Maestria marker and bonus; passives (Percezione; Intuizione and Indagine marked as table rule, see 2.1); proficiency bonus; senses; languages | Any number/name → E1                                                                                                                                                                                                                                                                                      | `sessione-prossima-campagna character-numbers › Caratteristiche, tiri salvezza e abilità`; `scopo-e-esperienza findable-values › Il valore che il DM chiede, in al massimo 2 azioni`                                                                                                                                               | D&D Beyond "Abilities/Skills" (function)                             |
| P5  | **Tab Azioni**                                                               | Preferite first; groups Azioni / Azioni bonus / Reazioni / Azioni gratuite / Azioni base; each row: name, «+4», «1d4+1 perforanti», range, uses left                                                                   | Row → action card in place (E2) with «Usa»; «+4» → E1; filter chips per type                                                                                                                                                                                                                              | `sessione-prossima-campagna actions-and-turn › Gruppi delle azioni`, `› Azioni preferite`, `› Scheda di un'azione`, `› Ricerca delle azioni`, `› Attacco senza bersagli`                                                                                                                                                           | D&D Beyond "Actions" tab                                             |
| P6  | **Tab Incantesimi**                                                          | Header: CD 15 · Attacco +7 · Preparati 9/9; slots per level; rows by level, prepared marked (the «Lanciati» list lives in the header strip, P2, not here)                                                              | Row → spell card (E2) with «Lancia»; header numbers → E1                                                                                                                                                                                                                                                  | `sessione-prossima-campagna spellcasting` (all); `scopo-e-esperienza findable-values › Incantesimi usati e slot a colpo d'occhio`; `sessione-prossima-campagna conditions-and-concentration` (baseline `› Inizio e cambio della concentrazione`)                                                                                   | D&D Beyond "Spells" tab                                              |
| P7  | **Tab Inventario**                                                           | Equipped first; weight carried / capacity; coins; attuned items                                                                                                                                                        | Item → E2; «Equipaggia/Togli» recomputes CA                                                                                                                                                                                                                                                               | `capacita-del-prodotto inventory-and-equipment › L'equipaggiamento cambia la scheda`                                                                                                                                                                                                                                               | D&D Beyond "Inventory"                                               |
| P8  | **Tab Privilegi**                                                            | Class, subclass, species, background, feats; limited uses with recharge («1/1 · riposo lungo»)                                                                                                                         | Name → E2; «Usa» spends and logs                                                                                                                                                                                                                                                                          | `sessione-prossima-campagna class-resources › Usi limitati`, `› Recupero arcano`, `› Privilegi da accendere`                                                                                                                                                                                                                       | D&D Beyond "Features & Traits"                                       |
| P9  | **HP panel** (bottom sheet)                                                  | Number field; **Danno** pre-selected, Cura, PF temporanei; Invio = danno; «Colpito da un attacco» with optional attack total                                                                                           | Reaction proposals before damage (Scudo); temp-HP keep/replace choice; result line                                                                                                                                                                                                                        | `sessione-prossima-campagna hit-points › Inserire un cambio di PF`, `› Danni e PF temporanei`, `› PF temporanei non cumulabili`, `› Reazioni a un colpo`, `› Colpo annullato da una reazione`                                                                                                                                      | D&D Beyond HP manager (function)                                     |
| P10 | **Request card** (pending rolls)                                             | «TS Costituzione · CD 10 · Tira 1d20+3», empty d20 field (1–20), «Riuscito / Fallito»; available rerolls                                                                                                               | Survives reload                                                                                                                                                                                                                                                                                           | `sessione-prossima-campagna dice-entry › Campo del d20`, `› Vantaggio e svantaggio con due dadi`; baseline `conditions-and-concentration › Tiro salvezza su concentrazione`; `sessione-prossima-campagna conditions-and-concentration › Durate e tiri salvezza ripetuti`; `sessione-prossima-campagna death-saves`                 | **[proposal]** game-client modal (look)                              |
| P11 | **Warning «… comunque»** (bottom sheet)                                      | Rule in one sentence + source; two equal-weight buttons: «Lancia comunque» / «Non lanciare»                                                                                                                            | Choice logged as «Eccezione alla regola»                                                                                                                                                                                                                                                                  | `capacita-del-prodotto overrides-and-undo › Eccezioni del tavolo`; `sessione-prossima-campagna spellcasting › Uno slot per turno in combattimento`                                                                                                                                                                                 | **[proposal]**                                                       |
| P12 | **Riposo** (full-height sheet)                                               | «Riposo breve / Riposo lungo»; Hit Dice left; start rules (≥1 PF, 16 h) as warnings                                                                                                                                    | One Hit Die at a time; offered features «al termine di un riposo breve» (Recupero arcano: picker of missing slots, «n/3 livelli» counter, quick choice, «Salta», over-limit warning with «Recupera comunque»); summary                                                                                    | `sessione-prossima-campagna rests` (all)                                                                                                                                                                                                                                                                                           | D&D Beyond short/long rest dialog                                    |
| P13 | **Diario** (from 📜 or desktop rail)                                         | Current session rows newest first; each row: what, numbers, exception tag; earlier sessions collapsed by date                                                                                                          | Row → explanation of the event (frozen rule revision); «Annulla» (strikes through) / «Ripristina»; outside window «Correggi»; «Cosa è cambiato» banner after replay; «Copia» resoconto                                                                                                                    | `sessione-prossima-campagna session-log` (all); `capacita-del-prodotto overrides-and-undo` (all); `capacita-del-prodotto rule-explanations › Spiegazione di un evento passato`; `capacita-del-prodotto session-recap › Resoconto della sessione da copiare`                                                                        | D&D Beyond game log (function)                                       |
| P14 | **Ricerca unica** (overlay, from 🔍 or «/»)                                  | Field; results mixing **character values** («Percezione passiva 14 — Principale») and catalogue (spells, items, monsters, conditions, rules)                                                                           | Value result → scrolls to it and highlights; catalogue result → E2; «Nessun risultato per …» with spelling/English hint; closing returns to the same place                                                                                                                                                | `capacita-del-prodotto catalogue-browser › Una sola ricerca trova tutto`; `scopo-e-esperienza findable-values › Cercare un valore del personaggio`                                                                                                                                                                                 | D&D Beyond search; command palette (look)                            |
| P15 | **Scontro condiviso strip** (in campaign combat)                             | Initiative order chips: name, initiative, PF (monster PF as the DM shares them), current turn                                                                                                                          | Chip → creature card; DM advances turns                                                                                                                                                                                                                                                                   | `capacita-del-prodotto shared-combat` (both); `capacita-del-prodotto dm-tools › Il DM vede le schede e guida mostri e scontri`                                                                                                                                                                                                     | **[proposal]** LoL scoreboard (look)                                 |
| P16 | **Sali di livello** (flow)                                                   | Only the choices the level allows; HP fixed or rolled; «Novità» list                                                                                                                                                   | Each new number explained                                                                                                                                                                                                                                                                                 | `capacita-del-prodotto level-up › Salire di livello`                                                                                                                                                                                                                                                                               | D&D Beyond level-up                                                  |
| P17 | **Menu ☰**                                                                  | Riposo, Sali di livello, Campagna, Homebrew, Account, Lingua (IT/EN), Consiglio on/off, Esci                                                                                                                           | —                                                                                                                                                                                                                                                                                                         | `capacita-del-prodotto localization › Italiano e inglese`                                                                                                                                                                                                                                                                          | —                                                                    |
| P18 | **0 PF state** (replaces the PF block while at 0)                            | «0 PF · Morente» with successes/failures out of the campaign threshold; at turn start «Tira 1d20, CD 10» with empty d20 field; «Segna stabilizzato»; at threshold «0 PF · Stabile»; dead: «Riporta in vita»            | Each count → E1 (house threshold marked as such); «Riporta in vita» asks how and confirms                                                                                                                                                                                                                 | `sessione-prossima-campagna death-saves › Caduta a 0 PF`, `› Tiro contro la morte con il dado vero`, `› Danni mentre si è a 0 PF`, `› Soglia dei tiri contro la morte`, `› Stabilizzato`, `› Risveglio da stabile`, `› Ritorno dalla morte`; baseline `death-saves › Morte istantanea`                                             | D&D Beyond death-save tracker (to confirm)                           |
| P19 | **Condizioni e Indebolimento** (sheet from the header «+» next to the chips) | List of conditions; Indebolimento 0–6; derived conditions shown with their source («Prono · da Privo di Sensi»); immunity line («Immune a Spaventato: Aura di Coraggio»)                                               | Add/remove (undoable); forbidden action → «Fai comunque»; immune → «applica comunque»                                                                                                                                                                                                                     | `sessione-prossima-campagna conditions-and-concentration › Aggiungere e togliere condizioni`, `› Effetti delle condizioni`, `› Indebolimento`, `› Immunità alle condizioni`, `› Durate legate al turno di un altro`                                                                                                                | D&D Beyond conditions manager (to confirm)                           |
| P20 | **Copertura** (control inside the CA popover E1 and in the combat bar)       | «Nessuna · Mezza +2 · Tre quarti +5 · Totale»; marked cover stays until removed                                                                                                                                        | Undoable; explanation says it applies only from the other side of the obstacle                                                                                                                                                                                                                            | `sessione-prossima-campagna character-numbers › Copertura`; `sessione-prossima-campagna dice-entry › Nascondersi` (cover confirmation)                                                                                                                                                                                             | **[proposal]**                                                       |
| P21 | **Campagna / tavolo**                                                        | Members and their characters, invite link, shared diary, current encounter, campaign clock and dawn                                                                                                                    | Invite; leave; DM removes a player                                                                                                                                                                                                                                                                        | `capacita-del-prodotto campaign-and-table › Una campagna riunisce il tavolo`, `› Chi cambia quale personaggio`, `› Uscita dalla campagna`; `sessione-prossima-campagna rests › Riposo personale e tempo condiviso`; `sessione-prossima-campagna class-resources › Ricarica all'alba`                                               | D&D Beyond campaign page (to confirm)                                |
| P22 | **Vista del DM** (desktop first)                                             | All character sheets of the campaign; encounter builder with SRD monsters; initiative order; advance turn/round; close encounter; advance clock                                                                        | Monster card with PF, CA, actions explained; apply damage; undo any row                                                                                                                                                                                                                                   | `capacita-del-prodotto dm-tools › Il DM vede le schede e guida mostri e scontri`; `capacita-del-prodotto shared-combat` (both); `capacita-del-prodotto overrides-and-undo › Chiudere uno scontro con un tiro in sospeso`                                                                                                           | D&D Beyond encounter builder / combat tracker (to confirm)           |
| P23 | **Homebrew** (simple forms)                                                  | Author's items, spells, monsters; revision number                                                                                                                                                                      | Form for bonus, damage, saves, uses, resistances; share to a campaign                                                                                                                                                                                                                                     | `capacita-del-prodotto homebrew › Homebrew dell'autore, condiviso nei tavoli`, `› Revisioni dell'homebrew`; `capacita-del-prodotto rule-explanations › Tre tipi di fonte`                                                                                                                                                          | D&D Beyond homebrew creator (to confirm)                             |
| P24 | **Creature evocate e forme** (panel on the sheet while active)               | The summoned creature or form with its own PF and actions next to the character's                                                                                                                                      | Its numbers → E1                                                                                                                                                                                                                                                                                          | `capacita-del-prodotto companions-and-forms › Creature evocate e forme`                                                                                                                                                                                                                                                            | **[proposal]**                                                       |
| P25 | **Account e dispositivi**                                                    | Signed-in account; sync state («Salvato», «In attesa di rete», «Da verificare»); private-pack access state                                                                                                             | Request access to the private pack; conflict choice on two hand-written values                                                                                                                                                                                                                            | `capacita-del-prodotto accounts-and-sync` (all, e.g. `› Cambi fuori linea`, `› Conflitto sullo stesso valore`, `› Cambi non salvati`); `capacita-del-prodotto content-licensing › Accesso mancante`, `› Pacchetto scaricato dopo l'accesso`; `capacita-del-prodotto data-safety › Una versione vecchia non sovrascrive dati nuovi` | **[proposal]**                                                       |

**Overlays used everywhere**

| #   | Overlay                                         | Content                                                                                                                                                                                                                                                                                                                                | Spec                                                                                                                                                                                                 |
| --- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | **Spiegazione** (popover anchored to the value) | Title «Percezione passiva 14»; parts with names «10 + Percezione +4»; nested parts expandable («Percezione +4 = Saggezza +1, competenza +3 (Pluriabilità)»); source line «SRD 5.2.1 · Glossario delle regole · Percezione passiva» + short text; «Quando si usa: …»; manual value marked «scritto a mano da … il …»; «Correggi a mano» | `capacita-del-prodotto rule-explanations` (all); `sessione-prossima-campagna character-numbers › Valori scritti a mano`; `scopo-e-esperienza accessibility › Il focus nei dettagli aperti sul posto` |
| E2  | **Dettaglio** (popover/sheet in place)          | Short text + source; «Testo intero» one more action; action buttons («Lancia», «Usa»)                                                                                                                                                                                                                                                  | `scopo-e-esperienza findable-values › Cosa fa questa cosa, sul posto`; `capacita-del-prodotto catalogue-browser`                                                                                     |
| E3  | **Toast**                                       | One line result + «Annulla» (e.g. «Slot di 3° usato · Annulla»)                                                                                                                                                                                                                                                                        | `capacita-del-prodotto overrides-and-undo › Annullare come se non fosse mai successo`                                                                                                                |

Source-line format: the vision's example cites the 2024 core rulebook by name and section. The public
prototype cites **SRD 5.2.1 · chapter · section** (SRD only; private books are named only, per
`capacita-del-prodotto rule-explanations › Fonti private citate solo per nome`).

### 1.2 Desktop (calm reading, creation, DM)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Mirel Vesk · Mago 5 (Invocatore) · Umano · Sapiente      [/ Cerca]  ☰  │
│ PF 24/37 +9 · CA 14 · Init +4 · 9 m · Comp. +3 · Slot 1° 3/4 2° 2/3 3° 2/2 · Lanciati · ◎ Invisibilità │
├──────────────────┬─────────────────────────────────┬──────────────────────┤
│ Caratteristiche  │ [Azioni|Incantesimi|Inventario| │ Turno (in combat)    │
│ + tiri salvezza  │  Privilegi]                     │ Scontro condiviso    │
│ Abilità (18)     │                                 │ Danni/Cure (P9 inline)│
│ Passivi, sensi   │                                 │ Diario live (P13)     │
└──────────────────┴─────────────────────────────────┴──────────────────────┘
```

- Same components, three columns: left = P4 always visible; centre = P5–P8 as tabs; right rail =
  P3, P15, P9 inline, P13 live. So on desktop every DM-asked value is at 0 actions except attacks
  and spell DC when another centre tab is active (1 action).
- Keyboard: «/» or Ctrl/Cmd+K opens P14; Tab moves focus (free); Enter opens E1; Esc closes and
  returns focus; the tab list uses arrow keys (free) + Enter (1 action).
- Pattern source: D&D Beyond desktop sheet (function); MTG Arena / LoL client panels and tooltips
  (look). To confirm with captures.

### 1.3 Navigation

```
P0 Primo accesso ─▶ P1 Personaggi ─▶ Scheda [P2 header + P3 combat bar + tabs P4–P8]
                                         │ any number ─▶ E1 Spiegazione (Esc/tap outside ─▶ back, focus restored)
                                         │ any name   ─▶ E2 Dettaglio ─▶ «Testo intero»
                                         │ 🔍 / «/»   ─▶ P14 Ricerca ─▶ value on sheet | E2
                                         │ Danni/Cure ─▶ P9 ─▶ P10 requests (concentration…)
                                         │ Lancia/Usa ─▶ (P11 warning) ─▶ level chooser ─▶ E3 toast ─▶ P13 row
                                         │ 📜          ─▶ P13 Diario ─▶ Annulla / Ripristina / Correggi
                                         │ ☰           ─▶ P12 Riposo | P16 Sali di livello | P17 settings
```

No dead ends: every overlay closes back to the exact place it opened from
(`scopo-e-esperienza findable-values › Cercare un valore del personaggio`, scenario «Tornare dalla ricerca»).

---

## 2. Sample character (SRD 5.2.1 only)

**Mirel Vesk** — Umano, Mago 5 (Invocatore), background Sapiente. Original name. Ally at the table:
**Brenna** (rogue, original name). Target: **Ogre** (SRD).

### 2.1 Build and derivation

| Item                           | Value                                                                                                                                                                                                                                                                                                                                                              | Derivation                                                                                                                                                                                                                                               | Rule (source line in popover)                                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ability scores                 | FOR 8, DES 13, COS 16, INT 18, SAG 12, CAR 10                                                                                                                                                                                                                                                                                                                      | Standard array 15/14/13/12/10/8 → INT 15, COS 14, DES 13, SAG 12, CAR 10, FOR 8; Sapiente +2 INT, +1 COS → 17/15; 4° livello Aumento dei Punteggi di Caratteristica +1 INT, +1 COS → 18/16                                                               | SRD 5.2.1 · Creazione del personaggio (serie standard); · Origini · Sapiente; · Classi · Mago (4° livello)                                                                                                                                                                                         |
| Modifiers                      | FOR −1, DES +1, COS +3, INT +4, SAG +1, CAR +0                                                                                                                                                                                                                                                                                                                     | (score − 10) / 2, rounded down                                                                                                                                                                                                                           | SRD 5.2.1 · Giocare · Punteggi e modificatori                                                                                                                                                                                                                                                      |
| Proficiency bonus              | +3                                                                                                                                                                                                                                                                                                                                                                 | Character level 5                                                                                                                                                                                                                                        | SRD 5.2.1 · Giocare · Bonus di competenza                                                                                                                                                                                                                                                          |
| Species traits (Umano)         | Pluriabilità → Percezione; Versatile → talento Allerta; Intraprendente → Ispirazione Eroica a ogni riposo lungo; velocità 9 m; taglia Media                                                                                                                                                                                                                        | —                                                                                                                                                                                                                                                        | SRD 5.2.1 · Origini · Umano                                                                                                                                                                                                                                                                        |
| Background (Sapiente)          | Arcano, Storia; talento Iniziato alla Magia (Mago); +2 INT +1 COS                                                                                                                                                                                                                                                                                                  | —                                                                                                                                                                                                                                                        | SRD 5.2.1 · Origini · Sapiente                                                                                                                                                                                                                                                                     |
| Feats                          | **Allerta** (competenza all'iniziativa); **Iniziato alla Magia (Mago)**: trucchetti Luce, Mano Magica; incantesimo di 1° Armatura Magica, sempre preparato, 1 lancio gratis per riposo lungo                                                                                                                                                                       | —                                                                                                                                                                                                                                                        | SRD 5.2.1 · Talenti                                                                                                                                                                                                                                                                                |
| Class features                 | Incantesimi; Adepto dei Rituali; Recupero arcano (1°); Studioso (2°: Maestria in Arcano); Invocatore (3°: Invocatore Sapiente, Trucchetto Potente); Aumento dei Punteggi (4°); Memorizzare Incantesimi (5°)                                                                                                                                                        | Plasmare Incantesimi is 6° (level-up glimpse)                                                                                                                                                                                                            | SRD 5.2.1 · Classi · Mago; · Invocatore                                                                                                                                                                                                                                                            |
| Saving throws                  | FOR −1, DES +1, **COS +3**, **INT +7**, **SAG +4**, CAR +0                                                                                                                                                                                                                                                                                                         | Proficient: INT, SAG (Mago) → mod + 3. COS has **no** proficiency                                                                                                                                                                                        | SRD 5.2.1 · Classi · Mago (competenze); · Giocare · Tiri salvezza                                                                                                                                                                                                                                  |
| Skills (18)                    | Acrobazia +1, Addestrare Animali +1, **Arcano +10** (Maestria), Atletica −1, Furtività +1, Indagare **+7**, Inganno +0, Intimidire +0, Intrattenere +0, Intuizione **+4**, Medicina +1, Natura +4, **Percezione +4**, Persuasione +0, Rapidità di Mano +1, Religione +4, Sopravvivenza +1, Storia **+7**                                                           | Arcano: INT +4 + Maestria +6 (Studioso). Storia: INT +4 + comp. +3 (Sapiente). Indagare, Intuizione: Mago skill choices. Percezione: SAG +1 + comp. +3 (Pluriabilità)                                                                                    | SRD 5.2.1 · Giocare · Abilità; · Classi · Mago · Studioso; · Origini · Umano                                                                                                                                                                                                                       |
| Passives                       | **Percezione passiva 14**                                                                                                                                                                                                                                                                                                                                          | 10 + Percezione +4                                                                                                                                                                                                                                       | SRD 5.2.1 · Glossario delle regole · Percezione passiva                                                                                                                                                                                                                                            |
| Other passives (shown, marked) | Intuizione passiva 14, Indagine passiva 17                                                                                                                                                                                                                                                                                                                         | 10 + Intuizione +4; 10 + Indagare +7                                                                                                                                                                                                                     | **Not an SRD entry**: SRD 5.2.1 defines only Passive Perception. The baseline `character-numbers › Caratteristiche, tiri salvezza e abilità` requires the sheet to show them, so the popover's source line reads «Regola del tavolo · calcolata come la Percezione passiva», never an SRD citation |
| AC                             | **14** (with Armatura Magica); 11 without                                                                                                                                                                                                                                                                                                                          | Armatura Magica: 13 + DES +1 = 14. Senza armatura: 10 + DES +1 = 11. Only one base-AC calculation applies; the higher is used                                                                                                                            | SRD 5.2.1 · Incantesimi · Armatura Magica; · Glossario · Classe Armatura                                                                                                                                                                                                                           |
| Initiative                     | **+4**                                                                                                                                                                                                                                                                                                                                                             | DES +1 + competenza +3 (Allerta)                                                                                                                                                                                                                         | SRD 5.2.1 · Talenti · Allerta; · Glossario · Iniziativa                                                                                                                                                                                                                                            |
| Speed                          | 9 m                                                                                                                                                                                                                                                                                                                                                                | Umano                                                                                                                                                                                                                                                    | SRD 5.2.1 · Origini · Umano                                                                                                                                                                                                                                                                        |
| HP max                         | **37**                                                                                                                                                                                                                                                                                                                                                             | 1° livello: 6 + COS 3 = 9; livelli 2–5: 4 × (4 fixed + COS 3) = 28; total 37                                                                                                                                                                             | SRD 5.2.1 · Classi · Mago (Punti ferita); · Creazione del personaggio                                                                                                                                                                                                                              |
| Hit Dice                       | 5d6                                                                                                                                                                                                                                                                                                                                                                | one per level                                                                                                                                                                                                                                            | SRD 5.2.1 · Glossario · Dadi Vita                                                                                                                                                                                                                                                                  |
| Spellcasting                   | **CD 15**, **attacco +7**                                                                                                                                                                                                                                                                                                                                          | CD: 8 + INT +4 + comp. +3. Attack: INT +4 + comp. +3                                                                                                                                                                                                     | SRD 5.2.1 · Classi · Mago · Incantesimi                                                                                                                                                                                                                                                            |
| Slots                          | 1° 4, 2° 3, 3° 2                                                                                                                                                                                                                                                                                                                                                   | Mago 5 table                                                                                                                                                                                                                                             | idem                                                                                                                                                                                                                                                                                               |
| Cantrips (4 + 2)               | Dardo di Fuoco, Raggio di Gelo, Prestidigitazione, Illusione Minore; + Luce, Mano Magica (Iniziato alla Magia)                                                                                                                                                                                                                                                     | Mago 5: 4 cantrips                                                                                                                                                                                                                                       | idem                                                                                                                                                                                                                                                                                               |
| Prepared (9)                   | Dardo Incantato, Scudo, Mani Brucianti, Vita Falsata (1°); Passo Velato, Invisibilità, Frantumare (2°); Palla di Fuoco, Controincantesimo (3°). Plus Armatura Magica always prepared (feat); prepared lists are what the prototype shows, the spellbook is one tap further                                                                                         | Mago 5: **9** prepared (2024 table, fixed)                                                                                                                                                                                                               | idem                                                                                                                                                                                                                                                                                               |
| Spellbook (17)                 | 14 learned: Dardo Incantato, Scudo, Mani Brucianti, Vita Falsata, Individuazione del Magico, Identificare, Sonno, Nube di Nebbia (1°); Passo Velato, Invisibilità, Ragnatela, Immagine Speculare, Raggio Rovente (2°); Controincantesimo (3°). 3 free from Invocatore Sapiente: Frantumare, Onda Tonante (3° livello), Palla di Fuoco (on reaching 3° slots at 5°) | 6 at 1° + 2 per level = 14; + 2 + 1 Evocation spells free                                                                                                                                                                                                | SRD 5.2.1 · Classi · Mago; · Invocatore · Invocatore Sapiente; Adepto dei Rituali                                                                                                                                                                                                                  |
| Dardo di Fuoco                 | **+7**, 2d10 fuoco, 36 m                                                                                                                                                                                                                                                                                                                                           | INT +4 + comp. +3; 2 dice at character level 5. Trucchetto Potente: on a miss, half damage                                                                                                                                                               | SRD 5.2.1 · Incantesimi · Dardo di Fuoco; · Invocatore                                                                                                                                                                                                                                             |
| Pugnale                        | **+4**, 1d4+1 perforanti; lancio 6/18 m                                                                                                                                                                                                                                                                                                                            | Accurata (finesse): DES +1 (better than FOR −1) + comp. +3 (armi semplici)                                                                                                                                                                               | SRD 5.2.1 · Equipaggiamento · Armi                                                                                                                                                                                                                                                                 |
| Bastone Ferrato                | +2, 1d6−1 contundenti (1d8−1 a due mani); also arcane focus                                                                                                                                                                                                                                                                                                        | FOR −1 + comp. +3                                                                                                                                                                                                                                        | idem                                                                                                                                                                                                                                                                                               |
| Recupero arcano                | 1/1 per riposo lungo; slots totalling **3 levels**, none above 5°                                                                                                                                                                                                                                                                                                  | half of Mago level 5, rounded up = 3                                                                                                                                                                                                                     | SRD 5.2.1 · Classi · Mago · Recupero arcano                                                                                                                                                                                                                                                        |
| Carrying                       | **10 kg su 60 kg**                                                                                                                                                                                                                                                                                                                                                 | Bastone Ferrato 4 lb, 2 Pugnali 2 lb, Libro degli Incantesimi 3 lb, Tunica 4 lb, Zaino 5 lb, Borsa dei Componenti 2 lb = 20 lb = 10 kg; capacity FOR 8 × 15 lb = 120 lb = 60 kg (Italian convention used by the repo, `src/lib/utils.ts`: 1 lb = 0,5 kg) | SRD 5.2.1 · Glossario · Capacità di carico                                                                                                                                                                                                                                                         |

**Discrepancy found:** the Italian prose `src/i18n/it/srd/class-features.json › wizard-spellcasting`
says prepared spells = «modificatore di Intelligenza + livello da mago» (2014 rule). The data table
in `src/data/classes/wizard.ts` (2024, 9 at level 5) is right. The prototype uses 9.

### 2.2 Target: Ogre (SRD 5.2.1 · Mostri · Ogre)

Grande gigante, GS 2. **CA 11**, **PF 68** (8d10+24), velocità 12 m. FOR 19, DES 8 (**TS Des −1**),
COS 16, INT 5, SAG 7, CAR 7. Randello pesante: **+6**, portata 1,5 m, 13 (2d8+4) contundenti.
Giavellotto: +6, 11 (2d6+4) perforanti.

### 2.3 Running ledger (one recording, numbers must chain)

Session start S0, outside combat: earlier fight left Mirel at 24/37; this morning he cast Armatura
Magica (free, feat), then Vita Falsata (slot 1°, rolled 2d4 = 5 → 9 temp HP) and Invisibilità on
Brenna (slot 2°, concentration).

| Point                                    | PF                    | Temp                             | Slots 1°/2°/3°      | Turn (A / AB / R)        | Concentration                                           | Other                                                                            |
| ---------------------------------------- | --------------------- | -------------------------------- | ------------------- | ------------------------ | ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| S0 (moments a, b)                        | 24/37                 | 9                                | 3/4 · 2/3 · 2/2     | — (no combat)            | Invisibilità                                            | Hit Dice 5/5; Recupero arcano 1/1; Ispirazione Eroica ✓; Iniziato alla Magia 0/1 |
| after c (Palla di Fuoco)                 | 24/37                 | 9                                | 3/4 · 2/3 · **1/2** | **spent** / free / free  | Invisibilità                                            | Init 17; Ogre 39/68 (DM)                                                         |
| after e (Passo Velato «comunque»)        | 24/37                 | 9                                | 3/4 · **1/3** · 1/2 | spent / **spent** / free | Invisibilità                                            | diary: exception                                                                 |
| after d (ogre hits 18)                   | **15/37 Sanguinante** | **0**                            | 3/4 · 1/3 · 1/2     | spent / spent / free     | **lost**                                                | conc. save 7 failed                                                              |
| after g (undo the hit)                   | 24/37                 | 9                                | 3/4 · 1/3 · 1/2     | spent / spent / free     | Invisibilità (back)                                     | save row struck through                                                          |
| DM closes the encounter (the Ogre flees) | 24/37                 | 9                                | same                | —                        | Invisibilità                                            | Ogre 39/68, gone                                                                 |
| after M6b (recap copied)                 | 24/37                 | 9                                | same                | —                        | Invisibilità                                            | recap copied                                                                     |
| after f (short rest)                     | **37/37**             | 9 (temp HP stay until long rest) | 3/4 · 1/3 · **2/2** | —                        | Invisibilità **ends** (1 h duration elapsed) **[note]** | Hit Dice 3/5; Recupero arcano 0/1                                                |
| after M8 (manual CA)                     | 37/37                 | 9                                | 3/4 · 1/3 · 2/2     | —                        | —                                                       | **CA 15, scritto a mano** (calculated 14)                                        |
| M9 (level-up glimpse)                    | 37 → **44** max       | 9                                | 3° becomes 3 slots  | —                        | —                                                       | Plasmare Incantesimi; CA stays 15 by hand                                        |

---

## 3. Key moments (video order, ~100 s)

Phone portrait throughout; one desktop shot in (b) for the keyboard path. Italian strings are the
exact on-screen text. Values in «» that open a popover show the E1 content.

### M1 · Prima occhiata (a) — 10 s

Caption: **«Tutto l'essenziale in una schermata: PF, CA, slot e concentrazione.»**

1. Open «I miei personaggi» → tap card «Mirel Vesk · Mago 5».
2. Sheet opens on Principale. Header shows «PF 24/37 · +9 temp.», «CA 14», «Iniziativa +4», «9 m»,
   «Slot 1° 3/4 · 2° 2/3 · 3° 2/2», chip «◎ Invisibilità», chip «✦ Ispirazione Eroica».
   (`scopo-e-esperienza findable-values › Incantesimi usati e slot a colpo d'occhio`: 0 actions.)
3. Slow scroll: abilities with saves, skills, passives. No helper text anywhere.
4. Tap «Lanciati» at the end of the slots strip in the header → list «Lanciati dall'ultimo riposo
   lungo»: «Armatura Magica (gratis, Iniziato alla Magia) · Vita Falsata (1°) · Invisibilità (2°)» —
   **1 action** from the starting sheet, the same from every tab (`scopo-e-esperienza
findable-values › Incantesimi usati e slot a colpo d'occhio`). Close.
5. Tap «CA 14» → E1: «14 = Armatura Magica 13 + Destrezza +1» · «Vale un solo calcolo della CA
   base: senza armatura sarebbe 11» · «SRD 5.2.1 · Incantesimi · Armatura Magica» · «Quando si usa:
   chi ti attacca deve ottenere almeno 14 per colpirti.» Close.

### M2 · «Che Percezione passiva hai?» (b) — 10 s

Caption: **«Il DM chiede la Percezione passiva: è lì, e un tocco spiega perché.»**

1. Overlay text (DM's voice): «Che Percezione passiva hai?»
2. On Principale, passives row is visible: «Percezione passiva 14» → read: **0 actions**.
3. Tap it → E1 (1 action): «Percezione passiva 14 = 10 + Percezione +4» · expand «Percezione +4 =
   Saggezza +1, competenza +3 (Pluriabilità, Umano)» · «SRD 5.2.1 · Glossario delle regole ·
   Percezione passiva: 10 + il modificatore della prova; +5 con vantaggio, −5 con svantaggio» ·
   «Quando si usa: il DM la usa per sapere se noti qualcosa senza farti tirare.»
4. Cut to desktop, keyboard only: press «/», type «perc» → results «Percezione +4 — Principale»,
   «Percezione passiva 14 — Principale» (1 action); Enter (2 actions) → lands on the value, highlighted, focus on it; Enter again
   (3rd action) → E1 opens with focus inside; Esc → focus back on «Percezione passiva 14».
   On desktop the passives are also visible in the left column at 0 actions.
   (`scopo-e-esperienza findable-values › Il DM chiede la Percezione`, `› Lo stesso limite con la tastiera`,
   `› Cercare un valore del personaggio`; `scopo-e-esperienza accessibility › Il focus nei dettagli aperti sul posto`.)

### M3 · Il mio turno: Palla di Fuoco (c) — 14 s

Caption: **«Il tuo turno: l'app dice cosa tirare e tiene il conto di slot e Azione.»**

1. DM: «Tirate l'iniziativa.» Tap «Iniziativa +4» → «Tira 1d20+4» with empty d20 field; type 13 →
   «Iniziativa 17». Shared strip appears: «Mirel 17 · Ogre 12 · Brenna 9». Combat bar: «Round 1 ·
   Azione · Azione bonus · Reazione · 9 m · Fine turno». (`sessione-prossima-campagna dice-entry › Iniziativa scritta dal
giocatore`; `capacita-del-prodotto shared-combat`.) Consiglio line: «Consiglio: Palla di Fuoco se i nemici sono
   vicini tra loro» **[vision only, spec silent]**.
2. Tab Incantesimi → tap «Palla di Fuoco» → E2: «3° livello · Azione · 45 m · sfera di 6 m ·
   TS Destrezza CD 15 · 8d6 fuoco, metà se riesce» · «SRD 5.2.1 · Incantesimi · Palla di Fuoco».
3. Tap «Lancia». Only 3° slots exist at or above 3°, so no level question
   (`sessione-prossima-campagna spellcasting › Lanciare e scegliere il livello`). Toast E3: «Slot di 3° usato · Azione
   spesa · Annulla». Header slot 3° → 1/2; combat bar «Azione» greys.
4. Card: «I bersagli tirano TS Destrezza, CD 15. Tu tira 8d6 fuoco.» Optional field «Danni»: type 29.
   Tap «CD 15» → E1: «15 = 8 + Intelligenza +4 + competenza +3» · «SRD 5.2.1 · Classi · Mago ·
   Incantesimi» · «Quando si usa: quando un tuo incantesimo richiede un tiro salvezza, il bersaglio deve ottenere almeno 15 per riuscirlo.»
5. DM side (shown as the strip updating): Ogre save «7 − 1 = 6: fallito» → «Ogre 39/68».
   **[proposal, spec silent]**: `actions-and-turn › Attacco con bersagli` was removed and moved to
   `shared-combat`, which does not yet say who enters a monster's save and damage. The prototype
   assumes: the player enters his damage total (optional), the DM enters the Ogre's save and applies
   damage to the Ogre; the player's sheet never writes the Ogre's PF.
6. Diary row: «Palla di Fuoco (3°) · TS Destrezza CD 15 · 29 fuoco».

### M4 · Un secondo slot nello stesso turno (e) — 10 s

Caption: **«Le regole avvisano, non bloccano: il tavolo decide con «Lancia comunque».»**

1. Player wants to get away: tap «Passo Velato» (2°, Azione bonus) → «Lancia».
2. P11 warning: «In un turno puoi spendere un solo slot per lanciare un incantesimo. Hai già usato
   uno slot per Palla di Fuoco.» · «SRD 5.2.1 · Incantesimi · Lanciare incantesimi» · buttons
   «Lancia comunque» / «Non lanciare» (equal weight).
3. DM: «Va bene, per stavolta.» Tap «Lancia comunque».
4. Two ways to pay → «Con quale slot? 2° (2 rimasti) · 3° (1 rimasto)» → tap 2°.
5. Toast: «Slot di 2° usato · Azione bonus spesa · Annulla». Diary row tagged «Eccezione alla
   regola». Tap «Fine turno». (`sessione-prossima-campagna spellcasting › Uno slot per turno in combattimento`, scenarios
   «Secondo incantesimo nel turno», «Lancio forzato»; `sessione-prossima-campagna session-log › Cosa finisce nel diario`.)

### M5 · Colpito: PF temporanei e concentrazione (d) — 15 s

Caption: **«Colpito: i PF temporanei assorbono, la concentrazione chiede il suo tiro.»**

1. DM: «L'ogre ti colpisce: totale 20, 18 contundenti.» Tap «Danni/Cure» → P9 → «Colpito da
   un attacco» → total field: 20 (the d20 face is not asked; it was not a natural 20).
2. Reaction proposal (Reaction and a 1° slot are free): «Scudo · Reazione · slot di 1° · CA 14 → 19. Totale 20 contro CA 19: il colpo resta a segno.» Buttons «Usa Scudo» / «Continua».
   (`sessione-prossima-campagna hit-points › Reazioni a un colpo`, `› Colpo annullato da una reazione`; the comparison
   line is a derivation of that requirement **[proposal]**.) Tap «Continua».
3. Damage field (Danno pre-selected): 18, type «contundenti», Enter.
4. Result line: «18 danni: 9 dai PF temporanei, 9 dai PF · 15/37 · Sanguinante». Header updates.
   Tap result → E1: «PF temporanei 9 (Vita Falsata) assorbono per primi» · «SRD 5.2.1 · Glossario ·
   Punti ferita temporanei». (`sessione-prossima-campagna hit-points › Danni e PF temporanei`, `› PF sempre visibili`.)
5. P10 request: «Concentrazione su Invisibilità · TS Costituzione CD 10 · Tira 1d20+3». Tap «CD 10» →
   E1: «Il più alto tra 10 e metà dei danni (18 ÷ 2 = 9)» · «SRD 5.2.1 · Glossario · Concentrazione».
6. Type 4 → «7: fallito». Reroll offered: «Ispirazione Eroica: ritira il d20» / «Non usare».
   Tap «Non usare». (baseline `conditions-and-concentration › Tiro salvezza su concentrazione`:
   «propone i ritiri disponibili».)
7. Toast: «Concentrazione persa: Invisibilità». Chip disappears; Brenna's strip chip loses
   «Invisibile».

### M6 · Annullare (g) — 10 s

Caption: **«Errore del DM? Annulla: la scheda torna come se il colpo non fosse mai successo.»**

1. DM: «Scusa, ho letto il dado sbagliato: il totale era 12. Ti ha mancato.» (Ogre +6: d20 14 → 20 was the misread; d20 6 → 12 misses CA 14.)
2. Tap 📜 → Diario, current session. Row «Colpito: totale 20 · 18 contundenti» (what was entered in
   M5; the attacker is unnamed because the player typed only numbers).
3. Tap the row → «Annulla». Encounter still open → allowed (`capacita-del-prodotto overrides-and-undo › Finestra
d'annullamento`).
4. Banner «Cosa è cambiato»: «PF 15 → 24 · PF temporanei 0 → 9 · Concentrazione su Invisibilità di
   nuovo attiva · TS Costituzione (7, fallito) annullato». Row struck through, «Ripristina» shown;
   the save row struck through too. (`capacita-del-prodotto overrides-and-undo › Richieste nate dall'azione
annullata`, `› Ciò che cambia rigiocando`; `sessione-prossima-campagna session-log › Annullare dal diario`.)
5. Header back to «24/37 · +9», «◎ Invisibilità», no «Sanguinante».
   Bridge line (DM's voice): «L'ogre scappa nel bosco. Fine dello scontro.» The DM closes the
   encounter (strip disappears) with the Ogre at 39/68.

### M6b · Il resoconto si scrive da solo — 5 s

Caption: **«La sessione si scrive da sola: un tocco su «Copia» e la cronaca è pronta.»**

1. Still in 📜 Diario, tap «Resoconto».
2. The recap of the encounter just closed, in order: «Scontro con l'Ogre · Round 1: Mirel lancia
   Palla di Fuoco (3°), l'Ogre fallisce il TS Destrezza e prende 29 danni da fuoco. Mirel lancia
   Passo Velato (eccezione alla regola: secondo slot nel turno). L'Ogre fugge.» The undone hit does
   not appear **[proposal, spec silent: struck-through rows left out of the recap]**.
3. Tap «Copia» → toast «Resoconto copiato». (`capacita-del-prodotto session-recap › Resoconto della
sessione da copiare`; vision «La sessione si scrive da sola».)

Undo comes **before** the rest on purpose: after the encounter closes, undoing an in-combat row
gives «Lo scontro è chiuso: usa Correggi» (`capacita-del-prodotto overrides-and-undo`).

### M7 · Riposo breve (f) — 14 s

Caption: **«Riposo breve: un Dado Vita alla volta, e gli slot tornano con Recupero arcano.»**

1. ☰ → «Riposo» → «Riposo breve». Sheet: «Dadi Vita 5/5 (d6) · PF 24/37».
2. «Tira 1d6+3» → type 4 → «+7 PF · 31/37». Button «Un altro Dado Vita».
3. «Tira 1d6+3» → type 6 → «+6 PF (fino al massimo) · 37/37». Tap «+6» → E1: «6 + Costituzione 3 =
   9, fermato al massimo 37» · «SRD 5.2.1 · Glossario · Riposo breve».
   (`sessione-prossima-campagna rests › Riposo breve`, scenario «Due Dadi Vita».)
4. Offered: «Recupero arcano: recupera slot per al massimo 3 livelli in tutto (metà del livello da
   mago, per eccesso)». Quick choice on top: «1 slot di 3°». Below, a picker of the **missing
   slots only** (1° ×1, 2° ×2, 3° ×1), each tappable, with the counter «0/3 livelli» that rises as
   slots are picked; fewer than 3 levels is allowed. Every slot stays selectable: picking past 3
   levels (counter e.g. «4/3 livelli») shows the warning «Recupero arcano recupera al massimo 3
   livelli di slot (metà del livello da mago, per eccesso)» with «Recupera comunque» / «Togli
   l'ultimo»; «Recupera comunque» logs the recovery in the diary as «Eccezione alla regola»
   (`capacita-del-prodotto overrides-and-undo › Eccezioni del tavolo`).
   Buttons «Recupera» and «Salta» (the use stays available). Tap the quick choice «1 slot di 3°» →
   counter «3/3 livelli» → «Recupera».
   (`sessione-prossima-campagna class-resources › Recupero arcano`; `sessione-prossima-campagna rests › Ricarica delle risorse nel riposo`.)
5. Summary: «Riposo breve: +13 PF, 2 Dadi Vita spesi (3/5), slot di 3° recuperato.» Line:
   «Invisibilità finita: durata 1 ora.» **[note: the spell's 1-hour duration elapses during the
   1-hour rest; specs fix durations by effect (`sessione-prossima-campagna conditions-and-concentration › Durate legate
   al turno di un altro`, baseline durations); cut this line if it distracts]**. Temp HP 9 stay.

### M8 · Il tavolo ha l'ultima parola: valore scritto a mano — 8 s

Caption: **«Il DM decide: la CA si corregge a mano, e la correzione resta in vista.»**

1. DM: «Il tuo amuleto di famiglia ti protegge: da oggi hai +1 alla CA.»
2. Tap «CA 14» → E1 → «Correggi a mano» → field with 14 → type 15 → reason field: «Amuleto di
   famiglia, regola del DM» → «Salva».
3. Close the popover. The header now reads «CA 15» with a visible «scritto a mano» mark (pen
   icon plus the words, so it does not rely on the icon alone); the mark stays after the detail
   closes and everywhere CA appears (e.g. the Scudo proposal would now say «CA 15 → 20»).
4. Reopen «CA 15» → E1: «Scritto a mano da Mirel il 18/12 · Amuleto di famiglia, regola del DM ·
   Valore calcolato: 14 (Armatura Magica 13 + Destrezza +1)» · «Torna al calcolato».
   (`capacita-del-prodotto overrides-and-undo › Ogni valore si corregge a mano`, scenario «Regola
   della casa sulla CA»; `capacita-del-prodotto rule-explanations › Tre tipi di fonte`, scenario
   «Correzione a mano»; `sessione-prossima-campagna character-numbers › Valori scritti a mano`.)

### M9 · Sali di livello (h) — 4 s

Caption: **«Si sale di livello scegliendo solo ciò che serve.»**

1. ☰ → «Sali al 6° livello» → «Punti ferita: +7 fissi (4 + Costituzione 3) oppure tira 1d6+3» →
   tap «+7 fissi» → «PF massimi 44».
2. «Novità: Plasmare Incantesimi · slot di 3°: 3 · Preparati: 10». The book-spell choices are
   skipped in the video. (`capacita-del-prodotto level-up › Salire di livello`.)

Timing: M1 10 + M2 10 + M3 14 + M4 10 + M5 15 + M6 10 + M6b 5 + M7 14 + M8 8 + M9 4 = **100 s**.
To make room, M3 drops the «CD 15» popover to a 1-second flash and M5 shows the temporary-PF
explanation only as the result line. Cut M9 first if the video runs long.

**Appendix — first steps (not in the video; for the Figma flow, `scopo-e-esperienza first-steps`):** invite link →
«Entra» → optional help with «Salta» → create (class, species, background) → sheet in the campaign →
DM asks «Che Percezione hai?» → tap «Percezione +4» → «+4 = Saggezza +1, competenza +3». Also the
no-invite path, the skipped-help path and exit-and-resume (`scopo-e-esperienza first-steps`, 4 paths).

---

## 4. The 20 values of the findability test

Task `scopo-e-esperienza 2.1` (`research/newcomer-criteria.md`) is **not written yet**, so this is a proposal.
Start state for all: sheet just opened, top of Principale, nothing open, S0 of the ledger, out of
combat (except #19). Threshold: found within 10 s by a first-campaign player
(`scopo-e-esperienza findable-values › Ogni valore si trova in pochi secondi`). Actions = read / explain.
Keyboard path always also works through «/» + name (1) + Enter (2).

| #   | Sheet part        | Value (S0)                                 | Phone: where, actions to read / +explain   | Keyboard-only (desktop)                 |
| --- | ----------------- | ------------------------------------------ | ------------------------------------------ | --------------------------------------- |
| 1   | Caratteristiche   | Forza 8 (−1)                               | Principale, abilities grid · 0 / +1        | left column · Tab to it, Enter · 0 / +1 |
| 2   | Caratteristiche   | Intelligenza +4 (18)                       | idem · 0 / +1                              | idem                                    |
| 3   | Tiri salvezza     | TS Costituzione +3                         | Principale, next to COS · 0 / +1           | left column · 0 / +1                    |
| 4   | Tiri salvezza     | TS Saggezza +4                             | idem · 0 / +1                              | idem                                    |
| 5   | Abilità           | Percezione +4                              | Principale, skills (scroll) · 0 / +1       | left column · 0 / +1                    |
| 6   | Abilità           | Arcano +10 (Maestria)                      | idem · 0 / +1                              | idem                                    |
| 7   | Valori passivi    | Percezione passiva 14                      | Principale, passives · 0 / +1              | idem                                    |
| 8   | PF                | Dadi Vita 5/5 (d6)                         | Principale, under PF block · 0 / +1        | left column · 0 / +1                    |
| 9   | CA                | 14                                         | header · 0 / +1                            | header · 0 / +1                         |
| 10  | Iniziativa        | +4                                         | header · 0 / +1                            | header · 0 / +1                         |
| 11  | Velocità          | 9 m                                        | header · 0 / +1                            | header · 0 / +1                         |
| 12  | PF                | 24/37, +9 temporanei                       | header · 0 / +1                            | header · 0 / +1                         |
| 13  | Slot              | 2° livello: 2 su 3                         | header · 0 / +1                            | header · 0 / +1                         |
| 14  | CD incantesimi    | 15                                         | Incantesimi header · 1 / +1                | centre tab or search · ≤ 2 / +1         |
| 15  | Bonus incantesimi | Attacco +7                                 | idem · 1 / +1                              | idem                                    |
| 16  | Attacchi          | Pugnale +4, 1d4+1 perforanti               | Azioni · 1 / +1                            | centre tab · 1 / +1                     |
| 17  | Attacchi          | Dardo di Fuoco +7, 2d10 fuoco              | Azioni (or Incantesimi) · 1 / +1           | idem                                    |
| 18  | Privilegi         | Recupero arcano: 1/1, cosa fa              | Privilegi · 1 / +1 (short text in place)   | centre tab · 1 / +1                     |
| 19  | Condizioni        | Prono (set by the tester before the trial) | header chip · 0 / +1 short text in place   | header chip · 0 / +1                    |
| 20  | Equipaggiamento   | Peso trasportato 10 kg su 60 kg            | Inventario · 1 / +1 (or search «peso» · 2) | centre tab · 1 / +1                     |

Every part required by task 2.1 has at least one value: caratteristiche, tiri salvezza, abilità,
valori passivi, CA, iniziativa, velocità, PF, slot, CD e bonus degli incantesimi, attacchi,
privilegi, condizioni, equipaggiamento.

**The five table questions → scenarios that cover them**

| Question                                                    | Covered by                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| «Che Percezione hai?»                                       | `scopo-e-esperienza findable-values › Il valore che il DM chiede…` scenario «Il DM chiede la Percezione»; `› Lo stesso limite con la tastiera`; `scopo-e-esperienza first-steps` scenario «Primo accesso con un invito»; `capacita-del-prodotto rule-explanations` scenario «Quando si usa la Percezione» |
| «Fai un tiro salvezza su Costituzione»                      | `scopo-e-esperienza findable-values` scenario «Il DM chiede un tiro salvezza» (sample #3)                                                                                                                                                                                                                 |
| «Quanti slot ti restano?»                                   | `scopo-e-esperienza findable-values › Incantesimi usati e slot a colpo d'occhio` scenario «Quali incantesimi ho già usato» (sample #13)                                                                                                                                                                   |
| «Da dove viene il +5 della spada?» (here: «+4 del pugnale») | `scopo-e-esperienza findable-values` scenario «Da dove vengono i modificatori di questo attacco» (≤ 3 actions; sample #16)                                                                                                                                                                                |
| «Cosa fa Prono?»                                            | `scopo-e-esperienza findable-values › Cosa fa questa cosa, sul posto` scenario «Cosa fa una condizione»; `capacita-del-prodotto catalogue-browser` scenario «Cercare una condizione» (sample #19)                                                                                                         |

---

## 5. Open points for the owner or coordinator

1. **Who writes the monster's save and damage** in a shared encounter (M3 step 5): specs are silent
   since «Attacco con bersagli» moved to `shared-combat`. Prototype assumes the DM does.
2. **PF tap = explanation, so damage entry needs its own control** («Danni/Cure»). Specs require
   both; the split is a design choice.
3. **Bottom tab set** (5 tabs, diary in the top bar) is not in any spec; it decides the action counts
   for #14–#18 and #20.
4. **Source-line wording**: the vision's core-rulebook citation vs SRD 5.2.1 citations in the public
   build.
5. **«Consiglio» line** exists only in the vision; no capability scenario yet.
6. **Data fix**: Italian Wizard spellcasting prose uses the 2014 prepared-spells rule (see section 2.1 above).
