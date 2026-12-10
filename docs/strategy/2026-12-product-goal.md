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

Classic is the sheet live players use today. The new UI is the `VITE_NEW_UI` build, which replaces
classic when it is complete. Each UI gets its own mark.

## How it was checked

- The local sandbox: Firebase emulators seeded by `scripts/dev-seed-sandbox.ts`, one DM and two
  players with made-up fixture heroes, never live data.
- One `VITE_NEW_UI=1` dev server; `?ui=classic` shows the classic UI on the same build.
- Driven with `playwright-cli`, as the DM and as a player signed in with their own account.
- Screenshots are local evidence, not committed: the fixture heroes carry private-pack content and
  the repository is public. They live in the main checkout's git-ignored
  `test-results/product-goal-2026-12/`; the file name is given per row.

## The moments

Ordered by how often they happen at the table, most frequent first.

| #   | Moment                                                                                                                            | Classic | New UI | Evidence |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------- | ------ | -------- |
| 1   | **Weapon attack.** Tap the weapon: the attack bonus and damage are shown, the Action is spent, the hit and its damage are logged  |         |        |          |
| 2   | **Take damage and heal.** Player or DM types the number; temporary HP, resistances and the other device update by themselves      |         |        |          |
| 3   | **Ability check, saving throw, skill.** Every modifier shown, with advantage and disadvantage from conditions and effects         |         |        |          |
| 4   | **Every number explains itself.** AC, attack, save DC, HP and skills open into their sources                                      |         |        |          |
| 5   | **Cast a spell with a slot.** The slot is spent, the save DC and attack are shown, upcasting changes the dice                     |         |        |          |
| 6   | **Spell with a save on several targets.** «Su chi?» is skippable; the damage tray applies full, half or none to each target       |         |        |          |
| 7   | **Turn economy.** Action, bonus action, reaction and movement tracked per turn and reset on the creature's next turn              |         |        |          |
| 8   | **Reactions.** Shield, Opportunity Attack and similar: spend the reaction, apply the effect                                       |         |        |          |
| 9   | **Concentration.** Starts on the cast, a damage prompt gives the Constitution save DC, a new concentration spell ends the old one |         |        |          |
| 10  | **Conditions and timed effects.** One tap on, a counter in rounds or minutes, off by themselves (Rage, Bless, Poisoned)           |         |        |          |
| 11  | **Self-buffs on cast.** Shield +5 AC, Hunter's Mark and similar turn on from the cast and switch off on undo                      |         |        |          |
| 12  | **Resources and charges.** Class resources, Heroic Inspiration and item charges spent by the action that uses them                |         |        |          |
| 13  | **Dropping to 0 HP.** Death saves tracked, stabilised and healed back up                                                          |         |        |          |
| 14  | **Initiative and rounds.** The DM opens a fight with initiative, or the table uses a manual «new round»                           |         |        |          |
| 15  | **The DM runs monsters.** From the catalogue or improvised (name and HP); monster attacks, damage and HP shown as the DM chooses  |         |        |          |
| 16  | **The DM declares for a member with no app.** Their actions still land in the log                                                 |         |        |          |
| 17  | **Corrections.** Undo, or edit a log line; state and the report recompute                                                         |         |        |          |
| 18  | **Short rest.** Spend Hit Dice with a preview; short-rest resources come back                                                     |         |        |          |
| 19  | **Long rest.** HP, slots, Hit Dice and long-rest resources restored, one level of Exhaustion removed                              |         |        |          |
| 20  | **Session log and recap.** The session opens by itself; a deterministic per-round report ready to copy for an AI summary          |         |        |          |
| 21  | **Inventory, money and attunement.** Add, use a consumable, buy and sell, at most three attuned items, item effects applied       |         |        |          |
| 22  | **Companions and summons.** A familiar, a summoned creature or a mount with its own HP and actions                                |         |        |          |
| 23  | **Level up.** HP, features, spells, subclass, feat or Ability Score Improvement, each choice explained                            |         |        |          |
| 24  | **Create a character.** Class, species, background, ability scores and choices, guided and explained                              |         |        |          |
| 25  | **Multiclass.** Prerequisites checked; the shared spell-slot table and proficiencies computed                                     |         |        |          |
| 26  | **Homebrew.** An item, feature, spell or monster built with the same Grants and Actions as official content                       |         |        |          |

Out of scope by decision: digital dice, maps, tokens, video and AI inside the app (product brief,
decision 3).

## Gaps

Filed as GitHub issues with the `lane:rules` label, in the order of the table above.
