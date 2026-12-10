# Rollout prep: art style and shared components

Prepared while the owner picks a direction (2026-12-10). Both parts hold for any pick. The
rollout starts from the shared components below. Each component gets the chosen direction's
tokens, and every screen, classic and new, is rebuilt from the same set.

## Art style spec, one per direction

The rules hold for every direction:

- **Tool.** Generate with the Codex app's `image_gen`, driven by `codex exec`. This uses the
  owner's plan and is not billed per call. Never use `scripts/image_gen.py`.
- **Prompts.** Never name an artist, studio or franchise, and never give the generator a
  third-party image.
- **Batches.** Generate small batches. Show the coordinator a sample of about 6 before any
  bulk run.
- **Records.** Write a PROVENANCE file next to the files, with the tool, the rights, the style
  block and the sizes. Keep the masters outside the repo.
- **Icons.** Icons are never generated. Each direction uses one maintained icon set, named
  below.
- **Painted icons.** The existing painted icons in `public/assets/art/` (spells, items,
  monsters and more) were owner-approved on 2026-11-05. They stay unless a direction says
  otherwise.

**A · Diretta: broadcast portrait.** Portraits are the main art: a half-body, three-quarter
view on a plain dark studio ground. A cool rim light separates the figure, so it sits cleanly
on the near-black score strip. The portrait is cropped tight to a face and shoulders badge
(1:1 and 3:4). Painted icons stay small (40 px) in move rows. No large spell or item art,
because the session feed, not the art, carries the screen. Monsters get the same studio
portrait treatment, so the combat strip reads like a broadcast line-up. Icons: Tabler (MIT).

**B · Mano: card illustrations.** Art is the interface, so B needs the most new art. Every
playable option needs a 2:3 card painting: weapons, spells, class actions and items. A
central subject is lit in the card's resource colour (green action, amber bonus, violet
reaction) on a dark painterly ground. A safe area leaves the bottom third quiet for the name
and number. The existing painted icons are the reference and the first draft. Each needs a
vertical recomposition, not a stretch. Hero portraits are full art, 2:3, used as the hero
card. Expect roughly one image per spell, weapon and feature in the SRD. That is the largest
batch, so it needs a staged plan and the coordinator's approval per batch. Icons: Phosphor
(MIT), plus game-icons.net glyphs (CC BY 3.0, credited on screen and in PROVENANCE).

**C · Guida: illustrated guide plates.** Fewer images, used calmly on a light ground.
Portraits keep today's prototype style block ([proto/art/style.txt](proto/art/style.txt)) on a
pale, muted studio colour that sits on white. Spells and items use the existing painted icons
inside a light, rounded tile, at 40–48 px in lists. There are no full-bleed paintings. Monster
and location plates, if added later, are framed small like an illustrated guide's figures,
with a caption under each. Icons: Lucide (ISC).

## Shared components every direction needs

Each component wraps an engine view that already exists. The rollout adds no rules logic.
Where the component lives in `src/ui` and which engine source feeds it:

| Component              | What it shows                                                                                                               | Engine source today                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Number**             | A big number, its plain label («Classe Armatura»), a one-line meaning, and a tap that opens the breakdown                   | `play-number-view.ts`, glossary `glossary.term.*`        |
| **Breakdown**          | The rows that build a number («Destrezza +2, Competenza +2 = +4»), with an override per row                                 | `play-number-view.ts` (sources), override seam           |
| **Di' al DM**          | The line to say aloud («Tira 1d20 + 4 per colpire»), a field to type the d20, and the total to tell the DM                  | `check-entry.ts`, `play-roll-offer.ts`                   |
| **Turn economy strip** | Action, bonus action, reaction and movement: ready, spent, or none; reset turn                                              | `play-strip.ts`                                          |
| **Il DM deve sapere**  | Resistances, Fey Ancestry-style save advantages, reaction ready, concentration                                              | `reactions-resistance-view.ts`, `concentration-model.ts` |
| **Situation chips**    | One-tap «Nemico adiacente», «Alleato a terra»…; reset each round                                                            | `playbook/` (situations), today partly hard-coded        |
| **Plan move**          | One suggested move with two reasons, the cost, pin, hide, «Fatto»; the plan's global off switch                             | `playbook/playbook-view.ts`                              |
| **Move row / card**    | Any action, spell or item: icon or art, name, cost, the to-hit or DC, and the explanation on tap                            | `play-actions-view.ts`, `play-spells-view.ts`            |
| **Explain sheet**      | The note for a term or move: what it does, Di' al DM, how the number is built (side column on desktop, half sheet on phone) | `help-view.ts`, `feature-note.ts`                        |
| **HP block**           | Current and max HP, a bar in three state colours, typed damage and healing, temporary HP                                    | `hp-entry-view.ts`, `HpRing.tsx` (to replace)            |
| **Cosa tiro? box**     | A search field, suggested phrases, and the result as a Number + Di' al DM                                                   | `check-entry.ts`; the word-to-skill index is not built   |
| **Resource pips**      | Spell slots and limited uses (Bardic Inspiration 2/3)                                                                       | `play-left-view.ts`                                      |
| **Character card**     | The roster entry: portrait, class and level, HP, AC, campaign, «in combattimento ora»                                       | roster views                                             |
| **Session log row**    | A time, an icon and one sentence; it becomes the report                                                                     | report / chronicle views                                 |

The rollout order follows the shared components:

1. Tokens: type, colour, space, radius and motion.
2. Number, Breakdown and Di' al DM, because every task uses them.
3. The turn economy strip, the plan move and the situation chips.
4. The move row or card, and the explain sheet.
5. The HP block and resource pips.
6. Screens, one batch at a time, each with before/after shots to the coordinator.

## Newcomer gaps the components must close

The Product-goal session checked every play moment with a newcomer's eyes (2026-12-10). Each
gap below becomes a rule for one shared component:

- **Turn economy strip:** show what the player can still do («Puoi ancora: azione bonus,
  reazione, 6 m»), not only what is spent.
- **Spell slots:** the slot picker says in one line what a slot is, then asks «Quale slot?».
- **Number:** the modifier is big and the score small. Disadvantage from a condition shows under
  the number («Svantaggio · Avvelenato»).
- **Breakdown:** armour and shield by name («Armatura di cuoio 11 · DES +3 · Scudo +2»).
- **Damage tray:** words, not multipliers («Dimezzato», «Resistente», «Immune», «Vulnerabile»).
- **Reactions:** when a reaction is usable, the player gets a prompt instead of a static list.
- Still to design: Hit Dice on a short rest, companions (a familiar has to be prepared first),
  multiclass, homebrew.

## Engine seams to build on

These are on Product-goal branches. Check that they have landed on `main` before building on
them:

- **Plan:** `planFor(doc, declared, { round, locale })` in
  `src/domains/play/playbook/plan-for.ts` (#1644).
  - Situations: enemy-adjacent, ally-down, target-far, enemies-grouped, tough-foe, can-hide. A
    tap holds only for the round it was made in.
  - It returns at most 3 moves. Each move has `stepId`, `name`, 1–2 `reasons`,
    `cost { economy, spend? }`, `check?` and `because`.
  - It puts a proficient weapon first (#1650).
- **Check and save state:** `d20TestRollState(doc, { kind, ability, skill? })` in
  `src/lib/views/d20-test-roll-state.ts` (#1630). It returns `state`, `sources`, `situational`
  and `autoFail`.
- **AC breakdown:** the breakdown parts carry the armour and shield names as LocText (#1634).
- **«Di' al DM» and «Il DM deve sapere» lines:** a sentence key plus its numbers (#1646). Next on
  the Product-goal session's list.

## Code shape (the quality ratchet, #1636)

CI fails new code with a function over 60 lines, complexity over 15, a file over 400 lines, a
copied block or an unused export. So each component gets its own small file:

- a view function that turns an engine view into display props;
- a presentational component;
- its CSS tokens.

Each direction's look lives in tokens, never in forked components. Every screen is composed
from these components, so no layout block is copied from one screen to another.
