# Restyle 2026-12: three directions (handover)

The owner rejected the current look ("visivamente è brutta"). He wants a modern 2026 look that is
coherent on every screen and has a "wow" effect. This folder holds the first round: three
visual directions applied to three real screens. They use the public mock character «Lyra Voss»,
never live data. Research is in [../2026-12-restyle-research.md](../2026-12-restyle-research.md).

## Where it stopped (2026-12-10)

- Three directions are built and captured. The owner has **not** seen them yet.
- A bounded `impeccable` critique of the boards was running when the work was handed over. Its
  fixes are **not applied**. Re-run the critique and apply its fixes in one batch, then show the
  owner.
- The owner's own reference app (the one he built and finds beautiful) has been asked for but not
  received. It is the strongest taste signal; compare the boards with it.

## The boards (open these first)

Each board shows four columns at the same size: today, A Slate, B Linen and C Legend.

- [boards/board-play-desktop.png](boards/board-play-desktop.png): the Play sheet at 1440 px.
- [boards/board-play-phone.png](boards/board-play-phone.png): the Play sheet on a Pixel 7, as two
  frames (the top, then the centre column).
- [boards/board-roster.png](boards/board-roster.png): the roster with the dev roster (10 cards).

## The directions

| Direction  | Idea                                                  | Type                                                          | Surface and depth                                                                         | Radius                       | Accent                                                     |
| ---------- | ----------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| A · Slate  | Neutral modern tool (Linear, Vercel, Raycast)         | Inter everywhere, tight tracking                              | Near-black `#08090b`, steps of 1–2 % lightness, 1 px white hairlines at 6–8 %, no shadows | 6 / 8 / 12                   | Indigo `#6e72f2`                                           |
| B · Linen  | Warm, tactile, light (Things 3, Notion Calendar)      | Geist, sentence-case labels                                   | Warm paper `#f3f0ea`, white cards, no borders, layered soft shadows                       | 8 / 10 / 16 / 20, pill chips | Blue `#2b6ef2`                                             |
| C · Legend | Light fantasy, the 2026 way (Apple Games, D&D Beyond) | Inter for UI; Fraunces (soft serif) for names and big numbers | Night blue `#090a14` with a fixed aurora, frosted glass panels (blur 28), inset top light | 8 / 12 / 20 / 28, pills      | White pill primary; violet magic; gold only on Inspiration |

The game colours keep their meaning in all three looks: action is green, bonus is orange,
reaction is violet, Hit Points go green, then yellow, then red, and temporary HP is blue.

## How it is built (this is the rollout model)

The prototype uses CSS only and changes no markup. It is injected into the running app by Playwright.

- [looks/\_base.css](looks/_base.css) is **one recipe layer**. It maps the app's own tokens
  (`--panel`, `--gold`, `--font-title`…) onto new `--x-*` tokens. It also replaces the recipes
  that carried the old look: gradients on the hero, panels, panel headers, tabs and buttons, the
  SVG shield and hex frames, the ring glow, the room backdrop, uppercase serif labels and text
  shadows.
- [looks/slate.css](looks/slate.css), [looks/linen.css](looks/linen.css) and
  [looks/legend.css](looks/legend.css) are mostly **token sets**. Legend adds about 60 lines of
  extras: the aurora, pills, the serif panel titles and the gold Inspiration edge. Linen adds about
  20: no borders on cards.
- [looks/\_fonts.css](looks/_fonts.css) loads the candidate faces from the installed
  `@fontsource-variable` packages: inter, geist, geist-mono and fraunces, all OFL. They were added
  to `package.json` on this branch. Keep only the chosen ones.

Rolling out the chosen direction means three steps. First, move `_base.css` into `src/ui/ui.css`,
replacing the recipes it overrides rather than layering on top. Second, keep only the chosen
token set. Third, extend the census to every other screen (campaign, compendium, level-up,
creation, dialogs). The census found the old look concentrated in 11 recipe families on Play and
3 on the roster. `src/ui/ui.css` has about 124 literal hex colours and 42 gradients outside the
token blocks, which the rollout must also convert.

## Reproduce

1. Start the new-UI preview with the dev bypass:
   `VITE_DEV_BYPASS_AUTH=true VITE_NEW_UI=1 pnpm vite --port 5291 --strictPort`.
2. From the repo root, run `node docs/design/restyle-2026-12/scripts/shoot.mjs <current|slate|linen|legend>`.
   It writes to `.x-restyle/shots/`, which is git-ignored.
3. Run `node docs/design/restyle-2026-12/scripts/boards.mjs` to rebuild the boards.
4. `scripts/census.mjs <path>` lists the elements that carry gradients, shadows, uppercase text or
   filters. `scripts/tree.mjs <path> [roster]` prints the class structure. Both need the server
   above.

Reference captures of other products are local-only (`.x-restyle/refs/`). They are not in the repo,
because they are other companies' images.
