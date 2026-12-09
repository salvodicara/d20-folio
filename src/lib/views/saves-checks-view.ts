/**
 * saves-checks-view — the SINGLE, LOCALE-FREE home of the save / skill / passive
 * ROW math.
 *
 * The six saving throws, the 18 skill checks, and the three passive scores are
 * derived here ONCE from the character + its session state, and consumed by the
 * identity-side cockpit rail (`LeftHud` — the medallions + edit-mode override
 * rows + the Senses passives), the SOLE surface that shows them.
 *
 * Keeping the D&D math in ONE view builder (not inline in the component) is the
 * REUSE mandate (golden rule 6): the rail reads every save / skill / passive
 * number from this builder, so its display can never drift from the engine.
 *
 * Presenter seam (R2): engine/view-boundary. Every number is engine-computed via
 * `compute.ts`; every breakdown is a raw {@link RawBreakdownPart} list (i18n-free)
 * the edge localizes with `localizeBreakdown`. Row ids are STABLE (AbilityCode /
 * skill id / passive id) + the auto-fail cause is a stable CONDITION id — never a
 * localized label. Override-first: each row exposes the engine `auto` value and
 * the stored `override`, so the rail's inline override editor keeps working and
 * the displayed `bonus` is `override ?? auto`.
 */

import type { AbilityCode } from "@/data/types";
import type { CharacterData, SessionState } from "@/types/character";
import type { RawBreakdownPart } from "@/lib/value-breakdown";
import { restExpertiseSkills } from "@/lib/rest-expertise";
import {
  ALL_ABILITIES,
  ALL_SKILLS,
  savingThrowBonus,
  skillBonus,
  passiveScore,
  passiveAdvantageStep,
  buildSaveBreakdown,
  buildSkillBreakdown,
  buildPassiveBreakdown,
  effectiveSkillAbility,
  resolveAbilityCheckBonus,
  resolveSaveBonus,
  type ProficiencyTier,
  aggregateAbilityScores,
  exhaustionOf,
} from "@/lib/compute";
import { totalLevel } from "@/lib/classes";
import { evaluateGrants, type RollDieAdjustmentClause } from "@/lib/grants";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import { resolveGrantSourcesForFeatures } from "@/lib/resolve-grant-sources";
import { mergeSkillProficiencies, mergeSaveProficiencies } from "@/lib/views/sheet-view";
import { resolveConditionEffects, type ConditionFacts } from "@/lib/condition-effects";
import { conditionFactsFor } from "@/lib/condition-sources";

/**
 * The narrow slice of session state the derivation reads — a structural subset
 * that the full `SessionState` satisfies, so the rail passes a memo-narrowed
 * object (its render isolation, §7.2 — it must NOT re-render on an HP/round
 * change).
 */
export interface SavesChecksSession {
  exhaustion: number;
  /** The campaign's table rules (M16), for the Exhaustion penalty. */
  tableRules?: SessionState["tableRules"];
  activeFeatures?: string[];
  conditions?: string[];
  concentrationConditions?: SessionState["concentrationConditions"];
  encounterEffects?: SessionState["encounterEffects"];
  partyAura?: SessionState["partyAura"];
  concentration?: SessionState["concentration"];
  grantBundleChoices?: Record<string, string>;
  itemResources?: SessionState["itemResources"];
  fadingPenalties?: SessionState["fadingPenalties"];
  sessionDefenses?: SessionState["sessionDefenses"];
  activeForm?: SessionState["activeForm"];
  conditionSources?: SessionState["conditionSources"];
  seesSource?: SessionState["seesSource"];
}

/** One saving-throw row (STR…CHA), engine-computed + override-first. */
export interface SaveCheckSaveRow {
  /** Stable ability id (STR/DEX/…). */
  id: AbilityCode;
  /** Whether the character is proficient in this save (own + granted). */
  proficient: boolean;
  /** A class, feat or species grants it: the floor a hand edit cannot go below. */
  granted: boolean;
  /** The DISPLAYED bonus: the override (or `auto`), with Exhaustion on top. */
  bonus: number;
  /** The engine-computed bonus IGNORING any override (drives the override chip + reset). */
  auto: number;
  /** The stored manual override, if any. */
  override: number | null;
  /** Per-source composition (i18n-free); `null` under an override / single-part. */
  breakdownParts: RawBreakdownPart[] | null;
  /** The FIRST active condition id that auto-fails this save (crimson mark). */
  autoFailCause?: string;
  /** Physical dice added to / taken from this save (Bless: +1d4). */
  dieAdjustments: RollDieAdjustmentClause[];
}

/** One skill row (all 18), engine-computed + override-first. */
export interface SaveCheckSkillRow {
  /** Stable skill id (kebab). */
  id: string;
  /** The skill's underlying ability (for the short label). */
  ability: AbilityCode;
  /** Merged proficiency tier (own + granted + expertise + JoaT half). */
  proficiency: ProficiencyTier;
  /** The tier the grants alone give (the floor a hand edit cannot go below). */
  granted: ProficiencyTier;
  /** The DISPLAYED bonus: the override (or `auto`), with Exhaustion on top. */
  bonus: number;
  auto: number;
  override: number | null;
  breakdownParts: RawBreakdownPart[] | null;
  /** Physical dice on this skill's checks (Guidance on the chosen skill: +1d4). */
  dieAdjustments: RollDieAdjustmentClause[];
  /** Its Expertise is a Long Rest pick (Versatile Merc): it lasts until the next. */
  untilLongRest?: true;
}

/** One passive score row (Perception/Insight/Investigation). */
export interface SaveCheckPassiveRow {
  /** Stable passive id. */
  id: "perception" | "insight" | "investigation";
  /** The underlying ability (WIS/WIS/INT). */
  ability: AbilityCode;
  /** The i18n key for the label (locale-free — resolved at the edge). */
  labelKey: string;
  /** The character field an override writes to (the rail's edit affordance). */
  field:
    | "passivePerceptionOverride"
    | "passiveInsightOverride"
    | "passiveInvestigationOverride";
  /** The engine-computed passive (10 + check modifier), ignoring any override. */
  computed: number;
  /** The stored manual override, if any. */
  override: number | null;
  /** The DISPLAYED value = `override ?? computed`. */
  bonus: number;
  /** Per-source composition (10 + ability + proficiency + bonuses); always present. */
  breakdownParts: RawBreakdownPart[];
}

/** The full read-out for one character + session. */
export interface SavesAndChecks {
  saves: SaveCheckSaveRow[];
  skills: SaveCheckSkillRow[];
  passives: SaveCheckPassiveRow[];
}

/** The three passive rows' stable descriptors — ability + label key + field. */
const PASSIVES: ReadonlyArray<{
  id: SaveCheckPassiveRow["id"];
  ability: AbilityCode;
  labelKey: string;
  field: SaveCheckPassiveRow["field"];
}> = [
  {
    id: "perception",
    ability: "WIS",
    labelKey: "abilities.passivePerceptionLabel",
    field: "passivePerceptionOverride",
  },
  {
    id: "insight",
    ability: "WIS",
    labelKey: "abilities.passiveInsightLabel",
    field: "passiveInsightOverride",
  },
  {
    id: "investigation",
    ability: "INT",
    labelKey: "abilities.passiveInvestigationLabel",
    field: "passiveInvestigationOverride",
  },
];

/**
 * Map each auto-failed ability to the FIRST active condition that gates it, so a
 * save row can name the cause ("STR saves auto-fail (Stunned)"). The resolver is
 * i18n-free — the returned value is a stable CONDITION id, localized at the edge.
 * Walks conditions in listed order (first-listed condition wins attribution).
 */
function autoFailByAbility(
  conditions: ReadonlyArray<string>,
  facts: ConditionFacts
): ReadonlyMap<AbilityCode, string> {
  if (conditions.length === 0) return new Map();
  const out = new Map<AbilityCode, string>();
  for (const id of conditions) {
    for (const code of resolveConditionEffects([id], facts).autoFailSaves) {
      if (!out.has(code)) out.set(code, id);
    }
  }
  return out;
}

/**
 * Derive the six saves, the 18 skills, and the three passives for a character +
 * session. Pure + locale-free. Mirrors the exact `compute.ts` calls the cockpit
 * rail uses — the ONE home of this math (golden rule 6).
 */
export function deriveSavesAndChecks(
  charData: CharacterData,
  session: SavesChecksSession
): SavesAndChecks {
  // The Exhaustion penalty by the campaign's table rules when it varies them (M16).
  const exhaustion = exhaustionOf(session);
  const activeFeatures = session.activeFeatures;
  const pbOverride = charData.proficiencyBonusOverride;
  const level = totalLevel(charData);

  // Feature-scoped aggregate → granted skill/save proficiencies; full aggregate →
  // ability-score floors/bonuses + expertise + JoaT + check bonuses. The SAME two
  // aggregates LeftHud threads (mirrored exactly so the numbers can't diverge). A
  // fading D20 Test penalty (Raise Dead) rides the full one, so it reaches every
  // save, check and passive.
  const aggregate = evaluateGrants(
    resolveGrantSourcesForFeatures(charData.features),
    new Set(activeFeatures ?? [])
  );
  const fullAggregate = aggregateCharacterGrants(charData, session);
  // The conditions in effect, immunities applied (a suppressed Frightened is no
  // Disadvantage).
  const conditions = fullAggregate.conditions;

  const effectiveScores = aggregateAbilityScores(
    charData.abilityScores,
    fullAggregate,
    charData.abilityScoreOverrides
  );
  const displayedSaves = mergeSaveProficiencies(
    charData.savingThrows,
    aggregate.saveProficiencies
  );
  // Save bonuses come from EVERY source (worn items included: Cloak of Protection
  // +1), resolved per save so an ability-scoped bonus lands only on its save.
  const saveBonusFor = (code: AbilityCode): number =>
    resolveSaveBonus(fullAggregate, effectiveScores, code);
  const displayedSkills = mergeSkillProficiencies(
    charData.skills,
    aggregate.skillProficiencies,
    fullAggregate.expertiseSkills,
    fullAggregate.halfProficiencyAllSkills
  );
  // the grants alone: what a hand edit of the stored dots cannot take away
  const grantedSkills = mergeSkillProficiencies(
    {},
    aggregate.skillProficiencies,
    fullAggregate.expertiseSkills,
    fullAggregate.halfProficiencyAllSkills
  );
  // The skills a Long Rest pick gives Expertise until the next (Versatile Merc).
  const restPicked = restExpertiseSkills(
    fullAggregate.restExpertise,
    session.grantBundleChoices,
    charData.skills
  );
  const checkBonusFor = (skillId: string, ability: AbilityCode): number =>
    resolveAbilityCheckBonus(fullAggregate.values, skillId, ability, effectiveScores);
  const autoFail = autoFailByAbility(
    conditions,
    conditionFactsFor({ character: charData, session })
  );
  const saveDice = fullAggregate.rollDieAdjustments.filter((d) => d.rollType === "save");
  const checkDiceFor = (skillId: string): RollDieAdjustmentClause[] =>
    fullAggregate.rollDieAdjustments.filter(
      (d) =>
        d.rollType === "check" && (d.appliesTo === undefined || d.appliesTo === skillId)
    );

  const saves: SaveCheckSaveRow[] = ALL_ABILITIES.map(({ code }) => {
    const proficient = displayedSaves.includes(code);
    const override = charData.savingThrowBonusOverrides?.[code] ?? null;
    // `auto` ignores the override (drives the override chip + reset); `bonus` is
    // the DISPLAYED save = `savingThrowBonus` WITH the override (the medallion's
    // at-rest number — an override still takes the exhaustion penalty, exactly as
    // the rail renders it, so the refactor is byte-identical).
    const auto = savingThrowBonus(
      effectiveScores[code],
      level,
      proficient,
      null,
      exhaustion,
      pbOverride,
      saveBonusFor(code)
    );
    const bonus = savingThrowBonus(
      effectiveScores[code],
      level,
      proficient,
      override,
      exhaustion,
      pbOverride,
      saveBonusFor(code)
    );
    const cause = autoFail.get(code);
    return {
      id: code,
      proficient,
      granted: aggregate.saveProficiencies.has(code),
      bonus,
      auto,
      override,
      breakdownParts: buildSaveBreakdown({
        ability: code,
        abilityScore: effectiveScores[code],
        level,
        isProficient: proficient,
        override,
        exhaustion,
        pbOverride,
        saveBonus: saveBonusFor(code),
        ...(session.partyAura
          ? { aura: { name: session.partyAura.name, bonus: session.partyAura.bonus } }
          : {}),
      }),
      ...(cause ? { autoFailCause: cause } : {}),
      dieAdjustments: saveDice,
    };
  });

  const skills: SaveCheckSkillRow[] = ALL_SKILLS.map((skill) => {
    const ability = effectiveSkillAbility(
      skill.id,
      skill.ability,
      fullAggregate.values,
      effectiveScores
    );
    const proficiency: ProficiencyTier = displayedSkills[skill.id] ?? null;
    const override = charData.skillBonusOverrides?.[skill.id] ?? null;
    const checkBonus = checkBonusFor(skill.id, ability);
    const auto = skillBonus(
      effectiveScores[ability],
      level,
      proficiency,
      null,
      exhaustion,
      pbOverride,
      checkBonus
    );
    // A pin sets the modifier; Exhaustion still applies on top, as for a save.
    const bonus = skillBonus(
      effectiveScores[ability],
      level,
      proficiency,
      override,
      exhaustion,
      pbOverride,
      checkBonus
    );
    return {
      id: skill.id,
      ability,
      proficiency,
      granted: grantedSkills[skill.id] ?? null,
      bonus,
      auto,
      override,
      breakdownParts: buildSkillBreakdown({
        ability,
        abilityScore: effectiveScores[ability],
        level,
        proficiency,
        override,
        exhaustion,
        pbOverride,
        checkBonus,
        untilLongRest: restPicked.includes(skill.id),
      }),
      dieAdjustments: checkDiceFor(skill.id),
      ...(restPicked.includes(skill.id) ? { untilLongRest: true as const } : {}),
    };
  });

  const passives: SaveCheckPassiveRow[] = PASSIVES.map((p) => {
    const proficiency: ProficiencyTier = displayedSkills[p.id] ?? null;
    const checkBonus = checkBonusFor(p.id, p.ability);
    const advantageStep = passiveAdvantageStep(fullAggregate, p.id);
    const computed = passiveScore(
      effectiveScores[p.ability],
      level,
      proficiency,
      exhaustion,
      pbOverride,
      checkBonus,
      advantageStep
    );
    const overrideField = charData[p.field];
    const override = overrideField ?? null;
    return {
      id: p.id,
      ability: p.ability,
      labelKey: p.labelKey,
      field: p.field,
      computed,
      override,
      bonus: override ?? computed,
      breakdownParts: buildPassiveBreakdown(
        p.ability,
        effectiveScores[p.ability],
        level,
        proficiency,
        exhaustion,
        pbOverride,
        checkBonus,
        advantageStep
      ),
    };
  });

  return { saves, skills, passives };
}
