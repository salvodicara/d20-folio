# Prototipo «Lanterna» (2026-12-18)

A throwaway, clickable and animated prototype of the new d20 Folio look. It is design evidence for
the owner's decision, not product code: nothing here is imported by the app, and it will be
deleted once the design is decided. It follows two reviewed documents, copied here:

- [style-brief.md](style-brief.md): the «Lanterna» style brief, with the coordinator's three
  amendments applied (slots with explicit levels, conditions shown by name, a visible turn line).
- [screen-map.md](screen-map.md): screens, the sample character Mirel Vesk (Mago 5) and the Ogre,
  the state ledger and the storyboard moments M1–M9.

## Run it

From the repository root:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8765/docs/design/prototipo-2026-12-18/`.

- `?view=phone` shows the 390×844 phone frame; `?view=desktop` the 1440×900 canvas (scaled to fit
  the window). Without a parameter the window width decides.
- The panel beside the phone (bottom right on desktop, it opens on hover) is prototype chrome, not
  app UI: it simulates what the DM does (open the encounter, apply the Fireball damage to the Ogre,
  close the encounter), switches the view and starts again from the ledger's first row.
- `?demo=phone` and `?demo=desktop` play the recorded storyboard: a pointer drives the real
  controls; captions and the DM's lines sit in a layer outside the app.
- `?rm` forces the reduced-motion behaviour (the OS setting does the same).
- Web fonts: Archivo (interface and rules) and Spectral SC (names and titles), loaded from Google
  Fonts with a `<link>` (SIL Open Font License). Offline, the page falls back to system faces.
- Bevelled corners use CSS `corner-shape: bevel` (Chromium 139+). Other browsers show plain
  rounded corners; nothing else changes.

## Record the video

With the server running and the repo's dev dependencies installed (Playwright and its Chromium):

```sh
node docs/design/prototipo-2026-12-18/record.mjs tmp/prototipo-video both
```

It writes `phone.webm`, `desktop.webm` and a `<view>-marks.json` with the time of each moment and
the ledger values at that moment (HP, temporary HP, slots, concentration, AC), so a broken chain
shows up in the numbers. The phone demo is recorded on a 1440×900 stage (the phone frame plus the
caption column) and the desktop demo on the 1440×900 canvas; both are saved at 1280×800. Combine
and compress with ffmpeg (H.264, CRF 28, 30 fps). Videos, frames and captures stay out of the repo.

## Files

| File               | What it holds                                                                                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`       | The stage: the device, the caption layer, the prototype panel, the demo pointer                                                                                                                     |
| `css/lanterna.css` | Tokens, type, states and motion of the brief; phone bands and desktop columns                                                                                                                       |
| `css/world.css`    | The world layer: header scene, surfaces, frame grammar, display type, icon sockets, the turn band, HP gauge                                                                                         |
| `js/data.js`       | Mirel Vesk's numbers, spells, actions, items, features and short SRD rule texts                                                                                                                     |
| `js/explain.js`    | The explanation of every value: total, named parts, source, rule, «Quando si usa»                                                                                                                   |
| `js/app.js`        | One state store seeded from the ledger, the diary with undo patches, the renderer for both layouts, the overlay stack and the flows (cast, damage, concentration, rest, level-up, search, override) |
| `js/demo.js`       | The deterministic storyboard for `?demo=`                                                                                                                                                           |
| `js/icons.js`      | Lucide chrome icons, game-icons glyphs from the repo sprite, the drawn turn shapes and dice                                                                                                         |
| `record.mjs`       | The Playwright recording script                                                                                                                                                                     |

## Screens and their pattern sources

Look comes from game clients, function from D&D Beyond (`openspec/vision.md`). D&D Beyond is named
from general knowledge only: no capture of it exists yet, so each function source stays to confirm
(screen-map.md, task 1.1 of `scopo-e-esperienza`).

| Screen (screen-map.md)                              | Look: product screen copied                                                                                                               | Function: product screen copied                 |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| P1 I miei personaggi                                | League of Legends client, profile overview (emblem with a level badge)                                                                    | D&D Beyond, My Characters                       |
| P2 Header: top bar, vitals, controls, status band   | League of Legends client top bar; Honkai: Star Rail character details (icon, label, value, no boxes)                                      | D&D Beyond sheet header                         |
| P3 Turn band and initiative strip                   | MTG Arena phase bar and its single saturated action; League of Legends scoreboard for the order                                           | D&D Beyond combat tracker                       |
| P4 Principale                                       | Honkai: Star Rail attributes list                                                                                                         | D&D Beyond Abilities and Skills                 |
| P5 Azioni, P6 Incantesimi                           | Hades boon rows (art, name, rules line with a bold keyword, value at the right); Legends of Runeterra cost gem for slots                  | D&D Beyond Actions and Spells tabs              |
| P7 Inventario, P8 Privilegi                         | Diablo IV inventory calm (art tile and name)                                                                                              | D&D Beyond Inventory, Features & Traits         |
| E1 Spiegazione (sheet on phone, popover on desktop) | Diablo IV tooltip (total, indented parts, green delta); League of Legends spell hover; the nested-tooltip stack of Paradox strategy games | D&D Beyond value breakdowns                     |
| E2 Dettaglio with «Lancia» / «Usa»                  | Hades boon card; League of Legends spell hover                                                                                            | D&D Beyond spell and action cards               |
| P9 Danni/Cure, P10 request card                     | MTG Arena modal prompts (look)                                                                                                            | D&D Beyond HP manager                           |
| P11 «… comunque» warning                            | Game-client confirmation modal                                                                                                            | none (our rule: support, never constrain)       |
| P12 Riposo, P16 Sali di livello                     | Marvel Snap's rule: only the level-up gets a show                                                                                         | D&D Beyond rest dialogs and level-up            |
| P13 Diario, Resoconto                               | Game-client match history                                                                                                                 | D&D Beyond game log                             |
| P14 Ricerca                                         | Command palette (desktop apps)                                                                                                            | D&D Beyond search                               |
| P17 Menu, P19 Condizioni, P21 Campagna, Crediti     | iOS sheets and Material 3 lists                                                                                                           | D&D Beyond conditions manager and campaign page |

## What is thin or missing

Clickable but thin: P18 the 0 HP state (deal 37+ damage with «Danni/Cure»: death saves, «Segna
stabilizzato», «Riporta in vita»), P19 conditions (from the menu on phone, from «+» on desktop),
P20 cover (inside the CA explanation; not in the combat bar), P21 campaign, P25 account (one menu
sheet, no sync states), the long rest, the rolled level-up HP, «Testo intero». Not built: P0 first
access, P22 the DM view (the side panel only simulates the DM), P23 homebrew, P24 summoned
creatures, the hover preview, «Ridai» and «Correggi», the tablet layout, 200 % zoom, and the
English strings (the prototype is Italian only).

## Credits and licences

- Rules text: short paraphrases of the System Reference Document 5.2.1 (Wizards of the Coast,
  CC BY 4.0), in Italian.
- Painted icons: the repo's own art in `public/assets/art/` (see its `PROVENANCE.md`), referenced
  by path, not copied. Emblem only; no portraits.
- Game glyphs: game-icons.net via the repo sprite `public/assets/ui-icons.svg` (CC BY 3.0, mostly
  by Lorc and Delapouite). UI icons: Lucide path data (ISC), copied into `js/icons.js`.
- Fonts: Archivo by Omnibus-Type and Spectral SC by Production Type (both SIL Open Font License),
  served by Google Fonts.
- Names: Mirel Vesk, Brenna, Orlen and «La Torre Spezzata» are invented for this prototype; the
  Ogre is the SRD monster.
