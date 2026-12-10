# Requirements coverage (2026-12-10)

How far today's Folio meets [the requirements](2026-12-requirements.md): its 11 tasks, its three
levels and its design principles (cited as P1–P8). The sources are the
[play-moments check](2026-12-product-goal.md), done in a real browser on the sandbox, and the
open `lane:rules` issues and PRs. A count of the content text adds to them. **Classic** is the
live sheet; **new** is the `VITE_NEW_UI` build; **engine** means the logic exists, tested, with
no screen yet.

## 1. Tasks × levels

Levels: **player alone**, with a DM on paper; **table helper**, where a member runs the fight in
the app; **DM in the app**. A cell gives the status, where it works, and the open issue.

| #   | Task                       | Player alone                                                                                                                                                                              | Table helper                                                     | DM in the app                                                                                                                                             |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Say "my number"            | partial · both · Disadvantage from conditions not on checks/saves (#1630, PR #1668)                                                                                                       | same as alone                                                    | same; the DM sees no "ask for a save" list                                                                                                                |
| 2   | Attack                     | works · both. The «what to say» line is engine only (#1646, PR #1665)                                                                                                                     | works · both (target, tray)                                      | partial · new: a player's hit lands on the monster (#1643, merged). One-tap Apply for older lines #1645. No monster attacks on the new fight screen #1629 |
| 3   | Track HP                   | works · both: types, temporary HP, resistances, 0 HP, death saves                                                                                                                         | works · the other device updates                                 | partial · a struck line does not give HP back (#1631, PR #1648)                                                                                           |
| 4   | What can I do this turn    | partial · both: the four pips; new: blocked rows marked. Playbook engine only (#1644, PR #1664)                                                                                           | same; the turn follows initiative                                | same                                                                                                                                                      |
| 5   | Cast a spell               | works · new: slot picker, DC/attack, upcast, concentration. Classic not checked                                                                                                           | partial · multi-target tray works; save results typed per target | partial · damage on monsters from a save spell is not applied (#1628, #1645)                                                                              |
| 6   | Resources and rests        | works · new: tap-to-spend, short and long rest. Rare cases: #1615 (branch done, held by the UI freeze)                                                                                    | same                                                             | same                                                                                                                                                      |
| 7   | Look up in place           | partial · new: number panes open the breakdown (AC names the armor: #1634, PR #1669); ⌘K finds rules, conditions and catalogue. Gaps in §3                                                | same                                                             | partial · monster detail has no stat block on the new screen (#1629)                                                                                      |
| 8   | Conditions on me           | partial · classic works; new: concentration time left missing (#1633, PR #1652)                                                                                                           | works · Frightened reads its source's sight from the fight       | works                                                                                                                                                     |
| 9   | Initiative and turn        | partial · new: a solo fight counts rounds and shows the turn; the initiative bonus is in the number pane (code read, not driven)                                                          | works · new: «roll for the missing», next/back, rounds           | works · new; classic covered by a spec                                                                                                                    |
| 10  | "What do I roll for this?" | partial · the Search, Study and Influence actions offer their skills and add the bonus (code read, not driven). No free-text finder ("climb", "lie"), and no spells or features suggested | same                                                             | same                                                                                                                                                      |
| 11  | Between sessions           | works · new: level up, inventory, coins, attunement, notes. Gaps: custom-item effects #1637, companions #1621/#1625, custom-spell edit #1610 (PR #1620)                                   | n/a                                                              | n/a                                                                                                                                                       |

Creation (not a numbered task): the full builder works in the new UI. «Ready in a minute» exists
only as a per-class quickbuild (one choice, the class), not as archetypes.

## 2. Automation (P3)

**Derived today, with no input:**

- every modifier: abilities, skills, saves, proficiency, initiative;
- AC from armor, shield and features; save DC and attack bonus per action; slots from the class
  and multiclass tables;
- resistances, immunities and vulnerabilities applied to typed damage;
- conditions' effects on attacks and the turn (blocked slots, speed 0); Frightened from its
  source's sight in a fight;
- the turn budget and its reset; concentration started by the cast, its save DC on damage, and
  its end at 0 HP or a new spell;
- self-buffs from a cast (Mage Armor AC 11 → 14), undone with the cast;
- rest restorations, Exhaustion down on a long rest, carry weight, attunement effects;
- turn order and rounds; the session log and its report; a player's hit on a monster applied on
  the DM's screen.

**Still asked, but derivable:**

- Hit or Miss after an attack. With the DM in the app, the monster's AC is known: the typed d20
  decides it.
- Saved or failed per target in a save spell. With the DM in the app, the monster's save bonus is
  known: the DM types only the d20.
- The damage a monster deals to a hero. With monster attack buttons (#1629), the hero's damage
  pane fills itself.
- Every creation choice for a newcomer. The quickbuild presets could cover archetypes too.
- The playbook's facts (#1644): what the sheet already knows (wounded ally, enemy in reach) needs
  no tap. Only the situational facts stay one tap.

**Never derivable (the true minimum):**

- die results: d20s, damage dice, Hit Dice, a rolled level-up HP;
- with a DM on paper, the damage and effects the DM announces;
- choices of taste: name, class, species, spells, targets;
- the fiction: cover, light, who is in sight without a fight in the app, movement on a map;
- loot and coins found; the DM's rulings and overrides (P6).

## 3. Content on request (P7)

"Full" means a non-empty description in both EN and IT. Counts come from the catalogues.

| Kind                              | Public SRD: entries · full                              | Private pack: entries · full           | Lore / intro                   |
| --------------------------------- | ------------------------------------------------------- | -------------------------------------- | ------------------------------ |
| Spells                            | 339 · 339 (5 end mid-sentence)                          | 120 · 120                              | n/a                            |
| Class features                    | 219 · 219                                               | 343 · 343                              | n/a                            |
| Feats                             | 21 · 21                                                 | 191 · 191                              | n/a                            |
| Magic items                       | 258 · 258 (16 end mid-sentence or are flattened tables) | 142 · 142 (~10 the same)               | none                           |
| Equipment (weapons, armor, gear)  | 165 · 163 (59 under 80 chars)                           | —                                      | none                           |
| Weapon properties                 | 14 · 0 (name only)                                      | —                                      | n/a                            |
| Weapon masteries                  | 8 · 8                                                   | —                                      | n/a                            |
| Conditions                        | 15 · 15                                                 | —                                      | n/a                            |
| Rules (cover, pace…)              | 58 short summaries, no full text                        | —                                      | n/a                            |
| Backgrounds                       | 4 · 4                                                   | 67 · 67                                | the description is the lore    |
| Species                           | 9 · 0 (traits: 52 of 84 with text)                      | 16 · 0 (traits: 80 of 99)              | none                           |
| Classes / subclasses              | 12 / 12 · names only                                    | — / 65 · names only                    | none                           |
| Monsters                          | 330 · stat blocks complete (1,326 lines)                | 173 · stat blocks complete (836 lines) | none: there is no field for it |
| Invocations, metamagic, maneuvers | 28 · 28, 10 · 10                                        | 20 maneuvers · 20                      | n/a                            |

IT always matches EN: no untranslated or truncated Italian text. No kind has a lore field. P7's
«then the lore» needs a schema slot first. A full SRD rules glossary is missing: only the cover,
travel-pace and situational rules are written.

## 4. Gaps by player impact

Sizes are estimated from PRs already landed. **S**: one small PR, like #1634 or #1652. **M**: a
PR of several commits, like #1643 or #1630. **L**: several PRs, like the engine re-foundation
work.

| Rank | Gap                                                                                                                      | Requirement     | Size                               | State                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------ | --------------- | ---------------------------------- | ------------------------------ |
| 1    | Playbook on the sheet: 2–3 moves with reasons on tap, facts derived                                                      | task 4, P2      | M (UI; engine done)                | PR #1664 (engine)              |
| 2    | Disadvantage from conditions on checks and saves                                                                         | task 1          | S                                  | PR #1668                       |
| 3    | «What do I roll for this?»: free-text activity → check, with the spells and features that help                           | task 10         | M                                  | needs an issue                 |
| 4    | «Tell the DM» on the sheet, plus active effects and the concentration reminder                                           | tasks 2, 5      | M                                  | PR #1665 (slice 1)             |
| 5    | Detail on request: lore field, monster lore, species/subclass intros, weapon properties, a rules glossary, broken tables | task 7, P7      | M (schema and renderer) + L (text) | planned with the coordinator   |
| 6    | Monster stat block and attack buttons on the new fight screen                                                            | tasks 2, 7 (DM) | L                                  | #1629                          |
| 7    | Hit/Miss and saves derived when the DM is in the app                                                                     | P3              | M                                  | needs an issue                 |
| 8    | Corrections give HP and conditions back                                                                                  | task 3          | S (left to land)                   | PR #1648, slice 2 waiting      |
| 9    | One-tap Apply for a hit the DM's screen did not apply                                                                    | task 2          | S                                  | #1645                          |
| 10   | The DM declares for a member with no app                                                                                 | task 2 (DM)     | L                                  | #1632                          |
| 11   | Concentration time left; AC names the armor                                                                              | tasks 7, 8      | S each                             | PRs #1652, #1669               |
| 12   | Initiative order shown to a player alone (others typed by hand)                                                          | task 9          | S                                  | needs an issue; low value      |
| 13   | «Ready in a minute» archetypes over the quickbuild                                                                       | creation        | M                                  | needs an issue                 |
| 14   | Companions and summons; custom-item effects; rare resources                                                              | task 11, task 6 | L / M / S                          | #1621 (PR #1625), #1637, #1615 |
| 15   | Optional digital roll, off by default                                                                                    | Dice            | S                                  | needs an issue                 |
