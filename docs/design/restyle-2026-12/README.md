# Restyle 2026-12: three directions for the owner to pick

> **Round 2 (2026-12-10, current).** The owner rejected A, B and C below as cold. The next round
> starts from modern game clients: read [game-client-research.md](game-client-research.md), then
> open the two clickable variations of «Il mio turno» in [proto/game/](proto/game/README.md) and
> their stills in [boards/game/](boards/game/). Everything below is round 1, kept for the record.

The owner judged today's UI ugly and asked to rethink everything (2026-12-10). These are three
different products, not three themes. Each one changes the information architecture and the
turn model first, then the look. They are built on the
[requirements](../../strategy/2026-12-requirements.md) and the
[research](../2026-12-restyle-research.md). The reasoning and the impeccable record are in
[directions.md](directions.md).

**Judge every screen by [PRINCIPLES.md](PRINCIPLES.md)**, the owner's eight principles
(2026-12-10). They override anything softer in the documents below.

## Open these first

**[PROPOSAL.md](PROPOSAL.md)**: the five moments compared on 20 boards, a scorecard per direction,
the navigation map, the art direction, the trade-offs and the recommendation. Every column,
«Oggi» included, shows the same character (Lyra Voss, bard 3) with the same numbers.

Two more boards sit outside the five moments:

| Phone                                                               | Desktop                                                                 | What it compares                       |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------- |
| [board-roster-phone.jpg](boards/board-roster-phone.jpg)             | [board-roster-desktop.jpg](boards/board-roster-desktop.jpg)             | The character list                     |
| [board-before-after-phone.jpg](boards/board-before-after-phone.jpg) | [board-before-after-desktop.jpg](boards/board-before-after-desktop.jpg) | C before and after the principles pass |

The character list's «Oggi» column is today's list for the old test account (in English), because
a list needs several characters; compare the layout there, not the names.

## The three directions

Revised the same day against [PRINCIPLES.md](PRINCIPLES.md). The revision did these things in
all three directions:

- It cut every caption that explained the app.
- It folded the plan into one «Consiglio: …» line. The line is on by default; one tap opens the
  full plan and an × turns it off for good.
- It put the full list of actions under the turn.
- It made a tap on a number open a small popover.
- It made a tap on any name open a detail sheet with links onward and «Indietro».
- It added «Cerca qualunque cosa» on every screen.

- **A · Diretta.** The session is the home, told like a live broadcast. A teal score strip holds
  every combat number. The turn shows the resources, the advice line and every action, grouped.
  The play-by-play becomes the session report. Dark, condensed numerals, one committed colour.
- **B · Mano.** The turn is a hand of painted cards. What you can play lights up in its action
  colour, and a tap turns a card over. The hero card carries the portrait, HP, AC and saves.
  Dark night ground lit by the art.
- **C · Guida.** One calm, light sheet: each number shows its short name and value, and a tap
  explains it. The desktop's right column holds saves and the most asked checks. The quietest of
  the three. The pass changed C the most: the permanent labels and the «Esperto» switch are gone.

All three share: real dice by default, no hit chance, the engine's own playbook text, «Di' al
DM», «Il DM deve sapere», IT and EN, and WCAG AA.

## How it is built

Static HTML prototypes in [proto/](proto/), one folder per direction. They read the engine's real
numbers for a fixture character (`engine.js`, generated with `dumpSheet` and `playbookView`) and
the fixture roster (`roster.js`). The portraits are generated fixture art
([proto/art/PROVENANCE.md](proto/art/PROVENANCE.md)). Shared rules: [proto/BRIEF.md](proto/BRIEF.md)
and [proto/TASKS.md](proto/TASKS.md).

To view them, serve the repo root (`python3 -m http.server 5320`) and open
`/docs/design/restyle-2026-12/proto/<a-diretta|b-mano|c-guida>/play.html` or `roster.html`
(`?lang=en` for English). Each moment opens from the URL: `?ask=save:DEX`,
`?detail=spell:thunderwave`, `?damage=8:fire`, `?mode=explore&q=arrampicarmi%20sul%20muro`, and
`&advice=off` for expert mode. The moment boards are rebuilt by
[scripts/moment-boards.sh](scripts/moment-boards.sh), the other two by
[scripts/boards.sh](scripts/boards.sh). «Oggi» is captured from the dev build with a local-only
dev scenario of the same character, which is never committed.

`engine.js` was generated from a spec without the Criminal background's Alert feat, so its
initiative was corrected by hand to +4, the value today's app computes for the same character.

## After the pick

[rollout-prep.md](rollout-prep.md): the art style spec per direction and the shared components the
rollout starts from.

## Not built yet (new engine work, shared by every direction)

- the «Cosa tiro?» intent index (words → skill); the prototypes hard-code three phrases;
- the situation-to-move mapping over the playbook; the prototypes hard-code it;
- English summaries for spells (the engine's English `gist` is empty).
