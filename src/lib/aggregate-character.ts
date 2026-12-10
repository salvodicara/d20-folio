/**
 * The ONE sheet-wide grant aggregation for a character.
 *
 * `resolveAllGrantSources` sees ONLY the `character` half of the doc, so the
 * session's `activeFeatures` (while-active grants) and `grantBundleChoices`
 * (lineage / circle CHOICE bundles — Elven Lineage darkvision + granted spells +
 * resistances; Gnomish / Tiefling / Dragonborn / Goliath ancestries;
 * Circle-of-the-Land circle spells) must be threaded as `evaluateGrants`' 2nd and
 * 3rd arguments. A full-aggregate consumer that forgets the 3rd argument silently
 * drops the chosen lineage's grants — which is exactly why a picked Elven Lineage
 * never reached the Senses rail / combat header / roster summary / free-casts
 * (#90: darkvision stayed at the base 60 ft, granted spells never appeared).
 *
 * Routing EVERY full-aggregate call site through this single helper makes those
 * two arguments impossible to drop again. SoC-preserving: pure derivation over the
 * existing engine (views still only read + dispatch).
 *
 * The active-key set is the UNION of the legacy chips and the persisted engine
 * world's live `active-key` standing occurrences (`world-standing-grants.ts`) —
 * the first UI read migrated off the session bridge: an engine-cast buff reaches
 * every derived stat here without a legacy activation row, and key-identity
 * dedupe makes double-counting unrepresentable.
 */
import { partyAuraSource } from "@/lib/play/aura-source";
import { resolveRiderSpeedLossSources } from "@/lib/play/rider-speed-loss";
import type { Exhaustion } from "@/lib/compute";
import { characterHoldsFeat } from "@/lib/character-build";
import { isMagicalCopy } from "@/lib/item-copies";
import { itemCopyItemId } from "@/lib/homebrew-items";
import { resolveBaseActionStateSources } from "@/lib/base-action-states";
import { resolveCoverStateSources } from "@/lib/cover-states";
import { resolveWishStressStateSources } from "@/lib/wish-state";
import { resolveSituationalStateSources } from "@/lib/situational-states";
import { resolveSurpriseStateSources } from "@/lib/surprise-state";
import { resolvePotionStateSources } from "@/lib/potion-states";
import { resolveFadingPenaltySources } from "@/lib/play/fading-penalties";
import { evaluateGrants, type AggregatedGrants, type GrantSource } from "@/lib/grants";
import { anyLightLit, resolveLightStateSources } from "@/lib/light-states";
import {
  resolveAllGrantSources,
  resolveCombatEffectGrantSources,
} from "@/lib/resolve-grant-sources";
import {
  abilityModifier,
  computeAC,
  computeACDetailed,
  buildInitiativeBreakdown,
  computeInitiative,
  effectiveProficiencyBonus,
  abilityAcBonus,
  aggregateAbilityScores,
  competingAcFormula,
} from "@/lib/compute";
import { inferHpContributions } from "@/lib/character-infer";
import { getClasses, totalLevel } from "@/lib/classes";
import {
  abilityPart,
  OVERRIDE_TERM,
  locPart,
  breakdownTotal,
  termPart,
  withOverride,
  type RawBreakdownPart,
} from "@/lib/value-breakdown";
import { srdText } from "@/lib/loc-text";
import { perLevelGrantClass } from "@/lib/srd-feature-lookup";
import { ruleParts, type RuleOrigin } from "@/lib/rules";
import { getEquipment } from "@/data/equipment";
import type { AbilityCode } from "@/data/types";
import type { CharacterDoc } from "@/types/character";
import {
  effectiveSessionConditions,
  suppressedSessionConditions,
} from "@/lib/effective-conditions";
import {
  formCharacter,
  formFacts,
  formSourceKind,
  resolveFormDefenseSources,
} from "@/lib/polymorph";
import {
  sessionActiveKeys,
  worldStandingMaxHpDeltas,
  worldStandingZeroHpFloors,
} from "@/lib/world-standing-grants";

/**
 * Project the equipment that still exists as an active magic object. Catalogue
 * defaults have no stored state, so an absent entry remains active; once a typed
 * transition marks an exact physical copy nonmagical, consumed, or destroyed,
 * every intrinsic equipment calculation must stop reading that copy. Identity
 * mismatches fail closed instead of lending another copy's state.
 */
export function effectiveEquipmentForItemResources(
  equipment: CharacterDoc["character"]["equipment"],
  itemResources?: CharacterDoc["session"]["itemResources"]
): CharacterDoc["character"]["equipment"] {
  if (!itemResources) return equipment;
  return equipment.filter((ref) => {
    if (ref.instanceId === undefined) return true;
    // A text-only homebrew item has no item identity, so no state can end it.
    const itemId = itemCopyItemId(ref);
    return (
      itemId === undefined ||
      isMagicalCopy(itemResources[ref.instanceId], itemId, ref.instanceId)
    );
  });
}

/** The session slices that feed sheet-wide grant aggregation. */
export type AggregationSession = Pick<
  CharacterDoc["session"],
  "activeFeatures" | "grantBundleChoices"
> &
  Partial<
    Pick<
      CharacterDoc["session"],
      | "conditions"
      | "concentrationConditions"
      | "encounterEffects"
      | "partyAura"
      | "concentration"
      | "itemResources"
      | "world"
      | "hpMaxReduction"
      | "fadingPenalties"
      | "sessionDefenses"
      | "activeForm"
      | "polymorphForm"
      | "magicJar"
    >
  >;

/** The aggregate plus the conditions that apply once immunities suppress some. */
export type CharacterAggregate = AggregatedGrants & {
  /** The conditions in effect: implied ones included, immune ones suppressed. */
  conditions: string[];
  /** Conditions the character has but is immune to (they return when it ends). */
  suppressedConditions: string[];
  /** The assumed form the sheet reads its scores, AC and speeds from (M2), or null. */
  form: ReturnType<typeof formFacts>;
};

/** The conditions in effect on the character: implied ones included, a condition it
 *  is immune to suppressed (edge-case family M3). The read for anything that
 *  applies a condition's rules or shows it as active. */
export function effectiveConditions(
  doc: Pick<CharacterDoc, "character" | "session">
): string[] {
  return aggregateCharacterGrants(doc.character, doc.session).conditions;
}

/** Every condition the character is immune to: grants, the build's overrides and
 *  immunities gained in play. */
export function characterConditionImmunities(
  character: CharacterDoc["character"],
  session: Pick<AggregationSession, "sessionDefenses">,
  aggregate: Pick<AggregatedGrants, "conditionImmunities">
): ReadonlySet<string> {
  const immune = new Set<string>(aggregate.conditionImmunities);
  for (const [id, on] of Object.entries(character.conditionImmunityOverrides ?? {})) {
    if (on) immune.add(id);
    else immune.delete(id);
  }
  for (const id of session.sessionDefenses?.conditionImmunity ?? []) immune.add(id);
  return immune;
}

/**
 * The ONE active-key set every `while-active` grant gates on: the shared
 * legacy-chips-plus-world-standings union (`sessionActiveKeys`), so an
 * engine-cast Shield's standing lights its +5 AC here with no legacy
 * activation row, and a buff active BOTH ways during the rollout still
 * evaluates its grants exactly once (key-identity dedupe).
 */
function aggregationActiveKeys(session: AggregationSession): Set<string> {
  return sessionActiveKeys(session);
}

/**
 * Aggregate every grant the character receives, threading the session's
 * while-active features (legacy chips + world standings) AND chosen
 * grant-bundle (lineage/circle) selections. This is the canonical input for
 * any sheet-wide derivation: senses, speeds, resistances/immunities,
 * ability-score floors, proficiencies, free-casts.
 */
export function aggregateCharacterGrants(
  ownCharacter: CharacterDoc["character"],
  session: AggregationSession
): CharacterAggregate {
  // In a form whose gear merges, unworn gear has no effect (edge-case M2).
  const character = formCharacter(ownCharacter, session);
  const conditionSession = {
    conditions: session.conditions ?? [],
    concentration: session.concentration ?? "",
    concentrationConditions: session.concentrationConditions,
    encounterEffects: session.encounterEffects,
    activeFeatures: session.activeFeatures,
  };
  const all = aggregateWithConditions(
    character,
    session,
    effectiveSessionConditions(conditionSession)
  );
  const immune = characterConditionImmunities(character, session, all);
  const suppressed = suppressedSessionConditions(conditionSession, immune);
  const form = formFacts(
    { activeForm: session.activeForm, polymorphForm: session.polymorphForm },
    character.abilityScores
  );
  if (suppressed.length === 0) {
    return {
      ...all,
      conditions: effectiveSessionConditions(conditionSession),
      suppressedConditions: [],
      form,
    };
  }
  // A suppressed condition's rules don't apply: evaluate again without it.
  const conditions = effectiveSessionConditions(conditionSession, immune);
  return {
    ...aggregateWithConditions(character, session, conditions),
    conditions,
    suppressedConditions: suppressed,
    form,
  };
}

function aggregateWithConditions(
  character: CharacterDoc["character"],
  session: AggregationSession,
  conditions: readonly string[]
): AggregatedGrants {
  const encounterSources = resolveCombatEffectGrantSources(session.encounterEffects);
  const activeKeys = aggregationActiveKeys(session);
  const evaluate = (lightSources: GrantSource[]): AggregatedGrants =>
    evaluateGrants(
      [
        ...resolveAllGrantSources(character, session.itemResources),
        ...encounterSources,
        // A lit Dodge (a base action's state) carries its rules until it ends.
        ...resolveBaseActionStateSources(activeKeys, conditions),
        // A lit cover level (Half / Three-Quarters) holds until it ends.
        ...resolveCoverStateSources(activeKeys),
        // A lit situation (Underwater's Fire Resistance) holds until it ends.
        ...resolveSituationalStateSources(activeKeys),
        // A Speed loss that landed (a monster's rider) holds until its turn edge.
        ...resolveRiderSpeedLossSources(activeKeys),
        // A creature's form gives its own defenses while held (M2).
        ...resolveFormDefenseSources(session),
        // A lit Surprise puts Disadvantage on the Initiative roll until the fight ends.
        ...resolveSurpriseStateSources(activeKeys),
        // Wish Stress holds until a Long Rest.
        ...resolveWishStressStateSources(activeKeys),
        // A drunk potion's state (Flying's fly speed) holds while its countdown runs.
        ...resolvePotionStateSources(activeKeys, character.equipment),
        // A fading D20 Test penalty (Raise Dead) carries its flat penalties until it ends.
        ...resolveFadingPenaltySources(session.fadingPenalties),
        // A party paladin's Aura of Protection reaching this sheet (+CHA to saves).
        ...(session.partyAura ? [partyAuraSource(session.partyAura)] : []),
        ...lightSources,
      ],
      activeKeys,
      new Map(Object.entries(session.grantBundleChoices ?? {})),
      {
        level: totalLevel(character),
        conditions: new Set(conditions),
        // The engine world's standing-fact projections: the exact Aid amount
        // (cast level included) and Death Ward's single-use floor, both scoped
        // to SELF-owned live standings (`world-standing-grants.ts`).
        worldMaxHpDeltas: worldStandingMaxHpDeltas(session.world),
        worldZeroHpFloors: worldStandingZeroHpFloors(session.world),
      }
    );
  const unlit = evaluate([]);
  if (!anyLightLit(activeKeys)) return unlit;
  // A lit light level's rules depend on the Darkvision the rest of the sheet grants
  // (a hand-set range wins), so it joins in a second pass.
  const overrides = character.senseRangeOverrides;
  return evaluate(
    resolveLightStateSources(activeKeys, {
      darkvisionFt: overrides?.darkvision ?? unlit.darkvisionFt,
      blindsightFt: overrides?.blindsight ?? unlit.blindsightFt,
      truesightFt: overrides?.truesight ?? unlit.truesightFt,
      magicalDarknessSightFt: unlit.magicalDarknessSightFt,
    })
  );
}

/**
 * Raw COMPUTED AC from an ALREADY-aggregated grant set (NO override applied) —
 * the ONE AC formula: `computeAC(equipment, effective-scores, …, grant AC-bonus)`.
 * The cockpit header shows this as the inline-edit "computed default" and resets
 * to it; {@link acFromAggregate} layers the override on top.
 */
export function computeCharacterAC(
  character: CharacterDoc["character"],
  agg: Pick<
    AggregatedGrants,
    | "abilityScoreFloors"
    | "itemAbilityScoreBonus"
    | "itemAbilityScoreCap"
    | "acBonusAbilities"
    | "acBonus"
    | "conditionalAcBonus"
    | "acFormulas"
    | "mediumArmorDexCap"
  >,
  itemResources?: CharacterDoc["session"]["itemResources"]
): number {
  const scores = aggregateAbilityScores(
    character.abilityScores,
    agg,
    character.abilityScoreOverrides
  );
  return computeAC(
    effectiveEquipmentForItemResources(character.equipment, itemResources),
    scores,
    getEquipment,
    character.features,
    abilityAcBonus(agg.acBonusAbilities, scores),
    // Flat feature/species AC bonus (Defense fighting style +1, a species
    // Integrated Protection, …). `computeAC` subtracts the equipped-item portion
    // it already counted and adds only the NON-equipment remainder, so this never
    // double-counts a Ring/Cloak of Protection. Previously dropped here, so a
    // feature flat AC bonus never reached the canonical (roster + cockpit) AC.
    agg.acBonus,
    // S7 — the ACTIVE while-active AC formulas (already gated to the buffs the
    // player has UP, since the evaluator only emits a `while-active` formula when
    // its key ∈ `session.activeFeatures`). Wires a lit Wild-Shape form (13 + WIS),
    // an active Mage Armor (13 + DEX), and a Barkskin floor (17) into the shown
    // AC. Previously dropped here, so a Moon form's AC never reached the cockpit/
    // roster. The override still wins upstream in {@link acFromAggregate}.
    agg.acFormulas,
    agg.mediumArmorDexCap,
    agg.conditionalAcBonus
  );
}

/** A part named by the catalogue entry a rule came from, or by an app term. */
function sourcePart(
  source: RuleOrigin["source"],
  fallbackTerm: string,
  value: number
): RawBreakdownPart {
  return source
    ? locPart(
        srdText(source.kind as Parameters<typeof srdText>[0], source.key, "name"),
        value
      )
    : termPart(fallbackTerm, value);
}

/**
 * The parts of one EFFECTIVE ability score (re-foundation phase 2: every number
 * explained), in the order {@link aggregateAbilityScores} applies them: the stored
 * base, then a floor ("becomes 19", Amulet of Health), then each additive item or
 * feature bonus and the resulting-score cap that trims it ("+2, to a maximum of
 * 20"). Each is named by the entry it came from. The stored base stays whole: the
 * increases baked into it are not recorded reliably, so no split is invented.
 * `breakdownTotal(parts)` equals the shown score; the guard pins it. A hand-set score
 * (`pin`) keeps those parts and adds the manual adjustment ({@link withOverride}).
 */
export function abilityScoreBreakdown(
  base: Record<AbilityCode, number>,
  aggregate: AggregatedGrants & { form?: CharacterAggregate["form"] },
  ability: AbilityCode,
  pin?: number
): RawBreakdownPart[] {
  const origins = aggregate.ruleOrigins;
  const { form } = aggregate;
  const replaced = form?.replaces.includes(ability) ? form : null;
  let score = replaced ? replaced.abilityScores[ability] : base[ability];
  const parts: RawBreakdownPart[] = [
    replaced ? formBreakdownPart(replaced, score) : termPart("breakdown.base", score),
  ];
  const floor = aggregate.abilityScoreFloors[ability];
  if (floor != null && floor > score) {
    const source = ruleParts(origins, `ability:floor:${ability}`)[0]?.source;
    parts.push(sourcePart(source, "breakdown.ability.floor", floor - score));
    score = floor;
  }
  const bonus = aggregate.itemAbilityScoreBonus[ability];
  if (bonus) {
    const named = ruleParts(origins, `ability:item-bonus:${ability}`);
    if (named.reduce((sum, part) => sum + part.value, 0) === bonus) {
      for (const { source, value } of named)
        parts.push(sourcePart(source, "breakdown.featureBonus", value));
    } else {
      parts.push(termPart("breakdown.featureBonus", bonus));
    }
    score += bonus;
    const cap = aggregate.itemAbilityScoreCap[ability];
    if (cap != null && score > cap) {
      const source = ruleParts(origins, `ability:item-cap:${ability}`)[0]?.source;
      parts.push(sourcePart(source, "breakdown.ability.cap", cap - score));
    }
  }
  return pin === undefined ? parts : withOverride(parts, pin);
}

/**
 * A number an assumed form supplies (M2): labelled by what made the form
 * ("Polymorph", "Wild Shape"), and explaining on tap whose statistics the character took.
 */
export function formBreakdownPart(
  form: NonNullable<CharacterAggregate["form"]>,
  value: number
): RawBreakdownPart {
  return {
    ...locPart(srdText(formSourceKind(form.sourceId), form.sourceId, "name"), value),
    why: {
      term: "breakdown.why.form",
      params: { form: { loc: srdText(form.nameKind, form.beastId, "name") } },
    },
  };
}

/**
 * The per-source {@link RawBreakdownPart}s of a character's COMPUTED AC (NO
 * override applied) — the SAME `computeACDetailed` call as {@link
 * computeCharacterAC}, so `breakdownTotal(parts) === computeCharacterAC(...)` by
 * construction (golden rule 6). The cockpit AC medallion localizes these for
 * the breakdown tip; a manual `acOverride` upstream suppresses the tip (a
 * hand-pinned AC has no composition to explain — override-first).
 */
export function computeCharacterAcBreakdown(
  character: CharacterDoc["character"],
  agg: Pick<
    AggregatedGrants,
    | "abilityScoreFloors"
    | "itemAbilityScoreBonus"
    | "itemAbilityScoreCap"
    | "acBonusAbilities"
    | "acBonus"
    | "conditionalAcBonus"
    | "acFormulas"
    | "mediumArmorDexCap"
  >,
  itemResources?: CharacterDoc["session"]["itemResources"]
): RawBreakdownPart[] {
  // An assumed form's AC replaces the character's (see acFromAggregate).
  const form = (agg as { form?: CharacterAggregate["form"] }).form;
  if (form) return formAc(form, agg).parts;
  const scores = aggregateAbilityScores(
    character.abilityScores,
    agg,
    character.abilityScoreOverrides
  );
  return computeACDetailed(
    effectiveEquipmentForItemResources(character.equipment, itemResources),
    scores,
    getEquipment,
    character.features,
    abilityAcBonus(agg.acBonusAbilities, scores),
    agg.acBonus,
    // S7 — same active formulas as {@link computeCharacterAC}, so the medallion
    // breakdown tip composes the SAME total the headline shows (rule 6): a lit
    // form reads "Form base 13 · +4 WIS", a Barkskin floor "AC floor 17".
    agg.acFormulas,
    agg.mediumArmorDexCap,
    agg.conditionalAcBonus
  ).parts;
}

/**
 * Effective AC from an ALREADY-aggregated grant set — `acOverride ?? computed`.
 * The cockpit header passes the aggregate it already computed (no re-aggregation);
 * the save path uses {@link effectiveAC} which aggregates first. Both resolve to
 * the same number, so the cockpit's live AC and the persisted snapshot the roster
 * reads can never disagree (rule 6 — single source). Override-first.
 */
export function acFromAggregate(
  character: CharacterDoc["character"],
  agg: Pick<
    AggregatedGrants,
    | "abilityScoreFloors"
    | "itemAbilityScoreBonus"
    | "itemAbilityScoreCap"
    | "acBonusAbilities"
    | "acBonus"
    | "conditionalAcBonus"
    | "acFormulas"
    | "mediumArmorDexCap"
  >,
  itemResources?: CharacterDoc["session"]["itemResources"]
): number {
  // An assumed form's AC replaces the computed one (M2); a hand-set AC still
  // wins, as a hand-set score does.
  const form = (agg as { form?: CharacterAggregate["form"] }).form;
  return (
    character.acOverride ??
    (form ? formAc(form, agg).ac : computeCharacterAC(character, agg, itemResources))
  );
}

/**
 * An assumed form's AC: its natural AC, unless an active formula that ignores the
 * body's armor gives more (a Moon Druid's 13 + WIS, Barkskin's floor of 17), read
 * with the form's scores. Worn armor and its bonuses don't apply to the form.
 */
function formAc(
  form: NonNullable<CharacterAggregate["form"]>,
  agg: Pick<AggregatedGrants, "acFormulas">
): { ac: number; parts: RawBreakdownPart[] } {
  const natural = { ac: form.ac, parts: [formBreakdownPart(form, form.ac)] };
  const competing = competingAcFormula(agg.acFormulas, form.abilityScores);
  return competing && competing.ac > natural.ac ? competing : natural;
}

/**
 * Effective AC for a character (aggregates grants, then {@link acFromAggregate}).
 *
 * The single source for the denormalized `character.ac` snapshot, which the
 * auto-save stamps so the roster glance reads a fresh, grant-aware AC WITHOUT
 * importing the SRD-heavy grant engine.
 */
export function effectiveAC(
  character: CharacterDoc["character"],
  session: AggregationSession
): number {
  return acFromAggregate(
    formCharacter(character, session),
    aggregateCharacterGrants(character, session),
    session.itemResources
  );
}

// ─── Max HP — the by-the-book composition (#95) ─────────────────────────────────

/**
 * The PER-LEVEL HP-grant sources a character carries, each as a NAMED part for the
 * by-the-book Max-HP breakdown tip: a `hp-per-level` grant (Tough +2/level, Hill
 * Dwarf's Dwarven Toughness +1/level, Draconic Sorcerer +1/level, an attuned Amulet
 * of Health …) contributes `amount × level`. Each part is a `loc`-labelled
 * {@link RawBreakdownPart} referencing the source's catalogue key (golden rule 6 —
 * the entity names itself, no bespoke term), so the tip reads "Tough +10" /
 * "Dwarven Toughness +5" in BOTH locales off the SAME catalogue the feat/trait
 * surfaces use. The origin/background-feat Tough slug taken at creation (not yet a
 * `features[]` ref) is folded in identically to {@link hpPerLevelGrantBonus}, so a
 * fresh L1+ Tough character's by-the-book max already includes it.
 *
 * NOTE: `hp-flat` grants (Boon of Fortitude +40, a standing
 * Aid buff) are DELIBERATELY excluded here — they are NOT baked into the stored
 * `hp.max` (level-up only bakes core die+CON + `hp-per-level`), so they are the LIVE
 * transient deltas {@link effectiveMaxHp} folds on top of the stored base instead
 * (rule 6 — one source: the by-the-book base, then the effective delta). They reach
 * the breakdown tip via {@link effectiveMaxHpBreakdown} (mapped from the aggregate's
 * `hpFlatParts`).
 */
function hpPerLevelGrantParts(
  character: CharacterDoc["character"],
  level: number
): RawBreakdownPart[] {
  const parts: RawBreakdownPart[] = [];
  let toughViaFeature = false;
  for (const src of resolveAllGrantSources(character)) {
    if (!src.ref) continue;
    if (src.ref.kind === "feat" && src.ref.key === "tough") toughViaFeature = true;
    for (const g of src.grants ?? []) {
      const label = srdText(src.ref.kind, src.ref.key, "name");
      if (g.type === "hp-per-level" && g.amount !== 0) {
        // A class feature counts its class's levels, anything else every level (#1316).
        const classId = perLevelGrantClass(src.id);
        const levels =
          classId === null
            ? level
            : (getClasses(character).find((e) => e.classId === classId)?.level ?? 0);
        parts.push(locPart(label, g.amount * levels));
      }
    }
  }
  // Origin / background feat Tough taken at creation, before it is wrapped into a
  // `features[]` ref — the same fallback `hpPerLevelGrantBonus` applies, so the
  // computed max matches the stored one for a brand-new Tough character.
  // A background that implies Tough counts with no `bgFeat` stored (#1509).
  if (!toughViaFeature && characterHoldsFeat("tough", character)) {
    parts.push(locPart(srdText("feat", "tough", "name"), 2 * level));
  }
  return parts;
}

/**
 * The CON score max HP uses (#1318): the EFFECTIVE one (2024 RAW, "if your
 * Constitution modifier changes, your Hit Point maximum changes as well"), from the
 * build alone — the hand-set ability pin and attuned items that raise or set CON.
 * No session and no assumed form: a temporary state is never baked into the max.
 */
function hpConScore(character: CharacterDoc["character"]): number {
  const agg = aggregateCharacterGrants(character, {
    activeFeatures: [],
    grantBundleChoices: {},
  });
  return aggregateAbilityScores(
    character.abilityScores,
    { ...agg, form: null },
    character.abilityScoreOverrides
  ).CON;
}

/**
 * The COMPUTED, by-the-book max HP for a character (NO stored override applied) —
 * the by-the-rules average HP the level-up / creation / Bio-reconcile seams all
 * produce: {@link inferHpContributions} (per-class average hit dice + CON, RAW
 * per-level min-1 floored) PLUS every HP-grant (Tough / Dwarven Toughness / …).
 * Equals `breakdownTotal(computeCharacterMaxHpBreakdown(...))` by construction.
 * Returns the STORED `hp.max` when the primary class is unknown (a husk the engine
 * can't recompute), so a homebrew-class character is never shown a wrong default.
 */
export function computeCharacterMaxHp(character: CharacterDoc["character"]): number {
  const parts = computeCharacterMaxHpBreakdown(character);
  return parts.length > 0 ? breakdownTotal(parts) : character.hp.max;
}

/**
 * THE stored-base max HP (#1315): the by-the-book max ({@link computeCharacterMaxHp})
 * plus the player's max-HP inputs (`hpRolled`, the rolled surplus over the fixed
 * values, and `hpBonus`, a hand adjustment), floored at the total level (every level
 * gives at least 1 HP). The reload derives `hp.max` with it; live one-shot grants
 * (`effectiveMaxHp`) add on top.
 */
export function deriveMaxHp(character: CharacterDoc["character"]): number {
  const level = totalLevel(character);
  // The breakdown is built ONCE: every sheet read derives the max (#1334).
  const parts = computeCharacterMaxHpBreakdown(character);
  // An unknown (homebrew) class has no composition: its given `hp.max` is the whole
  // number, inputs included, so they are never added a second time.
  if (parts.length === 0) return Math.max(level, character.hp.max);
  const input = (v: unknown) => (Number.isSafeInteger(v) ? (v as number) : 0);
  const adjusted =
    breakdownTotal(parts) + input(character.hpRolled) + input(character.hpBonus);
  return Math.max(level, adjusted);
}

/**
 * THE max-HP base every reader uses (#1334): derived from the build at read
 * ({@link deriveMaxHp}), so a path that changes a derive input (an attuned item sold
 * or bought, a feat written outside the level-up) never shows a stale stored number.
 * At Magic Jar's host stage the host's max replaces the caster's (`possessHost` writes
 * it to `hp.max`), so the stored number is the base there. A Polymorph form stamps the
 * Beast's scores on the character, but the caster keeps its own max HP (the form is
 * Temporary HP), so the derive reads the caster's own scores from the form's prior.
 */
export function maxHpBase(
  character: CharacterDoc["character"],
  session: Pick<AggregationSession, "magicJar" | "polymorphForm">
): number {
  if (session.magicJar?.stage === "host") return character.hp.max;
  const own = session.polymorphForm?.prior.abilityScores;
  return deriveMaxHp(own ? { ...character, abilityScores: own } : character);
}

/** The derived max HP without the hand adjustment: what a reset returns to. */
export function maxHpWithoutBonus(character: CharacterDoc["character"]): number {
  return deriveMaxHp({ ...character, hpBonus: undefined });
}

/**
 * The header's hand edit of max HP (#1315): stored as the INPUT `hpBonus` = entered −
 * derived max without it, so a level-up or a CON change still moves the max. Entering
 * the derived value clears the bonus.
 */
export function withMaxHpEdit<C extends CharacterDoc["character"]>(
  character: C,
  max: number
): C {
  const bonus = max - maxHpWithoutBonus(character);
  return {
    ...character,
    hpBonus: bonus === 0 ? undefined : bonus,
    hp: { ...character.hp, max },
  };
}

/**
 * A CON score edit outside the level-up (RA-22, 2024 RAW): the max HP follows the CON
 * modifier retroactively across every level, both ways. Derived (#1315), so the
 * player's max-HP inputs (rolled surplus, hand bonus) carry over unchanged.
 */
export function withConScore<C extends CharacterDoc["character"]>(
  character: C,
  con: number
): C {
  const next = { ...character, abilityScores: { ...character.abilityScores, CON: con } };
  return { ...next, hp: { ...character.hp, max: deriveMaxHp(next) } };
}

/**
 * New equipment (an attunement toggled, an item added or removed): an attuned item
 * can carry a per-level HP grant, so the max is re-derived with it (#1315).
 */
export function withEquipment<C extends CharacterDoc["character"]>(
  character: C,
  equipment: C["equipment"]
): C {
  const next = { ...character, equipment };
  return { ...next, hp: { ...character.hp, max: deriveMaxHp(next) } };
}

/** Reset the hand edit: clear `hpBonus`, keep the rolls, re-derive the max. */
export function withoutMaxHpBonus<C extends CharacterDoc["character"]>(character: C): C {
  return {
    ...character,
    hpBonus: undefined,
    hp: { ...character.hp, max: maxHpWithoutBonus(character) },
  };
}

/**
 * The per-source {@link RawBreakdownPart}s of a character's COMPUTED max HP for the
 * HP-max breakdown tip: one "Hit Dice" row per class (CON-free dice), one
 * "Constitution" row (CON × level, RAW floored), then one NAMED row per HP-grant.
 * `breakdownTotal(parts) === computeCharacterMaxHp(...)` by construction (golden
 * rule 6) — the headline a player sees IS the sum of the tip's rows. Returns `[]`
 * when the primary class is unknown (no composition the engine can vouch for); the
 * HP control then shows the plain stored max with no tip. The cockpit localizes
 * these for the tip and shows it ONLY when the stored max equals this computed max
 * (a hand-pinned max HP has no composition to explain — override-first, mirroring
 * how `acOverride` suppresses the AC tip).
 */
export function computeCharacterMaxHpBreakdown(
  character: CharacterDoc["character"]
): RawBreakdownPart[] {
  const classes = getClasses(character);
  const contributions = inferHpContributions(classes, hpConScore(character));
  if (contributions.length === 0) return [];
  const level = totalLevel(character);
  const parts: RawBreakdownPart[] = [];
  // One CON-free "Hit Dice" row per class (named off the class catalogue, rule 7).
  for (const c of contributions) {
    if (c.dice !== 0) parts.push(locPart(srdText("class", c.classId, "name"), c.dice));
  }
  // One pooled Constitution row (CON × level, RAW per-level min-1 floored). The
  // ability-labelled part reads "CON +10" off the SAME short-name the AC/save/init
  // breakdowns use (golden rule 3) — no bespoke term key.
  const conTotal = contributions.reduce((sum, c) => sum + c.con, 0);
  if (conTotal !== 0) parts.push(abilityPart("CON", conTotal));
  // The named PER-LEVEL HP-grant rows (Tough / Dwarven Toughness / Draconic / items).
  // `hp-flat` grants (Boon of Fortitude +40, a standing Aid) are NOT here —
  // they are the live deltas {@link effectiveMaxHp} adds on top (rule 6).
  parts.push(...hpPerLevelGrantParts(character, level));
  return parts;
}

// ─── Effective max HP — stored by-the-book base + live transient deltas (D1) ─────

type InitiativeAggregate = Pick<
  AggregatedGrants,
  | "abilityScoreFloors"
  | "itemAbilityScoreBonus"
  | "itemAbilityScoreCap"
  | "initiativeBonusFlat"
  | "initiativeBonusAbilities"
>;

/** The inputs of the Initiative bonus, gathered once for its total and its breakdown. */
function initiativeInputs(
  character: CharacterDoc["character"],
  aggregate: InitiativeAggregate,
  exhaustion: Exhaustion
): Parameters<typeof computeInitiative> {
  const scores = aggregateAbilityScores(
    character.abilityScores,
    aggregate,
    character.abilityScoreOverrides
  );
  const grantBonus =
    aggregate.initiativeBonusFlat +
    aggregate.initiativeBonusAbilities.reduce(
      (sum, ability) => sum + abilityModifier(scores[ability]),
      0
    );
  return [
    scores.DEX,
    effectiveProficiencyBonus(totalLevel(character), character.proficiencyBonusOverride),
    characterHoldsFeat("alert", character),
    exhaustion,
    grantBonus,
  ];
}

/**
 * The Initiative bonus the engine computes (before a hand-set override): the
 * effective DEX modifier (score floors and item bonuses folded in), Alert's
 * Proficiency Bonus, the initiative grants (flat, or an ability's modifier such as
 * Dread Ambusher's WIS) and the exhaustion penalty. The ONE assembly the sheet, the
 * party view and the PDF share; `aggregate` is the caller's full grant aggregate.
 */
export function computedInitiativeBonus(
  character: CharacterDoc["character"],
  aggregate: InitiativeAggregate,
  exhaustion: Exhaustion
): number {
  return computeInitiative(...initiativeInputs(character, aggregate, exhaustion));
}

/** The parts of {@link computedInitiativeBonus} for the breakdown tip; they sum to it. */
export function computedInitiativeBreakdown(
  character: CharacterDoc["character"],
  aggregate: InitiativeAggregate,
  exhaustion: Exhaustion
): RawBreakdownPart[] {
  return buildInitiativeBreakdown(...initiativeInputs(character, aggregate, exhaustion));
}

/**
 * The EFFECTIVE max HP every play surface clamps/heals/displays against:
 * `maxHpBase + aggregate.hpFlat`.
 *
 * Why a derivation, not a stored value (rule 6 — one source): the base is DERIVED
 * at read ({@link maxHpBase} → {@link deriveMaxHp}: die + CON + `hp-per-level` grants
 * + the player's max-HP inputs, #1315/#1334), so no write path can leave it stale.
 * The `hp-flat` boons (Boon of Fortitude +40, an attuned
 * hp-flat item) AND a standing Aid (`hp-flat:5` inside the spell's `while-active`
 * grant — lit only while its toggle is on) are the LIVE transient deltas that are
 * NEVER baked into stored max, so folding `agg.hpFlat` on read is the single correct
 * max. Without this, ~13 readers clamped against the stored base and silently
 * understated a Draconic Sorcerer (−3) / a Boon-of-Fortitude char (−40) / an Aided
 * character.
 *
 * The one play-time drop is `session.hpMaxReduction` (Harm, a wight's Life Drain):
 * subtracted last and floored at a zero maximum, it lasts until a Long Rest clears
 * it. Every grant delta is a non-negative boon, so without a reduction a heal/clamp
 * to effective max can never reduce a character below their by-the-book max.
 */
export function effectiveMaxHp(
  character: CharacterDoc["character"],
  session: AggregationSession
): number {
  const agg = aggregateCharacterGrants(character, session);
  const base = maxHpBase(character, session);
  return Math.max(0, base + agg.hpFlat - hpMaxReductionOf(session));
}

/** The session's Hit Point maximum reduction (0 when none or malformed). */
function hpMaxReductionOf(session: AggregationSession): number {
  const reduction = session.hpMaxReduction;
  return typeof reduction === "number" && Number.isFinite(reduction) && reduction > 0
    ? reduction
    : 0;
}

export { bloodiedFromHp } from "@/lib/hp-band";

/**
 * The per-source {@link RawBreakdownPart}s of a character's EFFECTIVE max HP for the
 * breakdown tip: the by-the-book base rows ({@link computeCharacterMaxHpBreakdown})
 * PLUS each LIVE `hp-flat` boon/item/spell row — Boon of
 * Fortitude +40, an attuned hp-flat item, and a standing Aid (its `hp-flat:5` inside
 * the spell's `while-active` grant, present iff the toggle is lit). These rows are
 * MAPPED from `agg.hpFlatParts` (the attribution stamped at the SAME seam `hpFlat`
 * accumulates), not re-walked over the grant sources — so they descend into
 * `while-active` EXACTLY as `hpFlat` does and `sum(parts) === agg.hpFlat`. Each part
 * localizes its source `ref` → NAME at this view edge (rule 6; the `ref` is an ID,
 * GR7). `breakdownTotal(parts) === effectiveMaxHp(...)` by construction WHEN the
 * stored max equals the by-the-book base (the gate the tip applies — a hand-pinned
 * max has no honest composition, override-first): `breakdownTotal(base) ===
 * character.hp.max` and `sum(hpFlatParts) === agg.hpFlat`, so the two sum to
 * `character.hp.max + agg.hpFlat === effectiveMaxHp(...)`. Returns `[]` when the
 * primary class is unknown (no composition the engine can vouch for).
 */
export function effectiveMaxHpBreakdown(
  character: CharacterDoc["character"],
  session: AggregationSession
): RawBreakdownPart[] {
  const base = computeCharacterMaxHpBreakdown(character);
  if (base.length === 0) return [];
  const agg = aggregateCharacterGrants(character, session);
  const flatParts = agg.hpFlatParts
    .filter((p) => p.amount !== 0)
    .map((p) => locPart(srdText(p.ref.kind, p.ref.key, "name"), p.amount));
  const reduction = hpMaxReductionOf(session);
  // #1315 — the player's max-HP inputs are named rows, so a rolled or hand-adjusted
  // max still has an honest composition. The hand adjustment IS the correction the
  // max HP pane names «Correzione manuale» / «Manual adjustment» (#1359/#1380).
  const input = (v: unknown) => (Number.isSafeInteger(v) && v !== 0 ? (v as number) : 0);
  const rolled = input(character.hpRolled);
  const bonus = input(character.hpBonus);
  return [
    ...base,
    ...(rolled !== 0 ? [termPart("breakdown.hpRolled", rolled)] : []),
    ...(bonus !== 0 ? [termPart(OVERRIDE_TERM, bonus)] : []),
    ...flatParts,
    ...(reduction > 0 ? [termPart("breakdown.hpMaxReduction", -reduction)] : []),
  ];
}
