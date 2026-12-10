/**
 * The generic passive-rules grammar (docs/architecture/rules-model.html): every passive
 * effect of a catalogue entry is a small rule on a named target, instead of one bespoke
 * Grant kind per effect. Families of Grant kinds migrate here one at a time; each one
 * compiles to rules, and `foldRules` is the single place their stacking is decided.
 *
 * Stacking: rules on one target are grouped into buckets (`stack`, defaulting to the op);
 * each bucket folds by its op (`max` → highest, `min` → lowest, `add` → sum) and the
 * buckets add up. So darkvision is `max(base ranges) + sum(bonuses)`, the D&D reading.
 *
 * Conditions: a rule may hold only `when` a fact is true ("no-heavy-armor", "round-1").
 * The fold keeps conditional contributions apart; the reader passes the facts it knows
 * (`ruleNumber(values, target, facts)`), because only the reader has that context.
 *
 * Ability terms: an `add` rule's value may be an ability modifier (`{ ability, min? }`,
 * "+INT modifier, minimum 1") that the fold cannot resolve, because it has no scores.
 * Terms never enter `numbers`: each one is kept on its target in grant order
 * (`ruleTerms`), and the reader adds `max(modifier, min)` per term (the bare modifier
 * when `min` is absent) on top of the numeric part.
 *
 * Baselines: a `max`/`min` target whose rule starts from a fixed value (3 attunement
 * slots, a critical hit on a 20) folds only the granted values; the reader applies the
 * baseline, e.g. `Math.min(20, ruleValue(values, "crit:attack") ?? 20)`.
 */

import type { AbilityCode } from "@/data/types";
import type { Grant } from "@/lib/grant-schema";
import type { DetectionTarget } from "./detection-targets";
import {
  compileRollGrant,
  type IgnoreResistanceTarget,
  type RollClauseRule,
} from "./roll-rules";
import { compileSheetNumberGrant, type SheetNumberTarget } from "./sheet-number-kinds";
import { compileWeaponGrant, isWeaponGrant } from "./weapon-clauses";

/** The sense kinds, in display order (the i18n coverage guard reads this list). */
export const SENSE_KINDS = [
  "darkvision",
  "blindsight",
  "tremorsense",
  "truesight",
  "see-invisible",
  "x-ray",
] as const;
export type SenseKind = (typeof SENSE_KINDS)[number];

export { DETECTION_TARGETS, type DetectionTarget } from "./detection-targets";
export * from "./roll-rules";

export type MoveMode = "fly" | "swim" | "climb" | "burrow";

/** What a rule modifies. Grows one family at a time. */
export type RuleTarget =
  | SheetNumberTarget
  | `sense:${SenseKind}`
  /** The sense works at any distance the character can see (See Invisibility). */
  | `sense:${SenseKind}:unlimited`
  /** The range within which the character sees normally in any Darkness, magical
   *  included (Devil's Sight). Not a sense of its own on the sheet. */
  | "sight:magical-darkness"
  /** The range, in feet, within which the character senses this (Detect Magic). */
  | `detect:${DetectionTarget}`
  /** A fall slowed to this many feet per round, landing without damage. */
  | "fall:slowed"
  /** Critical Hits against the character become normal hits (Adamantine Armor). */
  | "defense:no-critical-hits"
  /** Worn armor's drawback the character ignores (Mithral Armor). */
  | `armor:waive:${"stealth-disadvantage" | "strength-requirement"}`
  /** A dying character stabilizes on its own (Periapt of Wound Closure). */
  | "trait:auto-stabilize"
  /** How spent Hit Point Dice heal: doubled, or each die's maximum. */
  | `hit-dice:${"double" | "maximum"}`
  | "trait:air-and-water-breathing"
  | "trait:carry-as-larger-size"
  | "speed:walk"
  | `speed:${MoveMode}`
  /** A speed equal to (1) or twice (2) the walking speed; outranks a fixed number. */
  | `speed:${MoveMode}:walking`
  /** A fly speed that can hover: Prone doesn't make the flyer fall. */
  | "speed:fly:hover"
  | "speed:multiplier"
  /** The strongest slowing factor below 1 (Slow: half Speed). */
  | "speed:reduction"
  | "speed:floor"
  | "speed:cap"
  /** Jump distance read from this ability instead of Strength. */
  | `jump:ability:${AbilityCode}`
  /** A once-per-turn leap's distance, and the movement it costs. */
  | "jump:leap"
  | "jump:leap-cost"
  /** Feet added to every Long / High Jump, and to the running-start ones only. */
  | "jump:long"
  | "jump:high"
  | "jump:run-long"
  | "jump:run-high"
  /** The largest jump-distance multiplier (Step of the Wind: 2). */
  | "jump:multiplier"
  /** The creature can't speak (Silence's occupants). */
  | "speech:none"
  | `prof:save:${string}`
  | `prof:skill:${string}`
  | `prof:expertise:${string}`
  | `prof:language:${string}`
  | `prof:tool:${string}`
  | `prof:weapon:${string}`
  | `prof:armor:${string}`
  | "trait:half-proficiency-all-skills"
  | `defense:resist:${string}`
  | "defense:resist-all"
  | `defense:immune:${string}`
  | `defense:vulnerable:${string}`
  | `defense:resist-source:${string}`
  | `defense:condition-immune:${string}`
  /** Immune to a condition only when that source causes it (`<condition>@<source>`). */
  | `defense:condition-immune-from:${string}`
  | "ac:bonus"
  | "hp:per-level"
  | "attunement:slots"
  | "crit:attack"
  | "crit:death-save"
  | "attack:extra"
  /** Extra Exhaustion levels removed by that rest, beyond the default. */
  | `exhaustion:recovery:${"long-rest" | "short-rest"}`
  /** A score the ability is raised to ("no effect if already higher"). */
  | `ability:floor:${AbilityCode}`
  /** A magic item's additive bonus, and the resulting-score ceiling it allows. */
  | `ability:item-bonus:${AbilityCode}`
  | `ability:item-cap:${AbilityCode}`
  /** A bonus to every saving throw, to one ability's saves, or to concentration saves. */
  | "save:all"
  | `save:${AbilityCode}`
  | "save:concentration"
  | "initiative:bonus"
  /** A spell save DC / spell attack bonus for one class's spells, or `all`. */
  | `spell:save-dc:${string}`
  | `spell:attack:${string}`
  /** The character can cast this spell as a Ritual. */
  | `spell:ritual:${string}`
  /** The character can cast any Ritual spell of this class list as a Ritual. */
  | `spell:ritual-any:${string}`
  /** A special form the character's familiar can take (Pact of the Chain). */
  | `familiar:form:${string}`
  /** The most Metamagic options the character can use on one spell. */
  | "metamagic:per-spell"
  /** Something the character cannot do while the flag holds. */
  | "block:spellcasting"
  | "block:concentration"
  | "block:healing"
  | "block:turn-economy"
  | "trait:heroic-inspiration-at-turn-start"
  | "trait:heroic-inspiration-on-long-rest"
  /** Damage of a type that ignores Resistance (`./roll-rules`). */
  | IgnoreResistanceTarget;

/** A fact a conditional rule depends on; the reader decides whether it holds. */
export type RuleFact = "no-heavy-armor" | "round-1" | AcBonusCondition;

/** The armor states a flat AC bonus can depend on (`ac-bonus` `condition`). */
export const AC_BONUS_CONDITIONS = ["no-armor-no-shield", "armored"] as const;
export type AcBonusCondition = (typeof AC_BONUS_CONDITIONS)[number];

/** An ability modifier added to a target, floored at `min` when given. */
export interface AbilityTerm {
  ability: AbilityCode;
  min?: number;
}

export type Rule =
  | {
      op: "add";
      target: RuleTarget;
      value: number | AbilityTerm;
      stack?: string;
      when?: RuleFact;
    }
  | {
      op: "max" | "min";
      target: RuleTarget;
      value: number;
      stack?: string;
      when?: RuleFact;
    }
  | { op: "flag"; target: RuleTarget }
  /** A roll-time clause, kept per source and never folded (`./roll-rules`). */
  | RollClauseRule;

/** Folded rule results as plain data (deep-comparable, serializable). Keys are the
 *  target, or `target?fact` for a contribution that holds only when the fact does. */
export interface RuleValues {
  readonly numbers: Readonly<Record<string, number>>;
  readonly terms: Readonly<Record<string, readonly AbilityTerm[]>>;
  readonly flags: readonly RuleTarget[];
}

const keyOf = (target: RuleTarget, when?: RuleFact): string =>
  when ? `${target}?${when}` : target;

/** The target's value: its unconditional rules plus those whose fact holds. */
export function ruleNumber(
  values: RuleValues,
  target: RuleTarget,
  facts: readonly RuleFact[] = []
): number {
  let total = values.numbers[target] ?? 0;
  for (const fact of facts) total += values.numbers[keyOf(target, fact)] ?? 0;
  return total;
}

/** The target's value, or `null` when no rule touches it unconditionally. */
export function ruleValue(values: RuleValues, target: RuleTarget): number | null {
  return values.numbers[target] ?? null;
}

/** The contribution that holds only when `fact` does (0 when none). */
export function ruleConditional(
  values: RuleValues,
  target: RuleTarget,
  fact: RuleFact
): number {
  return values.numbers[keyOf(target, fact)] ?? 0;
}

/** The target's unresolved ability terms, in grant order (empty when none). */
export function ruleTerms(
  values: RuleValues,
  target: RuleTarget
): readonly AbilityTerm[] {
  return values.terms[target] ?? [];
}

export function ruleFlag(values: RuleValues, target: RuleTarget): boolean {
  return values.flags.includes(target);
}

/** The ids flagged under a family prefix, in grant order: `prof:skill:` → skill ids. */
export function ruleFlagIds(values: RuleValues, prefix: `${string}:`): string[] {
  return values.flags.flatMap((flag) =>
    flag.startsWith(prefix) ? [flag.slice(prefix.length)] : []
  );
}

/** The ids holding a number under a family prefix, in first-rule order:
 *  `spell:attack:` → class scopes. Conditional (`?fact`) keys are left out. */
export function ruleNumberIds(values: RuleValues, prefix: `${string}:`): string[] {
  return Object.keys(values.numbers).flatMap((key) =>
    key.startsWith(prefix) && !key.includes("?") ? [key.slice(prefix.length)] : []
  );
}

const WALKING_MULTIPLE = { "equal-to-walking": 1, "twice-walking": 2 } as const;

/** Compile one leaf Grant to rules; `null` for a kind not migrated yet. */
export function compileGrant(grant: Grant): Rule[] | null {
  if (isWeaponGrant(grant)) return compileWeaponGrant(grant);
  switch (grant.type) {
    case "darkvision":
      return [
        { op: "max", target: "sense:darkvision", value: grant.range, stack: "base" },
        ...(grant.penetratesMagicalDarkness
          ? [{ op: "max", target: "sight:magical-darkness", value: grant.range } as const]
          : []),
      ];
    case "darkvision-bonus":
      return [
        { op: "add", target: "sense:darkvision", value: grant.amount, stack: "bonus" },
      ];
    case "see-invisible":
      return grant.range === undefined
        ? [{ op: "flag", target: "sense:see-invisible:unlimited" }]
        : [{ op: "max", target: "sense:see-invisible", value: grant.range }];
    case "blindsight":
    case "tremorsense":
    case "truesight":
    case "x-ray":
      return [{ op: "max", target: `sense:${grant.type}`, value: grant.range }];
    case "detection":
      return [{ op: "max", target: `detect:${grant.what}`, value: grant.range }];
    case "slowed-fall":
      return [{ op: "min", target: "fall:slowed", value: grant.feetPerRound }];
    case "air-and-water-breathing":
      return [{ op: "flag", target: "trait:air-and-water-breathing" }];
    case "carry-as-larger-size":
      return [{ op: "flag", target: "trait:carry-as-larger-size" }];
    case "speed": {
      const when: RuleFact | undefined = grant.round1 ? "round-1" : grant.condition;
      return [
        {
          op: "add",
          target: "speed:walk",
          value: grant.amount,
          ...(when ? { when } : {}),
        },
      ];
    }
    case "fly-speed":
    case "swim-speed":
    case "climb-speed":
    case "burrow-speed": {
      const mode = grant.type.slice(0, -"-speed".length) as MoveMode;
      const speed: Rule =
        typeof grant.amount === "number"
          ? { op: "max", target: `speed:${mode}`, value: grant.amount }
          : {
              op: "max",
              target: `speed:${mode}:walking`,
              value: WALKING_MULTIPLE[grant.amount],
            };
      const hovers = grant.type === "fly-speed" && grant.hover === true;
      return hovers ? [speed, { op: "flag", target: "speed:fly:hover" }] : [speed];
    }
    case "speed-multiplier":
      // A factor below 1 slows (Slow halves): the strongest slow and the strongest
      // haste both apply, so Haste and Slow together cancel out.
      return grant.factor < 1
        ? [{ op: "min", target: "speed:reduction", value: Math.max(0, grant.factor) }]
        : [{ op: "max", target: "speed:multiplier", value: grant.factor }];
    case "speed-floor":
      return [{ op: "max", target: "speed:floor", value: grant.minFt }];
    case "speed-cap":
      return [{ op: "min", target: "speed:cap", value: grant.maxFt }];
    case "jump-ability":
      return [{ op: "flag", target: `jump:ability:${grant.ability}` }];
    case "jump-leap":
      return [
        { op: "max", target: "jump:leap", value: grant.distanceFt },
        { op: "min", target: "jump:leap-cost", value: grant.movementCostFt },
      ];
    case "jump-bonus":
      return grant.runningOnly
        ? [
            { op: "add", target: "jump:run-long", value: grant.longFt },
            { op: "add", target: "jump:run-high", value: grant.highFt },
          ]
        : [
            { op: "add", target: "jump:long", value: grant.longFt },
            { op: "add", target: "jump:high", value: grant.highFt },
          ];
    case "jump-multiplier":
      return [{ op: "max", target: "jump:multiplier", value: grant.factor }];
    case "no-speech":
      return [{ op: "flag", target: "speech:none" }];
    case "save-proficiency":
      return [{ op: "flag", target: `prof:save:${grant.ability}` }];
    case "skill-proficiency":
      return [{ op: "flag", target: `prof:skill:${grant.skill}` }];
    case "ritual-casting":
      return [{ op: "flag", target: `spell:ritual:${grant.spellId}` }];
    case "ritual-casting-any":
      return [{ op: "flag", target: `spell:ritual-any:${grant.classSpellList}` }];
    case "familiar-forms":
      // A bare stub (only `type`) compiles to nothing.
      return ((grant.monsterIds as readonly string[] | undefined) ?? []).map((id) => ({
        op: "flag" as const,
        target: `familiar:form:${id}` as const,
      }));
    case "metamagic-per-spell":
      return [{ op: "max", target: "metamagic:per-spell", value: Math.floor(grant.max) }];
    case "expertise":
      return [{ op: "flag", target: `prof:expertise:${grant.skill}` }];
    case "language":
      return [{ op: "flag", target: `prof:language:${grant.language}` }];
    case "tool-proficiency":
      return [{ op: "flag", target: `prof:tool:${grant.tool}` }];
    case "weapon-proficiency":
      return [{ op: "flag", target: `prof:weapon:${grant.proficiency}` }];
    case "armor-proficiency":
      return [{ op: "flag", target: `prof:armor:${grant.proficiency}` }];
    case "half-proficiency-all-skills":
      return [{ op: "flag", target: "trait:half-proficiency-all-skills" }];
    case "damage-resistance":
      return [{ op: "flag", target: `defense:resist:${grant.damageType}` }];
    case "all-damage-resistance":
      return [{ op: "flag", target: "defense:resist-all" }];
    case "damage-immunity":
      return [{ op: "flag", target: `defense:immune:${grant.damageType}` }];
    case "damage-vulnerability":
      return [{ op: "flag", target: `defense:vulnerable:${grant.damageType}` }];
    case "damage-resistance-source":
      return [{ op: "flag", target: `defense:resist-source:${grant.source}` }];
    case "condition-immunity":
      return [
        grant.sourceId
          ? {
              op: "flag",
              target: `defense:condition-immune-from:${grant.condition}@${grant.sourceId}`,
            }
          : { op: "flag", target: `defense:condition-immune:${grant.condition}` },
      ];
    case "ac-bonus":
      return [
        {
          op: "add",
          target: "ac:bonus",
          value: grant.ability
            ? { ability: grant.ability, min: grant.min ?? 0 }
            : (grant.amount ?? 0),
          ...(grant.condition ? { when: grant.condition } : {}),
        },
      ];
    case "hp-per-level":
      return [{ op: "add", target: "hp:per-level", value: grant.amount }];
    case "attunement-slots":
      return [{ op: "max", target: "attunement:slots", value: grant.amount }];
    case "crit-range":
      return [{ op: "min", target: "crit:attack", value: grant.threshold }];
    case "death-save-crit-range":
      return [{ op: "min", target: "crit:death-save", value: grant.threshold }];
    case "extra-attack":
      // Extra Attack never stacks (multiclass); Devouring Blade upgrades Thirsting Blade.
      return [{ op: "max", target: "attack:extra", value: grant.count }];
    case "exhaustion-recovery":
      return [
        {
          op: "add",
          target: `exhaustion:recovery:${grant.recovery ?? "long-rest"}`,
          value: grant.amount,
        },
      ];
    case "ability-score-set":
      return [
        { op: "max", target: `ability:floor:${grant.ability}`, value: grant.value },
      ];
    case "ability-score": {
      // A magic item's bonus: the evaluator feeds only item sources here, because
      // every other ASI is already baked into the stored scores. `cap` is the
      // resulting-score ceiling ("to a maximum of 20"); the tightest one wins.
      const rules: Rule[] = [
        { op: "add", target: `ability:item-bonus:${grant.ability}`, value: grant.amount },
      ];
      if (grant.cap != null)
        rules.push({
          op: "min",
          target: `ability:item-cap:${grant.ability}`,
          value: grant.cap,
        });
      return rules;
    }
    case "spellcasting-blocked":
      return [{ op: "flag", target: "block:spellcasting" }];
    case "concentration-blocked":
      return [{ op: "flag", target: "block:concentration" }];
    case "healing-blocked":
      return [{ op: "flag", target: "block:healing" }];
    case "turn-economy-block":
      return [{ op: "flag", target: "block:turn-economy" }];
    case "critical-hit-immunity":
      return [{ op: "flag", target: "defense:no-critical-hits" }];
    case "armor-penalty-waiver":
      return [{ op: "flag", target: `armor:waive:${grant.penalty}` }];
    case "auto-stabilize":
      return [{ op: "flag", target: "trait:auto-stabilize" }];
    case "hit-dice-healing":
      return [{ op: "flag", target: `hit-dice:${grant.rule}` }];
    case "heroic-inspiration-at-turn-start":
      return [{ op: "flag", target: "trait:heroic-inspiration-at-turn-start" }];
    case "heroic-inspiration-on-rest":
      // The grant's only rest is the Long Rest (the field it feeds says so).
      return [{ op: "flag", target: "trait:heroic-inspiration-on-long-rest" }];
    case "save-bonus":
      // `suppressedByConditions` is gating: the evaluator drops the grant first.
      return [
        {
          op: "add",
          target: grant.appliesToSave ? `save:${grant.appliesToSave}` : "save:all",
          value: grant.ability
            ? { ability: grant.ability, min: grant.min ?? 0 }
            : (grant.amount ?? 0),
        },
      ];
    case "concentration-save-bonus":
      // A school-scoped bonus is the held spell's to add (the aggregate's
      // `concentrationSaveSchoolBonuses`); "feat" is resolved before it gets here.
      if (grant.school !== undefined || grant.ability === "feat") return [];
      return [
        {
          op: "add",
          target: "save:concentration",
          value: grant.ability
            ? { ability: grant.ability, min: grant.min ?? 0 }
            : (grant.amount ?? 0),
        },
      ];
    case "initiative-bonus":
      // The bare modifier, with no floor.
      return [
        {
          op: "add",
          target: "initiative:bonus",
          value: grant.ability ? { ability: grant.ability } : (grant.amount ?? 0),
        },
      ];
    case "spell-save-dc-bonus":
      return [{ op: "add", target: `spell:save-dc:${grant.scope}`, value: grant.amount }];
    case "spell-attack-bonus":
      return [{ op: "add", target: `spell:attack:${grant.scope}`, value: grant.amount }];
    case "advantage-on":
    case "disadvantage-on":
    case "incoming-attack-advantage":
    case "incoming-attack-disadvantage":
    case "d20-reroll":
    case "roll-floor":
    case "roll-die-adjustment":
    case "concentration-damage-proof":
    case "hp-flat":
    case "damage-die-modifier":
    case "damage-die-reduction":
    case "flat-damage-reduction":
    case "damage-penetration":
    case "round1-damage-double":
    case "save-damage-rule":
    case "hit-die-floor":
    case "spell-damage-bonus":
    case "spell-damage-type-override":
    case "spell-damage-outcome":
    case "component-waiver":
    case "always-prepared-spell":
    case "form-casting":
    case "zero-hp-floor":
    case "ac-formula":
    case "defense-note":
    case "copy-to-2nd-target":
    case "medium-armor-dex-cap":
    case "spell-die-augment":
    case "cantrip-damage-bonus":
    case "cantrip-range-bonus":
    case "heal-bonus":
    case "self-heal-on-other":
    case "maximize-spell-healing":
    case "cantrip-effect-rider":
      return compileRollGrant(grant);
    case "ability-check-bonus":
    case "skill-ability-option":
    case "unarmed-strike-damage-type-option":
      return compileSheetNumberGrant(grant);
    default:
      return null;
  }
}

export function foldRules(rules: readonly Rule[]): RuleValues {
  const buckets = new Map<string, Map<string, number>>();
  const terms: Record<string, AbilityTerm[]> = {};
  const flags = new Set<RuleTarget>();
  for (const rule of rules) {
    if (rule.op === "clause") continue;
    if (rule.op === "flag") {
      flags.add(rule.target);
      continue;
    }
    const key = keyOf(rule.target, rule.when);
    if (typeof rule.value !== "number") {
      (terms[key] ??= []).push(rule.value);
      continue;
    }
    const byStack = buckets.get(key) ?? new Map<string, number>();
    const stack = rule.stack ?? rule.op;
    const prior = byStack.get(stack);
    byStack.set(
      stack,
      prior === undefined
        ? rule.value
        : rule.op === "max"
          ? Math.max(prior, rule.value)
          : rule.op === "min"
            ? Math.min(prior, rule.value)
            : prior + rule.value
    );
    buckets.set(key, byStack);
  }
  const numbers: Record<string, number> = {};
  for (const [key, byStack] of buckets) {
    let total = 0;
    for (const value of byStack.values()) total += value;
    numbers[key] = total;
  }
  // Flags keep grant order (first occurrence), so projections stay stable.
  return { numbers, terms, flags: [...flags] };
}

/** A rule with the catalogue entry it came from (absent for a source with no ref). */
export interface RuleOrigin {
  readonly rule: Rule;
  readonly source?: { readonly kind: string; readonly key: string };
}

/**
 * The per-source contributions to a target's {@link ruleNumber}, for a breakdown
 * that names who gave what. It mirrors {@link foldRules} for that one target: in an
 * `add` bucket every rule contributes its value; in a `max`/`min` bucket only the
 * winning rule does (the first one, on a tie). So the values sum to
 * `ruleNumber(foldRules(rules), target, facts)` by construction. Ability terms are
 * not included (the fold keeps them apart too). Zero contributions are dropped.
 */
export function ruleParts(
  origins: readonly RuleOrigin[],
  target: RuleTarget,
  facts: readonly RuleFact[] = []
): Array<{ source?: RuleOrigin["source"]; value: number }> {
  const keys = new Set([keyOf(target), ...facts.map((fact) => keyOf(target, fact))]);
  type Pick = { source?: RuleOrigin["source"]; value: number };
  const buckets = new Map<string, Pick[]>();
  for (const { rule, source } of origins) {
    if (rule.op === "flag" || rule.op === "clause" || typeof rule.value !== "number")
      continue;
    const key = keyOf(rule.target, rule.when);
    if (!keys.has(key)) continue;
    const id = `${key}|${rule.stack ?? rule.op}`;
    const pick: Pick = { ...(source ? { source } : {}), value: rule.value };
    const picks = buckets.get(id) ?? [];
    if (rule.op === "add") picks.push(pick);
    else {
      const best = picks[0];
      const better =
        best === undefined ||
        (rule.op === "max" ? rule.value > best.value : rule.value < best.value);
      if (better) picks.splice(0, picks.length, pick);
    }
    buckets.set(id, picks);
  }
  const parts: Pick[] = [];
  for (const picks of buckets.values()) {
    for (const pick of picks) if (pick.value !== 0) parts.push(pick);
  }
  return parts;
}
