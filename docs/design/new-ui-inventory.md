# New UI can replace classic: parity checklist (2026-12-07)

The goal (coordinator, 2026-12-07): the new UI goes on for every player only when every screen is
complete, coherent and better than D&D Beyond. This checklist lists every classic capability with
its new-UI status on `main` at e95ba4ec0, verified in code. It replaces the 2026-11-23 inventory.

- **present**: a control that the screen the router mounts under the new UI actually renders
  (traced from `src/app/router.tsx`).
- **partial**: mounted, but a named piece is missing; the gap says which.
- **missing**: no mounted control. A model with no control counts as missing.
- **after 12-09**: closing it needs a stored-data shape change, frozen until the 12-09 session.
  Every other row reuses fields that already exist: the work is UI only.

Which build: rows assume a player who turned the new UI on in Settings. Two things differ on the
`VITE_NEW_UI=1` build only, and the top gap below is about that.

## Ranked gaps (player impact, highest first)

| #   | Gap                                                                                                                                                              | Area     | Data        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------- |
| 1   | The new campaign screens (list, campaign, join, member sheet) mount only on the `VITE_NEW_UI=1` build; a player who opts in still gets classic                   | Campaign | —           |
| 2   | A player cannot attach, swap or detach their character in a campaign, and a member with no character is invisible on Gruppo, so cannot join a fight              | Campaign | existing    |
| 3   | Creation auto-fills class skills, cantrips and spells, languages, tools and feat spells; the player cannot choose them                                           | Creation | existing    |
| 4   | A non-prepared caster (Fighter, Rogue, feat-only caster) cannot add any spell, even a custom one; no one can remove a spell                                      | Sheet    | existing    |
| 5   | No bio: portrait, story, personality, appearance, alignment, player name; the character cannot be renamed                                                        | Sheet    | existing    |
| 6   | No share link: the owner cannot create, copy or revoke it                                                                                                        | Sheet    | existing    |
| 7   | Mistakes are fixed only from the 5-second toast: no hand restore of a slot or use, no redo, no ⌘Z                                                                | Sheet    | existing    |
| 8   | No permanent build edits: skill and save proficiency dots, languages, tools, armor/weapon proficiencies, defenses                                                | Sheet    | existing    |
| 9   | The Chronicle cannot be edited, has no versions or restore, and no `.md` download                                                                                | Campaign | existing    |
| 10  | No personal notes post-it, and feature notes written on classic are invisible                                                                                    | Sheet    | existing    |
| 11  | No XP display or entry                                                                                                                                           | Sheet    | existing    |
| 12  | Campaign management: rename, lock the invite, hand over the DM role, remove a member (PR #1455); banner and crop (PR #1456)                                      | Campaign | existing    |
| 13  | Evenings: create, rename, delete; classic session pages with no play log that day are hidden                                                                     | Campaign | after 12-09 |
| 14  | Closed: starting level 1–20, each level asked through the level-up engine; alignment with «Nessuno». Quick create stays at level 1                               | Creation | existing    |
| 15  | Fly, swim and climb speeds and jump distances are not shown                                                                                                      | Sheet    | existing    |
| 16  | ~~«L'ultima volta» is missing from the campaign landing tab~~ closed: a card on Gruppo                                                                           | Campaign | existing    |
| 17  | Inventory: no buy-on-add (gold), no sell, no row edits (rename, damage die, attack stat, notes), no search                                                       | Sheet    | existing    |
| 18  | Roster: a failed load looks like an empty account (no error, no Retry)                                                                                           | Roster   | existing    |
| 19  | Roster: no retire or restore (characters retired on classic cannot come back), no search, no multi-select                                                        | Roster   | existing    |
| 20  | A player or the DMPC cannot sit out a fight or come back in                                                                                                      | Campaign | existing    |
| 21  | Features: no homebrew add, no re-pick of maneuvers, metamagic or invocations, no feat spell-choice repair                                                        | Sheet    | existing    |
| 22  | Closed by branch `ui/new-ui-admin-campaign`: an admin manages a campaign they do not run (DM tools, hidden notes, rules, «Gestisci»), as on the classic          | Campaign | existing    |
| 23  | Combat header tools: cover, initiative advantage override, max-HP reduction, falling                                                                             | Sheet    | existing    |
| 24  | Free-plan cap (20 characters) is neither enforced nor explained in the new UI                                                                                    | Roster   | existing    |
| 25  | ~~On a phone the proficiency bonus is not shown and its pane cannot be opened~~ closed 12-09                                                                     | Sheet    | existing    |
| 26  | Settings: closed (gap 26) — «Segnala un problema» and the «?» shortcuts sheet in Settings and the account menu; theme: dark only, by design (owner)              | Settings | existing    |
| 27  | Smaller: treasury undo only from the toast; DM's own-monster portrait; roster creatures (gap map row 22); death-save pips by hand; versatile damage; action pins | various  | existing    |

## Character sheet (Play)

| Capability                                                                          | Status  | Gap                                                                      |
| ----------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| Play prompts: turn, fight, 0 HP, cast, pay, pools, targets                          | present |                                                                          |
| Short and long rest, rest re-pick of grant bundles, pass time                       | present |                                                                          |
| Damage, heal, temp HP, hit dice, inspiration, conditions, exhaustion, concentration | present |                                                                          |
| Death saves                                                                         | present |                                                                          |
| Max-HP reduction and restore; falling preset                                        | present |                                                                          |
| Activatable features (Rage, Bladesong…)                                             | present | An action row lights its own state; a hand-armed one is a situation chip |
| Cover; initiative advantage override                                                | partial | Cover is a situation chip; no initiative advantage override              |
| Wish follow-up                                                                      | present |                                                                          |
| Number panes: AC, initiative, speed, HP max, saves, skills, passives                | present |                                                                          |
| Proficiency bonus pane                                                              | present |                                                                          |
| Abilities                                                                           | partial | A fixed override only; the base score cannot be edited                   |
| Skill and save proficiency dots                                                     | missing |                                                                          |
| Senses                                                                              | partial | Shown; ranges cannot be edited                                           |
| Other speeds (fly, swim, climb), jumps                                              | partial | Shown in the Speed pane; ranges cannot be edited                         |
| Spend a slot or use; slot→tracker refill                                            | present |                                                                          |
| Restore a slot or use by hand; Font of Magic conversions                            | present |                                                                          |
| Item charges on the Resources rail                                                  | present | A charge not rolled yet stays a display                                  |
| Items: quantity, equip, remove, attune, Wild Shape gear, scrolls                    | present |                                                                          |
| Items: add from the catalogue                                                       | partial | Free only; cannot buy and pay gold                                       |
| Items: custom item                                                                  | partial | Created, then cannot be edited                                           |
| Items: edit a row, sell, search                                                     | missing |                                                                          |
| Coins                                                                               | present |                                                                          |
| Spells: add, custom, Wizard spellbook copy                                          | partial | Only for a prepared class caster; others cannot add any spell            |
| Spells: prepare                                                                     | present |                                                                          |
| Spells: slot max override                                                           | present |                                                                          |
| Spells: remove, edit a custom spell                                                 | missing |                                                                          |
| Spells: search                                                                      | partial | Filters only, no text search                                             |
| Features: read, uses left, rules text; companions and summons                       | present |                                                                          |
| Features: notes, homebrew add, re-pick, feat spell repair, search                   | missing |                                                                          |
| Defenses: show, temporary add, chosen resistance                                    | present |                                                                          |
| Defenses: permanent edits                                                           | missing |                                                                          |
| Proficiencies: armor, weapons, tools, languages                                     | partial | Read-only                                                                |
| Bio: portrait, story, personality, appearance, alignment, player name, quote        | missing |                                                                          |
| Build edits (species, class, subclass, background) outside level-up                 | missing |                                                                          |
| Character name                                                                      | missing | Cannot rename                                                            |
| XP                                                                                  | present |                                                                          |
| Level-up entry                                                                      | present |                                                                          |
| Personal notes post-it                                                              | missing |                                                                          |
| Undo                                                                                | partial | Toast undo only; no redo, no ⌘Z / ⌘⇧Z                                    |
| Playbook                                                                            | partial | Read-only; no edit, reorder or JSON import                               |
| Situational rules reference (cover, mounted, underwater, pace)                      | missing |                                                                          |
| Session log and report                                                              | present |                                                                          |
| PDF and JSON export, snapshots                                                      | present | From the sheet's ⋯ menu                                                  |
| Share link: create, copy, revoke                                                    | missing | A shared sheet can be viewed, not shared                                 |
| Versatile two-handed damage; action pins and search                                 | partial | Versatile damage shown; no action pins or search                         |

## Roster

| Capability                               | Status  | Gap                                                     |
| ---------------------------------------- | ------- | ------------------------------------------------------- |
| Open, clone, JSON export, import, delete | present | Delete asks to type the name                            |
| Sorting, empty state                     | present |                                                         |
| Load error and Retry                     | missing | A failed load shows the first-run tiles                 |
| Search; multi-select and bulk actions    | missing |                                                         |
| Retire and restore                       | missing | Retired characters show the tag but cannot come back    |
| PDF from the card                        | partial | Only from the sheet                                     |
| Free-plan cap (20)                       | missing | Not enforced or explained (the cap is client-side only) |

## Creation

| Capability                                                            | Status  | Gap                                                                                                                                                |
| --------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Class, background, species and lineage, abilities, equipment, name    | present |                                                                                                                                                    |
| Level-1 class picks (Fighting Style, Mastery, invocations, Expertise) | present | Classic leaves these for later                                                                                                                     |
| Exit confirmation                                                     | present |                                                                                                                                                    |
| Class skills, cantrips and spells, languages, tools, feat spells      | missing | Auto-filled from the ready-made template                                                                                                           |
| Start above level 1, subclass, rolled HP                              | present | Quick create stays at level 1; the starting level and level answers are lost on a page reload (accepted, 12-09); single-class only, as the classic |
| Alignment                                                             | present | «Non allineato» only from the Bio tab                                                                                                              |
| Quick create                                                          | partial | No Randomize, no editable one-page preset                                                                                                          |

## Level-up

| Capability                                                                 | Status  | Gap                                               |
| -------------------------------------------------------------------------- | ------- | ------------------------------------------------- |
| HP, subclass, ASI and feats (Epic Boon), every class choice and swap       | present |                                                   |
| List search, phone layout, subclass-spell preview, exit confirmation, undo | present |                                                   |
| Wizard 18 and 20                                                           | present |                                                   |
| Multiclass into a new class                                                | partial | Works; does not say why a class is not offered    |
| Hand-off to `/level-up/classic`                                            | n/a     | Removed: the route and its dead hand-off are gone |

## Campaign: player

| Capability                                                                                         | Status  | Gap                                                                               |
| -------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| Reached by the per-user opt-in                                                                     | missing | The new campaign screens mount only on the `VITE_NEW_UI=1` build                  |
| Campaigns list, join by link                                                                       | present |                                                                                   |
| Attach, swap or detach my character                                                                | missing | No picker on Gruppo, the sheet or the roster                                      |
| Gruppo shows members with no character                                                             | missing | They are skipped                                                                  |
| Roll initiative, pass or step back a turn; reactions, peer effects, repeat saves, the fight banner | present |                                                                                   |
| Sit out a fight, come back in                                                                      | present |                                                                                   |
| Treasury                                                                                           | partial | Undo only from the toast, not from a history row                                  |
| Shared notes                                                                                       | present | Pin and delete inside the dialog                                                  |
| Write an evening's text; read and copy the report                                                  | present |                                                                                   |
| Chronicle                                                                                          | partial | Read and copy only: no edit, versions, restore, chapter navigator, `.md` download |
| «L'ultima volta»                                                                                   | present | The newest evening only; old session pages with no evening are not shown          |
| Evenings: create                                                                                   | missing | after 12-09 (or a new `sessionLogs` doc)                                          |
| Evenings: rename                                                                                   | missing | after 12-09 (`SessionLog` has no `label`)                                         |
| Evenings: delete; classic pages with no play log that day                                          | missing |                                                                                   |
| Table rules                                                                                        | present | New in the new UI                                                                 |

## Campaign: DM

| Capability                                                      | Status  | Gap                                                       |
| --------------------------------------------------------------- | ------- | --------------------------------------------------------- |
| Create, delete (from the list), copy the invite                 | present |                                                           |
| Fight: rows 1–21 of `new-ui-dm-gap-map.md` (S1–S8)              | present |                                                           |
| Own monsters: new, edit, delete                                 | present | No portrait upload                                        |
| Party table, next session, the DM's own character (S9, S10)     | present |                                                           |
| Open a member's sheet                                           | present |                                                           |
| Rename, lock the invite, hand over the DM role, remove a member | missing | PR #1455                                                  |
| Banner and its crop                                             | missing | PR #1456                                                  |
| Roster creatures (gap map row 22)                               | missing | No UI in either version                                   |
| An admin managing a campaign they do not run                    | present | One helper, `actsAsDm`; branch `ui/new-ui-admin-campaign` |

## Settings, login, admin, other screens

| Capability                               | Status  | Gap                                                                            |
| ---------------------------------------- | ------- | ------------------------------------------------------------------------------ |
| Language, classic/new switch, admin link | present |                                                                                |
| Account and sign out                     | partial | No Google profile photo                                                        |
| Download my data, delete account         | present | New only; classic has neither                                                  |
| Theme (light/dark)                       | n/a     | Dark only, by design (owner); no theme control in the new UI                   |
| Report a bug, keyboard shortcuts sheet   | present | Settings «Aiuto», account menu and «?»; touch screens hide the shortcuts entry |
| Login                                    | classic | Outside both shells                                                            |
| Admin console and admin sheet view       | classic | Opens in the classic shell                                                     |
| Shared sheet view                        | present | A signed-out friend gets the classic view in production                        |
| PDF export                               | present | From the sheet's ⋯ menu                                                        |
| Compendium, Legal, 404                   | present |                                                                                |
| Join                                     | partial | The opt-in gets the classic join; see the top gap                              |

## Stale guards found

- `tests/unit/play-parity.guard.test.ts` CAMPAIGN ledger: «Hide a creature, reveal its HP, ally
  or enemy, reorder the turns» is still `pending` but is mounted (the entry names no model, so the
  guard cannot see it); «A DM-run character in the fight; join or skip» is now covered (gap 20);
  the comment «No campaign row is covered yet» is out of date.
- `tests/unit/new-ui-routes.test.tsx` pins `/characters` but not `/characters/new`.
