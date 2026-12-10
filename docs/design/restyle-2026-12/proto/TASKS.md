# The tasks every direction shows (requirements round 1, docs/strategy/2026-12-requirements.md)

Phone first in play; desktop equally beautiful and complete. Real dice by default; an optional
digital roll exists but is off by default (a small switch in settings is enough to hint at it).

1. **Task 1 · "My number".** The DM says «Tiro salvezza su Destrezza!» (or «prova di Percezione»).
   The player finds the bonus in one glance, with what to roll: «Tira 1d20 + 4». Lyra: DEX save +4
   (proficient), Perception +3 (proficient), passive Perception 13. All six saves and the skills
   must be one glance or one tap away, on phone too.
2. **Tasks 2 + 4 · A beginner's first combat turn with the playbook** (already briefed): what she
   can do now, the playbook's 2–3 suggestions with their one-line reason, everything else below,
   and on an attack exactly what to say to the DM.
3. **Task 10 · «Cosa tiro?» / "What do I roll?"** Outside combat the player types what she wants
   to do and gets the right check, the bonus, what to roll, and how the bonus is built. Render the
   query «arrampicarmi sul muro» / "climb the wall":
   - Atletica (Forza) +0 → «Tira 1d20 + 0». Built as Forza −1 + Factotum +1 (Jack of All Trades:
     half her proficiency bonus, rounded down, on checks she is not proficient in).
   - Also show 2 other ready-made matches as quick chips: «mentire» → Inganno (Carisma) +5;
     «cercare trappole» → Indagare (Intelligenza) +1 or Percezione (Saggezza) +3, as the DM asks.
   - The match from words to skill is new engine work (a fixed intent index from the 2024 rules'
     skill examples); in the prototype hard-code these three, and say so in a code comment.
4. **Roster.**

Required extra captures (same folder as the other shots):
`check-desktop.png`, `check-phone.png` (task 10 with the query typed and the answer shown) and
`mynumber-desktop.png`, `mynumber-phone.png` (task 1: where the DEX save is found in one glance;
if it is already obvious in play-\*.png, capture the place the player would look, highlighted by
focus or hover).

## Playbook and player-first surfaces (engine research, 2026-12-10)

- The playbook shows the **top 2–3 moves, each with two plain reasons** (use the engine's `why`
  line plus the cost/effect line). Experts: one collapsed tip line by default, hide or pin per
  step, and a global off switch (as in BG3).
- Situations the app cannot know come from **one-tap declarations** («nemico adiacente», «alleato
  a terra», «sono lontana», «nemici in gruppo»). They reset each round. Render them as a row of
  toggle chips above the suggestions; show one declared («nemico adiacente») so the suggestions
  visibly follow it.
- **Never show a hit chance**: the enemy's AC is unknown.
- After each action, a **«Di' al DM» one-liner**, plus a compact **«Il DM deve sapere»** strip:
  resistances, active effects, concentration, reaction ready. Lyra now: no resistances; Fey
  Ancestry (Advantage on saves against being Charmed); Reaction ready; not concentrating.
