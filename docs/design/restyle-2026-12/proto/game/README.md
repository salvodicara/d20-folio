# «Il mio turno» in the game-client spirit (round 2, 2026-12-10)

The owner rejected the A/B/C directions as cold. His references for "beautiful" are modern game
clients and their companion apps (see [../../game-client-research.md](../../game-client-research.md)).
This folder holds one screen, Lyra's turn in a fight, in two variations. Both are clickable,
static, Italian first (`?lang=en` for English) and use the numbers from `../engine.js`.

| Variation                | Idea                                                                                                                                                                           | Pattern source                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [arena.html](arena.html) | Your options are a hand of painted cards on a candle-lit table. Tap a card: it flies to the centre, you roll or play it. Spell slots are gems.                                 | Digital card games: a hand you inspect and play, mana gems, a turn banner, an end-turn button |
| [lobby.html](lobby.html) | A game-launcher hub: full-bleed hero banner with a ticked health bar, a stat strip, build-guide rows that open in place, an ability bar for action, bonus action and reaction. | Game launchers and their companion apps (hero banner, stat strip, build rows, ability bar)    |

The screen's job (HP, AC, the action economy, what Lyra can do) comes from D&D Beyond's combat
tab; only the look comes from the game clients.

## What moves

- **A tapped number** shrinks for a moment, then its explanation springs open beside it: what it
  is (only with «Consigli» on) and how Lyra's number is built. Initiative and spell attack offer
  «Tira qui».
- **A dice roll** is optional (players roll real dice): the die tumbles in, the faces flicker, it
  lands and the total counts up. A natural 20 turns gold.
- **Damage**: tap the HP, type 8, pick «Fuoco», «Applica». The portrait flashes red and shakes,
  the number counts down, the bar drops at once and a red trail drains after 300 ms, «−8» floats
  up. A toast offers «Annulla».
- **Playing an option** spends its token (action, bonus action, reaction) and its slot gem with a
  flash; options you can no longer use turn grey. Once action and bonus action are spent,
  «Fine turno» starts to glow.
- **Turn change**: a banner announces «Il tuo turno» and «Turno finito».
- `prefers-reduced-motion` turns every animation off.

## Files

- `core.js` / `core.css`: shared behaviour (explanation popover, dice, HP entry, undo toast,
  action economy) and strings in IT and EN.
- `arena.*`, `lobby.*`: each variation's markup and look.
- URL params: `?lang=en`, `?advice=off` (expert mode), `?dice=17,3` (fixed results for
  recordings).
