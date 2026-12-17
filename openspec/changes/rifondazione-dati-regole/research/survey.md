# Rules knowledge base: survey of prior art (2026-12-17)

Goal: clean rules data, a small generic engine that applies it exactly, and a UI that only views it.
Scope: D&D 2024 (SRD 5.2.1, CC-BY-4.0) plus a private non-SRD pack, tolerating 2014 content.
Evidence was read from the public repos with `gh api` on 2026-12-17. Samples live next to this file.

## 1. Comparison table

| Project                                   | Repo / licence (code vs data)                                                                                               | Activity, stars                                         | Model                                                                                                                                                                                                                                    | 2014 vs 2024                                                                                                                                                                                                                                                                                                          | Verdict                                                                                       |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Foundry dnd5e system                      | foundryvtt/dnd5e. Code MIT. Packs = SRD 5.1 + SRD 5.2 text, CC-BY-4.0 (README)                                              | release-6.1.2 on 2026-11-26, push 2026-12-16, 619 stars | Item + `activities` (attack, save, check, damage, heal, cast, summon, enchant, utility...) + `advancement` (HitPoints, ItemGrant, ItemChoice, ScaleValue, Trait, ASI, Subclass, Size) + Active Effects (`changes: key/type/value/phase`) | Per entity `system.source.rules: "2014"/"2024"` and `source.license`; separate packs (`spells` vs `spells24`, `classes24`, `feats24`); world setting `rulesVersion: modern/legacy`; code branches per item via `getRulesVersion(relativeTo: item)`                                                                    | Most mature, maintained, licence-clean, 2024-native mechanics schema. Base model.             |
| Foundry pf2e system                       | foundryvtt/pf2e. Code Apache-2.0. Content under Paizo licences/ORC/OGL                                                      | push 2026-12-16, 660 stars                              | `system.rules[]` of ~40 Rule Element kinds (FlatModifier, ActiveEffectLike, RollOption, GrantItem, ChoiceSet, AdjustDegreeOfSuccess...) gated by `predicate` (all/any/not/nor over roll-option strings)                                  | `system.publication.remaster: true`: the same pattern as a "legacy" flag                                                                                                                                                                                                                                              | Best design reference for conditional effects. Copy the idea, not the content.                |
| 5etools data + schema                     | 5etools-mirror-3/5etools-src (MIT on code), TheGiddyLimit/5etools-utils (schema, MIT)                                       | push 2026-12-05 / 2026-12-10, 572 / 49 stars            | Mostly rich text `entries`; mechanics only as tags (`damageInflict`, `savingThrow`, `areaTags`)                                                                                                                                          | One entity per printing: `source: PHB` vs `XPHB`, `reprintedAs: ["Fireball                                                                                                                                                                                                                                            | XPHB"]`, `srd`/`srd52`/`basicRules2024`flags, optional`edition: classic/one` behaviour hint   | Data is copied WotC book text with no licence: never ingest. Schema ideas only. |
| 5e-bits (5e-database + 5e-srd-api)        | 5e-bits/5e-srd-api, MIT. Data = SRD text. 5e-database is archived and merged into the API monorepo (`packages/5e-database`) | push 2026-12-15, 661 + 943 stars                        | REST/GraphQL documents; `/api/2014` and `/api/2024` trees; 2024 has 339 spells, classes, subclasses, feats, species, weapon masteries                                                                                                    | Separate trees per edition                                                                                                                                                                                                                                                                                            | Good SRD cross-check. Descriptive, not executable (damage as `damage_at_slot_level` strings). |
| Open5e                                    | open5e/open5e-api, "Modified MIT" that excludes SRD content and art                                                         | push 2026-12-13, 223 + 461 stars                        | Django fixtures; v2 has `wizards-of-the-coast/srd-2014` and `srd-2024` documents (Spell, ClassFeature, Creature...)                                                                                                                      | `document` key per entity (`srd-2024_fireball`)                                                                                                                                                                                                                                                                       | Second SRD cross-check; flatter and with errors (Fireball `target_count: 1`).                 |
| TiltTek rpg-data-srd-5.2                  | TiltTek/rpg-data-srd-5.2, no licence detected                                                                               | 0 stars, push 2026-12-09                                | Records checked against the SRD PDF, each with CC-BY credit                                                                                                                                                                              | 2024 only                                                                                                                                                                                                                                                                                                             | Too young to depend on.                                                                       |
| dndwright                                 | sligara7/dndwright, MIT, Python                                                                                             | 2 stars, push 2026-08                                   | Sheet as a computation DAG over SRD 5.2.1                                                                                                                                                                                                | 2024 only                                                                                                                                                                                                                                                                                                             | Interesting idea (DAG), not mature.                                                           |
| PCGen                                     | PCGen/pcgen, LGPL-2.1, Java                                                                                                 | 470 stars, push 2026-12-14                              | LST text DSL with BONUS/PREREQ tokens                                                                                                                                                                                                    | Per dataset                                                                                                                                                                                                                                                                                                           | Proves the DSL approach works for decades; too heavy and dated to adopt.                      |
| Aurora Builder, Fight Club 5, Pathbuilder | Closed source (general knowledge, not re-verified)                                                                          | n/a                                                     | Aurora: XML elements with `<grant>/<select>/<stat>` rules; FC5: XML compendium; Pathbuilder: closed                                                                                                                                      | Aurora: per-source elements                                                                                                                                                                                                                                                                                           | Confirms the "grant / select / stat" triad. Nothing to adopt.                                 |
| json-rules-engine                         | CacheControl/json-rules-engine, ISC                                                                                         | 3,154 stars, push 2026-02                               | Generic facts + all/any conditions -> events                                                                                                                                                                                             | n/a                                                                                                                                                                                                                                                                                                                   | Too generic. It has no stacking, phases or choices. pf2e predicates fit better.               |
| D&D Beyond                                | Proprietary; public behaviour only                                                                                          | n/a                                                     | n/a                                                                                                                                                                                                                                      | 2014 entries stay as separate entries with a "Legacy" badge. A per-character source toggle has categories 2024 Rules / 2014 Rules / Legacy / Partnered, all on by default for a new character. Existing characters keep what they chose. Tooltips follow 2024 rules. A 2026 editor's note relabels them "5.5e" / "5e" | The UX precedent: separate entities + badge + per-character filter.                           |

## 2. One feature encoded (Fireball, 2024)

Foundry dnd5e (`packs/_source/spells24/3rd-level/fireball.yml`, trimmed). This is executable data:

```yaml
system:
  source: { rules: '2024', license: CC-BY-4.0 }
  level: 3, school: evo, range: { value: '150', units: ft }
  target: { template: { type: sphere, size: '20', units: ft } }
  activities:
    dnd5eactivity000:
      type: save
      save: { ability: dex, dc: { calculation: spellcasting } }
      damage: { onSave: half, parts: [{ number: 8, denomination: 6, types: [fire],
                scaling: { mode: whole, number: 1 } }] }
```

Feat Alert (2024) is an Active Effect: `changes: [{ key: flags.dnd5e.initiativeAlert, type: add, value: true }]`.
Fighter (2024) is an advancement list: HitPoints, 7 ItemGrant, 7 ASI, 6 Trait, a Subclass at 3, and ScaleValue
`second-wind: {1: 2, 4: 3, 10: 4}`.

pf2e (`effect-rage.json`) shows a predicated rule:
`{key: ActiveEffectLike, mode: upgrade, path: flags.system.rageTempHP, value: "@actor.level + @actor.abilities.con.mod",
predicate: [{nor: ["self:type:familiar", ...]}]}` followed by `{key: TempHP}` and `{key: RollOption, option: rage}`.

5etools encodes the same spell as tags only (`damageInflict: [fire], savingThrow: [dexterity], areaTags: [S]`).
5e-bits encodes it as `damage_at_slot_level: {3: "8d6", ... 9: "14d6"}` and `dc: {dc_type: dex, dc_success: half}`.

## 3. Can we ADOPT a schema?

Yes, partly: **adopt the Foundry dnd5e document shape** (Item types + `activities` + `advancement` + effect `changes` +
`source {book, page, rules, license}`) as our data format. Import its SRD 5.2 packs as the seed of the public catalogue.

- It is the only schema that is mature (years, 6.x releases), maintained (weekly), 2024-native, executable
  (not text with tags), licence-compatible (MIT code, CC-BY-4.0 SRD data), and that already handles 2014 and 2024 together.
- Limits to plan for. (a) The schema is defined in JS classes on top of Foundry's proprietary core (`foundry.data.fields`),
  so we re-declare it in TypeScript/Zod rather than import the code. (b) Formulas reference Foundry actor paths
  (`@abilities.con.mod`, `@scale.fighter.second-wind`); we must support that path vocabulary or map it at import.
  (c) Active Effects have no predicates; Foundry users add conditionals through modules (midi-qol, DAE).
  Add a small **pf2e-style predicate** (`all/any/not` over roll-option strings) on effects and activities. That is
  the one deliberate extension. (d) Items also carry Foundry-only fields (`_stats`, `folder`, `ownership`, `img`); drop them.
- The private pack uses the same shape in `content-pack/`, with `source.license: "private"`, behind the existing `@pack` seam.
- Use 5e-bits 2024 and Open5e srd-2024 only as an automated cross-check of the imported SRD (counts, levels, dice).

## 4. Licence constraints

- SRD 5.2.1 and SRD 5.1: CC-BY-4.0. Ship the exact WotC attribution sentence. Keep `source.license` on every record.
- Foundry dnd5e code: MIT. Keep its copyright notice if we copy any code. Its art and icons have separate licences:
  do not copy `img` assets. Foundry core is proprietary: do not copy or depend on it.
- pf2e: Apache-2.0 code. Copying the predicate _idea_ needs nothing. Copying code needs the NOTICE. Paizo content: never.
- 5etools: the MIT covers code only. Its data reproduces non-SRD book text with no rights. Never ingest it, not even
  into the private pack. Write the private pack from the owner's own books.
- 5e-bits: MIT plus SRD content. Open5e: its custom licence excludes SRD content, so the CC-BY terms of the SRD apply.
- 2014 non-SRD content (an old subclass) is private-pack material, like any non-SRD 2024 content.

## 5. Edition tolerance: recommendation

Every mature system makes the same choice: **separate entities per edition, tagged, and linked**.
Foundry keeps separate packs and `source.rules`. 5etools uses `PHB` vs `XPHB` with `reprintedAs`. D&D Beyond keeps
separate entries with a Legacy badge. pf2e uses `publication.remaster`. None of them uses one entity with variants.

- Each entity carries `source: {book, page, rules: "2014"|"2024", license}` and an optional `reprintedAs`/`replaces` link.
  IDs include the edition (`spell.fireball.2024`, `subclass.fighter.some-legacy-subclass.2014`).
- A character references exact IDs, so a 2014 subclass stays pinned forever. The engine applies each entity's own data.
  Edition-specific engine behaviour reads the _entity's_ `rules`, not a global switch. This is Foundry's
  `getRulesVersion(relativeTo: item)`.
- Where 2014 and 2024 differ in structure, add small adapters, as Foundry and 5etools do. Examples: a 2014 subclass's
  feature levels on a 2024 class get a visible "different edition" note (5etools `edition` hint). 2014 species ASIs
  are ignored under 2024 rules (Plutonium behaviour).
- In the UI, pickers default to 2024 and filter by edition. Legacy entries show a "Legacy" badge (D&D Beyond pattern).
  Duplicate names are resolved by the badge, never by merging.

## 6. Engine technology: recommendation

**Stay in TypeScript. The data model and caching dominate; Rust/WASM is not justified.**

- Measured here (Node, on this Mac): a full recompute with 2,000 predicated effects over 300 stats takes
  **0.25 ms**. That is about 1.5% of a 16 ms frame. A real 2024 character has a few hundred effects at most.
- Foundry recomputes the whole actor (`prepareData`) on every change, and its tables still run fine. pf2e evaluates
  thousands of rule elements per actor in plain JS.
- The literature shows WASM gains are workload-specific. A peer-reviewed study (NSF PAR 10312863, likely Yan et al., "Understanding the Performance of
  WebAssembly Applications"; title not re-verified) found WASM slower than JS on more than half of their programs at larger inputs, and
  using more memory. JS-to-WASM boundary costs grow with many small, chatty calls, which is exactly a rules engine
  answering UI queries.
- The real speed risks are model problems: recomputing per component, duplicate derivations, unmemoised selectors,
  and re-render storms. Fixes: one pure `derive(character, catalogue) -> sheet` with explicit phases
  (base -> advancement -> effects by phase/priority -> derived -> activities), memoised per character version.
  Add an index of the catalogue by ID. Lazy-load the private pack. Profile before optimising.
- Rust/WASM only makes sense later, for heavy batch work (simulating thousands of fights), and only after profiling.

Sources: github.com/foundryvtt/dnd5e (README, packs/\_source, module/data/shared/source-field.mjs, module/settings.mjs);
github.com/foundryvtt/pf2e (src/module/rules/rule-element, packs); github.com/5etools-mirror-3/5etools-src;
github.com/TheGiddyLimit/5etools-utils (schema/site/util-edition.json); github.com/5e-bits/5e-srd-api
(packages/5e-database/src/2024); github.com/open5e/open5e-api (data/v2/wizards-of-the-coast, LICENSE.md);
D&D Beyond support "Enabling Content Categories for your Character Sheet" and forum/EN World reports on the Legacy badge;
par.nsf.gov/servlets/purl/10312863 (WASM vs JS study); local benchmark `bench.mjs` next to this file.
