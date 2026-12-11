# Game-client research: what makes them feel premium and alive

The owner called our last style proposals "cold" (2026-12-10). His references for "beautiful" are
modern game clients and their companion apps: MTG Arena, the League of Legends client, Marvel
Snap, Hearthstone, Blitz.gg, Mobalytics and Moxfield. D&D Beyond, Roll20 and Foundry are not style
references. This page sums up what those products do and turns it into rules for one screen,
«Il mio turno» (my turn in a fight). It sits under [PRINCIPLES.md](PRINCIPLES.md): where the two
disagree, the principles win.

**How it was gathered.** One headless Chromium captured public pages at 1440×900 and 390×844 on
2026-12-10. Cookie banners were declined where the page offered a decline button; none was
accepted, and the Steam banner is still visible in those two captures. No login, no data entered.
The desktop clients cannot run here, so the in-client evidence is thin: one store screenshot each
for Snap and MTG Arena (Steam), and the Hearthstone card library. The League client itself was not
captured; its evidence is the marketing site plus Blitz, its companion app, so League-client points
rest on [known]. **Mobalytics and Moxfield blocked the automated browser with a bot check, and the
check was not bypassed.** Untapped.gg, a companion app for MTG Arena, Snap and Hearthstone, stands
in for them. It is not one of the owner's references. Screenshots stay in the git-ignored
`artifacts/visual-review/style-lab/game-clients/` folder because they are other companies' art.

**Provenance tags.** **[seen]** means visible in a capture (the file is named). **[known]** means
general knowledge of the client's in-game behaviour that was not captured. Most motion is [known]:
the captures hold one looping hero and one hover state. Durations below are recommendations, not
measurements.

## Depth and lighting

- **Dark, but never flat black.** Every product sits on a deep tinted base: blue-black slate
  (Blitz, Untapped, Steam), violet-black (Snap), warm brown-black (Hearthstone's header). Panels sit
  one or two steps lighter on the same hue. [seen: blitz-desktop.png, untapped-mtga-desktop.png,
  hearthstone-desktop.png]
- **Art lives behind data at low opacity.** Blitz puts faint character art behind the runes panel
  (about 10–15 %) and fades it to the panel colour. Untapped puts card art behind each tier-list and
  deck row, darkened under a left-to-right gradient so the white name stays readable.
  [seen: blitz-desktop.png, untapped-snap-desktop.png, untapped-mtga-desktop.png]
- **Glow means "selected" or "live".** Blitz's chosen runes have a coloured ring and an outer glow.
  Unchosen ones are the same icon, desaturated and dimmed. No other marker is needed.
  [seen: blitz-desktop-hover.png]
- **Centre light, dark edges.** The heroes are lit like a stage: a bright core (the Snap burst, the
  Hearthstone portal, the League logo) and a vignette to near-black at the edges.
  [seen: snap-desktop.png, hearthstone-desktop.png, lol-desktop.png]
- **Game-branded sites use material frames; companion apps use flat panels.** Hearthstone's
  filter bar and card frames are bevelled metal, wood and parchment. Blitz and Untapped use flat
  panels with 1 px borders and soft radii. [seen: hearthstone-cards-desktop.png vs blitz-desktop.png]

## Art use: full-bleed versus flat

- Full-bleed art appears in three places only: heroes, mode pickers (MTG Arena's five tall
  art-filled mode panels with one centred label) and headers. [seen: mtga-desktop-scroll2.png]
- Data always sits on a flat, calm surface. Win rates, tables and filters never sit directly on
  busy art. [seen: blitz-desktop-scroll.png, untapped-mtga-desktop.png]
- Small square art thumbnails act as icons for data (items, runes, cards in a deck). Each carries a
  count badge in a corner («4x»). [seen: untapped-mtga-desktop.png, blitz-desktop.png]
- In game, art is the card and the numbers are gems on its corners: cost on one corner, power on
  the other, each in its own colour. [seen: steam-snap-desktop.png, hearthstone-cards-desktop.png]

## Motion and feedback

- **Ambient loop, slow and low-contrast.** The Snap hero is a looping background. The speed lines
  and light bursts pulse while the logo and characters stay still. Nothing loops behind data.
  [seen: snap-desktop-motion.webm, snap-motion-contact.png]
- **Hover is fast and rich.** Blitz's dark tooltip was already showing 700 ms after the pointer
  arrived, with the plain text and a stat row (win rate, games, pick rate) in bold numerals. The
  Hearthstone library shows a dark keyword tooltip next to a card. [seen: blitz-desktop-hover.png, hearthstone-cards-desktop.png]
- **[known] Numbers count, they don't swap.** Snap's location power and Hearthstone's health tick
  to their new value. Damage shows a burst with the number over the target, then the stat turns red
  while it is below its maximum.
- **[known] Things anticipate, then land.** A card lifts and grows a little when you touch it, then
  drops into place with a short overshoot. A played card makes a quick impact flash. Ending the
  turn is one big, glowing button that changes state when no moves are left.
- **[known] The gesture belongs to the player; the result belongs to the game.** The touch response
  comes at once (under 100 ms). The outcome animation plays after it (300–600 ms).

## Typography

- **Two families.** A display face for titles and logos: condensed, heavy, often italic and in caps
  (Snap, MTG Arena), or a serif with character (Hearthstone, the League tagline). A clean sans for
  data (Blitz, Untapped, Steam). [seen: snap-desktop.png, mtga-desktop-scroll.png,
  blitz-desktop.png]
- **Small caps labels, big numbers.** Labels such as «WINRATE · MATCHES · AVG DURATION» are small,
  in caps, tracked out and muted. The value under each label is two or three times larger, bold,
  with tabular numerals. [seen: untapped-mtga-desktop.png, blitz-desktop.png]
- **Number colour carries meaning.** Green means good or positive, red means negative, and white is
  neutral. Gold appears on a few emphasised values. [seen: blitz-desktop-scroll.png,
  untapped-mtga-desktop.png]
- **Numbers on game objects are drawn, not typed.** They are heavy numerals with an outline or a
  bevel inside a gem shape, readable over any art. [seen: steam-snap-desktop.png,
  hearthstone-cards-desktop.png]

## Density

- **The companion apps are dense, but grouped.** Blitz holds about 40 data points above the fold.
  They read because each group is a panel with a small title, and a stat strip (six numbers
  separated by thin dividers) comes first. [seen: blitz-desktop.png]
- **One hero number per group.** A deck row shows three stats, and only the win rate is coloured.
  [seen: untapped-mtga-desktop.png]
- **Tier colour sits on the left edge.** A thick coloured bar with a letter (A green, B olive,
  C amber) lets the eye scan down the left side. [seen: untapped-snap-desktop.png]
- **On a phone, stats wrap into a 3-column grid.** The panels and the hierarchy stay the same.
  [seen: blitz-phone.png]

## Colour

- A dark tinted base, one brand accent for the main call to action (Snap violet, Hearthstone
  purple, League gold, Blitz red), and one secondary metal (gold) for "special".
- **State colours are few and consistent:** green good, red bad or damage, gold premium or
  selected, cyan or blue for information and mana. The MTG Arena and Untapped colour pips use the
  game's own colour wheel as an icon set. [seen: untapped-mtga-desktop.png]
- **Rarity and tier use a ladder of hue and brightness,** never hue alone. The Hearthstone gem
  under each card is the rarity. [seen: hearthstone-cards-desktop.png]
- **Saturated colour is spent on art and on the one thing that matters now.** The chrome around it
  is greyed. [seen: blitz-desktop-hover.png]

## What makes it feel alive

1. Something always responds: a hover, a press and a change each have their own small reaction.
2. Choices look physical: a chosen option glows, an unavailable one goes dim and desaturated.
3. Numbers move to their new value; they don't swap.
4. Art is present but dimmed behind data, so the screen has a place and a mood, not a spreadsheet.
5. The base is warm or tinted, never pure neutral grey. Lighting has a centre.

## Apply to «Il mio turno»

Rules a designer can build on today's turn screen (HP, AC, initiative, the action, bonus-action and
reaction economy, spell slots, the list of actions and spells).

1. **Base and art.** Use a deep tinted base (blue-black or warm brown-black), with panels 1–2
   steps lighter on the same hue. Put the character's portrait or class art behind the header
   only: 10–15 % opacity, fading to the base colour. No art behind the action list.
2. **The vital strip comes first.** Show HP, AC and initiative in one strip, like the Blitz stat
   strip: a small caps label in a muted colour above a big tabular numeral (28–36 px on a phone),
   with thin dividers. Only HP gets colour.
3. **HP loss animates in two layers.** The number counts down in about 400 ms (ease-out). The bar
   front drops at once, and a red "ghost" segment drains after a 300 ms pause, over 500 ms. The
   number flashes red for 150 ms. Healing counts up with a green ghost that grows ahead of the bar.
   Below half HP the number turns amber; below a quarter, red.
4. **The economy pips are physical tokens.** Action, bonus action and reaction are three gems.
   Available means full colour, a soft glow and a 1 px light rim. Spent means desaturated, at 35 %
   opacity, with no glow. Spending takes 200 ms (a scale to 0.9, then the colour drains). A new
   round refills them with a short 250 ms stagger.
5. **Spell slots work the same way:** one gem per slot, grouped by level, with the level as a small
   numeral over each group. Spent slots dim; they never disappear.
6. **A tappable number answers the touch.** On press, scale to 0.96 in 80 ms. On release, spring
   back to 1 with a light overshoot (about 200 ms), then open the explanation popover (PRINCIPLES 5).
   On desktop, hover lifts the brightness by about 8 % and shows a 1 px rim at once.
7. **Each action row uses the "art thumbnail plus data" pattern:** a 40 px icon or art tile, the
   name in the sans face, and the key numbers on the right as a mini stat row (to-hit, damage dice,
   cost in gems). The action's cost gem appears on the row; if the cost cannot be paid now, the
   whole row dims like an unchosen Blitz rune.
8. **One clear "next step".** The suggested action (when advice is on) is the only glowing row.
   Everything else is calm. «Fine turno» is a single large accent button. When all three pips are
   spent, it gains a slow 2 s breathing glow.
9. **The type pair.** Use a display face (condensed or characterful serif) only for the character
   name and the screen title. Every number and label uses the data sans with tabular figures.
   Labels are caps with +6–8 % tracking.
10. **A small colour vocabulary, used everywhere:** green for healing and good, red for damage,
    gold for selected or special, blue for spell and slot, and one brand accent for the main
    action. Colour never carries meaning alone; a shape or a word always goes with it.
11. **Readable at arm's length.** The vital numbers stay legible at about 60 cm on a phone lying on
    a table: at least 28 px, with contrast of at least 7:1 against the panel. Glows and art never
    reduce the contrast behind text.
12. **Reduced motion.** With `prefers-reduced-motion`, count-ups become instant value changes with a
    150 ms colour fade. The ghost drain, the breathing glow and every ambient loop switch off.
    Nothing important depends on motion.

### Avoid

- **Ornamental chrome on data.** Bevels, metal frames and parchment belong to game objects, such as
  a spell card in its detail sheet. On the turn strip they look cheap and steal contrast.
- **Glow everywhere.** When three things glow, nothing is "now". Keep one glowing thing per screen,
  plus the available pips.
- **Busy art or loops behind numbers.** They look alive in a store shot and hurt at a real table
  under bad light. Ambient motion stays in the header and stops when the player interacts.
- **Long or blocking animations.** Nothing should make the player wait for the next tap. A turn at
  the table is fast, and the DM is waiting. Keep it under 600 ms, always interruptible.

## Sources

Captured 2026-12-10. Files are in `artifacts/visual-review/style-lab/game-clients/` (git-ignored).

| Product                    | URL captured                                        | Local files                                                                                                  |
| -------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| MTG Arena                  | https://magic.wizards.com/en/mtgarena               | mtga-desktop.png, mtga-desktop-scroll.png, mtga-desktop-scroll2.png, mtga-phone.png                          |
| MTG Arena (store)          | https://store.steampowered.com/app/2141910/         | steam-mtga-desktop.png                                                                                       |
| League of Legends          | https://www.leagueoflegends.com/en-us/              | lol-desktop.png, lol-desktop-scroll.png, lol-phone.png                                                       |
| Marvel Snap                | https://marvelsnap.com/                             | snap-desktop.png, snap-desktop-scroll.png, snap-phone.png, snap-desktop-motion.webm, snap-motion-contact.png |
| Marvel Snap (store)        | https://store.steampowered.com/app/1997040/         | steam-snap-desktop.png                                                                                       |
| Hearthstone                | https://hearthstone.blizzard.com/en-us              | hearthstone-desktop.png, hearthstone-desktop-scroll.png, hearthstone-phone.png                               |
| Hearthstone (card library) | https://hearthstone.blizzard.com/en-us/cards        | hearthstone-cards-desktop.png, hearthstone-cards-phone.png                                                   |
| Blitz.gg                   | https://blitz.gg/lol/champions/ahri/build           | blitz-desktop.png, blitz-desktop-scroll.png, blitz-desktop-hover.png, blitz-phone.png                        |
| Untapped.gg (stand-in)     | https://mtga.untapped.gg/constructed/standard/decks | untapped-mtga-desktop.png, untapped-mtga-phone.png                                                           |
| Untapped.gg (stand-in)     | https://snap.untapped.gg/en/meta                    | untapped-snap-desktop.png, untapped-snap-phone.png                                                           |
| Mobalytics                 | https://mobalytics.gg/lol/champions/ahri/build      | none: bot check, not bypassed                                                                                |
| Moxfield                   | https://moxfield.com/decks/public                   | none: blocked, not bypassed                                                                                  |
