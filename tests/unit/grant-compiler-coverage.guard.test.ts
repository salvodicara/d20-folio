/**
 * Guard: every Grant kind reaches the one Grant compiler (`compileGrant`).
 *
 * The kinds come from the Grant schema itself (`GRANT_SCHEMA.variants`), never from a
 * hand-kept list, so a new kind is seen the moment it is added to the schema. A kind
 * is "compiled" when `compileGrant` has a case for it (only its `default` returns
 * `null`).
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
 * Kinds without a compiler case today (2026-12-08: 76 of 161), each with its piece and
 * why. Each one is still read by bespoke code (`AggregatedGrants` fields, choice
 * collectors, actions, resources, statuses). This list may only shrink: never add a kind
 * here, give it a case in `compileGrant` instead.
 */
const NOT_COMPILED_YET = {
  "ac-formula": ["rule", "grammar: a candidate AC formula record, highest wins"],
  "action-outcome-rider": [
    "activity",
    "adds effects to another feature's action outcome, only when that action is used",
  ],
  "always-prepared-spell": [
    "rule",
    "context: a list entry gated by level and the spell-ability source",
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
  "cantrip-effect-rider": [
    "rule",
    "grammar: a fixed rider on a cantrip hit, a new roll clause",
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
  "component-waiver": ["rule", "fits: a flag per component, scope and school"],
  "copy-to-2nd-target": ["rule", "grammar: a prose record per source"],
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
  "defense-note": ["rule", "grammar: a prose record per source"],
  "ends-concentration": [
    "status",
    "a state that ends the target's Concentration when it lands",
  ],
  "extra-action": ["activity", "an extra action or Bonus Action this turn"],
  "familiar-enhancement": [
    "rule",
    "context: passive upgrades to a familiar, not the character",
  ],
  "familiar-forms": ["rule", "fits: a flag per familiar form"],
  "flat-damage-reduction": [
    "rule",
    "grammar: an amount equal to the proficiency bonus on a list of damage types",
  ],
  "form-attack": ["activity", "a natural-weapon attack row offered while a form is lit"],
  "form-casting": ["rule", "fits: a flag per form and casting mode"],
  "free-cast-from-list": [
    "activity",
    "a spell cast from a list, paid by a tracker or an item charge",
  ],
  "free-cast-spell": [
    "activity",
    "a named spell cast without a slot, paid by a charge per rest",
  ],
  "granted-action": ["activity", "a usable action, Bonus Action or Reaction"],
  "hit-die-floor": ["rule", "grammar: a paired floor-below and floor-to"],
  "hp-flat": ["rule", "context: the cast level or the world's exact delta"],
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
  "medium-armor-dex-cap": ["rule", "grammar: a paired cap and minimum DEX"],
  "metamagic-per-spell": ["rule", "fits: a max op on a new target"],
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
  "ritual-casting": ["rule", "fits: a flag per spell"],
  "ritual-casting-any": ["rule", "fits: a flag per class list"],
  "scoped-extra-spell-slot": [
    "resource",
    "an extra one-use spell slot for a scope, with its own recovery",
  ],
  "self-heal-on-other": [
    "rule",
    "grammar: healing another also heals you, a new spell-heal clause",
  ],
  "spell-damage-outcome": [
    "rule",
    "grammar: half damage on a miss or a save, a new spell-damage clause",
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
  "unarmed-strike-die": ["rule", "grammar: a record (die, damage type, abilities)"],
  "upkeep-waiver": ["rule", "fits: a flag per maintained state"],
  "weapon-attack-ability": ["rule", "grammar: a record (scope, magic only, die upgrade)"],
  "weapon-attack-bonus": ["rule", "context: the toggle marker and an ability amount"],
  "weapon-attack-cantrip": ["activity", "a cantrip that makes a weapon attack"],
  "weapon-binding": [
    "rule",
    "context: the picked weapon and the cast level of its lit state",
  ],
  "weapon-bonus-attack": ["activity", "an extra Bonus Action weapon attack row"],
  "weapon-damage-bonus": ["rule", "context: the toggle marker and a scaling amount"],
  "weapon-reach-bonus": ["rule", "grammar: a record (which weapons, extra masteries)"],
  "while-active": [
    "status",
    "a toggled state; its inner grants apply only while it is lit",
  ],
  "zero-hp-floor": ["rule", "fits: a max op on a new target while its state holds"],
} as const satisfies Partial<Record<GrantKind, readonly [Piece, string]>>;

const SCHEMA_KINDS = Object.keys(GRANT_SCHEMA.variants) as GrantKind[];

/** A bare stub of the kind: enough to reach its `case`, since only `default` is null. */
function hasCompilerCase(kind: GrantKind): boolean {
  return compileGrant({ type: kind } as unknown as Grant) !== null;
}

describe("Grant compiler coverage", () => {
  it("reads the kinds from the schema", () => {
    expect(SCHEMA_KINDS.length).toBeGreaterThan(100);
    expect(new Set(SCHEMA_KINDS).size).toBe(SCHEMA_KINDS.length);
  });

  it("compiles every kind except the shrinking NOT_COMPILED_YET list", () => {
    const uncompiled = SCHEMA_KINDS.filter((kind) => !hasCompilerCase(kind)).sort();
    expect(uncompiled).toEqual(Object.keys(NOT_COMPILED_YET).sort());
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
