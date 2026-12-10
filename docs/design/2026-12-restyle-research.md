# Restyle research — what premium 2026 products look like (2026-12)

Research only: no design decisions here. Captures were taken on 2026-12-10 with headless Chromium
(1440x900 desktop, 390x844 phone) plus public press and App Store images. They live in
`.x-restyle/refs/<product>/`, which is git-ignored: **local-only captures, not in the repo.**

Every number carries a tag: **[m]** measured on the live page with `getComputedStyle`,
**[v]** stated by the vendor (docs, token files, release notes), **[e]** estimated from an image.
Marketing hero sizes (44–76px) are noted but do not feed the recurring numbers.

## Summary

The premium 2026 products share one recipe. They use a single neutral sans (Inter, Geist, SF,
a house grotesque) for every control and number, with weight and size doing the hierarchy and
tight negative tracking on headings. Dark themes sit on near-black, neutral or slightly cool
backgrounds (RGB 0–11, or cool slate 18–31) and step up in very small increments. Edges come from
1px white hairlines at 5–14% alpha, not from gold or colour. Radii are soft (6–8px controls,
12–20px cards, pills for nav). There is one accent, and it covers a tiny share of the screen.
Depth comes from layered soft shadows and backdrop blur on floating layers. Motion is short
(100–150ms). Even the game companions (D&D Beyond, Demiplane, Alchemy, Apple Games) keep the
fantasy in the **art and one display face**, while the working UI stays sans, flat and legible.
Our current look does the opposite on almost every axis: serif everywhere (Alegreya for body,
Source Serif for numbers, Cinzel titles), 0–4px radii, about 15 gold tokens with gold hairlines on
every panel, warm brown surface steps (`#0c0a07 → #15110b → #1d1810 → #2a2317`), parchment-tinted
text (`#f0e4cb`), and candle-lit backdrops behind working screens. No reference product themes the
whole working UI like a game menu; Foundry comes closest, and its v13 notes describe moving away from it.

## Product UIs

### Linear — `.x-restyle/refs/linear/home-desktop.png`, `home-scrolled.png`, `home-phone.png`

| Aspect  | Finding                                                                                                                                                                                                                                                         |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type    | Inter Variable everywhere [m]. App rows 13px w400, tracking -0.13px; group labels 12px [m]. Body 16/24 [m]. Odd variable weights: 510 buttons, 590 headings [m]. Hero 44px w590, -1% [m].                                                                       |
| Density | Sidebar row 28px high, radius 6px [m]. Icons 14–16px outline [m].                                                                                                                                                                                               |
| Colour  | Page `rgb(8,9,10)`; surfaces `rgb(9,10,11)` → `rgb(16,17,18)` [m]. Text `rgb(247,248,248)`, secondary `rgb(138,143,152)` [m]. Selected row is white 5% [m]. No brand accent in the UI; colour lives only in small entity icons (teal project, yellow star) [e]. |
| Radius  | Rows 6, buttons 8, app frame 20, nav pills 9999 [m].                                                                                                                                                                                                            |
| Depth   | 1px border `rgba(255,255,255,0.08)`; one large soft shadow `0 12px 64px` on the frame [m].                                                                                                                                                                      |
| Motion  | `background-color 0.15s cubic-bezier(0.25,0.46,0.45,0.94)`; nav colour 0.1s [m].                                                                                                                                                                                |

Premium because: total restraint. Grey on grey, perfect alignment, and colour only where it means something.

### Raycast — `.x-restyle/refs/raycast/home-desktop.png`, `home-scrolled.png`, `home-phone.png`

| Aspect  | Finding                                                                                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type    | Inter; GeistMono 12px for meta lines [m]. List text 12px at 60% white, detail labels 11px [m]. Hero 64px w600, -2% [m].                                                                                                                       |
| Density | Launcher list row 36px; detail key/value row 28px, radius 6 [m].                                                                                                                                                                              |
| Colour  | Page `rgb(7,8,10)`; detail rows white 2% [m]. Red brand colour appears only in hero art; the UI itself is neutral [e].                                                                                                                        |
| Radius  | Floating window 26, inner panels 12–19, rows 6, buttons 8 [m].                                                                                                                                                                                |
| Depth   | Floating window: `blur(30px)` + `0 16px 48px 8px rgba(0,0,0,.2)` + 0.5px dark ring [m]. Panels: 1px white 8% border plus a 0.5px inset top highlight (white 10–30%) [m]. Light button `#e6e6e6` with 2px dark ring and a soft white glow [m]. |
| Motion  | Dock icons lift on hover (observed); tooltips are small dark chips [e].                                                                                                                                                                       |

Premium because: a "lit from above" edge (inset top highlight) makes flat panels feel physical without ornament.

### Arc — `.x-restyle/refs/arc/home-desktop.png`, `home-scrolled.png`

Note: arc.net now says Arc shuts down on 2026-12-22 and points to Dia, its successor. The patterns are still a useful reference.
| Aspect | Finding |
|---|---|
| Type | Body ABC Oracle w350 [m]. Display serif (Exposure) 76px w600, -5.7%, used only for big titles [m]. |
| Colour | Light chrome; the whole sidebar takes a **user-chosen theme colour** (colour dots + dial picker) [e]. |
| Radius | Sidebar card 16, tabs 10, showcase tiles 32, buttons 12, pills 60 [m]. |
| Depth | Sidebar: `rgba(245,245,245,0.84)` + `blur(20px)` + 1px `rgba(60,60,67,0.29)` border + `0 20px 70px rgba(0,0,0,.4)` + 1.5px inset white highlight [m]. |

Premium because: personal tint and frosted layers. The product feels owned, not themed.

### Things 3 — `.x-restyle/refs/things/home-desktop.png`, `home-scrolled.png`, `press-meet.jpg`, `press-collage.png`

| Aspect | Finding                                                                                                                                                                                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type   | System font (SF Pro via `ui-sans-serif`) [m]. Site body 18/25.2; nav 15px w600 at 50% alpha [m]. App rows about 13px, section headers blue semibold [e].                                                                                                                  |
| Colour | Cool off-white page `rgb(242,245,247)`, text `rgb(48,51,54)` [m]. In the app, a light grey sidebar next to a white content pane [e]. The only saturated colour is small glyph icons per list (yellow star, pink calendar, teal stack, beige box); the accent is blue [e]. |
| Radius | Cards 18 [m]; window about 10; checkboxes rounded squares [e].                                                                                                                                                                                                            |
| Depth  | One very soft, long window shadow; no borders inside the app [e].                                                                                                                                                                                                         |
| Motion | Known for springy, physical transitions; not measurable from stills.                                                                                                                                                                                                      |

Premium because: generous whitespace and colourful icons the size of a fingertip. It won App Store Awards 2026 (Mac), per its site.

### Notion Calendar — `.x-restyle/refs/notion-calendar/home-desktop.png`, `home-scrolled.png`, `press-command-bar.webp`

| Aspect | Finding                                                                                                                                                                                              |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type   | NotionInter. Body 16/24, text `rgba(0,0,0,0.9)` [m]. Buttons 16px w500 [m]. Hero 64px w700, -3.3% [m].                                                                                               |
| Colour | Primary button near-black `rgb(25,25,24)`; secondary white with 1px `rgba(0,0,0,0.1)` [m]. Feature cards warm grey `rgb(246,245,244)` [m]. Events: pastel fill + saturated 3px left bar [e].         |
| Radius | Buttons 8, cards 12 [m]; command palette about 16 [e].                                                                                                                                               |
| Depth  | Stacked micro-shadows (`0 0.175px 1px α.01`, `0 0.8px 2.9px α.02`, …) [m]. Command palette: white card, large diffuse shadow, selected row grey with a blue left bar, keycap hints on the right [e]. |

Premium because: warm neutrals and stacked shadows so subtle they read as "paper on a desk".

### Vercel — `.x-restyle/refs/vercel/home-desktop.png`, `home-scrolled.png`

| Aspect | Finding                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type   | Geist Sans / Geist Mono [m][v]. Body 16/24, nav 14px [m]. Headings w400–450 with very tight tracking (-6%) [m].                                                                                                                                                                                                                                                                                               |
| Colour | Pure black page, text `rgb(237,237,237)`, secondary `rgb(161,161,161)`, default border `rgb(31,31,31)` [m]. The public token file (`vercel.com/geist/vercel-brand.css`) gives a 10-step OKLCH grey ramp (dark mode: 0 → 0.027 → 0.218 → 0.239 → 0.281 … L) and white-alpha borders at 7/9/13/14% [v]. Colour is semantic only (blue info, green ok, amber warn, red error); even chart colours are greys [v]. |
| Radius | Tokens: small 6, default 8 [v]. "Ask AI" button 6 [m]. Hero CTAs are pills [e]. Their guidelines: a nested radius stays concentric with its parent [v].                                                                                                                                                                                                                                                       |
| Depth  | Borders, almost no shadow; glow only in hero art [m].                                                                                                                                                                                                                                                                                                                                                         |

Premium because: a disciplined grey ramp in OKLCH. Every step is perceptually even.

### Apple Games (iOS/macOS 26) — `.x-restyle/refs/apple-games/press-app.jpg`, `press-hero.jpg`, `newsroom-scrolled.png`

| Aspect | Finding                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Type   | SF Pro; large bold page title ("Home") over art; event eyebrow in small caps with a game icon [e]. Newsroom site measures SF Pro Text 17/25, -0.374px [m].   |
| Layout | Full-bleed key art with a dark gradient scrim. Title, one line of copy and one glass "Play" pill sit on the left [e].                                        |
| Depth  | Liquid Glass: a floating pill tab bar (Home / Arcade / Play Together / Library) with a separate round search button, both translucent with a bright rim [e]. |
| Colour | The UI has no colour of its own; all colour comes from game art [e].                                                                                         |

Premium because: the art is the hero; the chrome is glass and gets out of the way.

## TTRPG companions

### D&D Beyond — `.x-restyle/refs/dndbeyond/appstore-ipad-actions.jpg`, `appstore-phone-abilities.jpg`, `characters.png`, `press-players-anywhere.jpg`, `press-players-header.jpg`, `home-desktop.png`

| Aspect   | Finding                                                                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type     | Roboto Flex for all UI [m]. Display serif (Majesty) **only** for page headings, 48px w700 [m]. Sheet: tiny bold all-caps labels (about 10px, tracked), big white numerals for stats [e]. |
| Colour   | Site page `rgb(18,24,28)` cool slate; cards `rgb(19,21,25)` [m]. Sheet: slate panels; one cyan accent for section headers and the HP bar; red for the primary/destructive action [e].    |
| Radius   | Site cards 20 and 8 [m]. Sheet boxes about 4–6; stat shields keep a game-shaped outline [e].                                                                                             |
| Depth    | Flat panels; a white outline glow marks rollable values [e]. 3D dice overlay; the roll result appears as a toast card at the bottom [e].                                                 |
| Ornament | Gold notched frames and red notched CTAs on marketing pages only, not inside the sheet [m][e].                                                                                           |

Takeaway: the market leader's sheet is a sans, slate, data-dense UI. Fantasy lives in shield shapes, dice and portraits.

### Demiplane (Nexus sheets) — `.x-restyle/refs/demiplane/home-desktop.png`, `press-nexus-cell.png`, `changelog.png`

The public site shows Pathfinder, Daggerheart and Cosmere sheets; no D&D 2024 sheet was confirmed.
| Aspect | Finding |
|---|---|
| Type | Barlow (a slightly condensed grotesque) for headings and body; Roboto in nav [m]. Changelog body 16/32, `rgb(193,196,210)`; h1 70px w700, -5% all caps [m]. |
| Colour | Page `rgb(27,28,34)`; one cyan accent `rgb(0,171,255)` [m]. Each game gets a skin: Pathfinder parchment + gold, Daggerheart navy + gold, Cosmere navy + gold frames [e]. |
| Radius | Buttons and nav 4 [m]. |
| Ornament | Ornate frames wrap the panels; the content inside stays sans and plain [e]. |

Takeaway: per-game skins prove that a thin themed frame over a neutral core scales. The frames also look busy; it is the most "2018" of the set.

### Foundry VTT v13 — `.x-restyle/refs/foundry/press-v13-dark.webp`, `press-v13-light.webp`, `v13-release.png`, `v13-release-scrolled.png`, `home-desktop.png`

| Aspect                        | Finding                                                                                                                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type                          | Website: Signika UI, Modesto Condensed + Amiri display [m]. App: condensed Signika about 13–14px in dense forms [e].                                                                                     |
| Colour                        | Website page `rgb(11,10,19)`, orange accent `rgb(238,155,58)` [m]. App: dark translucent panels over the map; red-tinted folder rows in the sidebar [e].                                                 |
| Vendor notes (v13 "Theme V2") | Light and dark follow the OS. UI "sharper" and "more modern". The sidebar becomes a collapsible "cabinet". Chat cards drop their backgrounds. "Clean feeling animations" without losing performance [v]. |

Takeaway: the most game-like tool is moving toward OS theming, less chrome and cleaner type.

### Alchemy RPG — `.x-restyle/refs/alchemy/home-desktop.png`, `home-scrolled.png`

| Aspect         | Finding                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Type           | nominee / nomineeExtended (wide geometric sans). Body 16/24 w500 [m]. Eyebrows and tabs 10–12px w900 caps, +0.3px tracking [m]. |
| Colour         | Page `rgb(22,24,31)`; gold-brown accent `rgb(138,108,60)` only on eyebrow labels and links [m].                                 |
| Radius / depth | Glass buttons: white 4% + `blur(8px)`, radius 14; cards radius 14 with a low-alpha white border; segmented pill tabs [m].       |
| Layout         | Full-bleed scene art behind the play UI; journal, party and scene lists float on it as dark translucent panels [e].             |

Takeaway: the "immersive" companion is still a modern glass UI: art behind, sans in front, gold as a tiny eyebrow.

## Cross-cutting

### Patterns to adopt (ranked)

1. **One sans for all UI and numbers**, with tabular figures; weight and size make the hierarchy. A display face is allowed for one or two title levels only (DDB, Arc).
2. **A neutral grey ramp with small, even steps** (OKLCH like Vercel, or RGB +1 to +8 like Linear). Elevation comes from lightness and hairlines, not from hue.
3. **1px white hairline borders at 5–14% alpha** on dark, black 10% on light, and a 0.5–1.5px inset top highlight on raised or floating layers (Raycast, Arc).
4. **One accent, used rarely**: selection, the primary action, progress (HP bar). Use semantic colours for state only.
5. **Soft radius scale**: 6 row → 8 control → 12–14 card → 16–20 sheet or panel → 9999 pill. Nested radii stay concentric.
6. **Glass only for floating layers** (tab bar, command palette, popovers): blur 20–30px, about 84% fill, big soft shadow. Base surfaces stay solid.
7. **Art as the hero, chrome out of the way**: full-bleed portrait or scene with a scrim on one hero area (Apple Games, Alchemy), never behind dense data.
8. **Short, eased motion**: 100–150ms ease-out for hover and selection; springs only for big moves.
9. **Small colourful glyphs as the only decoration** (Things' list icons, Linear's entity icons), at 14–16px.
10. **Command palette and keycaps** (Raycast, Notion Calendar) as the power path.

### Patterns to avoid (seen in our current look or in the weaker references)

- Serif body text and serif numbers in dense UI.
- Gold hairlines or frames on every panel; ornamental frames around content (Demiplane's busiest skins).
- Warm brown gradients as base surfaces; texture or candle backdrops behind working screens.
- Square corners (0–4px) mixed with the occasional large radius.
- Many variants of one accent (we have about 15 golds); several competing accents.
- All-caps tracked labels everywhere (DDB uses them; at 10px they hurt legibility). Keep caps for tiny eyebrows only.
- Pure white text on pure black for long reading (Vercel can do it because it has little text; a sheet has a lot).

### Numbers that recur

| Token                    | Range seen                                              | Sources                                         |
| ------------------------ | ------------------------------------------------------- | ----------------------------------------------- |
| Dense UI text            | 12–13px (rows), 11px meta                               | Linear, Raycast [m]                             |
| Body / reading           | 16px, line height 24 (1.5)                              | Linear, Notion, Vercel, Alchemy [m]             |
| Row height               | 28px dense, 36px comfortable                            | Linear, Raycast [m]                             |
| Weights                  | 400 body, 500–590 emphasis, 600–700 titles              | all [m]                                         |
| Heading tracking         | -1% to -6%                                              | Linear, Raycast, Notion, Vercel [m]             |
| Radius                   | 6 / 8 / 12–14 / 16–20 / 26 / pill                       | Linear, Raycast, Notion, Alchemy, Vercel [m][v] |
| Border alpha (dark)      | white 5–14%, usually 8%                                 | Linear, Raycast, Vercel [m][v]                  |
| Dark base, neutral       | RGB 0–11 (`#000`, `#07080a`, `#08090a`)                 | Vercel, Raycast, Linear [m]                     |
| Dark base, cool slate    | `rgb(18,24,28)`, `rgb(22,24,31)`, `rgb(27,28,34)`       | DDB, Alchemy, Demiplane [m]                     |
| Surface step             | +1 to +8 RGB per level; OKLCH about +0.02–0.04 L        | Linear [m], Vercel [v]                          |
| Text primary / secondary | 93–97% white / 55–65%                                   | Linear, Vercel, Raycast [m]                     |
| Hover / selected fill    | white 2–5%                                              | Linear, Raycast [m]                             |
| Floating blur            | 20–30px                                                 | Arc, Raycast [m]                                |
| Motion                   | 100–150ms, ease-out `cubic-bezier(0.25,0.46,0.45,0.94)` | Linear [m]                                      |
| Icons                    | 14–16px outline                                         | Linear, Raycast [m]                             |

## Three direction seeds (supported by the findings, not chosen)

**Slate — neutral modern (Linear / Vercel).** Inter or Geist for everything, 13px dense rows and 16px body,
tabular numbers. Page `#08090a`; surfaces `#0f1012` / `#16171a` / `#1e1f23`; 1px white 8% borders; text 96% / 60%.
Radius 6 / 8 / 12 / 16. One accent (for example a clear blue or a d20 red) for selection, primary action and HP.
No art inside working screens; portraits stay small and round.

**Hearth — warm, tactile modern (Things / Arc / Notion Calendar).** SF Pro / Inter, 14px rows, 16–17px body.
Warm neutrals with light and dark modes: light `#f6f5f4` on white, dark `#191918` / `#222120` / `#2c2b29`.
Radius 8 / 14 / 20, soft stacked shadows, frosted floating tab bar and palette (blur 24px). Colour comes from
small glyph icons per section, and from a per-character tint the player picks (Arc's personal theme).

**Legend — light fantasy, 2026 style (D&D Beyond / Alchemy / Apple Games).** Sans UI (Inter or Roboto Flex)
with one display serif only for the character name and page titles. Cool slate base `rgb(18,24,28)` →
`rgb(24,30,36)` → `rgb(32,39,46)`; white 8% hairlines; radius 8 / 14 / 20 plus pills. Accent cyan, or the class
colour. Gold survives only as a 1px marker for rarity, attunement and inspiration. Full-bleed portrait or
scene art with a scrim in the sheet header only; glass floating tab bar; dice and game-shaped stat badges carry the flavour.
