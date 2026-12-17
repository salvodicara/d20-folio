# d20 Folio rules knowledge base: read-only audit (2026-12-17, coord-docs @ 7cde253cf)

## Verdict

The knowledge base is large, typed, bilingual and mostly correct. The numbers spot-checked against SRD 5.2.1 are right
in about 90% of cases. But it is not yet "data a small generic engine applies". Mechanics are spread over 161 bespoke
Grant kinds, 72 flat spell fields, `mechanics.tracker/actions/rider` blocks and code-side tables (conditions). Each of
these needs its own reader in roughly 50k LOC of engine code. Literal ID branches are rare (about 37). The coupling is
structural: one new mechanic means one new schema kind plus one new reader. A restart should keep the catalogue
content, the i18n and the conformance corpus, and replace the 4–5 overlapping mechanic dialects with one small effect
grammar.

## 1. Inventory

Counts come from the composed modules (`node --import scripts/alias-loader.mjs`). Totals are SRD + private pack.
| Kind | Where (public) | SRD | Pack |
|---|---|---|---|
| Classes | `src/data/classes/*.ts` (`SrdClassTable`, level rows with `classSpecific` columns) | 12 | 1 |
| Subclasses | inside class tables (`subclasses[]`, feature ids only) | 12 | 65 |
| Class/subclass features | `src/data/classes/*.ts` `*_FEATURES` | 219 | 343 |
| Spells | `src/data/spells/level*.ts` | 339 | 120 |
| Feats (incl. fighting styles, boons) | `src/data/feats.ts` | 21 | 191 |
| Species | `src/data/races.ts` (traits inline) | 9 | 16 |
| Backgrounds | `backgrounds.ts` + `background-equipment.ts` | 4 | 67 |
| Magic items | `src/data/magic-items/part-*.ts` | 258 | 142 |
| Monsters | `src/data/monsters/*.ts` (`MonsterStatBlock`) | 330 | 173 (lazy `@pack/monsters`) |
| Beasts (wild shape/familiar) | `src/data/beasts/beasts.ts` (`BeastStatBlock`) | 84 | 1 |
| Weapons / armor / gear | `weapons.ts` / `armor.ts` / `gear.ts` | 38 / 13 / 112 | — |
| Invocations, metamagic | `invocations.ts`, `metamagic.ts` | 28, 10 | pack patches via `packGrantExtensions` |
| Maneuvers | `maneuvers.ts` (shell) | 0 | 20 |
| Conditions | `conditions.ts`: `{id}` only, 15 | 15 | — |
| Other reference data | `activity-checks.ts` (29), `cover.ts`, `travel-pace.ts`, `combat-variants.ts`, `conjured-items.ts`, languages/proficiencies (i18n only) | | |

- **Format.** Every kind is a hand-written TS object literal, typed by interfaces in `src/data/types.ts` (3,931 lines). The pack has the same shape (`content-pack/data`, about 30k LOC). It is merged by `mergePack` (an id collision throws). In production it ships as JSON (`pack-wire.ts`) and is cast `as PackCore` with no validation on load (`src/platform/pack-source.ts:106`).
- **Translation.** Data stores ids. Text lives in `src/i18n/{en,it}/srd/<kind>.json` (20 catalogues, about 1.6–1.7 MB per language), in lazy `srd-prose`, and in `content-pack/i18n/{en,it}`. EN/IT key parity is exact for every kind, SRD and pack (checked). There are no IT literals in data, and only 3 inline `LocaleText` literals remain in `src/lib`.
  18 SRD-renamed entries get print names back from the pack `srdOverlay`.

## 2. Model quality

- **One schema per kind?** Compile-time only. TS interfaces cover each kind, for example `SrdSpellData`, which runs to
  399 lines and is mostly optional fields. Runtime exact schemas exist only for `Grant` (`src/lib/grant-schema.ts`,
  161 variants, 3,098 lines) and `CatalogueEffect`. `tests/unit/grant-conformer.test.ts` conforms the whole composed SRD + pack corpus. No runtime schema checks spells, monsters, classes or items as entities.
- **How behaviour is expressed: data, but in a very wide bespoke vocabulary.**
  - **161 Grant kinds.** 51 are used by exactly one catalogue entry, 21 by two, and 3 by none (corpus walk). Examples: `round1-damage-double`, `copy-to-2nd-target`, `slowed-fall`, `pact-weapon-rider`, `familiar-enhancement`.
  - **Spells.** 72 distinct top-level fields, 26 of them used by 2 spells or fewer (`stabilizes`, `damageDieIfHurt`, `failedD20Becomes`, `suppressesMagic`, `healingPool`…).
  - **"Scales with slot level" alone has at least 8 shapes:** `damageDicePerUpcast`, `healDicePerUpcast`, `instancesPerUpcast`, `targeting.maxTargetsPerUpcast`, `tempHpRoll.bonusPerUpcast`, `secondaryDamage.dicePerUpcast`, `bonusByCastLevel`, `duration.byCastLevel`, plus `cast.level` scalar tables (Aid).
- **ID-keyed branches are few.** About 37 comparisons in 19 files once vocabulary collisions (`heal`, `shield`, `light`…) are removed.
  - Examples: `characterHoldsFeat("alert")` in `aggregate-character.ts:778` and `FightTab.tsx:727` (the Alert feat has no grants at all), and `spellIndex.has("wish")` in `smart-tracker.ts:3064`.
  - Others: polymorph (6), Divine Intervention, Quickened/Subtle Spell, Signature Spells, Improved Cunning Strike, and a pack origin feat at `level-up.ts:310`.
  - 299 hyphenated entity-id literals sit in `src/lib`, but 179 of them are in dev fixtures (`dev-scenarios.ts`, `mock.ts`).
  - The real coupling is kind-specific code. About 1.7k LOC of per-feature modules: polymorph 327, magical-discoveries
    170, invocation-pick 158, wild-shape-forms 145, arcane-recovery, familiar, fighting-style, signature-spells-pick, wish-state… Then 82 exported `resolveX` functions in `smart-tracker.ts` (10,595 lines), several of them named per feature (`resolveCunningStrikeOptions`, `resolvePactWeapon*`, `isMonkMeleeWeapon`, `resolveBeastFormAttacks`).
- **Ad-hoc mechanisms doing the same job (ADR-0010 itself counts 4 live rules layers):**
  1. `grants[]` read by `evaluateGrants` into the wide `AggregatedGrants` (`grants.ts`, 4,002 lines; the function alone is 37 KB).
  2. `lib/rules` `compileGrant`/`foldRules`, the generic passive grammar. It covers 111 of 161 kinds; 50 are still uncompiled (20 activity, 12 choice, 7 resource, 6 rule, 5 status), listed in `grant-compiler-coverage.guard`.
  3. `mechanics: {tracker, actions, rider}` on features, read by `smart-tracker.ts`. Trackers have their own formula language (`tracker-formula.ts`) next to `scalar.ts` and `integer-expression.ts`.
  4. Activities (`lib/activities/from-*.ts`), translated at runtime from the flat spell, monster and item fields plus `effects` (`catalogue-effects.ts`).
  5. The `mechanics-*` kernel (program, compiler, operation, world, execution: about 25.7k LOC with types). ADR-0003 and ADR-0010 slate it for removal, but it is still reachable via `encounter-world-store.ts` and `features/character/rest-world-boundary.ts`.
  6. Code-side rule tables: condition effects live in `condition-effects.ts` (452 lines); `conditions.ts` holds only ids.
  7. `while-active` + `activeKey`, `combat-effects.ts`, `potion-states.ts`, the summon/companion lifecycle and `combat-variants.ts`: several "a thing is on for a while" models.

## 3. Single source of truth: facts stored twice

- **Sneak Attack dice, 3 copies.** The class table `classSpecific.sneakAttackDice`, the grant `dice-table` rows, and the `mechanics.tracker.levels[].die` rows (`rogue-sneak-attack`). Rage uses: the table `rages` column and the tracker `levels` duplicate each other.
- **Beasts are stored twice.** All 85 `BEASTS` ids also exist in `MONSTERS` with a different schema (wolf: `hp: 11`, `attacks[]` versus `hp: {average, formula}`, `actions[]`). A guard test keeps them in step.
- **English labels in data, parsed at load.**
  - Background `skillProficiencies: ["Insight","Religion"]` → `skillNameToId` builds `grants`.
  - `toolProficiency: "Calligrapher's Supplies"` and `asiOptions: "+2/+1 or +1/+1/+1"` are free text.
  - Class `skillChoices` use display names ("Sleight of Hand").
  - Weapon `properties: ["Versatile (1d10)"]` and `mastery: "Sap"`.
  - Invocation `prerequisite: "Level 2+ Warlock, …"` is free text, so it cannot be checked by machine.
- **Magic items `properties: ["+1 AC","+1 saves"]` repeat their own `grants`** (147 items carry `properties`). `price: "3500 GP"` is a string, and the price has no SRD 5.2.1 basis.
- **Facts that live only in translated prose:** spell range ("150 feet"/"45 metri" in EN and IT separately; there is no range field), area shape and size (`area: true`), and the IT `gist` summaries that restate dice. A drift check on
  99 SRD dice formulas found 0 mismatches, so the copies agree today, but nothing enforces it.
- **Redundant spell fields.** `instantaneous: true` repeats `duration.kind`. `castingTime` mixes tokens with prose (11 values, including "reaction, which you take when you see a creature within 60 feet…").
- **SRD/pack leak.** 73 SRD spells list the pack class id in `classes`. The pack patches SRD entries through `packGrantExtensions` (2 entries) and `srdOverlay` (names and prose).

## 4. Correctness and edition

- **No edition field.** `source: SrdSource` is the book (SRD plus 7 private book tags). 2014 content is hand-converted to 2024 readings, with comments ("the 2014 version, replaced by…"). Stored characters may hold old EN/IT labels, resolved by the name index. Nothing marks an entry as 2014-rules, and there is no switch for legacy behaviour.
- **Spot check against SRD 5.2.1 (SRD entries only).** Correct: Fireball, Cure Wounds, Magic Missile, Shield, Hold Person, Sleep, Counterspell, Aid, Inflict Wounds, Moonbeam, Disintegrate, Meteor Swarm, Barbarian Rage (uses, rest recovery, resistances), Sneak Attack progression, Wizard/Warlock/Sorcerer/Paladin/Monk L5–L10 rows, plate and chain armor, longsword/greatsword masteries, Dwarf traits, Ring/Cloak of Protection, Flame Tongue, Adult Red Dragon, Goblin Warrior, Agonizing Blast, metamagic costs.
- **Errors confirmed in the translated Activity (`translateSpell`), not only in raw data:**
  - **Heal.** 70 HP flat. It lacks "+10 per slot level above 6" and it does not end Poisoned (`conditionRemoval` holds only blinded and deafened). The EN text says both.
  - **Regenerate.** Heals `4d8`; the SRD says 4d8 + 15.
  - **Spiritual Weapon, Flame Blade, the arcane sword spell.** Damage lacks "+ spellcasting ability modifier" (`damageAddsCastMod` is set on only 2 spells in the whole corpus).
- **Text-only or missing mechanics.**
  - 90 of 339 SRD spells carry no mechanical field at all.
  - 54 of 219 SRD class features have neither `grants` nor `mechanics`.
  - 20 SRD spells have upcast text but no upcast data. Some are narrative (Dominate, Animate Dead); some are real (Heal, Fog Cloud radius).
  - Halfling Nimbleness and Naturally Stealthy have no data. All 15 conditions exist only in code.
  - Alert is code-keyed. The Ability Score Improvement feat has no grants.

## 5. Tests and validation

- **Conformance.** The corpus is `docs/architecture/2026-11-edge-cases/corpus.md`, with 304 cases. 273 are in `tests/unit/conformance/*.test.ts` and 31 in pack tests. The official count is **294/304 works, 10 pending** (run today with `scripts/conformance-count.ts`); "286" is stale. A guard requires exactly one test per case. These suites prove engine behaviour on edge cases (stacking, concentration, forms, death…). They do **not** check catalogue values against the SRD.
- **What checks the data.**
  - The Grant conformer over the full corpus.
  - About 1,640 unit test files, many of them guards: i18n parity and leak checks, the partition guard, `class-table-feature-consistency`, `beast-monster-projection`, `spell-data-integrity`, `correctness-2024-traits`, `catalogue-scalar-dialects`.
  - Golden sheets: only 2 public fixtures with `*.expected.json` (`packages/folio-core/fixtures`), 6 real-team pack fixtures, and the `scripts/derived-digest.ts` before/after harness.
- **Gap.** No test compares numbers with SRD text, which is why the errors above survive. My regex drift check found them in seconds, and it could become a guard.

## 6. Engine and performance

- **Size.** `src/lib` has 527 non-test files and 149k LOC. That includes Firestore, PDF and dev code; all `src` without i18n is 261k. The folio-core build closure is 267 modules. Biggest files: `smart-tracker.ts` 10,595, `mechanics-world.ts` 5,714, `grants.ts` 4,002, `mechanics-operation.ts` 3,336, `compute.ts` 3,319, `grant-schema.ts` 3,098, `mechanics-program.ts` 2,745, `mechanics-compiler.ts` 2,646, `resources.ts` 2,089. Data: about 48k LOC public and 30k pack.
- **Bundle.** The folio-core `dist/index.js` is 1.92 MB unminified (445 KB gzip), plus a lazy monsters chunk of 391 KB. The largest single declaration is `PUBLIC_EN` (683 KB, 36%): the whole English catalogue is inlined into a rules library. Next come the Grant schema (79 KB), magic items (3 × 31 KB) and spells.
  - App: the eager closure is about 660–756 KB gzip against its ceiling. `bundle-budget.guard` names "make SRD resolution lazy" as the lever.
- **Time (Node, a shared busy Mac, so numbers are noisy).**
  - Module init is about 0.5 s.
  - `deriveCharacter` takes about 1 ms when warm (200 iterations), and 2–20 ms over short runs.
  - `resolveActions` takes 3–56 ms per call on the 6 team characters.
  - There is no pathological hotspot. The cost is breadth: every view re-walks all grants and fields through bespoke readers. Browser timing was not measured.

## Top 10 problems, ranked by how much they block a clean data-driven engine

1. Too many mechanic dialects at once (Grant to AggregatedGrants, Rule fold, `mechanics.*`, flat-field Activities, catalogue effects, the kernel). There is no single compiled IR.
2. 161 Grant kinds, 72 of them used by ≤2 entries. The vocabulary grows by one kind per feature instead of composing a few primitives (modify target, roll, apply status, spend resource, choose).
3. Flat bespoke spell fields (72) and at least 8 upcast shapes instead of one scaling expression.
4. No runtime entity schemas. Only Grant is validated; the runtime pack is cast, not checked.
5. Facts duplicated across table columns, grants and trackers (Sneak Attack, Rage), and beasts stored twice.
6. English labels as data (skills, tools, weapon properties, masteries, prerequisites, item properties), parsed at load.
7. Text-only facts with no data (range, area shape, many upcasts, conditions, 90 SRD spells, 54 SRD features).
8. No edition or legacy marker, so a 2014 pick cannot be modelled or flagged.
9. No data-versus-SRD verification, so value bugs survive (Heal, Regenerate, the cast-mod damage spells).
10. Engine code concentrated in god files (`smart-tracker`, `grants`, `compute`), plus kernel code meant to be deleted. The English catalogue is inlined in folio-core.

## Genuinely valuable, keep

- Catalogue content: about 1,500 SRD and 1,140 pack records (sum of the inventory table), with numbers that are largely right. This includes rich monster stat blocks with structured actions, multiattack and spellcasting.
- Clean i18n: ids in data, EN/IT parity everywhere, and a lazy prose split.
- The SRD/pack seam (`@pack`, `mergePack`, partition guards, the runtime pack) and its licensing discipline.
- The Grant exact-schema machinery (`exact-schema.ts`) and the full-corpus conformer. Reuse them as the validator for every entity.
- The `lib/rules` fold grammar (stacking buckets, `when` facts, ability terms) and the Activity shape. Both are the right core for the five-piece model in ADR-0010.
- The scalar and dice expression model (`dice-table`, `binding`, `cast.level`), as the basis of one scaling language.
- The 304-case conformance corpus with its one-test-per-case guard, the golden fixtures, `derived-digest`, and the real team fixtures.
