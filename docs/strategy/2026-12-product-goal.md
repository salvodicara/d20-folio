# Product goal: the play moments Folio must automate (2026-12)

The owner's goal (2026-12-10): Folio automates everything that can be automated during a D&D 2024
session, without becoming a virtual tabletop. Maps, tokens and video stay with Owlbear. Dice stay
real: the player types the roll, Folio does the rest (product brief, decision 3).

This document lists the moments of an evening at the table, in the order they happen, and marks
each one as checked in a real browser. It comes from the
[product brief](2026-10-16-product-brief.md), [VISION](../VISION.md) and the D&D 2024 rules. The
[reset plan](2026-12-10-reset-plan.md) asked for it (decision 5).

## Marks

- **works**: Folio does the maths and the bookkeeping in about one tap.
- **poor**: possible, but only by hand, or through a blocking multi-screen flow.
- **missing**: no control for it.
- **spec**: not driven by hand here; a classic release-rehearsal spec (`tests/e2e-rehearsal/classic-*`) covers it: initiative, rest, level-up and the session report.
- **—**: not checked in this pass.

Two more columns, added at the coordinator's request:

- **Level** (reset plan decisions 7 and 8; the player comes first, the DM is a bonus). **1**: it
  works for a player alone, with a DM on paper. **2**: it needs a table helper, a member who runs the
  fight in the app. **3**: it needs the DM in the app.
- **Newcomer**: what someone who has never played makes of the new UI. **clear**: they can do it
  without help. **confusing**: they can do it, but the screen does not say what the rule means or
  what to do next. **impossible**: they cannot find their way without a player who knows. **—**:
  a DM-only moment. This column is a judgement from the screens seen in this pass and from the
  research below; no newcomer was put in front of the app. Row 22 was not driven by hand, so its
  mark comes from the path a newcomer would have to find.

Classic is the sheet live players use today. The new UI is the `VITE_NEW_UI` build, which replaces
classic when it is complete. Each UI gets its own mark.

## How it was checked

- The local sandbox: Firebase emulators seeded by `scripts/dev-seed-sandbox.ts`, one DM and two
  players with made-up fixture heroes, never live data. An SRD wizard made through the new
  creation screen covers creation, self-buffs, attunement and homebrew.
- One `VITE_NEW_UI=1` dev server; `?ui=classic` shows the classic UI on the same build.
- Driven with `playwright-cli`, as the DM and as a player signed in with their own account.
- Screenshots are local evidence, not committed: the fixture heroes carry private-pack content and
  the repository is public. They live in the main checkout's git-ignored
  `evidence.local/product-goal-2026-12/`; the file name is given per row.

## What the table spends its time on (research, 2026-12)

A web research pass (actual-play timing studies, newcomer guides and forums, and the companions'
own documentation) gave these findings. The notes stay local, under `evidence.local/`.

- **Combat takes about a quarter of the evening but most of the dice.** Attack and damage rolls
  are the most frequent moment, then HP changes, checks, spells and saves. A spellcaster's turn is
  the slowest turn type.
- **Bookkeeping slows the table more than the rules do**: HP on many monsters, concentration
  forgotten about half the time, and conditions whose saves and end times nobody tracks.
- **Newcomers stumble on three things**: the turn budget (action, bonus action, reaction,
  movement), spell slots (known, prepared and slots), and an ability score versus its modifier.
  Advantage and initiative are easy for them.
- **Only Foundry with the midi-qol module automates the whole chain**, from the attack through
  damage, resistances and the concentration save. D&D Beyond rolls from the sheet and syncs
  condition icons, but a condition does not change a roll there.
- **No companion tells a player what they can do on their turn.** This is the opening for the
  per-character playbook (#1644).

## The moments

Ordered by how often they happen at the table, most frequent first.

| #   | Moment                                                                                                         | Classic | New UI | Level | Newcomer   | What was seen                                                                                                                                                                                               | Screenshot                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------- | ------- | ------ | ----- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | **Weapon attack.** Tap the weapon: bonus and damage shown, the Action spent, hit and damage logged             | works   | works  | 1     | clear      | Outside a fight: one tap, then Hit/Miss/Critical and the damage, logged «hit, 4 damage». In a fight the classic asks «On whom?» and opens the tray. Damage on a monster is only logged, see #1628           | `01-new-attack-hit.png`, `01-classic-attack-target.png`                           |
| 2   | **Take damage and heal.** Player or DM types the number; temporary HP, resistances and the other device update | works   | works  | 1     | clear      | Damage pane with types, temporary HP, defenses; the DM's Party tab showed the new HP and Poisoned at once                                                                                                   | `02-new-damage-dialog.png`, `14-new-dm-campaign.png`                              |
| 3   | **Ability check, saving throw, skill.** Every modifier shown, with advantage and disadvantage from conditions  | poor    | poor   | 1     | confusing  | Poisoned: the classic attack cards say «Disadv.», the new ones do not; neither UI shows Disadvantage on ability checks (#1630)                                                                              | `03-new-skill-poisoned.png`, `03-classic-poisoned-skills.png`                     |
| 4   | **Every number explains itself.** AC, attack, save DC, HP and skills open into their sources                   | —       | poor   | 1     | confusing  | AC and skills open into their sources, but AC reads «Armor +11», not the armor's name (#1634)                                                                                                               | `04-new-ac-breakdown.png`                                                         |
| 5   | **Cast a spell with a slot.** Slot spent, save DC and attack shown, upcasting offered                          | —       | works  | 1     | confusing  | «Which slot?» with Lv 1 / Lv 2, the slot spent, DC 13 on every row                                                                                                                                          | `09-new-cast-conc.png`, `09-new-after-cast.png`                                   |
| 6   | **Spell with a save on several targets.** «Su chi?» skippable; the tray applies full, half or none per target  | poor    | poor   | 1     | confusing  | «On whom? (up to 4)» with «Cast without choosing»; the tray has one total, ×0…×2 and «Saved» per row; but the monsters' HP never drop (#1628)                                                               | `06-new-shatter-1.png`, `06-new-shatter-tray.png`, `06-new-dm-after-apply2.png`   |
| 7   | **Turn economy.** Action, bonus action, reaction and movement per turn, reset on the creature's next turn      | works   | works  | 1     | confusing  | Both show the four pips; a cast struck the Action. Movement by hand is #1612 (PR #1622)                                                                                                                     | `00-classic-bard-sheet.png`, `21-new-inventory.png`                               |
| 8   | **Reactions.** Shield, Opportunity Attack and similar: spend the reaction, apply the effect                    | —       | works  | 1     | confusing  | «React: Opportunity Attack» and a class reaction listed under Reaction; not exercised further                                                                                                               | `00-new-bard-sheet.png`                                                           |
| 9   | **Concentration.** Starts on the cast, damage prompts the Constitution save DC, a new one ends the old         | works   | works  | 1     | clear      | Cast → «Concentration · <spell>» chip; 6 damage → «Maintain … CON save DC 10»; 0 HP ends it                                                                                                                 | `09-new-conc-prompt.png`, `00-classic-bard-sheet.png`                             |
| 10  | **Conditions and timed effects.** One tap on, a counter in rounds or minutes, off by themselves                | works   | poor   | 1     | clear      | Poisoned on in one tap; «Effects» lists Mage Armor with «480 minutes». The concentration chip shows no time left, rechecked inside a fight at round 3; the classic shows «10» (#1633)                       | `10-new-poisoned.png`, `10-new-solo-concentration.png`, `10-new-effects-pane.png` |
| 11  | **Self-buffs on cast.** Shield +5 AC, Hunter's Mark and similar on from the cast, off on undo                  | —       | works  | 1     | clear      | Mage Armor on «Me»: AC 11 → 14 at once, in «Effects», and Undo gives the slot back (an SRD wizard made for this check)                                                                                      | `11-new-mage-armor-1.png`                                                         |
| 12  | **Resources and charges.** Class resources, Heroic Inspiration and item charges spent by their action          | —       | works  | 1     | clear      | Every resource is a tap-to-spend row; a slot spent by the cast; Heroic Inspiration on the header. Rare cases: #1615                                                                                         | `00-new-bard-sheet.png`                                                           |
| 13  | **Dropping to 0 HP.** Death saves tracked, stabilised and healed back up                                       | —       | works  | 1     | clear      | 30 damage → 0/24, Unconscious, death-save pips and the turn strip struck                                                                                                                                    | `13-new-zero-hp.png`                                                              |
| 14  | **Initiative and rounds.** The DM opens a fight with initiative, or a manual «new round»                       | spec    | works  | 2     | clear      | «Roll for the missing», Next/Back turn, rounds counted, the turn shown on every sheet                                                                                                                       | `14-new-dm-roll-missing.png`, `14-new-dm-round2.png`                              |
| 15  | **The DM runs monsters.** From the catalogue or improvised; attacks, damage and HP shown as the DM chooses     | works   | poor   | 3     | —          | Catalogue search, CR filter, count and difficulty; hide, exact HP, ally, remove. No stat block or attack buttons on the new screen; the classic has «Scimitar +4» (#1629)                                   | `15-new-dm-add-monsters.png`, `15-new-dm-hit-dialog.png`                          |
| 16  | **The DM declares for a member with no app.** Their actions still land in the log                              | poor    | poor   | 3     | —          | The member sheet is «Read-only» in both UIs: HP, conditions, initiative and a note only, no attack or spell (#1632)                                                                                         | `16-new-dm-member-sheet.png`, `16-classic-dm-member-sheet.png`                    |
| 17  | **Corrections.** Undo, or edit a log line; state and the report recompute                                      | —       | poor   | 1     | clear      | The 5-second Undo works; the DM's «Strike from the record» removes the line but leaves 0 HP and the conditions (#1631)                                                                                      | `17-new-dm-strike.png`                                                            |
| 18  | **Short rest.** Spend Hit Dice with a preview; short-rest resources come back                                  | —       | works  | 1     | confusing  | Hit Dice to tap and type, the list of what comes back                                                                                                                                                       | `18-new-short-rest.png`                                                           |
| 19  | **Long rest.** HP, slots, Hit Dice and long-rest resources restored, Exhaustion down by one                    | spec    | works  | 1     | clear      | «When you wake»: HP 8 → 24, all slots, concentration ends                                                                                                                                                   | `19-new-long-rest.png`                                                            |
| 20  | **Session log and recap.** The session opens by itself; a per-round report ready to copy for an AI             | spec    | works  | 2     | clear      | Journal: Session 1 opened by itself, the automatic report by phase, «Copy the report», «Paste the chronicle»                                                                                                | `20-new-journal.png`                                                              |
| 21  | **Inventory, money and attunement.** Add, use a consumable, buy and sell, three attuned items, item effects    | —       | works  | 1     | clear      | Weight and carry limit, coins, Use on a potion; buy on add and sell. Cloak of Protection: attuned «1 of 3», then Equip → AC 14 → 15 and saves +1                                                            | `21-new-inventory.png`, `21-new-attuned.png`                                      |
| 22  | **Companions and summons.** A familiar, a summoned creature or a mount with its own HP and actions             | —       | poor   | 1     | impossible | Not driven: Find Familiar must be copied into the spellbook first, and no fixture has a companion. Known gaps in flight: #1614, #1621, PR #1625                                                             | —                                                                                 |
| 23  | **Level up.** HP, features, spells, subclass, feat or Ability Score Improvement, each choice explained         | spec    | works  | 1     | clear      | 3 → 4: HP average or roll, Boon, cantrip and spell picks, «3 choices still to make»                                                                                                                         | `23-new-level-up.png`                                                             |
| 24  | **Create a character.** Class, species, background, ability scores and choices, guided and explained           | —       | works  | 1     | clear      | Seven steps by hand (Wizard, Sage, Dwarf): a missing pick blocks «Next» and says why; Choices are pre-picked and editable; Review asks a name                                                               | `24-new-create-step5.png`, `24-new-create-step7.png`                              |
| 25  | **Multiclass.** Prerequisites checked; shared spell-slot table and proficiencies                               | —       | works  | 1     | confusing  | «Another class» offers only the classes the scores allow (13+)                                                                                                                                              | `25-new-multiclass.png`                                                           |
| 26  | **Homebrew.** An item, feature, spell or monster built with the same Grants and Actions                        | —       | poor   | 1     | confusing  | «New monster» in the fight's picker; custom spell and feature exist. The custom item has no effects (no bonus, attunement or charges), unlike the classic (#1637); editing a custom spell: #1610 (PR #1620) | `26-new-custom-item.png`                                                          |

Out of scope by decision: digital dice, maps, tokens, video and AI inside the app (product brief,
decision 3).

## Gaps

Filed with the `lane:rules` label. Ordered by level first (the player alone comes first), then by
how often the moment happens. The issue says which UI.

| Order | Issue | Gap                                                                                               | Level | Moments |
| ----- | ----- | ------------------------------------------------------------------------------------------------- | ----- | ------- |
| 1     | #1644 | No one tells the player what they can do this turn: the playbook gets no facts (engine: PR #1664) | 1     | 7, 8    |
| 2     | #1630 | No disadvantage from conditions on checks (both UIs); attacks fixed on the new UI (#1641, merged) | 1     | 3       |
| 3     | #1646 | No «tell the DM» line for a DM on paper, and no «DM should know» line (slice 1: PR #1665)         | 1     | 1, 5, 6 |
| 4     | #1633 | New sheet: the concentration chip shows no time left (PR #1652)                                   | 1     | 10      |
| 5     | #1634 | The AC breakdown names «Armor», not the armor worn                                                | 1     | 4       |
| 6     | #1637 | New custom item: no effects (bonus, attunement, charges)                                          | 1     | 26      |
| 7     | #1628 | A player's hit on a monster is only logged; the DM retypes it (PR #1643: auto-apply)              | 3     | 1, 6    |
| 8     | #1629 | New fight screen: no monster stat block, attacks, saves or limited uses                           | 3     | 15      |
| 9     | #1631 | Striking a log line does not recompute HP or conditions (PR #1648, on top of PR #1643)            | 3     | 17      |
| 10    | #1632 | The DM cannot record an action for a member with no app (both UIs)                                | 3     | 16      |
| 11    | #1645 | A player's hit the DM's screen did not apply by itself has no one-tap Apply                       | 3     | 1, 6    |
| 12    | #1650 | The playbook's Attack step suggests a weapon the hero is not proficient with (PR #1664)           | 1     | 1, 8    |
| 13    | #1607 | New sheet: an ability's base score cannot be edited, only overridden                              | 1     | 4       |
| 14    | #1608 | New sheet: a sense or a special speed has no range set by hand                                    | 1     | 4, 7    |
| 15    | #1609 | New sheet: no reference for the situational rules (cover, mounted, underwater, pace)              | 1     | 7       |
| 16    | #1649 | Private spell data: comments claim automation that does not exist; the real gap is not recorded   | 1     | 5       |

Rows 12 to 16 were added on 2026-12-10, from the audit that compared the new sheet with the
classic one. #1607, #1608, #1609 and #1615 have finished branches waiting for a CI slot.

Already in flight, linked instead of duplicated: movement and Difficult Terrain #1612 (PR #1622),
damage in several types #1613 (PR #1623), companions #1614 and #1621 (PR #1625), rare resources
#1615, custom spell edit #1610 (PR #1620).
