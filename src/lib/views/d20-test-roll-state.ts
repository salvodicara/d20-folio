/**
 * The Advantage or Disadvantage on one ability check or saving throw (#1630 part 2),
 * as the new sheet's check and save panes read it, beside the bonus.
 *
 * Three sources hold clauses: the features' grants, the active conditions
 * (`resolveConditionEffects`) and the armor worn (untrained armor, Stealth
 * Disadvantage). Each clause's `vs` slug says what it reaches:
 *
 *  - a condition's own clause reaches every roll of its kind (Poisoned: every check),
 *    except Restrained's, which names the DEX save;
 *  - an ability (`str`, `dex-save`, `strength-checks`) reaches that ability's rolls;
 *  - a skill id (`stealth`) reaches that skill's check;
 *  - `d20-tests` reaches every check and save;
 *  - anything else holds only in a situation (saves against being Frightened,
 *    Athletics to climb): the pane lists it, and it never nets into the verdict.
 *
 * The clauses that reach the roll net RAW: one Advantage and one Disadvantage cancel
 * to a straight roll, whatever their numbers. A condition that fails the save
 * outright (Paralyzed: STR and DEX) is `autoFail`.
 */
import type { AbilityCode } from "@/data/types";
import { aggregateCharacterGrants, effectiveConditions } from "@/lib/aggregate-character";
import {
  netRollState,
  resolveConditionEffects,
  type ConditionFacts,
} from "@/lib/condition-effects";
import { conditionFactsFor, type ConditionEncounter } from "@/lib/condition-sources";
import type { AdvantageClause } from "@/lib/grants";
import { ALL_SKILLS } from "@/lib/skills";
import { wornArmorDisadvantageClauses } from "@/lib/smart-tracker";
import type { LocText } from "@/lib/loc-text";
import type { CharacterDoc } from "@/types/character";
import type { RollState } from "./sheet-view";

export type D20Test =
  | { kind: "save"; ability: AbilityCode }
  | { kind: "check"; ability: AbilityCode; skill?: string };

export interface D20TestRollState {
  /** The netted verdict for this roll. */
  state: RollState;
  /** Every clause that reached the roll, by source: a condition (its id), or a
   *  feature or armor (its own name in `label`). */
  sources: Array<{
    sourceId: string;
    mode: "advantage" | "disadvantage";
    condition?: true;
    label?: LocText;
  }>;
  /** Clauses that hold only in a situation the sheet can't see: stated, not netted. */
  situational: Array<{
    sourceId: string;
    mode: "advantage" | "disadvantage";
    vs: string;
  }>;
  /** The condition that fails this save outright. */
  autoFail?: string;
}

const ABILITY_WORDS: Record<AbilityCode, string> = {
  STR: "strength",
  DEX: "dexterity",
  CON: "constitution",
  INT: "intelligence",
  WIS: "wisdom",
  CHA: "charisma",
};

type Reach = "reaches" | "misses" | "situational";

/** What a clause of the right roll type reaches, from its `vs` slug. */
export function clauseReach(
  clause: Pick<AdvantageClause, "vs">,
  test: D20Test,
  fromCondition: boolean
): Reach {
  const { vs } = clause;
  const ab = test.ability.toLowerCase();
  if (fromCondition)
    return vs === "restrained-dex" && test.ability !== "DEX" ? "misses" : "reaches";
  if (vs === "d20-tests") return "reaches";
  if (vs === ab) return "reaches";
  if (test.kind === "save" && vs === `${ab}-save`) return "reaches";
  if (test.kind === "check" && vs === `${ABILITY_WORDS[test.ability]}-checks`)
    return "reaches";
  const otherAbility = (Object.keys(ABILITY_WORDS) as AbilityCode[]).some((code) => {
    const o = code.toLowerCase();
    return (
      code !== test.ability &&
      (vs === o || vs === `${o}-save` || vs === `${ABILITY_WORDS[code]}-checks`)
    );
  });
  if (otherAbility) return "misses";
  if (ALL_SKILLS.some((s) => s.id === vs)) {
    return test.kind === "check" && test.skill === vs ? "reaches" : "misses";
  }
  return "situational";
}

/** The armor clauses that reach STR and DEX rolls ("unproficient-armor"). */
function armorReach(clause: AdvantageClause, test: D20Test): Reach {
  if (clause.vs === "unproficient-armor")
    return test.ability === "STR" || test.ability === "DEX" ? "reaches" : "misses";
  return clauseReach(clause, test, false);
}

type Effects = ReturnType<typeof resolveConditionEffects>;
type Clause = Effects["advantages"][number];
type From = "grant" | "condition" | "armor";

/** Every Advantage and Disadvantage clause on the sheet, with where it comes from: a
 *  grant (a trait, a feat), a condition, or armor worn without proficiency. */
function taggedClauses(doc: CharacterDoc, effects: Effects) {
  const grants = aggregateCharacterGrants(doc.character, doc.session);
  const tag = (list: readonly Clause[], mode: "advantage" | "disadvantage", from: From) =>
    list.map((c) => ({ c, mode, from }));
  return [
    ...tag(grants.advantages, "advantage", "grant"),
    ...tag(grants.disadvantages, "disadvantage", "grant"),
    ...tag(effects.advantages, "advantage", "condition"),
    ...tag(effects.disadvantages, "disadvantage", "condition"),
    ...tag(wornArmorDisadvantageClauses(doc), "disadvantage", "armor"),
  ];
}

/** The condition that fails this save automatically (Paralyzed: STR and DEX), if any. */
function autoFailCause(
  test: D20Test,
  effects: Effects,
  conditions: readonly string[],
  facts: ConditionFacts
): string | undefined {
  if (test.kind !== "save" || !effects.autoFailSaves.has(test.ability)) return undefined;
  return conditions.find((id) =>
    resolveConditionEffects([id], facts).autoFailSaves.has(test.ability)
  );
}

export function d20TestRollState(
  doc: CharacterDoc,
  test: D20Test,
  encounter?: ConditionEncounter
): D20TestRollState {
  const conditions = effectiveConditions(doc);
  const facts = conditionFactsFor(doc, encounter);
  const effects = resolveConditionEffects(conditions, facts);
  const tagged = taggedClauses(doc, effects).filter(({ c }) => c.rollType === test.kind);

  const sources: D20TestRollState["sources"] = [];
  const situational: D20TestRollState["situational"] = [];
  for (const { c, mode, from } of tagged) {
    const reach =
      from === "armor" ? armorReach(c, test) : clauseReach(c, test, from === "condition");
    if (reach === "reaches")
      sources.push({
        sourceId: c.sourceId,
        mode,
        ...(from === "condition"
          ? { condition: true as const }
          : { label: c.description }),
      });
    else if (reach === "situational")
      situational.push({ sourceId: c.sourceId, mode, vs: c.vs });
  }
  const autoFail = autoFailCause(test, effects, conditions, facts);
  return {
    state: netRollState(
      sources.some((s) => s.mode === "advantage"),
      sources.some((s) => s.mode === "disadvantage")
    ),
    sources: dedupe(sources),
    situational,
    ...(autoFail ? { autoFail } : {}),
  };
}

function dedupe<T extends { sourceId: string; mode: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    const key = `${s.mode}:${s.sourceId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
