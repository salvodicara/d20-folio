/**
 * Guard: every Grant kind reaches the one Grant compiler.
 *
 * The kinds come from the Grant schema itself (`GRANT_SCHEMA.variants`), never from a
 * hand-kept list, so a new kind is seen the moment it is added to the schema. A kind
 * is "compiled" when `compileGrant` has a case for it (a Rule), or when
 * `compileActivity` has one (an Activity, ADR-0010 M2). Only their `default` returns
 * `null`, and no kind compiles both ways.
 *
 * `NOT_COMPILED_YET` lists the kinds that still go through bespoke readers today, each
 * with its ADR-0010 piece and a reason.
 * The list only shrinks: the test asserts it is EXACTLY the set of uncompiled kinds,
 * so it fails when
 * - a new kind is added without a compiler case (add the case, not an entry here);
 * - a listed kind gains a compiler case (remove its entry);
 * - a listed kind no longer exists in the schema.
 */
import { describe, expect, it } from "vitest";

import { GRANT_SCHEMA, type Grant } from "@/lib/grant-schema";
import { compileGrant } from "@/lib/rules";
import { compileActivity } from "@/lib/rules/attack-activities";

type GrantKind = Grant["type"];

/**
 * Where an uncompiled kind belongs in ADR-0010's five pieces (#1534).
 * - `rule`: passive, to compile in M1b. The reason starts with what it needs: `fits`
 *   (today's grammar, a new target), `grammar` (an extension of the Rule grammar) or
 *   `context` (more than the grant: a cast level, an item, another creature).
 * - `activity` (M2), `status` (M3), `resource`, `choice` (Choice/Progression, M4).
 */
type Piece = "rule" | "activity" | "status" | "resource" | "choice";

/**
 * Kinds without a compiler case today, each with its piece and why (the test below
 * asserts the exact set). Each one is still read by bespoke code (`AggregatedGrants` fields, choice
 * collectors, actions, resources, statuses). This list may only shrink: never add a kind
 * here, give it a case in `compileGrant` instead.
 */
const NOT_COMPILED_YET = {
  "action-outcome-rider": [
    "activity",
    "adds effects to another feature's action outcome, only when that action is used",
  ],
  "at-will-cast-spell": [
    "activity",
    "a spell cast without a slot, a cast option at play time",
  ],
  "at-zero-hp-interrupt": [
    "activity",
    "at 0 HP, spends a use or rolls a save to stay up",
  ],
  aura: [
    "status",
    "an emanation that applies effects to creatures in a radius while it holds",
  ],
  "choice-ability-score": ["choice", "ability scores picked at creation or level-up"],
  "choice-cantrip": ["choice", "cantrips picked from a class list"],
  "choice-expertise": ["choice", "skills picked for Expertise"],
  "choice-feat": ["choice", "a feat picked from a category"],
  "choice-grant-bundle": ["choice", "one option picked; its inner grants then apply"],
  "choice-language": ["choice", "languages picked"],
  "choice-resistance": [
    "choice",
    "resistances picked again at a rest; the picks already compile to flags",
  ],
  "choice-skill-or-tool-proficiency": ["choice", "a skill or tool proficiency picked"],
  "choice-skill-proficiency": ["choice", "skill proficiencies picked from options"],
  "choice-spell": [
    "choice",
    "spells picked through list, level, school and ritual filters",
  ],
  "choice-tool-proficiency": ["choice", "tool proficiencies picked"],
  "companion-mod": [
    "rule",
    "context: a passive change to a summoned creature, not the character",
  ],
  "cunning-strike-option": [
    "activity",
    "a Sneak Attack rider paid by giving up damage dice",
  ],
  "damage-absorb-pool": ["resource", "a tracker that absorbs damage before HP"],
  "damage-retaliation": ["activity", "deals damage back to an attacker on a hit"],
  "damage-rider": [
    "activity",
    "extra on-hit damage; some spend a tracker use or are once per turn",
  ],
  "damage-transfer": [
    "status",
    "while a bond holds, damage taken also reaches the effect's source",
  ],
  "ends-concentration": [
    "status",
    "a state that ends the target's Concentration when it lands",
  ],
  "extra-action": ["activity", "an extra action or Bonus Action this turn"],
  "familiar-enhancement": [
    "rule",
    "context: passive upgrades to a familiar, not the character",
  ],
  "form-attack": ["activity", "a natural-weapon attack row offered while a form is lit"],
  "free-cast-from-list": [
    "activity",
    "a spell cast from a list, paid by a tracker or an item charge",
  ],
  "free-cast-spell": [
    "activity",
    "a named spell cast without a slot, paid by a charge per rest",
  ],
  "granted-action": ["activity", "a usable action, Bonus Action or Reaction"],
  "incoming-damage-scale": ["activity", "halves the next hit and spends the lit state"],
  "initiative-tracker-topup": [
    "resource",
    "refills a tracker up to a floor when Initiative is rolled",
  ],
  "item-bound-bonus": [
    "rule",
    "context: a per-item target, it rides only its own weapon",
  ],
  "item-bound-damage-rider": [
    "rule",
    "context: a per-item target, a damage clause on its own weapon",
  ],
  "manifested-weapon": ["activity", "a conjured weapon attack row"],
  "on-crit-movement-rider": [
    "activity",
    "on a crit, an optional move the player decides",
  ],
  "pact-weapon": [
    "activity",
    "conjures a bonded weapon; its proficiency part already compiles to a flag",
  ],
  "pact-weapon-rider": [
    "activity",
    "an on-hit rider on the pact weapon; some spend a slot or a Hit Die",
  ],
  "permanent-ability-increase": [
    "activity",
    "a one-time write to the stored score when an item is studied",
  ],
  "regen-at-turn-start": ["activity", "heals or grants temporary HP at each turn start"],
  "replace-attack-with-cast": [
    "activity",
    "swaps attacks of the Attack action for a spell cast",
  ],
  resource: ["resource", "declares a reusable counter"],
  "resource-conversion": ["resource", "spends one counter to make spell slots or points"],
  "rest-expertise": [
    "choice",
    "an Expertise skill picked at each Long Rest; the pick already compiles to a flag",
  ],
  "scoped-extra-spell-slot": [
    "resource",
    "an extra one-use spell slot for a scope, with its own recovery",
  ],
  "spell-slot-tracker-recovery": [
    "resource",
    "spends a spell slot to regain uses of a tracker",
  ],
  "state-condition": ["status", "a condition the creature has while a state lasts"],
  "temp-hp": [
    "activity",
    "temporary HP from an action or on taking a form, never automatic",
  ],
  "tracker-alt-recovery": ["resource", "restores a tracker by spending another tracker"],
  trigger: ["activity", "on an event, does an effect, with a usage limit"],
  "upkeep-waiver": [
    "rule",
    "context: read from the lifecycle sources, not the aggregate; moves with the M2/M3 Status work",
  ],
  "weapon-attack-cantrip": ["activity", "a cantrip that makes a weapon attack"],
  "weapon-binding": [
    "rule",
    "context: the picked weapon and the cast level of its lit state",
  ],
  "while-active": [
    "status",
    "a toggled state; its inner grants apply only while it is lit",
  ],
} as const satisfies Partial<Record<GrantKind, readonly [Piece, string]>>;

const SCHEMA_KINDS = Object.keys(GRANT_SCHEMA.variants) as GrantKind[];

/**
 * Every Activity kind (ADR-0010, M2), whether it still waits in `NOT_COMPILED_YET` or
 * already compiles in `compileActivity`. Fixed here so a kind keeps its piece once it
 * leaves the list: an Activity kind may never compile to Rules instead.
 */
const ACTIVITY_KINDS: readonly GrantKind[] = [
  "action-outcome-rider",
  "at-will-cast-spell",
  "at-zero-hp-interrupt",
  "cunning-strike-option",
  "damage-retaliation",
  "damage-rider",
  "extra-action",
  "form-attack",
  "free-cast-from-list",
  "free-cast-spell",
  "granted-action",
  "incoming-damage-scale",
  "manifested-weapon",
  "on-crit-movement-rider",
  "pact-weapon",
  "pact-weapon-rider",
  "permanent-ability-increase",
  "regen-at-turn-start",
  "replace-attack-with-cast",
  "temp-hp",
  "trigger",
  "weapon-attack-cantrip",
  "weapon-bonus-attack",
];

/** A bare stub of the kind: enough to reach its `case`, since only `default` is null. */
const stubOf = (kind: GrantKind): Grant => ({ type: kind }) as unknown as Grant;
const compilesToRules = (kind: GrantKind): boolean => compileGrant(stubOf(kind)) !== null;
const compilesToActivity = (kind: GrantKind): boolean =>
  compileActivity(stubOf(kind)) !== null;
const hasCompilerCase = (kind: GrantKind): boolean =>
  compilesToRules(kind) || compilesToActivity(kind);

describe("Grant compiler coverage", () => {
  it("reads the kinds from the schema", () => {
    expect(SCHEMA_KINDS.length).toBeGreaterThan(100);
    expect(new Set(SCHEMA_KINDS).size).toBe(SCHEMA_KINDS.length);
  });

  it("compiles every kind except the shrinking NOT_COMPILED_YET list", () => {
    const uncompiled = SCHEMA_KINDS.filter((kind) => !hasCompilerCase(kind)).sort();
    expect(uncompiled).toEqual(Object.keys(NOT_COMPILED_YET).sort());
  });

  it("compiles no kind both to Rules and to an Activity", () => {
    expect(
      SCHEMA_KINDS.filter((k) => compilesToRules(k) && compilesToActivity(k))
    ).toEqual([]);
  });

  it("compiles every Activity kind to an Activity, never to Rules", () => {
    const waiting = Object.entries(
      NOT_COMPILED_YET as Record<string, readonly [string, string]>
    )
      .filter(([, [piece]]) => piece === "activity")
      .map(([kind]) => kind);
    const compiled = SCHEMA_KINDS.filter(compilesToActivity);
    expect([...waiting, ...compiled].sort()).toEqual([...ACTIVITY_KINDS].sort());
    expect(ACTIVITY_KINDS.filter(compilesToRules)).toEqual([]);
  });

  it("names the piece of every uncompiled kind, and why", () => {
    const pieces: readonly string[] = [
      "rule",
      "activity",
      "status",
      "resource",
      "choice",
    ];
    const unclassified = Object.entries(
      NOT_COMPILED_YET as Record<string, readonly [string, string]>
    )
      .filter(
        ([, [piece, why]]) =>
          !pieces.includes(piece) ||
          why.trim() === "" ||
          (piece === "rule" && !/^(fits|grammar|context): /.test(why))
      )
      .map(([kind]) => kind);
    expect(unclassified).toEqual([]);
  });
});
