# d20 Folio

A free, bilingual (English + Italian) PWA for D&D 2024 players to create, level up, play, and manage characters and campaigns. Offline-first, with the complete 2024 SRD pre-loaded and every rule auto-computed.

[![CI](https://github.com/salvodicara/d20-folio/actions/workflows/ci.yml/badge.svg)](https://github.com/salvodicara/d20-folio/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-informational.svg)](./LICENSE)
[![PWA](https://img.shields.io/badge/PWA-installable-5a3e85.svg)](https://d20-folio.web.app)
[![React 19](https://img.shields.io/badge/React-19-149eca.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff.svg)](https://vite.dev)
[![Firebase](https://img.shields.io/badge/Firebase-12-ffa000.svg)](https://firebase.google.com)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-38bdf8.svg)](https://tailwindcss.com)
[![Built with Claude Code](https://img.shields.io/badge/Built%20with-Claude%20Code-d97757.svg)](https://claude.com/claude-code)
[![Built with Codex](https://img.shields.io/badge/Built%20with-OpenAI%20Codex-111111.svg)](https://openai.com/codex/)

## Purpose

d20 Folio is a free, bilingual (EN + IT), offline-first web app for playing Dungeons & Dragons 2024. It ships the entire 2024 SRD pre-loaded (classes, subclasses, spells, feats, species, backgrounds, equipment, magic items, conditions) and a rules engine that auto-computes every derived value, so the sheet stays correct as you build, level up, and play. It runs in the browser, installs as a Progressive Web App, syncs to the cloud through Firebase, and keeps working without a connection. The design goal is a sheet players trust over paper: a beautifully bound "Illuminated Folio" where the math is done for you but every computed value can still be overridden by hand.

## Live demo

Try it at [d20-folio.web.app](https://d20-folio.web.app). It requires a free Google sign-in (Google is the only auth provider); your characters are private to your account.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/cockpit-dark.webp" alt="Character cockpit in dark theme: the play-mode sheet showing combat, spells, features, and trackers"></td>
    <td width="50%"><img src="docs/assets/cockpit-light.webp" alt="Character cockpit in light theme: the same play-mode sheet at full parity with dark"></td>
  </tr>
  <tr>
    <td align="center"><em>Character cockpit (dark)</em></td>
    <td align="center"><em>Character cockpit (light)</em></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/roster.webp" alt="Character roster: the grid of a player's saved characters with create and import actions"></td>
    <td width="50%"><img src="docs/assets/campaign.webp" alt="Campaign hub: party view, treasury, shared notes, sessions, and the markdown chronicle"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/compendium-dark.webp" alt="Compendium: the bound tome with protruding index tabs, the full SRD database including the 330-monster bestiary, in dark theme"></td>
    <td width="50%"><img src="docs/assets/compendium-light.webp" alt="Compendium in light theme: the same tome on aged parchment at full theme parity"></td>
  </tr>
  <tr>
    <td align="center"><em>Roster</em></td>
    <td align="center"><em>Campaign hub</em></td>
  </tr>
</table>

## Features

- **Complete D&D 2024 SRD, pre-loaded.** Classes and subclasses, spells, feats, species, backgrounds, equipment (weapons, armor, gear), magic items, and conditions ship as static TypeScript data and are referenced by `srdId`, so SRD updates propagate everywhere.
- **Rules engine that automates mechanics, override-first.** Every mechanic-bearing fact is a typed `Grant` on the SRD data. `evaluateGrants` aggregates them and drives derived stats (AC, proficiency bonus, spell save DC, attack bonuses, passives) through `compute.ts`, trackers and actions through `smart-tracker.ts`, and level scaling through `level-up.ts`. Every derived value also exposes a manual override.
- **SRD-aware creation and level-up wizards.** The wizards suggest features, spells, and ability increases for you, applying 2024 rules correctly (background-based ASI, current 2024 species rules).
- **Character cockpit with play and edit modes.** Inline editing in place (no detours to sub-pages), plus an immediate-commit combat model with a cost engine, condition gating, and rich in-combat casting (upcast, free-cast, weapon mastery).
- **Campaigns and party play.** A campaign hub with shareable invite/join links, party view, DM tools, a shared treasury, shared notes, sessions, and a markdown Chronicle with chapters and version history.
- **Cloud sync and offline-first.** One Firestore document per character holds the sheet plus play state, with debounced auto-save (~2s, last-write-wins), Firestore offline persistence, and a Workbox service worker. Portraits live in Firebase Storage with runtime image caching.
- **Bilingual EN + IT throughout, light and dark at parity.** Localized via react-i18next, with accent-insensitive bilingual search. Both themes are designed, not adapted.
- **More tools.** An SRD Compendium browser, JSON character import, in-app bug reporting (screenshot plus debug context filed as a GitHub issue by a Cloud Function), PWA install, and an admin console.

## Tech stack

| Area          | Choice                                                                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI            | React 19, TypeScript (strict), Vite 8 (Rolldown bundler)                                                                                                                                              |
| Styling       | Tailwind CSS v4 (`@tailwindcss/vite`); design tokens in `src/index.css` and `src/styles/folio.css`                                                                                                    |
| Components    | Custom in-house component layer on Radix primitives (dialog, popover, tooltip, checkbox, radio-group, switch, slot). No shadcn package is installed; the components are hand-written folio components |
| Icons         | lucide-react, wrapped by `src/components/ui/icon.tsx`                                                                                                                                                 |
| Fonts         | @fontsource Cinzel (ceremonial titling), Alegreya (headings + body), Source Serif 4 (numbers/labels)                                                                                                  |
| State         | Zustand 5                                                                                                                                                                                             |
| Routing       | React Router 7 (data router, `createBrowserRouter`)                                                                                                                                                   |
| Backend       | Firebase 12 (Auth Google-only, Firestore, Storage, Hosting)                                                                                                                                           |
| Functions     | Cloud Functions in `functions/` (2nd-gen, Node 24, region `europe-west1`), a standalone npm package                                                                                                   |
| Offline / PWA | vite-plugin-pwa / Workbox                                                                                                                                                                             |
| i18n          | react-i18next / i18next (single `common` namespace, EN + IT)                                                                                                                                          |
| Testing       | Vitest 4 (unit), Playwright (E2E, chromium; @axe-core/playwright for a11y)                                                                                                                            |
| Tooling       | ESLint 10 + typescript-eslint, Prettier, @changesets/cli                                                                                                                                              |

### SRD-only by design

This repository builds a **fully-functional app on the SRD 5.2.1 dataset** (Creative Commons
Attribution 4.0 — see the attribution block below): clone it, install, and you get the complete
working product with every SRD class, subclass, spell, feat, species, background, and item. No
flags or configuration are needed — the `@pack` build seam (`scripts/content-pack-mode.ts`,
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)) resolves by directory presence, and this tree has no
`content-pack/`, so `pnpm dev`, `pnpm test`, and `pnpm build` are the SRD-only composition by
construction. The maintainer's deployed instance composes a private content pack of additional
licensed-for-personal-use content through the same seam; that pack is not part of this repository
and is not required for anything here to work.

### Architecture in one breath

A character's effective stats are never parsed from prose. Every mechanic is a declarative `Grant` on the SRD data, `evaluateGrants(sources)` aggregates them, and the sheet reads the aggregated view. Adding a mechanic means adding a `Grant` kind, an evaluator branch, and a consumer, never a regex over English. This is the single seam between data and UI. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/MECHANICS.md](docs/MECHANICS.md).

### Architecture diagrams

Interactive diagrams (open the HTML in a browser; the JSON beside each is its source):

- [Module map](docs/architecture/module-map.html): the two UIs, stores, the rules engine, data, the private pack seam and Firebase.
- [A player acts during play](docs/architecture/player-acts.html): what happens, step by step, when a player takes damage on the new sheet.
- [How a rule becomes a number](docs/architecture/rule-to-number.html): from SRD, pack and homebrew Grants to the derived sheet.
- [Architecture audit, 2026-12](docs/architecture/2026-12-audit.md): sizes, duplication, dead code, tests and CI time, with the ranked fixes.

## Routes

Routes are defined in `src/app/router.tsx` (data router behind an auth guard and the app shell). Every route except the landing and login is code-split with `React.lazy`.

| Route                                      | Surface                                |
| ------------------------------------------ | -------------------------------------- |
| `/login`                                   | Sign-in (public)                       |
| `/`                                        | Redirects to `/characters`             |
| `/characters`                              | Roster                                 |
| `/characters/new`                          | Creation wizard                        |
| `/characters/:characterId`                 | Character cockpit                      |
| `/characters/:characterId/level-up`        | Level-up wizard (full screen)          |
| `/campaigns`                               | Campaigns list                         |
| `/campaigns/:campaignId`                   | Campaign hub                           |
| `/campaigns/:campaignId/sheets/:memberUid` | DM read-only member sheet              |
| `/join/:code`                              | Auto-join a campaign by invite code    |
| `/compendium`                              | SRD compendium browser                 |
| `/settings`                                | Settings                               |
| `/admin`                                   | Admin console (role-gated)             |
| `/legal`                                   | Legal & attribution (public, in shell) |
| `*`                                        | Not found (in shell)                   |

## Getting started

This repo pins its toolchain with [asdf](https://asdf-vm.com): Node 24.16.0 and Temurin 25 (the JDK the Firestore emulator needs). The root app uses **pnpm**; the standalone `functions/` package uses **npm** (never run pnpm there).

```bash
asdf install         # installs Node 24.16.0 + Temurin 25 from .tool-versions
pnpm install         # install root app dependencies

pnpm dev             # Vite dev server (real Firebase, no emulators)
pnpm dev:emulators   # one-command seeded Auth/Firestore/Storage/Functions sandbox

pnpm test            # Vitest unit run
pnpm test:e2e        # Playwright E2E (chromium)
pnpm lint            # ESLint (the gate runs it with --max-warnings 0)
pnpm build           # tsc -b && vite build (production build)
pnpm preview         # serve the production build locally
```

Configuration goes in `.env.local` (uncommitted; copy from `.env.example`). The full local CI gate is:

```bash
pnpm tsc -b && pnpm lint --max-warnings 0 && pnpm test --run && pnpm build
```

CI and Verify are authoritative; local hooks only format and check the changeset. The pre-commit hook in `.githooks/` runs
staged-file lint and the changeset doc-guard; the full gate runs in CI on every pull request. A `justfile` collects common recipes.

### Deployment

The app deploys to Firebase Hosting at [d20-folio.web.app](https://d20-folio.web.app) (project `d20-folio`, region `europe-west1`). Deploys are always explicitly owner-triggered (never on push) and **promote a verified commit**: every merge to `main` is verified remotely by CI (the SRD-only gate) and Verify (the composed unit suite + the full Playwright e2e matrix, sharded), then the sole production path — `gh workflow run deploy.yml --ref main` (`just deploy` is its convenience dispatcher) — requires both green verdicts on the exact commit, exports Firestore, and deploys that SHA's Cloud Functions, Hosting, and security rules.

## Documentation

| Doc                                          | What                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| [CLAUDE.md](CLAUDE.md)                       | Agent briefing and single source of truth for contributors (start here) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the system works, from data to render                               |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Local dev and contribution flow                                         |
| [DESIGN.md](DESIGN.md)                       | The design system: tokens, type ramp, color, and rules                  |

## Contributing

Contributions are welcome — start with [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) (first-time setup, the gate split, and the common recipes). The short version: `asdf install`, `pnpm install`, `git config core.hooksPath .githooks`, then the pre-commit hook and CI enforce the rest.

## How this was built

d20 Folio is 100% AI-written. Application code, tests, and most docs are produced with
[Claude Code](https://claude.com/claude-code) and [OpenAI Codex](https://openai.com/codex/), directed
and supervised by the maintainer ([@salvodicara](https://github.com/salvodicara)), who sets product
direction, makes the decisions, and reviews the behavior without writing the code by hand.

There is no human code review. The only quality gate is automated: TypeScript strict, ESLint at zero warnings, the Vitest unit suite, a production build, and a Playwright accessibility gate (`tests/e2e/a11y.spec.ts`) that runs axe across every surface in both themes and fails on any serious or critical issue. If it is green, it ships. The complete development journey lives in git history.

## Attribution and license

> This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

> This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

d20 Folio is an independent, unofficial companion for Dungeons & Dragons 2024 (5E-compatible) and is not affiliated with, endorsed, sponsored by, or created by Wizards of the Coast. The application code in this repository is licensed under the [GNU Affero General Public License v3.0](./LICENSE) (AGPL-3.0-or-later). The bundled game rules content is drawn from the System Reference Documents 5.2.1 and 5.1 and remains under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode) (CC-BY-4.0) — see the attribution statements above.
