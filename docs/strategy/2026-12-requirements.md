# Requirements — what people do with Folio (2026-12-10)

The owner's answers in the requirements round of 2026-12-10, together with the research the
Style session gathered: the most frequent table tasks, and what the best apps show by default.
The interface is designed from this list, not from today's screens. It builds on
[the reset plan](2026-12-10-reset-plan.md), decisions 7 (player first, the DM is a bonus) and 8
(a personal playbook).

## Who and where

- **Quality:** designed to the quality of a public product. **Users:** for now, only the owner's
  groups. The public launch is decided later.
- **Audience:** mostly people who have never played D&D, plus some veterans. A beginner always
  knows what they can and cannot do. Help is pulled when wanted, never pushed. An expert can hide
  it (principles 2 and 5).
- **Devices:** the phone first during play, because the computer is often busy with Discord and
  the map. But Folio is a website, and many people will play on the computer: both must be
  beautiful and complete. Creation, campaign prep and calm reading favour the computer.

## What a player does, most frequent first

1. **Say "my number".** When the DM asks for a check or a save, the player finds the bonus in one
   glance.
2. **Attack.** The app shows what to roll and what to say: "17 to hit, 12 slashing".
3. **Track HP:** damage, healing, temporary HP, 0 HP and death saves. When the DM says "8 fire",
   the player types 8 and resistances apply.
4. **Know what I can do this turn:** action, bonus action, reaction and movement, filtered to what
   is possible now. The personal playbook suggests 2–3 moves, each with a one-line reason. All the
   other options stay below, and the app never decides for the player.
5. **Cast a spell:** which slot, what it does, the DC or attack bonus, and concentration.
6. **Spend and restore resources:** slots, class uses, Hit Dice, short and long rest.
7. **Look up a rule, a term or an entry, in place.** Every number and term opens a plain
   explanation and its breakdown. Every spell, item, monster and feature opens its full text
   (principles 5 and 7). The group reads spell details often.
8. **Conditions and effects on me:** add one, read what it does, and watch it run out.
9. **Initiative and whose turn it is.**
10. **"What do I roll for this?"** Outside combat, the player types "climb", "lie" or "search for
    traps" and gets the right check and bonus, plus the spells and features that help.
11. **Between sessions:** level up, manage inventory and money, keep notes.

## Dice

Real dice are the default. The app always says which dice to roll and what to add: "roll 1d20,
add +7". An optional digital roll, one tap and off by default, is allowed (D&D Beyond pattern).

## Creating a character

There are two paths:

- **"Ready in a minute":** pick an archetype ("a warrior who protects the others", "a mage who
  throws fire"). The app makes sound choices and explains each one, and every choice can be changed
  later.
- **The full builder**, for people who want to decide everything.

## Priorities

1. The player's sheet and turn: the heart of the app.
2. The table helper and the shared fight.
3. The campaign and the record.

## The record writes itself

This is a personal favourite of the owner's, and the reason the recap exists. Everything that
characters in the same campaign do in the app is recorded automatically, in order, with no notes
taken. Members who do not use the app are simply absent from it. From that record, Folio builds a
deterministic summary. Fights matter most here: they are the tedious part to summarise. The
storytelling is the pleasant part, and people write it themselves.

## Design principles (owner, 2026-12-10)

Every screen is judged against these. Plans and reviews cite them by number.

1. **Essentials at a glance.** The most common things are visible without a tap. Everything else
   is one tap away (progressive disclosure). Minimal, never overloaded.
2. **Newcomers and experts both.** The advice is one quiet line, for example "Tip: Dagger on the
   nearest enemy". It is on by default for a new character. An expert turns it off with one tap,
   and the choice is remembered. Nothing tells an expert how to play.
3. **Ask the minimum, derive the rest.** The player types only what the app cannot know, such as a
   die result or the damage the DM says. Everything else is computed.
4. **The app never explains itself.** No captions about how the app works ("tap here", "this
   resets each round", "this becomes the session record"). It never justifies what it did. It
   does the work silently.
5. **Rules explained on request.** A tap on a number or a term opens a small popover in place,
   closed by tapping outside, with a plain explanation and the breakdown. Labels are not
   permanently printed under every number.
6. **Support, never constrain.** Every action stays reachable (the full list and search), not
   only the suggested ones. Every number can be overridden. The table has the last word.
7. **Everything explorable in full.** A tap on a spell, weapon, item, monster, feature or rule
   opens its detail: the rules in short game terms first, then the full text, then the lore,
   collapsed. Names inside the text link onward, with a way back. One search, reachable from every
   screen, finds anything. For the owner's groups this includes all private-pack content.
8. **Beautiful and stimulating.** A modern web app, equally good on phone and desktop.

The app handles the tedious rule work, so people can focus on the game and on role-play.

## Open, for a later round

- **The name.** The owner prefers "d20 Studio" to "d20 Folio". An archived `d20-studio` repo
  exists. A rename touches the repo, the Firebase project's display name, the domain and the copy.
  It is decided later, after a collision check. Firebase project IDs cannot be renamed, so a rename
  would change only names people see.
