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

## A · Diretta: the session is the home, told like a live broadcast

- **IA.** The app opens on tonight's session, not on the sheet. A score strip stays on top:
  portrait, HP, AC, conditions. The centre is one «Adesso» card: whose turn it is, the four
  turn resources, and the engine's suggestions for this moment. Under it runs the play-by-play,
  which becomes the session report. The full sheet is the second tab (Live · Sheet · Diary).
- **First thing a beginner sees:** «Tocca a te» with three things they can do now.
- **First tap:** a suggestion opens a caption: what it does, the dice to roll, and «Fatto».
- **Hidden:** the full sheet, behind a tab.
- **Veteran path:** the score strip holds every combat number; ⌘K on desktop.
- **Look:** near-black ground with one committed class colour; a variable-width sans with
  condensed numerals; Tabler icons; bars that wipe in and numbers that tick.
- **Signature move:** the score strip and the lower-third caption.

## B · Mano: the turn is a hand of cards

- **IA.** The character is a hero card with full art. The turn is a hand: each option is a card
  with its art. What you can play now is lifted and lit in its resource colour; the rest stays
  visible but dim, never hidden. Resource gems sit above the hand and are spent as you play.
  Spells and items are decks; the full sheet is the hero card's back.
- **First thing a beginner sees:** the hero and a hand of lit cards.
- **First tap:** a card turns over: what it does, the dice to roll, and «Gioca».
- **Hidden:** the stats, on the back of the hero card.
- **Veteran path:** a list view of the same hand, and number keys 1–9 play a card on desktop.
- **Look:** a night ground lit by the art; 2:3 cards; a display grotesque with a UI sans;
  Phosphor fill icons with game-icons.net glyphs; spring lift and flip.
- **Signature move:** playable cards rise and glow in their resource colour.

## C · Guida: the sheet is an illustrated guide with margin notes

- **IA.** One calm board where every number is already computed and carries its plain label
  (Starter Set board). A tap on a number or term opens a margin note on desktop and a half-height
  sheet on phone. During a fight, a thin turn strip shows the four resources; the engine's
  suggestions sit in a «Cosa posso fare» block that the player opens.
- **First thing a beginner sees:** the whole character, every number labelled in plain words.
- **First tap:** a number opens its margin note, with how this character's number is built.
- **Hidden:** only long rules text.
- **Veteran path:** an «Esperto» switch folds the labels into a dense grid; ⌘K on desktop.
- **Look:** light; a bright white ground with ink text and one cobalt colour for «you can do
  this»; an optical-size serif for explanations with Inter for numbers; Lucide icons; quiet fades.
- **Signature move:** labelled numbers with margin notes, as in an illustrated guide.
