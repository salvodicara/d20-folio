# Engine handover: ADR-0010 M1b (2026-12)

The engine lane closes with this note. It says what the clause model owns now, what still runs
through the old paths, and which moves come next. Decision record:
[ADR-0010](../adr/0010-five-piece-runtime-and-grant-storage.md). Tracking issue: #1534.

## What the clause model owns

Every passive Grant kind that fits the five-piece model now compiles through **one compiler**,
`compileGrant` in `src/lib/rules/index.ts`. The evaluator in `src/lib/grants.ts` calls it, and
nothing else reads those kinds.

- **Values, flags and maxima.** Senses, speeds, proficiencies, save and check bonuses, spell DC and
  attack bonuses, metamagic cap, ritual casting, familiar forms. They become `add`, `max` and
  `flag` rules, folded by `lib/rules` (`ruleNumber`, `ruleValue`, flags).
- **Clauses: records with a source.** A clause is a rule that keeps its fields, its source and its
  toggle (`whileActiveKey`). `compileRollGrant` in `src/lib/rules/roll-rules.ts` builds it; the
  five weapon kinds live in their own module, `src/lib/rules/weapon-clauses.ts`, which
  `compileGrant` calls before its switch (`isWeaponGrant`). `src/lib/rules/clause-fields.ts`
  holds `fieldsOf`, which strips `op` and `target` from a clause. The evaluator pushes a clause
  with `pushClauses`, and `rollRows` gives each reader the same rows it had before, in grant
  order. The targets today:
  - weapons: `weapon:attack-ability`, `weapon:attack-bonus`, `weapon:damage-bonus`,
    `weapon:reach-bonus`, `unarmed-strike:die`;
  - armor and AC: `ac:formula`, `armor:medium-dex-cap`;
  - damage taken: `damage-taken:zero-hp-floor`, `roll:incoming-damage:flat-reduction`,
    `roll:incoming-damage:die-reduction`;
  - spells and cantrips: spell damage (bonus, die augment, outcome on a miss or a save, type
    override), spell healing (bonus, maximize, self-heal on another), cantrip damage, range and
    effect riders, casting (component waiver, copy to a second target, casting in a form);
  - rolls: d20 reroll, damage die modifier, first-round double, save damage rule, Hit Die floor,
    concentration damage proof;
  - spell list: `spell:always-prepared` (each spell once, in first-seen order);
  - hit points: `hp:flat`. The evaluator resolves the amount first (the engine world's exact
    delta, or the cast level), then compiles it; `hpFlat` and its per-source `hpFlatParts` are
    read from the policed clauses, so a part appears only while its toggle is lit;
  - defense notes: `defense:note`.

## How a move is proven

Each move is one PR. The proof is the same every time:

1. **Fixture first.** A synthetic sheet in `tests/fixtures/derived-sheets/` pins the visible value
   the move could change. The fixture merges before the move.
2. **Red first.** A test in `tests/unit/roll-rules.test.ts` fails, because `compileGrant` returns
   `null` for the kind.
3. **Byte-identical.** The derived digest of every fixture is unchanged. Regenerate it:
   `VITE_CONTENT_PACK=0 node --import ./scripts/alias-loader.mjs scripts/derived-digest.ts digest tests/fixtures/derived-sheets --out <file>`,
   then `… compare tests/fixtures/derived-sheets.digest.json <file>`.
4. **Mutation.** Break the compile case on purpose (return no rule, or change a value). The digest
   must change on exactly the sheets that carry the kind. Then restore the file.
5. **Live digest.** The Coordinator runs the same digest on the 12 live sheets, as counts only. The
   expected live delta for a move is 0 of 12.

The guard `tests/unit/grant-compiler-coverage.guard.test.ts` holds `NOT_COMPILED_YET`: the exact set
of kinds without a compiler case, each with its ADR-0010 piece and a reason. The list only shrinks.
A new kind without a case fails the test.

## What is left in the old paths

After step 4, 53 kinds have no compiler case. They are still read by bespoke code: fields of
`AggregatedGrants`, choice collectors, actions, resources and statuses. By piece:

| Piece    | Kinds | Where it moves                                                                                                                                                                                                                                                                                                                                         |
| -------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rule     | 6     | `companion-mod`, `familiar-enhancement` (they change a summoned creature, not the character); `item-bound-bonus`, `item-bound-damage-rider`, `weapon-binding` (they ride one item, or the cast level of a lit state); `upkeep-waiver` (read from the lifecycle sources). All six need context the grant alone does not carry, so they move with M2/M3. |
| Activity | 23    | Anything usable: granted actions, extra attacks, damage riders, free casts, triggers, temporary HP. M2.                                                                                                                                                                                                                                                |
| Status   | 5     | `aura`, `damage-transfer`, `ends-concentration`, `state-condition`, `while-active`. M3.                                                                                                                                                                                                                                                                |
| Resource | 7     | Counters and their recovery: `resource`, conversions, slot recovery, absorb pools. With M2/M3.                                                                                                                                                                                                                                                         |
| Choice   | 12    | Every `choice-*` kind and `rest-expertise`. M4 (schema 4, stored data changes).                                                                                                                                                                                                                                                                        |

The guard file gives the reason for each kind, one line each.

## Next moves

1. **Step 5 (deferred): the six Rule kinds above.** Each needs a per-item or per-creature target.
   Design them together with the M2 Activity shape, so an item-bound bonus rides the attack row of
   its own weapon, and a companion change reaches the companion's sheet.
2. **M2: Activities.** One runtime shape for everything usable. Start with the kinds that already
   produce an attack row (`weapon-bonus-attack`, `form-attack`, `manifested-weapon`,
   `weapon-attack-cantrip`), because the derived digest already pins attack rows.
3. **Retire the aggregate fields.** When a reader takes its rows straight from `rollRows`, the
   matching `AggregatedGrants` field and its `clauses.X` copy can go. Do one field per PR, with the
   same digest proof.
4. **M3–M5 change stored data.** Each one needs the owner's yes and the live-data protocol
   (snapshot, dry-run, yes, idempotent apply, verify). None of the moves above touch stored data.

## Traps learned

- The quality ratchet (`node scripts/quality/ratchet.ts size clones dead`) fails a move that
  grows a function or file past its baseline. Split in the same PR, as the weapon kinds were
  (#1647). The next big group (spell clauses) is the natural next module.
- Adjacent additions in `roll-rules.ts`, `grants.ts`, `rules/index.ts` and the guard always
  conflict. Resolve them by union. When a hunk cuts a block in the middle, repeat the shared tail
  (`}`, `});`, `return; }`) for both sides.
- On a pin conflict, take main's pin, then regenerate it. Never merge two pins by hand.
- Extra HP from a spell cast at a higher level lives only in the session's runtime overlay, never
  in a stored character. A fixture cannot hold it, so a unit test pins it.
- The rules-model diagram (`rules-model.html`) dates from 2026-10 and shows the five pieces, not
  the clause seam. The Architecture session owns the diagrams, so this note does not change it.
