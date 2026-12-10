# Restyle 2026-12: three directions for the owner to pick

The owner judged today's UI ugly and asked to rethink everything (2026-12-10). These are three
different products, not three themes. Each one changes the information architecture and the
turn model first, then the look. They are built on the
[requirements](../../strategy/2026-12-requirements.md) and the
[research](../2026-12-restyle-research.md). The reasoning and the impeccable record are in
[directions.md](directions.md).

## Open these first

| Phone                                                       | Desktop                                                         | What it compares                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| [board-play-phone.jpg](boards/board-play-phone.jpg)         | [board-play-desktop.jpg](boards/board-play-desktop.jpg)         | A beginner's first combat turn (task 2 + 4)            |
| [board-model-phone.jpg](boards/board-model-phone.jpg)       | —                                                               | The second screen that shows each direction's own idea |
| [board-explain-phone.jpg](boards/board-explain-phone.jpg)   | [board-explain-desktop.jpg](boards/board-explain-desktop.jpg)   | Tapping a move: the explanation and «Di' al DM»        |
| [board-mynumber-phone.jpg](boards/board-mynumber-phone.jpg) | [board-mynumber-desktop.jpg](boards/board-mynumber-desktop.jpg) | Task 1: the DM asks for a Dexterity save               |
| [board-check-phone.jpg](boards/board-check-phone.jpg)       | [board-check-desktop.jpg](boards/board-check-desktop.jpg)       | Task 10: «Cosa tiro?» for "climb the wall"             |
| [board-roster-phone.jpg](boards/board-roster-phone.jpg)     | [board-roster-desktop.jpg](boards/board-roster-desktop.jpg)     | The character list                                     |

"Oggi" is today's new UI. Its fixture is a different character (a level-9 bard, in English), so
compare the layout, not the numbers.

## The three directions

- **A · Diretta.** The session is the home, told like a live broadcast. A teal score strip holds
  every combat number; «Tocca a te» shows the playbook's moves with «Di' al DM»; the play-by-play
  becomes the session report. Dark, condensed numerals, one committed character colour.
- **B · Mano.** The turn is a hand of painted cards. Playable cards rise and light up in their
  action colour; a tap turns one over to explain it. The hero card carries the portrait, HP, AC
  and saves. Dark night ground lit by the art.
- **C · Guida.** One calm, light board where every number is labelled in plain words, with margin
  notes on desktop and a half sheet on phone. «Il mio piano» and «Il mio numero» sit beside the
  sheet. The clearest for beginners, the quietest of the three.

All three share: real dice by default, no hit chance, the engine's own playbook text, a
«Di' al DM» line, an «Il DM deve sapere» strip, one-tap situations, pin, hide and off for
experts, IT and EN, and WCAG AA.

## How it is built

Static HTML prototypes in [proto/](proto/), one folder per direction. They read the engine's real
numbers for a fixture character (`engine.js`, generated with `dumpSheet` and `playbookView`) and
the fixture roster (`roster.js`). The portraits are generated fixture art
([proto/art/PROVENANCE.md](proto/art/PROVENANCE.md)). Shared rules: [proto/BRIEF.md](proto/BRIEF.md)
and [proto/TASKS.md](proto/TASKS.md).

To view them, serve the repo root (`python3 -m http.server 5320`) and open
`/docs/design/restyle-2026-12/proto/<a-diretta|b-mano|c-guida>/play.html` or `roster.html`
(`?lang=en` for English). The boards are rebuilt by [scripts/boards.sh](scripts/boards.sh) from
the captures.

## After the pick

[rollout-prep.md](rollout-prep.md): the art style spec per direction and the shared components the
rollout starts from.

## Not built yet (new engine work, shared by every direction)

- the «Cosa tiro?» intent index (words → skill); the prototypes hard-code three phrases;
- the situation-to-move mapping over the playbook; the prototypes hard-code it;
- English summaries for spells (the engine's English `gist` is empty).
