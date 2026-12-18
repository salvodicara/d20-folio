# d20 Folio style brief: "Lanterna" v3 (final, 2026-12-18)

The prototype builder follows this brief tonight. There is no image generation and no production
code. v3 answers two independent design reviews; the two earlier drafts are not kept in the repo.
The screen structure follows `screen-map.md`, except
that the diary moves into the menu (§5). Reference captures are kept outside the repo, for our eyes only.

Evidence tags: **[seen]** means a capture we looked at tonight. **[prior]** means the earlier
research document, whose files are gone. **[known]** means general knowledge, not captured. MTG
Arena's in-client screens and all of D&D Beyond are [known] only. Every timing is our own value.

## 1. References

| #   | Product · screen                                                                     | Pattern we take                                                                                                           | Why                                                     |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | Hades · Boons [seen; capture kept outside the repo]                                  | Painterly art next to flat, crisp UI. A gem icon, the name, a rules line with a **bold keyword**, the value at the right. | Warmth from art, not from chrome; our spell row.        |
| 2   | Slay the Spire · gallery [seen; capture kept outside the repo]; StS2 intents [known] | Readable silhouettes. Effects side by side.                                                                               | Condition chips and glyphs.                             |
| 3   | LoL client · Champion overview [seen; capture kept outside the repo]                 | Art fades to dark under a text column. Small underlined tabs. Neutral dark chrome.                                        | Presentation sheet; neutral surfaces.                   |
| 4   | LoL · Spell hover [seen; capture kept outside the repo]                              | Name, then cost and cooldown; numbers coloured in the text.                                                               | Explanation and spell detail.                           |
| 5   | LoL client · Profile [seen; capture kept outside the repo]                           | A level badge on the emblem.                                                                                              | The compact identity mark.                              |
| 6   | LoL · Hextech [known, Riot Nexus 2016]                                               | The accent is reserved for game actions. Parchment "dated quickly".                                                       | Amber only for the primary action and the current turn. |
| 7   | Riot · "Clarity in League" [known, read]                                             | Attention scales with impact. Permanent glow hides state.                                                                 | No pulsing prompts.                                     |
| 8   | Diablo IV · Tooltip [seen; capture kept outside the repo]                            | The total, then indented parts, then a green delta.                                                                       | Explanation layout.                                     |
| 9   | Diablo IV · Rarity rework [known]                                                    | Rarity as a border plus the name colour.                                                                                  | Calm inventory.                                         |
| 10  | CK3 / Victoria 3 · Nested tips [known, dev diary 29]                                 | Underlined terms open deeper explanations.                                                                                | The explanation stack (§5).                             |
| 11  | Honkai: Star Rail · Character details [seen; capture kept outside the repo]          | Icon, label and right-aligned value; no boxes.                                                                            | Vitals layout only.                                     |
| 12  | Legends of Runeterra · Card zoom [seen; capture kept outside the repo]               | A cost gem on the corner.                                                                                                 | Slot cost.                                              |
| 13  | MTG Arena · Hand [known]                                                             | Touch, lift, land.                                                                                                        | Press feedback.                                         |
| 14  | MTG Arena · Web [seen; capture kept outside the repo]                                | One saturated action button on a dark field.                                                                              | The single amber button.                                |
| 15  | Blitz.gg [prior]                                                                     | Labels over big tabular numbers.                                                                                          | Vitals.                                                 |
| 16  | Untapped.gg [prior]                                                                  | Art under a dark scrim behind a row.                                                                                      | Text over art.                                          |
| 17  | Marvel Snap · Apple "Behind the Design" [known, read]                                | Big moments get a show; routine ones stay quiet.                                                                          | Only level-up celebrates.                               |
| 18  | Path of Exile 2 · Forum complaints [known]                                           | Faded labels; terms with no underline.                                                                                    | Anti-example.                                           |
| 19  | D&D Beyond · Actions, Spells, HP, rests [known]                                      | Action groups, spells by level, the Heal/Damage field, rest dialogs.                                                      | Function only (`screen-map.md` P5, P6, P9, P12).        |
| 20  | iOS sheets / Material 3 / WAI-ARIA APG disclosure and dialog patterns [known]        | A detent sheet with back navigation; easing; focus moves and returns.                                                     | The explanation stack on all devices.                   |

## 2. Direction: "Lanterna"

**Mood.** Folio is a modern, neutral-dark game client. The warmth does not come from brown
surfaces or gold trim. It comes from three things that light the dark:

- **The painted art.** Class emblems and spell, item and action icons glow like embers on black.
- **A class-tinted pool of light** behind the character's identity at the top of the screen.
- **The amber flame** on the one thing to do now: the current turn and the primary action.

Everything else is calm charcoal, crisp type and readable silhouettes. Surfaces are flat but
tactile: they press in, and they lift on hover. There is no realism, no texture and no ornament.

**Today vs new: the same combat screen** (today = our own capture of the combat screen, kept outside the repo; new = phone
§5 and desktop three columns). Every row also holds with no portrait.

| Element            | Today (rejected)                                    | New                                                                                                                                                                                                                            |
| ------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Base               | Brown-black #0c0a07 with gold-framed panels         | Neutral charcoal #131211, frameless panels                                                                                                                                                                                     |
| Identity           | A round portrait medallion with a green HP ring     | Class emblem (painted) with a level badge, in a class-tinted light pool                                                                                                                                                        |
| Accent             | Gold everywhere: frames, headings, tabs, hex badges | Amber only on the current turn band and one primary button                                                                                                                                                                     |
| Type               | Alegreya serif for all text, Cinzel caps headings   | Archivo for everything; names in Archivo Expanded 800                                                                                                                                                                          |
| AC / initiative    | Gold hexagon and shield badges                      | Inline glyph, value and label, no frame                                                                                                                                                                                        |
| Panels             | Coloured header bars (purple, gold, red)            | No header bars; small sentence-case labels                                                                                                                                                                                     |
| Turn               | 129, combat only                                    | First item of the content (129), sticky 48 px strip once scrolled away; amber top edge, title and active marker. Row 1: «Il tuo turno» over «Round 1», «Fine turno». Row 2: four equal indicators with «disponibile» / «usata» |
| Ornament           | Corner studs, hairlines, carved frames              | None; only grain-free flat surfaces with a pressed state                                                                                                                                                                       |
| Without a portrait | The medallion is empty or generic                   | The emblem plus the class light carry the identity unchanged                                                                                                                                                                   |

**Display face decision: Marcellus is dropped.** It is a Trajan-style capital serif from the
same family as Cinzel, which the rejected app uses, so it would read as the old app. Names and
titles use **Archivo at width 112 and weight 800**: contemporary, game-client sharp (close to the
LoL client's modern sans titling), and one family with the body text. The D&D voice comes from
the art, not from a period typeface.

## 3. Tokens

**Colour** (contrast on `bg-2` unless stated; every pair was computed):

| Token                             | Hex                                   | Role                                                                        | Contrast                       |
| --------------------------------- | ------------------------------------- | --------------------------------------------------------------------------- | ------------------------------ |
| `bg-0` / `bg-1` / `bg-2` / `bg-3` | #131211 / #1B1A18 / #242220 / #2F2C29 | Ground / panels / rows and popovers / hover                                 | —                              |
| `ink` / `ink-2` / `ink-3`         | #F2EFEA / #CFC9C0 / #A39D94           | Text / secondary / labels                                                   | 13.8 / 9.6 / 5.9 (5.2 on bg-3) |
| `amber`                           | #F5A83C                               | **Only** the primary button (text #1E1206, 9.2:1) and the current-turn band | 8.0                            |
| `action`                          | #F2EFEA, circle ●                     | Action token                                                                | 13.8                           |
| `bonus`                           | #43CFB2, diamond ◆                    | Bonus Action                                                                | 8.2                            |
| `reaction`                        | #C1A3FF, triangle ▲                   | Reaction                                                                    | 7.5                            |
| `arcane`                          | #79B8FF, hexagon ⬢                    | Slots, spell DC and attack, concentration                                   | 7.6                            |
| `heal` / `dmg` / `temp`           | #63DE9C / #FF6F61 / #AFC8EA, striped  | HP fill and healing / damage, HP at or below 25 % / temp HP                 | 9.4 / 5.8 / 9.3                |
| `spent-ink`                       | #A39D94                               | Used token word «usata» (round 3: `ink-3`)                                  | 5.9                            |

- **Spent and unavailable:** the same shape dimmed plus «usata» (round 3; the slash read as "forbidden"). A slot is a
  hollow hexagon. A spell you cannot pay for keeps full-colour text, a greyscale art tile and
  «Nessuno slot». It stays tappable. There is never opacity on a whole component.
- **Class light pools:** a radial gradient at 12 % alpha behind the top bar and vitals, or the
  desktop left column.
  - Barbarian #E0603A, Bard #E8A23C, Cleric #F2C66B, Druid #7FBF5A;
  - Fighter #D98C4A, Monk #5FBFB0, Paladin #F0C860, Ranger #8FB65A;
  - Rogue #9A8FB8, Sorcerer #E8644E, Warlock #B07ACF, Wizard #6FA8E8.

**Interactive states** (distinct by shape, not only colour):

| State                                | Treatment                                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover (pointer only)                 | Background goes to `bg-3`, 140 ms                                                                                                                                                                       |
| Pressed                              | Inner shadow inset 0 2px 4px rgba(0,0,0,.5) and scale 0.97                                                                                                                                              |
| Selected (active tab, chosen option) | A 3 px `ink` bar on the leading edge (bottom for tabs), `bg-3` fill and text weight 600. Never amber.                                                                                                   |
| Focus (keyboard)                     | A double ring: 2 px `bg-0` gap, then a 2 px #FFFFFF ring (18.7:1 on bg-0). On the amber button the dark gap separates the white ring from the fill (9.4:1). It is never confused with the selected bar. |
| Disabled                             | Not used for rules limits (those use «… comunque»). Only for empty forms: `ink-3` text, with no reduced opacity.                                                                                        |

**Type** (Archivo variable, OFL, Google Fonts; Italian accents are in basic Latin):

- **Names and titles:** wdth 112, weight 800, tracking −0.01em.
  - Character name 18 in the phone top bar, 32 on the presentation sheet, 32 on desktop.
  - Detail titles 22.
- **Body:** 400 at 16/24. Row names 600 at 16.
- **Labels:** 600 at 13–14, sentence case. Uppercase is only for PF, CA and CD.
- **Numbers:** normal width, weight 700, tabular figures. HP 28 px in the header, vitals 20, row
  values 17.
- **No truncation.** Wrap to two lines, and if needed swap to a shorter true form at a
  breakpoint («Iniz.» instead of «Iniziativa»).

**Space and size:**

- A 4 px base, with steps 4, 8, 12, 16, 24 and 32.
- **Every control is at least 44×44 px,** and phone rows are 56 px or more.
- **Radius:** pills 999, rows and popovers 10, sheets 20, art tiles 8.

**Surfaces:**

- A panel is `bg-1` with no border.
- A popover is `bg-2` with a 1 px rgba(255,255,255,.08) border and a shadow of 0 12px 32px
  rgba(0,0,0,.6).
- **No grain, no glass, no gradients** except the light pools and the scrims over art.

**Text over art:** a scrim from `bg-0` at 88 % to 0 % under any text, plus a text-shadow of
0 1px 2px rgba(0,0,0,.8).

**Icons:**

- **game-icons.net** (CC BY 3.0) silhouettes for game concepts. Credit the authors (mostly Lorc
  and Delapouite) on a Credits screen and in a PROVENANCE file.
- **Lucide** (ISC) for chrome.
- **No emoji.**

## 4. Art: sample board and admission rule

**The house painterly style, defined from the existing set** (`public/assets/art/*`, 192 px webp):

- **Subject:** one centred subject on pure black.
- **Light:** the subject is lit from within by a single hue (an ember glow), with soft wisps.
- **Silhouette:** a clear, simple outline that fills 60–80 % of the tile.
- **Lines:** painterly, with no hard outline stroke.
- **Detail:** low, with no scene and no background.

**Sample board** (build it first, on `bg-1`, at 96 px and 40 px side by side; the result checked
at 40 px is a capture kept outside the repo):

| Slot     | File                                                    | At 40 px                                                | Verdict                                                                                                                                             |
| -------- | ------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Emblem   | `class/bard.webp`                                       | The lute reads clearly                                  | **Pass**: the identity mark                                                                                                                         |
| Icon 1   | `equipment/dagger.webp`                                 | A crisp silhouette                                      | **Pass**                                                                                                                                            |
| Icon 2   | `spell/healing-word.webp`                               | A heart, clear                                          | **Pass**                                                                                                                                            |
| Icon 3   | `spell/thunderwave.webp`                                | A swirl that reads as a wave                            | **Pass**                                                                                                                                            |
| Portrait | a test-fixture portrait (capture kept outside the repo) | A semi-realistic painted figure on a teal studio ground | **Fail**: realism near BG3, and a different style family (a collage with the icons). **The prototype uses the emblem only; no portraits anywhere.** |

**Admission rule** for every other icon: it is used at 40 px only if its main subject still reads
as a silhouette at 40 px.

- **Typical failures:** busy faces and multi-element scenes, for example `monster/frost-giant`,
  `feature/druid-archdruid`, `subclass/thief`, `action/dash`. A failing icon shows at 56 px in
  its detail, and its row uses the game-icons.net glyph at 24 px instead.
- **Not used:** room backdrops, the `*-scene` backgrounds and the textures. They are
  scene-painting realism, and they are the old app's look.

## 5. Layouts and components

**Breakpoints:**

- **Phone (under 600 px).**
- **Tablet (600–1023).** The same bands, then two content columns: Principale on the left, the
  active tab on the right. Top tabs replace the bottom tabs. From 900 px up, details open in a
  400 px side panel.
- **Desktop (1024 and up).** Three columns as in `screen-map.md` §1.2. The light pool sits
  behind the left column.

**Amendments (coordinator, after the final review; they override the rest of this brief):**

1. **Slots readable by a newcomer:** the levels are explicit, «1°: 3/4 · 2°: 2/3 · 3°: 2/2», never
   «⬢ Slot 3/4 · 1/2». If they do not fit, the control scrolls horizontally; it is never abbreviated.
2. **Conditions by name:** a status band appears when needed and names each condition
   («Avvelenato», «Prono»); a «+n» counter appears only after two. Concentration names the spell:
   «Concentrazione: Invisibilità».
3. **Turn start as visible text:** «Il tuo turno · Round 1» is written above the turn resources,
   not only implied by the amber line.

**Phone at 390×844, in combat on your turn** (content width 358 with 16 px margins; measured in
the prototype after the art pass of §9, with one status row):

| Band             | H                    | Content and widths                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status bar       | 34                   | The phone's own clock and battery (frame only)                                                                                                                                                                                                                                                                                                                                                                          |
| Top bar          | 88 (round 3)         | Identity scene, no frame: ‹ back 36 · emblem 62 with level badge · a 190 px wizard sigil cropped by the bar, in a concentrated blue class light · «Mirel Vesk» Spectral SC 25/30 ivory over «Mago 5 · Invocatore» 14 · search and menu stacked                                                                                                                                                                          |
| Vitals           | 82 (art pass)        | HP gauge (PF «24/37» 34 px; an 11 px bar over the 37 maximum with a visible empty track, then a separate azure segment after a 4 px gap, labelled «9 temporanei») · CA 86 · Iniz. 56 · Vel. 66, each a 44 px-high target                                                                                                                                                                                                |
| Controls         | 56                   | **«Danni/Cure» 130×44** · slots «⬢ 1°: 3/4 · 2°: 2/3 · 3°: 2/2» 220×44 (opens slots and «Lanciati»; scrolls horizontally if a level is added)                                                                                                                                                                                                                                                                           |
| Status band      | 50, only when needed | Named chips: «Sanguinante», each condition by name, «Concentrazione: Invisibilità», «Ispirazione Eroica», then «+» for the conditions sheet. A «+n» counter after two conditions. When the row overflows it scrolls, with a fade at the right edge                                                                                                                                                                      |
| Initiative strip | 48, combat only      | «17 Mirel · 12 Ogre 68/68 · 9 Brenna Invisibile»; the current creature has a metal outline; on your turn the outline is amber (round 3)                                                                                                                                                                                                                                                                                 |
| Turn             | 129, combat only     | First item of the content, sticky: once the list scrolls it collapses to a 48 px strip («Il tuo turno», three small shapes, «9 m», «Fine turno»). Amber on the top edge, the title and the active character in the order. Row 1: «Il tuo turno» over «Round 1», «Fine turno» 44 px command with an amber edge. Row 2: four equal indicators (Azione, Bonus, Reazione, movement), each word over «disponibile» / «usata» |
| Content          | 422 incl. the turn   | The active tab in combat with one status row; the turn band is its first item, so it never covers a row                                                                                                                                                                                                                                                                                                                 |
| Bottom tabs      | 64                   | Principale · Azioni · Incantesimi · Inventario · Privilegi: icon 24 + label 13                                                                                                                                                                                                                                                                                                                                          |

«Fine turno» moved from a separate 56 px dock into the turn band's first row, away from the
tokens: it is still separate from them, and the move pays for the new turn text and the status
band. Out of combat the strip and the Turn band disappear, and the content grows to 470 px. The art-pass identity block costs 32 px of content in exchange for character presence (§9).

At **200 % text zoom**:

- the header is no longer sticky and scrolls away;
- the vitals become two rows (HP; then CA, Iniz., Vel.);
- the controls wrap;
- the tabs show icons with labels in the overflow menu.

Nothing clips; the first action is reached by scrolling.

**Long names:** row names wrap to two lines («Individuazione del Magico», «Tiro salvezza su
Costituzione»), and the row grows to 72 px. A character name over two lines uses its short form
in the top bar, and the full form on the presentation sheet.

**Explanation stack (phone and desktop, same behaviour):**

- **Trigger.** Every explainable value is a `button` with a 1 px dotted `ink-3` underline, 4 px
  offset. Its accessible name is «Classe armatura 13, spiegazione disponibile». Enter, Space or
  a tap opens it.
- **Phone.** A bottom sheet (`role="dialog"`, about 60 % tall). Focus moves to its title.
- **Desktop.** A popover anchored to the value (`role="dialog"`, non-modal). Focus moves to its
  title.
- **Contents.** The total, then the named parts, then the source «SRD 5.2.1 · Classe armatura»,
  the short rule, «Quando si usa», and the hand-written marker.
- **Deeper terms** are buttons inside the text. Enter or a tap opens them **in the same
  surface**, with a «‹ Classe armatura» back button at the top. Focus moves to the new title.
- **Back.** «‹», Backspace on desktop or the system back on phone goes up one level and puts
  focus on the term that opened it.
- **Esc** closes the whole stack and returns focus to the original value.
- **Desktop only.** A mouse hover of 400 ms shows a read-only preview tip. It is never the only
  way in.

**Components:**

- **AC, Initiative, Speed.** An inline glyph, value and label; no frame.
- **HP.** The number, a 6 px bar (`heal`, then `dmg` at or below 25 %), and the striped temp
  segment. A «Sanguinante» chip appears at or below half. «Danni/Cure» opens P9 with Danno
  pre-selected.
- **Principale tab.** Abilities in a 3×2 grid: the label at 13 px, the modifier at 24 px, the
  score and save in `ink-2`. Skills as a list with a proficiency mark, the name and the value.
- **Action and spell rows.** A 38 px (phone) / 44 px (desktop) art socket, or the glyph by the admission rule. Then the name
  (wraps), one rules line with a bold keyword, and at the right the value plus the cost shape.
  Tapping opens the card with «Usa» or «Lancia», which is the screen's one amber button.
- **Turn tokens.** Available: the filled shape in its colour plus «disponibile». Used: the same
  shape dimmed plus «usata» (a slash read as "forbidden", round 3). The Reaction explanation says it returns at the start of your turn.
- **What to roll.** A pill with the d20 glyph and «Tira 1d20+5 · contro CA 15». The d20 field
  (56 px, numpad) is optional for attacks and required for the pending rolls (P10). The outcome
  «18 · Colpito» replaces the field.
- **Rest.** A full-height sheet with the choice of short or long rest. Hit Dice are die-glyph
  chips, one at a time, each with a field. The amber button is «Concludi riposo».

## 6. Motion grammar

| Token                  | Value                                               | Use                                                   |
| ---------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| `ease-out` / `ease-in` | cubic-bezier(0.16, 1, 0.3, 1) / (0.3, 0, 0.8, 0.15) | Entries / exits                                       |
| `spring`               | cubic-bezier(0.34, 1.56, 0.64, 1)                   | Press release                                         |
| `t-press`              | 80 ms down, 160 ms back                             | Scale 0.97                                            |
| `t-fast`               | 140 ms (exit 100)                                   | Popover, chips, state colour                          |
| `t-base`               | 220 ms (exit 160)                                   | Sheet, side panel, stack push and pop (a 16 px slide) |
| `t-turn`               | 250 ms                                              | The amber band wipes in                               |
| `t-show`               | 1200 ms, skippable                                  | Level-up only                                         |

- **What animates.** Movement animates only transform and opacity. State changes (colour,
  background, border, shadow) take at most 140 ms. Never animate size or layout; the HP bar uses
  `scaleX`.
- **Values update at once.** There is no count-up.
- **Damage has one effect.** The bar drops and its ghost drains in 400 ms; the toast says «−8
  fuoco · Annulla».
- **Spending a token or slot** is a 140 ms cross-fade to the spent shape.
- **Turn start** is the 250 ms amber wipe. The tokens return at once.
- **No stagger or entry animation** on lists, filters or tabs; they swap with a 100 ms fade.
- **Level-up:** a light sweep around the emblem, then the «Novità» rows 40 ms apart; a tap
  skips it.
- **Detail open:** a View Transitions morph of the art tile. The fallback is a 120 ms cross-fade.
- **Reduced motion:** every movement becomes a 120 ms cross-fade; there is no ghost and no wipe.

## 7. Anti-patterns

- **The old app:** brown surfaces, gold trim, Trajan or Cinzel-style capitals, a medallion
  portrait, coloured panel headers, textures.
- **BG3 realism:** realistic portraits and scene backdrops.
- **A style collage:** art outside the house style in §4.
- **A gacha look:** gem soup, violet night skies, glow everywhere.
- **Stat tiles:** no boxes around stats.
- **AI-slop tells:** purple gradients, glass cards, emoji, centred layouts, lorem ipsum.
- **Talking about the app:** no captions about how it works.
- **In-app dice:** none.
- **Pushing the turn:** no pulsing prompts.
- **State shown by opacity:** no opacity-only states, and never amber for selection.
- **Bad type:** no labels under 13 px, no uppercase sentences.

## 8. Keep and drop from `design/game-client-turn` (a2db5e399)

No owner verdict on the arena or lobby prototypes was found.

**Keep:**

- the ghost HP drain;
- physical tokens;
- press-and-spring;
- the `core.css` easing;
- `core.js` as a scaffold;
- rows with an art tile and the value at the right;
- slot gems grouped by level.

**Drop:**

- the card hand;
- the boxed stat tiles;
- the cyan and navy;
- caps names and Marcellus;
- the big hero during play;
- the pulsing «Fine turno»;
- count-ups, the shake and the floating numbers;
- the portraits;
- every in-app dice roll.

## 9. Art-direction pass (2026-12-18, after the art-director review)

The first build organised the sheet but read as a dark productivity tool with fantasy icons. This
pass builds the world around the same structure; it overrides earlier sections where they differ.
§10 (round 3) overrides this section for the identity (no frame, a scene), materials and the turn band.

- **Character presence.** Desktop header is a 140 px band with a framed identity plate; the phone
  has an 88 px identity block before the values. The class emblem is 64–72 px, set on an engraved
  sigil (concentric rings and compass ticks, drawn as a dark cut plus a lit edge) and a soft
  class-tinted light. No glow under numbers.
- **Frame grammar.** Bevelled 6 px corners, a 1 px burnished-metal hairline and two small lozenge
  terminals on the top edge. Only the identity, the turn band and sheets wear the full frame;
  controls get bevelled corners and a hairline; lists stay open.
- **Materials.** Three levels in warm slate: ground `#0F0D0B`, panel `#26211C → #1C1915` with a
  lit top edge, control `#36302A → #2B2621`; a near-invisible grain on ground and panels.
- **Type.** Names and sheet titles in **Spectral SC** 600/700 (Production Type, OFL): carved
  small capitals that stay legible at 20 px, with full Italian accents; not Cinzel or Marcellus,
  which belong to the rejected app. Interface and rules stay in Archivo with tabular numerals.
- **Painted icons** sit in 36–44 px sockets: dark ground, inner border, and a halo blurred from
  the icon's own art. A selected row lights its name and socket.
- **The turn** is the loudest moment: a bevelled band with the class emblem, «Il tuo turno» over
  «Round N», an amber light on the top edge and a 280 ms entrance, then still. «Turno di Ogre» is
  the same band without amber, emblem or light.
- **HP** is the main gauge: a 34–40 px number, a 9 px bar, jade for life, azure for temporary HP
  with its own label («9 temporanei»), and «Sanguinante» as a drop symbol plus text.
- **Amber rule:** the primary action of a sheet and the current turn, nothing else. The primary
  button is amber with a lit edge, slight relief and a 2 px press; everything else is secondary.
- **Detail sheets** read as game cards: socketed art, title, meta line, a thin ornament, then
  effect → «Al tavolo» → action, with no box inside the sheet.
- **Motion tells what happened:** the spent slot's gem dims, the HP bar drains and the number
  swaps in place, the concentration chip loses its colour and goes out; an undo plays the same
  elements back. On phone these wait until the sheet closes. No continuous particles.
- **Undo** is an explicit diary event («Danni annullati») with the restored values listed under
  it; the original rows stay, marked «annullata».
- **Fixes:** cover «Totale» reads «non bersagliabile direttamente», not an AC bonus; «Azione usata»
  appears only during your turn; turn-economy shapes carry their word wherever they appear;
  secondary text is brighter (`#BDB3A5` / `#DDD5C8`) and one step larger.

## 10. Round 3 (2026-12-18, after the second art-director review)

The review asked for composition, materials and scale, not more gold frames.

- **Header as a scene.** No plate and no frame. A large wizard sigil (rune ring, eight-pointed
  arcane star, sparks), cropped by the bar's edges, sits in a concentrated blue class light. The
  class reads with the text covered. Desktop identity block 430 px, emblem 84 px; phone 62 px.
- **Surfaces by luminance and temperature.** Warm charcoal ground `#141312`; the fine texture sits only in the header scene;
  cooler slate panels and sheets `#1E2023`–`#2A2D32`; controls clearly lighter `#303338`–`#3A3D42`
  with a 1 px top reflection. Brown saturation removed. No texture behind small text.
- **Action rows.** Open rows, no box. Hover and selection slide a soft light across the row; a
  3 px metal mark at the left shows focus and selection. Sockets 44 px on desktop (38 phone),
  dark inner border and a local top gloss. Name 16 px, rules line 14 px.
- **Turn band in the flow** (see the band table). The phone regression where it overlaid the
  list is gone.
- **HP bar:** see Vitals. **Damage sheet:** the title is the event («18 danni subiti» with the
  damage icon), then a three-line breakdown, then concentration as its own block with the CD and
  a large result («7 Fallito»). **Diary:** «Resoconto» sits in the title row.
- **Contrast:** ivory `#F4EFE6` for what you read to play, warm grey `#D6D0C6` for secondary,
  `#827D76` only for undone or used. Every dotted underline opens an explanation: a script clicked all 77 on the phone tabs in combat and each opened one.
- **Primary button** moved from saturated orange to metal-amber `#F2CD86 → #E7B25A → #C79142`
  with dark ink. Level-up reads «Incantesimi preparati: 10».

## 11. Round 4 (2026-12-18, final polish after the third review)

This section overrides the turn-token, turn-band and control lines in §5, §9 and §10.

- **Undo shows what came back.** After «Annulla» a confirmation toast with a green mark reads
  «Danni annullati · PF 24 · 9 temporanei · Concentrazione attiva». The concentration chip
  returns at full colour with a short blue glow (never from grey); temporary HP brighten.
- **Turn states at phone scale:** a filled disc in the resource colour when available, a dimmed
  check when used, always with the word. Movement shows only on your own turn. The compact strip
  shows the three marks with their words and «Fine turno» (44 px).
- **Flat resources and states.** Slots, chips and the initiative order are flat (a
  quiet fill and a hairline). Relief, lit edge and reflection stay on real commands (primary
  button, «Danni/Cure», «Fine turno», sheet buttons). Concentration is tinted blue as the active state; amber
  stays on the turn.
- **Action rows.** Sockets have a thin burnished edge and a local gloss; desktop groups have more
  space above their headings. Selection is a wash of the icon's own colour plus a short side mark.
- **Desktop class presence.** A very faint class light runs behind the whole top band and fades
  before the HP numbers; the engraved sigil is larger (380 px) and cropped by the band's edge.

## Sources read tonight

- Riot, "Clarity in League".
- Apple, "Behind the Design: MARVEL SNAP".
- Game Developer, "Contrast and user focus in an online CCG".
- Paradox, Victoria 3 dev diary 29.
- The Blizzard D4 update, via PC Gamer and BlizzardWatch.
- The Untapped StS2 guide.
- PoE2 forum threads 3617653 and 3860017.
- The interfaceingame.com galleries for LoL, Honkai, Genshin, Diablo IV, Hades, LoR and Slay the
  Spire.
- Game UI Database: blocked by a bot check, which we did not bypass.
