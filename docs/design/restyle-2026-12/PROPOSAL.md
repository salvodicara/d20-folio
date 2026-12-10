# The proposal: three ways to rebuild Folio, compared on the same five moments

For the owner's pick (2026-12-10). Every column uses the same character and the same numbers:
Lyra Voss, a level-3 elf bard (College of Lore). She has 15 of 24 HP, AC 13 and initiative +4,
one level-1 slot spent and one Bardic Inspiration spent. «Oggi» is today's new UI with that same
character, rebuilt from the same spec in the dev build. A, B and C are the prototypes in
[proto/](proto/).

Each direction is scored against the [eight principles](PRINCIPLES.md). The scores are 1 (fails)
to 5 (fully meets), and each has one line of evidence you can check on the boards.

## The boards

There are five moments. Each one has four boards: newcomer (advice on) and expert (advice off),
each on phone and on desktop. Phone boards put the four columns side by side; desktop boards put
them in a 2×2 grid. Today's UI has no advice switch, so its column is the same in both modes. In A, B and C the two
modes differ most in (a), (b) and (d). In (c) the spell sheet carries no advice, so the boards
match. In (e) the only difference is that expert mode drops the «Prova anche» example phrases.

| Moment                                           | Newcomer                                                                              | Expert                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| (a) My turn in combat                            | [phone](boards/m-turn-new-phone.jpg) · [desktop](boards/m-turn-new-desktop.jpg)       | [phone](boards/m-turn-exp-phone.jpg) · [desktop](boards/m-turn-exp-desktop.jpg)       |
| (b) The DM asks «fammi un TS Destrezza»          | [phone](boards/m-save-new-phone.jpg) · [desktop](boards/m-save-new-desktop.jpg)       | [phone](boards/m-save-exp-phone.jpg) · [desktop](boards/m-save-exp-desktop.jpg)       |
| (c) Reading a spell in full (Onda Tonante)       | [phone](boards/m-spell-new-phone.jpg) · [desktop](boards/m-spell-new-desktop.jpg)     | [phone](boards/m-spell-exp-phone.jpg) · [desktop](boards/m-spell-exp-desktop.jpg)     |
| (d) The DM says «8 fuoco»                        | [phone](boards/m-damage-new-phone.jpg) · [desktop](boards/m-damage-new-desktop.jpg)   | [phone](boards/m-damage-exp-phone.jpg) · [desktop](boards/m-damage-exp-desktop.jpg)   |
| (e) Out of combat: «cosa tiro per arrampicarmi?» | [phone](boards/m-explore-new-phone.jpg) · [desktop](boards/m-explore-new-desktop.jpg) | [phone](boards/m-explore-exp-phone.jpg) · [desktop](boards/m-explore-exp-desktop.jpg) |

What «Oggi» needed for each moment, so the gap is plain:

- (b) and (d) open a modal dialog that darkens the whole sheet.
- (c) today's sheet has no spell detail. The full text is only in the Compendium, a separate page,
  so the board shows the Compendium.
- (d) fire is not among the first damage types; it is under «Altro tipo».
- (e) on phone the skills sit behind «Sezioni» › «Risorse e abilità»: the player has to know the
  skill is Atletica. There is no «what do I roll?» search at all.

## Scorecards

### Oggi (today's new UI): 21 / 40

| #   | Principle                  | Score | Evidence                                                                                                       |
| --- | -------------------------- | ----- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Essentials at a glance     | 2     | The turn starts below the fold on phone; desktop shows 11 situation chips and 8 filters before the first move. |
| 2   | Newcomers and experts both | 2     | «Cosa ti conviene fare» is a block, not a line, and there is no remembered off switch.                         |
| 3   | Ask the minimum            | 3     | Damage asks only the amount, but fire is two taps deep under «Altro tipo».                                     |
| 4   | Never explains itself      | 3     | «Non si sommano: tieni il più alto» and «non si può togliere» are still on screen.                             |
| 5   | Rules on request           | 3     | A tap explains a number, but in a modal that hides the sheet; permanent «TS» rows sit under every ability.     |
| 6   | Support, never constrain   | 4     | Full action list with filters, and «Personalizza» overrides a number.                                          |
| 7   | Everything explorable      | 2     | A spell has no detail on the sheet; its text is in the Compendium, which loses the place you were.             |
| 8   | Beautiful and stimulating  | 2     | The owner judged it ugly: heavy gold frames, brown ground and serif everywhere.                                |

### A · Diretta (the session as a live broadcast): 33 / 40

| #   | Principle                  | Score | Evidence                                                                                                           |
| --- | -------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Essentials at a glance     | 4     | One teal strip holds every combat number, and the turn card is the one job; the desktop third column is busy.      |
| 2   | Newcomers and experts both | 4     | «Consiglio: Pugnale sul nemico più vicino» is one line with ×; expert mode removes it and the «Prova anche» chips. |
| 3   | Ask the minimum            | 4     | (d) asks only 8; fire is a preset select; «15 → 7 PF» is computed.                                                 |
| 4   | Never explains itself      | 4     | No captions left; «Fatto» on each row is the only control text.                                                    |
| 5   | Rules on request           | 4     | The DEX popover opens next to the save on desktop; on phone it opens over a «I tuoi tiri» sheet, two layers.       |
| 6   | Support, never constrain   | 4     | Every action is listed, grouped by action type, with search; number overrides are not shown yet.                   |
| 7   | Everything explorable      | 5     | Side panel on desktop, sheet on phone: summary, «Di' al DM», full text, higher levels, lore collapsed.             |
| 8   | Beautiful and stimulating  | 4     | The strongest identity (condensed numerals, one committed colour); teal everywhere can feel cold.                  |

**Weak spots.** The desktop has three ideas at once (turn, rolls, chronicle). Condensed type is
great for numbers but tiring for long rules text, so the detail panel switches to a plain face.
The Diario is a fourth concept to learn.

### B · Mano (the turn as a hand of cards): 31 / 40

| #   | Principle                  | Score | Evidence                                                                                                        |
| --- | -------------------------- | ----- | --------------------------------------------------------------------------------------------------------------- |
| 1   | Essentials at a glance     | 3     | Only two cards fit above the fold on phone; on desktop the hero art takes a quarter of the width.               |
| 2   | Newcomers and experts both | 4     | One advice line and a star on the advised card; expert mode also stops reordering the hand.                     |
| 3   | Ask the minimum            | 4     | (d) asks only 8, type preset, «15 → 7 PF».                                                                      |
| 4   | Never explains itself      | 4     | No app captions; the icon credit sits in the Eroe tab, where the licence needs it.                              |
| 5   | Rules on request           | 3     | Popovers are in place, but the save popover carries a long paragraph and covers most of the phone.              |
| 6   | Support, never constrain   | 4     | Every card is in the hand, with filters and a list view; it scrolls sideways past five cards; no overrides yet. |
| 7   | Everything explorable      | 4     | Full detail sheet with lore collapsed, but the spell sheet has no «Di' al DM» line.                             |
| 8   | Beautiful and stimulating  | 5     | The most exciting: painted cards lit in their action colour.                                                    |

**Weak spots.** Every playable thing needs a 2:3 painting: about one image per spell, weapon and
feature, plus private-pack content. That is the largest art batch and the biggest risk to a
coherent look. Sideways scrolling hides cards. Veterans may find it toy-like; the list view
answers that, but then B loses what makes it B.

### C · Guida (one calm, illustrated sheet): 33 / 40

| #   | Principle                  | Score | Evidence                                                                                                    |
| --- | -------------------------- | ----- | ----------------------------------------------------------------------------------------------------------- |
| 1   | Essentials at a glance     | 4     | One calm board; on phone «Il DM deve sapere» sits between the resources and the moves and pushes them down. |
| 2   | Newcomers and experts both | 4     | One advice line with ×, and a visible «Consigli» switch on desktop.                                         |
| 3   | Ask the minimum            | 4     | (d) asks only 8 from the HP number itself; type preset; «15 → 7 PF».                                        |
| 4   | Never explains itself      | 4     | No captions; the «disponibile» under each resource is state, but repeats what the colour already says.      |
| 5   | Rules on request           | 5     | The popover opens on the number: meaning, «Di' al DM», a d20 field and the breakdown. No permanent labels.  |
| 6   | Support, never constrain   | 4     | Every move listed; «Cerca» is a tab of its own on phone; number overrides are not shown yet.                |
| 7   | Everything explorable      | 5     | Sheet and panel with «Di' al DM», links onward, and search in the main navigation.                          |
| 8   | Beautiful and stimulating  | 3     | Clean and readable, but the plainest: a white page looks like a productivity tool, not a game.              |

**Weak spots.** A light screen is harsh at a dim table. It carries the least fantasy, so it
risks the same verdict as today from the other side: correct, but not stimulating.

## Information architecture

Where each thing lives. «⌘K» is the global search, «Cerca qualunque cosa».

| Need               | Oggi                                                   | A · Diretta                       | B · Mano                          | C · Guida                                 |
| ------------------ | ------------------------------------------------------ | --------------------------------- | --------------------------------- | ----------------------------------------- |
| Top level          | Personaggi · Campagne · Compendio                      | Live · Scheda · Diario            | Mano · Incantesimi · Zaino · Eroe | Personaggi · Campagne · Compendio · Cerca |
| The turn           | Azioni tab, under the header                           | Live, the first card              | Mano, the hand                    | The character page, «Il tuo turno»        |
| A save or check    | Header number → modal; skills under «Sezioni» on phone | Strip «Tiri» → popover            | Hero saves → popover              | Number → popover in place                 |
| HP and damage      | «Danni» → modal                                        | HP in the strip → popover         | HP on the hero card → popover     | HP number or «Danno» → popover            |
| A spell in full    | Compendio page                                         | Tap the name → side panel / sheet | Tap the card → side panel / sheet | Tap the name → side panel / sheet         |
| «What do I roll?»  | —                                                      | Live card «Cosa tiro?»            | «Cosa tiro?» on Esplorazione      | Cerca, which answers checks too           |
| The session record | «Scontro e resoconto» section                          | Diario tab (Cronaca on desktop)   | Registro under the hand           | —                                         |
| Search             | Compendio search (desktop ⌘K)                          | ⌘K / top-bar icon                 | Top bar, «/»                      | Sidebar on desktop, a tab on phone        |

## Art direction

The full spec is in [rollout-prep.md](rollout-prep.md#art-style-spec-one-per-direction). In short:

- **A** needs the least new art: one studio portrait per character and per monster. The
  owner-approved painted icons stay small in the rows.
- **B** needs the most: a 2:3 painting for every playable option. It is staged in batches, each
  shown before the next.
- **C** reuses today's painted icons in light tiles, and portraits on a pale ground.

## Recommendation: A · Diretta, with two things taken from C

A and C tie on points. A wins on the principle that the other seven serve: it is the one players
will want to open (principle 8), and it suits a dark table. It is also the one built around how
the two groups really play: the session is the home, every combat number is in one strip, and a
tap on any name opens the full rules (principle 7). It needs the least new art, so it can ship
soonest and stay coherent.

Take two things from C into A:

1. **The popover on the number, on phone too.** A tap on DEX opens its popover right there, with
   the d20 field, rather than opening the «I tuoi tiri» sheet first.
2. **«Cerca» as a navigation item**, not only an icon, so newcomers find it.

Do not take B's full-card hand: its art cost is the biggest risk to finishing. The painted icons
A already shows in its rows give most of the same pleasure.

If the owner wants more warmth than A's teal, the class colour can change per character (bard
teal, fighter red, cleric gold) without touching the layout.
