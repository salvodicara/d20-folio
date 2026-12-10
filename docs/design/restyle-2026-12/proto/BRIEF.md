# Prototype brief (shared by the three directions)

Static, high-fidelity HTML prototypes of three style directions for d20 Folio. They are not
product code. The chosen one becomes the spec for the token and component rollout.

## What every direction shows

1. `play.html`: Lyra Voss's turn in a fight (round 1, her turn), on desktop (1440×900) and on a
   phone (390×844) from the same responsive page.
2. `roster.html`: the character list, on desktop and on a phone.

## Data (never invent rules numbers)

- `engine.js` → `window.ENGINE`: the engine's numbers for Lyra (`dump`), the turn suggestions
  (`playbook.it` / `playbook.en`, real engine output), the plain-language glossary (`glossary`)
  and spell and feature summaries (`spells`, `features`), all in IT and EN.
- `roster.js` → `window.ROSTER`: five fixture characters.
- Lyra's state: 15 of 24 HP, no temporary HP, AC 13, initiative +2, speed 9 m (30 ft),
  proficiency +2, spell save DC 13, spell attack +5; level-1 slots 3 of 4 left, level-2 slots
  2 of 2 left; Bardic Inspiration 2 of 3 left (d6); no conditions; not concentrating.
  It is her turn: Action, Bonus Action, Reaction and 9 m of movement are all available.
- Her options: Dagger (action, +4 to hit, 1d4+2 piercing, she carries two); Vicious Mockery
  (action, cantrip, WIS save DC 13, 1d6 psychic); Dissonant Whispers, Thunderwave, Charm Person,
  Faerie Fire (action, level-1 slot); Shatter (action, level-2 slot); Healing Word (bonus
  action, level-1 slot, 2d4+3); Bardic Inspiration (bonus action, d6, 2 left); Cutting Words
  (reaction, spends Bardic Inspiration); Opportunity Attack (reaction); Dodge, Dash, Disengage,
  Hide (action); Minor Illusion (action, cantrip).

## Art (paths from the repo root; the static server serves the repo root)

- Portraits: `/docs/design/restyle-2026-12/proto/art/{lyra,beatrice,borin,nyx}.webp` (2:3,
  800×1200, plain coloured backgrounds; face in the upper third). Tamsin has no portrait: show
  the direction's monogram state.
- Spell, action and feature art (square, painted, black background):
  `/public/assets/art/spell/<id>.webp`, `/public/assets/art/action/{dash,disengage,dodge,hide,opportunity-attack}.webp`,
  `/public/assets/art/feature/{bard-bardic-inspiration,bard-lore-cutting-words}.webp`,
  `/public/assets/art/equipment/dagger.webp`.

## Rules for every direction

- **Physical dice.** Players roll real dice. No roll buttons. A highlight is a hint, never a
  gate. Any "Done/Fatto" that logs something shows a one-tap undo. The turn can be reset.
- **Italian first.** The page renders Italian by default and English with `?lang=en`. Every
  visible string exists in both. Italian is longer: no truncation, no ellipsis, no clipped text.
- **Explain on request.** Every rules number and term can be tapped or hovered to explain it,
  using `ENGINE.glossary` text, plus how Lyra's own number is built (for example AC 13 = leather
  armour 11 + Dex 2).
- **Contrast.** WCAG AA: 4.5:1 for body text, 3:1 for large text and UI parts. Check it.
- **Targets.** 44 px touch targets on phone; visible keyboard focus.
- **Motion.** One authored moment per screen; honour `prefers-reduced-motion`.
- **No ornament on data**, no nested cards, no eyebrow/kicker labels above headings, no
  gradient text, no glow halos, no coloured left borders thicker than 1 px, no emoji as icons.
- **Standard controls** (impeccable, Operate rules): buttons, tabs, segmented controls, sheets,
  popovers. The direction's world lends only type, palette, density and one signature move.
- **Public repo.** No real people's names. No private content.
