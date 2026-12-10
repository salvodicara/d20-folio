# Three directions for the 2026-12 restyle

The owner judged today's UI ugly and asked to rethink everything, not to reskin it (2026-12-10).
Most players have never played D&D; some are veterans. So each direction below is a different
**information architecture and turn model** first, and a different look second. Research:
[../2026-12-restyle-research.md](../2026-12-restyle-research.md).

## The moment every direction shows

Lyra Voss, a level-3 elf bard (College of Lore), on her turn in a fight. She has 15 of 24 HP,
AC 13, one of four level-1 slots used, and one of three Bardic Inspiration uses spent. The
numbers come from the engine (`dumpSheet` over a `buildScenario` spec, no live data). The plain
explanations come from the app's own glossary and spell summaries, in English and Italian.

Two rules hold in every direction (research, "physical dice"):

- Players roll their own dice. A highlight is a hint, never a gate. No screen shows a roll
  button. Every tap that logs something has a one-tap undo, and the turn can be reset.
- Suggestions come only from what the engine already computes (today's «What you should do»,
  the turn pips, the action list). The prototypes invent no new rules logic.

## How the directions were chosen (impeccable)

`impeccable context`, then `concept-seed --scope direction --mode operate` (seed
221ca52ff2689df7277f7fbc9fb3278a). Grounded candidates, by resonance:

1. a hand of playable cards (card games; the BG3 hotbar);
2. a game library (Apple Games, Steam);
3. the Starter Set class board (pre-computed numbers);
4. activity rings and a coach (Apple Fitness);
5. live sports broadcast graphics (score strip, captions, play-by-play);
6. an illustrated field guide (labelled plates, margin notes);
7. a theatre cue sheet.

The roll assigned 5. Our pick is 1. The third direction fuses 3 and 6, because the research ranks
the fixed board as the safest base for both beginners and veterans.

Challenger verdicts (audience identification, product clarity):

| Challenger                   | Verdict     | What a direction kept from it                                                           |
| ---------------------------- | ----------- | --------------------------------------------------------------------------------------- |
| Darkroom exposure record     | declined    | —                                                                                       |
| Boxed-software manual + tabs | declined    | C: one reading size does the work; sections as a short rail                             |
| Airport wayfinding           | competitive | A: only the next decision is big; closed routes drop off rather than greying out        |
| Orienteering map             | declined    | —                                                                                       |
| Dark-first developer console | declined    | C: hairline seams instead of shadows; destructive actions isolated                      |
| Character goods catalogue    | declined    | B: the roster is a finite cast that reflows in whole cards, each with one personal line |

The world of each direction lends type, palette, density and one signature move. It never
supplies navigation or controls: those stay standard web components (impeccable, Operate rules).

Every direction carries the 2026-12 requirements in the same places: a personal plan (two or
three moves, each with two reasons, one-tap situations that reset each round, pin, hide, and a
global off switch), «Il DM deve sapere», «Di' al DM: tira 1d20 + 4», typed damage, no hit
chance, and a «Cosa tiro?» box. What differs is where the player lives and how a turn is taken.
The sections below describe what was built, not what was planned. On 2026-12-10 the owner set
the eight [principles](PRINCIPLES.md), and all three directions were revised against them:

- the plan became one «Consiglio» line;
- the captions that explained the app went;
- numbers open popovers;
- names open a detail sheet;
- one search reaches everything.

Where a line below disagrees with the principles, the principles win.

## A · Diretta: the session is the home, told like a live broadcast

- **Where the player lives.** Three tabs: Live · Scheda · Diario. Live opens on tonight's
  session. A score strip stays on top (portrait, HP, AC, initiative, speed, spell DC, slots,
  conditions, concentration) with «Il DM deve sapere» under it.
- **The turn.** One «Tocca a te · Round 1» card with the four turn resources, the plan and the
  moves, and «Fine turno». A move opens a caption: what it does, «Di' al DM», how the number
  is built. Out of a fight the same card becomes «Cosa tiro? · Esplorazione».
- **Its own idea.** Everything marked in Live lands in the Diario, in order, as tonight's
  report (phone: its own tab; desktop: the «Cronaca» column).
- **Veteran path:** the strip holds every combat number; tips off; ⌘K search on desktop.
- **Look:** near-black ground, one teal class colour, Mona Sans with condensed numerals,
  Tabler icons.

## B · Mano: the turn is a hand of cards

- **Where the player lives.** Four tabs: Mano · Incantesimi · Zaino · Eroe. The hero card with
  full art sits on top, the six ability scores under it.
- **The turn.** The hand: each option is a card with its art. What you can play now is lit in
  its resource colour (action, bonus, reaction); the rest stays visible but dim. A tap turns
  the card over: what it does, «Di' al DM», how the number is built, and «Gioca».
- **Its own idea.** The turn is physical: cards, resource gems, a filter by action type. The
  same hand switches to a dense list for veterans (second frame on the board).
- **Veteran path:** list view; number keys 1–9 play a card on desktop.
- **Look:** a night ground lit by the art, 2:3 cards, Bricolage Grotesque with Geist, Phosphor
  icons with game-icons.net glyphs, HP in green, amber or red by state.

## C · Guida: the sheet is an illustrated guide with notes

- **Where the player lives.** A light app with a sidebar on desktop (Personaggi · Campagne ·
  Compendio · Cosa tiro?) and the same four items as a bottom bar on phone. The character page
  is one calm board. Each number shows its short name and value («CA 13»); a tap opens a popover
  with its meaning and how it is built.
- **The turn.** In a fight the phone opens on «Il tuo turno»: the four resources, «Il DM deve
  sapere», the «Consiglio» line, then every move. On desktop the right column holds the saves
  and the most asked checks.
- **Its own idea.** The calmest sheet: learn by tapping what you see. Out of a fight the page becomes
  «Esplorazione» (second frame on the board).
- **Veteran path:** with no labels to hide, the «Esperto» switch is gone; advice off; ⌘K on desktop.
- **Look:** light, white ground, ink text, one cobalt colour for «you can do this», Newsreader
  for explanations with Inter for numbers, Lucide icons.
