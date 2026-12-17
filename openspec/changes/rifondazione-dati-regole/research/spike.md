# Spike: hard cases in the Foundry dnd5e shape (2026-12-17)

Read-only spike. The cases are in [`spike-cases/`](spike-cases/), one YAML file each: `01-alert.yml` to
`11-scaling.yml`. Cases 10a and 10b encode two private-pack features, so they stay out of this public repository
(see [`spike-cases/README.md`](spike-cases/README.md)). [`spike-cases/kinds-map.yml`](spike-cases/kinds-map.yml)
holds the denominator for the verdict: 47 Grant kinds and 25 rare spell fields. Every file parses with `yaml@2.9.0`;
that is the only execution so far. The mapping is by hand and no engine has run these cases: the sufficiency claim
below stays unproven until the vocabulary contract runs on them (`../tasks.md`, group 5). Each case file opens with
three lines: what dnd5e ships, our classification, and what the engine needs.
Evidence comes from `foundryvtt/dnd5e` (default branch 6.2.x; the rules features below are already in
`release-6.1.2`), read with `gh api`: `packs/_source/{spells24,classes24,actors24}`, `module/filter.mjs`,
`module/documents/{active-effect,applied-rules}.mjs`, `module/data/activity/*`, `module/config.mjs` and
`attributes.mjs`. Rule facts come from those descriptions and from our `src/i18n/en/srd`.

## Main finding: dnd5e already has most of the predicate we planned to add

The survey says "Active Effects have no predicates". That is out of date.

- **State conditions.** Every effect and every change has `conditions`: a JSON filter `{k, v, o}` with
  AND/OR/NOT/NAND/NOR/XOR and 17 comparators. Shipped example: Fast Movement,
  `{"o":"NOT","v":{"k":"attributes.ac.equippedArmor.system.type.value","v":"heavy"}}`.
- **Roll-time rules.** Changes typed `dnd5e.advantage`, `dnd5e.bonus`, `dnd5e.modifier`, `dnd5e.minimum`,
  `dnd5e.maximum` or `dnd5e.damage.*` are collected when a roll is made and filtered against the roll data:
  `roll.ability`, `roll.attack.mode`, `roll.attack.type`, `roll.attack.classification`, `roll.damage.type`, and the
  item. Shipped example: Reckless Attack, `key: attack, type: dnd5e.advantage, conditions: {k: roll.ability, v: str}`.
- **What it cannot see:** the roll's final advantage state (advantage is an output of these same rules), anything
  about the target's surroundings, and events (no triggers).
- **Recommendation.** Drop the separate pf2e roll-option language. Use dnd5e's `{k, v, o}` filter everywhere, and add
  only a few context keys (`roll.advantage`, `target.*`) plus player-asserted toggles. That leaves one condition
  language, not two.

## Results

Labels: **native** (dnd5e shape as shipped), **pred** (predicate extension), **gen** (a new generic primitive from the
list below, with no code per feature), **ENGINE** (a new kind that needs engine code). Where dnd5e itself relies on a
hard-coded flag (Alert, Wild Shape), the case counts as a new kind in dnd5e by the task's rule. We note how our
encoding avoids that.

| #   | Case                                                                                      | dnd5e ships                                                                                                                                                                     | Ours                                                                                                                                                                                                                                         | Engine must support                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Alert                                                                                     | A hard-coded `initiativeAlert` flag. The edition comes from the world setting, not from the item. The swap is text only.                                                        | native (`init.bonus += @prof`) + gen (trigger, `swap`)                                                                                                                                                                                       | Derived phase. The swap needs an initiative order that the engine owns; otherwise it becomes a reminder.                                   |
| 2   | Wish                                                                                      | One utility: a 2d4-day roll and Str set to 3. Duplication, the per-cast necrotic damage, the faster recovery on resting days and the 33% loss are text only.                    | gen (`cast` from a filtered pool, triggers, `reroll`, `disable`, `replace`). Stress on every branch except duplication. Spell Immunity and Sudden Learning are automated; only Object Creation and Reshape Reality are narrative (DM rules). | Choice at use time. A trigger on each later cast until a long rest. A rolled duration that resting days shorten. A feat eligibility check. |
| 3   | Sneak Attack                                                                              | ScaleValue dice and 1 use per turn. The condition is text only.                                                                                                                 | **pred**: `finesse or ranged` is native; adds `roll.advantage` and `target.alliesWithin5`                                                                                                                                                    | A resolved-advantage stage before damage. A map, or a toggle the player sets. Turn recovery.                                               |
| 4   | Rage                                                                                      | Resistance, Str advantage and concentration 0. The bonus uses `mwak`, so Dex finesse attacks wrongly get it. Extend, end, "can't cast" and the heavy-armour gate are text only. | native (`damage` bonus with `roll.ability=str`; armour filter) + gen (`renewOn`/`endsOn`, key `spellcasting.blocked`)                                                                                                                        | A duration in rounds with renewal events, a 10-minute cap and end events. Two recovery rules.                                              |
| 5   | Heal                                                                                      | 70 + 10 per slot level above 6, native. Ending the conditions is text only.                                                                                                     | native + gen `removeStatuses`                                                                                                                                                                                                                | `@scaling`, status removal                                                                                                                 |
| 6   | Spiritual Weapon                                                                          | `summon` plus a stat block. Damage `(@summon.level-1)d8 + @summon.mod`.                                                                                                         | **native**                                                                                                                                                                                                                                   | Summon, a snapshot of the summoner's values, a lifetime tied to concentration                                                              |
| 7   | Aid                                                                                       | 8 copies of one effect, one per slot level                                                                                                                                      | **native**: one effect `5*(1+@scaling.increase)`, `replacement: origin`. dnd5e passes `scaling` to effects but its own data does not use it; to be tested on import.                                                                         | 3 targets, a snapshot at cast                                                                                                              |
| 8   | Wild Shape / Polymorph                                                                    | `transform` profiles as data. The keep/merge preset is hard-coded in `config.mjs`, and its formula names a subclass. Choosing forms is text only.                               | **ENGINE**, one generic `transform` routine. The preset moves into data.                                                                                                                                                                     | A stat-block pool (CR or fly filter, re-pick on a long rest). Keep/merge. Temp HP. A duration formula.                                     |
| 9   | Arcane Recovery                                                                           | Spends the use. Its own note: "manually adjust your available slots".                                                                                                           | gen `restore` within a budget                                                                                                                                                                                                                | Rest-phase trigger, a choice limited by a sum budget and a per-slot cap                                                                    |
| 10a | Pack feature A: makes temporary magic items from known plans, up to a level-scaled cap    | No equivalent                                                                                                                                                                   | **ENGINE** `create-item`                                                                                                                                                                                                                     | Runtime item grant, cap, lifetime tied to the plan and to the creator's death                                                              |
| 10b | Pack feature B: d20s rolled at a rest, later swapped into any visible creature's D20 Test | No equivalent                                                                                                                                                                   | **ENGINE**: value-pool resource + observer hook on others' rolls                                                                                                                                                                             | A "before roll" step that other creatures' features can join. 1 per turn.                                                                  |
| 11  | 10 upcast shapes                                                                          | Linear shapes native. Ray count and Hex durations text only. Magic Weapon tiers copied 3 times.                                                                                 | 8 native, 2 gen `step()`                                                                                                                                                                                                                     | A snapshot of `@scaling` or `@cast.level`                                                                                                  |

Case tally: 2 native (6, 7); 1 pred (3); 6 gen (1, 2, 4, 5, 9, and the tiers in 11); 3 ENGINE (8, 10a, 10b).
Several cases mix a native part with a gen part. The hard cases fail mostly for lack of triggers and choices, not for
lack of predicates.

## Wider basis for the verdict (`kinds-map.yml`)

Eleven hand-picked cases cannot support a percentage. So I also mapped, by hand, two sets from our own code. The
first is all 47 Grant kinds our rules compiler still leaves out (the audit said 50; the guard holds 47 today). The
second is all 25 spell fields used by 2 spells or fewer.

- **Grant kinds:** 30 native, 13 gen, 4 ENGINE: `damage-absorb-pool`, `damage-transfer`, `pact-weapon` and
  `replace-attack-with-cast`.
- **Rare spell fields:** 8 native, 11 gen, 3 pred, 3 ENGINE: `consumableItem`, `counter` (an observer hook) and
  `suppressesMagic`.
- **All 161 kinds:** the other 114 kinds already compile to passive rules, which are native changes plus
  conditions. That gives about 157 of 161 kinds, or 97%, as data. This is an unvalidated classification estimate until the executed cases report (design, task 5.4) publishes the denominator, the mapping and each outcome.
- **Limits:** this counts kinds, not catalogue entries. It is a hand mapping, not executed code. It does not cover
  the roughly 90 SRD spells and 54 SRD features that have no mechanics today.

## Verdict

**Yes, by kind count.** About 95% of the catalogue can be pure data over a small closed vocabulary. Most of it is
already dnd5e's shape. dnd5e lacks triggers and choices made at use time. Only a few context keys need to be added
to its filter. Plan to check the 95% against entries once the SRD is imported. The vocabulary has 18 primitives:

1. Activities: `attack`, `save`, `check`, `damage`, `heal` (including temp HP), `utility`, `cast` (fixed spell or
   chosen from a filter), `summon`, `transform`, `enchant`.
2. `change {key, type, value, phase}`. Native types are add, override, upgrade, downgrade, multiply and the
   `dnd5e.*` roll rules. Keys come from a closed list, extended with `spellcasting.blocked` and `actions.count`.
3. `conditions`: the dnd5e `{k, v, o}` filter, plus `roll.advantage`, `target.*` and player toggles.
4. Advancement: HitPoints, ItemGrant, ItemChoice, ScaleValue, Trait, ASI, Subclass.
5. `uses` and `consumption`, with recovery periods: turn, round, short rest, long rest, dawn, level-up.
6. `duration`: fixed, rounds, until an event, or a formula, with `renewOn`, `endsOn`, a max cap and concentration.
7. `trigger`: `on:` from a closed event list: applied, ended, turn start and end, attack hit or crit, damage
   taken or dealt, hp zero, spell cast, initiative rolled, rest finished, d20 test before.
8. `statuses`: apply or `removeStatuses`.
9. `choice`: pick N from a filtered pool, at advancement or at use, with a re-pick period.
10. `restore`: refill a resource within a sum budget, with a choice.
11. `formula`: dice arithmetic plus `step()`, over closed paths: `@prof`, `@mod`, `@abilities.X.mod`,
    `@classes.<id>.levels`, `@scale.<class>.<id>`, `@scaling`, `@cast.level`, `@item.*`, `@target.*`, `@summon.*`,
    `@choice.*`, `@trigger.*`, `@consumed.*`, `@slot.*`.
12. `snapshot`: dnd5e's `replacement: origin`.
13. Ops: `effect`, `roll`, `reroll`, `disable`, `swap`.
14. `narrative: true`, for GM-ruled effects (not a gap).

Items 1, 2, 4, 5 and 12 are native. Items 3, 7, 9, 10, 11 (`step`) and 13 are additions. ENGINE kinds stay outside
this list.

## Cases that need engine code, and why

- **`transform`** (Wild Shape, Polymorph): one generic stat-block merge, with keep/merge lists in data. It replaces
  about 470 lines of per-feature modules (polymorph, wild-shape-forms).
- **`create-item`** (pack feature A, `pact-weapon`, `consumableItem`): it creates inventory, enforces a cap and
  links item lifetimes to other documents and events.
- **Observer roll hooks and value pools** (pack feature B, `counter`, `failedD20Becomes`): the roll and cast
  pipeline must let other creatures' features act before the roll.
- **Damage pipeline ops** (absorb pool, damage transfer, antimagic, which in dnd5e is region code) and the
  **action-economy** swap (an attack replaced by a cantrip).
- **Encounter state** (Alert's swap, the target's surroundings for Sneak Attack): this needs an initiative order or a
  map. Without them, the feature becomes a reminder or a toggle the player sets.
