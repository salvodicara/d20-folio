/**
 * Smart Tracker Resolution
 *
 * Core intelligence of the app. Given a character's class, level, subclass,
 * and feature list, this module:
 *
 * 1. Resolves SRD feature references → full feature data with mechanics
 * 2. Extracts trackers from features with mechanics.tracker
 * 3. Extracts combat actions from features with mechanics.actions
 * 4. Resolves tracker total formulas ("PB", "CHA", "level*5", etc.)
 * 5. Combines with spell data to produce the full Combat action card list
 *
 * The result is what populates:
 * - Resources panel (tracker pips + spell slots)
 * - Combat page action cards (weapons + spells + feature actions)
 */

import type { HitPointDiceRule } from "@/lib/play/hit-point-dice";
import { RAW_TABLE_RULES } from "@/lib/table-rules";
import { weaponAttunementSatisfied } from "@/lib/attunement";
import { stateEffectsFor } from "@/lib/play/outcome-effects";
import type { CatalogueEffect } from "@/lib/catalogue-effects";
import { SUMMON_TIMER_PREFIX } from "@/lib/summon-count";
import { resolveDice, SCALAR_BINDINGS, type DiceScalar } from "@/lib/scalar";
import { evaluateIntegerExpression } from "@/lib/integer-expression";
import {
  compileTrackerFormula,
  type CompiledTrackerFormula,
} from "@/lib/tracker-formula";
import { characterScalarBindings } from "@/lib/scalar-bindings";
import type { IntegerBindings } from "@/lib/integer-expression";
import { baseActionState, baseActionText } from "@/lib/base-action-states";
import { HELP_ACTION_ID } from "@/lib/play/help";
import { hurtDice } from "@/lib/play/hurt-target-damage";
import { actionCheckSkills, type CheckResult } from "@/lib/play/checks";
import {
  POTION_TIMER_PREFIX,
  spentGearStateSources,
  potionDurationRounds,
  potionTimerKey,
  resolvePotionStateSources,
} from "@/lib/potion-states";
import {
  actionTypeOf,
  activityFromAction,
  activityFromBeastAttack,
  activityFromItemActivation,
  activityFromSpell,
  addsSpellMod,
  grantedActionActivities,
  type Activity,
  type ActivityDice,
  type ActivityEffect,
  type FeatureOwnerKind,
  isRiderEffect,
  type RiderEffect,
  damageTypeFacet,
  effectsOfKind,
  fixedDamageType,
  primaryDamage,
  secondaryDamage,
  translateWeapon,
} from "@/lib/activities";
import {
  ruleConditional,
  ruleFlag,
  ruleFlagIds,
  ruleNumber,
  ruleParts,
  type RuleFact,
} from "@/lib/rules";
import { buildWeaponRange, type WeaponRangeSpec } from "@/lib/weapon-range";
import { improvisedWeaponAttack } from "@/lib/play/improvised-weapon";
import { asProficiencyToken } from "@/lib/proficiency-tokens";

export { buildWeaponRange, type WeaponRangeSpec };
import type {
  ActionData,
  CharacterData,
  CharacterDoc,
  CustomSpell,
  SrdEquipmentRef,
  SrdSpellRef,
  TrackerData,
} from "@/types/character";
import type { ProficiencyToken } from "@/types/ids";
import type {
  ActionType,
  DiceCount,
  HealTerm,
  Recovery,
  TrackerSpec,
  SrdClassFeatureData,
  SrdFeatData,
  SrdSpellData,
  AbilityCode,
  ConditionId,
  CreatureType,
  SrdEquipmentData,
  SpellRecurrence,
  TrackerUnit,
  AltRecoveryCost,
  CombatConditionApplication,
  CombatTargeting,
  CombatResolutionGate,
  ActionTargeting,
  SrdActionDef,
  ActionEconomyCategory,
  ResourceRecoveryTrigger,
  SpellRevive,
} from "@/data/types";
import type { DamageType } from "@/types/damage";
import { isPoolAltRecovery, isSlotAltRecovery } from "@/data/types";
import { classFeatureIndex, getClassTable, pactSlotLevel } from "@/data/classes";
import {
  currentForm,
  formAttackNameKey,
  formFacts,
  formNameKind,
  formStatBlock,
} from "@/lib/polymorph";
import { formBlocksSpell } from "@/lib/form-casting";
import {
  totalLevel,
  classEntryLevel,
  primaryClassId,
  allEntryPicks,
  getClasses,
} from "@/lib/classes";
import {
  evaluateGrants,
  type Grant,
  type GrantSource,
  type AggregatedGrants,
  type AdvantageClause,
  type DamageDieModifierEntry,
  type FormAttack,
  type PactWeapon,
  type PactWeaponRider,
  type MarkedTargetScope,
  type CastSourceOverrides,
  type FreeCastFromListEntry,
  type ResourcePayment,
  type FreeCastCapacityStep,
  type FreeCastEntry,
  type GrantedAction,
  type TriggerRule,
  type ActionOutcomeRider,
  whileActiveDurationAtCastLevel,
  resolveGrantActiveKey,
  grantField,
  hasGrantField,
  topGrantRef,
} from "@/lib/grants";
import type { ManifestedWeapon } from "@/lib/rules/attack-activities";
import {
  resolveGrantSourcesForFeatures,
  resolveGrantSourcesForRace,
  resolveGrantSourcesForInvocations,
  resolveGrantSourcesForSpells,
  resolveGrantSourcesForSpellLifecycles,
  resolveGrantSourcesForEquipment,
  resolveAllGrantSources,
  raceTraitSessionId,
} from "@/lib/resolve-grant-sources";
import { homebrewActionDef, homebrewActionOverride } from "@/lib/homebrew-actions";
import { homebrewFeatureGrants } from "@/lib/homebrew-grants";
import { concentrationSpellData, homebrewSpellData } from "@/lib/homebrew-spells";
import {
  homebrewItemData,
  homebrewWeaponMastery,
  itemCopies,
} from "@/lib/homebrew-items";
import { customSpellConcentrationValue } from "@/lib/concentration";
import {
  effectiveMaxHp,
  bloodiedFromHp,
  aggregateCharacterGrants,
} from "@/lib/aggregate-character";
import { sessionActiveKeys } from "@/lib/world-standing-grants";
// Every resolved tracker row's `used` count reads through the ONE vitals
// projection seam (session truth reconciled against the persisted engine
// world), so the rail/rest/action surfaces built from these rows migrate off
// the raw session mirror in one motion. `rolls` stays a session-only fact
// (the world does not model recorded rolls).
import { vitalTrackerUsed } from "@/lib/character-vitals";
import { COUNTERED_SPELL_KEEPS_SLOT } from "@/lib/play/countered";
import {
  classifySpellCastingTime,
  slotUsageKey,
  type CastRecoveryCadence,
  type SpellCastTiming,
} from "@/lib/cast-options";
import { scaleCombatSummaryAtCastLevel } from "@/lib/cast-resolution";
import { getRace, rawRaceTraitCatKey, type RaceFeatureEntry } from "@/data/races";
import type {
  ActionRollEffect,
  CreatureSize,
  SrdMagicItemData,
  SrdRaceTrait,
} from "@/data/types";
import type { CustomWeapon, ZeroHpConsequence } from "@/types/character";
import { SRD_INVOCATIONS, invocationTrackerId } from "@/data/invocations";
import { SRD_MANEUVERS, type ManeuverDieTarget } from "@/data/maneuvers";
import {
  getSrdFeatureSource,
  srdRefForFeatureSource,
  featureNameLoc,
} from "@/lib/srd-feature-lookup";
import { spellIndex, spells } from "@/data/spells";
import {
  ROUNDS_PER_MINUTE,
  concentrationBudgetRounds,
  concentrationTimerKey,
} from "@/lib/spell-duration";
import { WEAPONS_BY_ID } from "@/data/weapons";
import { getEquipment } from "@/data/equipment";
import { getMagicItem, SRD_MAGIC_ITEMS } from "@/data/magic-items";
import { resolveItemResources } from "@/lib/item-resources";
import {
  legacyMagicItemCharges,
  parseMagicItemDawnRecharge,
} from "@/lib/magic-item-utils";
import {
  isValidItemInstanceId,
  makeItemResourceIdentity,
  type ItemResourceIdentity,
} from "@/lib/resources";
import { resolveItemConsumable, consumableActionSlot } from "@/lib/srd-resolve";
import {
  appendAbilityModToDice,
  scaleCantripDice,
  scaleUpcastDice,
  pickByLevel,
  pickDiceByLevel,
} from "@/lib/utils";
import {
  abilityModifier,
  unarmedStrikeSaveDc,
  effectiveProficiencyBonus,
  effectiveSpellSaveDc,
  effectiveSpellAttackBonus,
  featureSaveDc,
  featureSaveDcBreakdown,
  maneuverSaveDc,
  maneuverSaveDcBreakdown,
  buildSpellSaveDcBreakdown,
  isWeaponProficient,
  exhaustionPenalty,
  exhaustionSpeedReductionFt,
  resolveWeaponAttackStat,
  resolveWeaponAttackCantrip,
  effectiveUnarmedStrike,
  effectiveWeaponDie,
  resolveSpellDamageBonus,
  resolveHealBonus,
  resolveCastingModifier,
  resolveCantripDamageBonus,
  resolveCantripForcedMovement,
  resolveCantripRangeBonus,
  resolveSpellDamageTypeOverrides,
  resolveComponentWaiver,
  resolveItemBoundWeaponBonus,
  resolveItemBoundDamageRiders,
  attacksPerAction,
  maxTableExtraAttacks,
  isArmorOrShieldEquipped,
  isHeavyArmorEquipped,
  heavyWeaponDisadvantage,
  type ResolvedWeaponDie,
  type ResolvedWeaponAttackStat,
  type UnarmedStrikeProfile,
  aggregateAbilityScores,
  exhaustionOf,
} from "@/lib/compute";
import {
  fadingD20Penalty,
  fadingPenaltyParts,
  resolveFadingPenaltySources,
} from "@/lib/play/fading-penalties";
import { srdEn, type SrdKind } from "@/i18n/srd-en";
import { srdKey } from "@/i18n/srd-key";
import type { LocText } from "@/lib/loc-text";
import {
  boundWeaponIndexByState,
  encodeWeaponAddress,
  resolveWeaponBindings,
} from "@/lib/weapon-binding";
import { srdText, customText, uiText } from "@/lib/loc-text";
import { homebrewTextKey } from "@/lib/homebrew-text";
import type {
  BreakdownLine,
  BreakdownWhy,
  RawBreakdownPart,
} from "@/lib/value-breakdown";
import {
  abilityPart,
  locPart,
  termPart,
  breakdownTotal,
  withOverride,
} from "@/lib/value-breakdown";
import { resolveEffectiveSpells } from "@/lib/expanded-spells";
import { resolveSpellAbility, spellAbilityPinned } from "@/lib/resolve-spell-ability";
import {
  casterClassAbilities,
  resolveSpellOwningClassId,
} from "@/lib/spell-owning-class";
import { isSpellCombatCastable } from "@/lib/spell-combat-castable";
import {
  conditionBreaksConcentration,
  resolveArmorEffects,
} from "@/lib/condition-effects";
import { effectiveSessionConditions } from "@/lib/effective-conditions";
import { WISH_STRESS_STATE } from "@/lib/wish-state";
import { effectiveArmorProficiencies } from "@/lib/feat-prereq";
import type { CostSpec } from "@/lib/cost-engine";

/** Supported locale keys matching LocaleText */

// ============================================================
// Types
// ============================================================

/**
 * A resolved resource tracker as the ENGINE emits it — locale-FREE. `label` and
 * `description` are carried as `LocaleText` DATA (never read by locale here);
 * `lib/views/tracker-view.localizeTrackers` resolves them into the display
 * `ResolvedTracker` at the presenter edge (docs/ARCHITECTURE.md). Every other
 * field is identical between the raw and display shapes.
 */
export interface RawResolvedTracker extends Omit<
  ResolvedTracker,
  "label" | "description"
> {
  /** Localizable display label (a {@link LocText} ref — localized in the view). */
  label: LocText;
  /** Localizable one-line reminder (a {@link LocText} ref). Optional. */
  description?: LocText;
}

/** A resolved resource tracker ready for UI display (localized at the view edge). */
export interface ResolvedTracker {
  /** Unique ID (feature ID): "bard-bardic-inspiration" */
  id: string;
  /** Display label: "Bardic Inspiration" */
  label: string;
  /**
   * Localized one-line reminder of what the resource does (D37) — surfaced as the
   * rail tracker's hover tooltip so a player remembers e.g. what Bardic Inspiration
   * grants without opening the Features tab. Derived from the SRD feature text.
   */
  description?: string;
  /** Resolved total (computed number) */
  total: number;
  /** Recovery timing */
  recovery: Recovery;
  /** Whether a matching rest may refill this tracker without table input. */
  autoRecover?: false;
  /** Fixed amount restored at Long Rest/dawn; omitted means full recovery. */
  longRestRecovery?: number;
  /** Die type (optional) */
  die?: string;
  /** Range for physical rolls the player records and later spends individually. */
  recordedRolls?: { min: number; max: number };
  /** Current entered results; `null` is an available slot not filled yet. */
  rolls?: ReadonlyArray<number | null>;
  /** Whether this is a pool (HP-like) resource */
  isPool?: boolean;
  /** Stable unit token for pools (localized at the render boundary). */
  unit?: TrackerUnit;
  /**
   * How many uses recover on a Short Rest.
   * "all" = recover full total; number = recover exactly N uses.
   * Only meaningful when recovery is "short-rest" or "short-or-long-rest".
   */
  shortRestRecovery?: number | string;
  /** Active-state start that fully refreshes this tracker. */
  refreshOnActivationOf?: string;
  /**
   * H10 — Generic scaling-rider chip. A small bilingual label + value
   * surfaced from the class table's `classSpecific` map (e.g. Barbarian
   * Rage Damage 2/3/4 at L1/9/16). Lets the UI show non-die scaling
   * values without inventing a separate widget per feature.
   */
  rider?: { label: LocText; value: string };
  /**
   * Alternate activation/recovery cost — when this tracker is exhausted, a use
   * can still be activated WITHOUT waiting for the normal rest recovery, by
   * paying the alternate cost: spend `amount` units of the `fromTracker` pool
   * (the six Sorcerer "spend N Sorcery Points" trackers) OR expend a spell slot
   * of level ≥ `fromSpellSlot` (Cleric Divine Foreknowledge → 6, Ranger
   * Persistent Wrath → 4). Surfaced for the consumer / UI; the engine never
   * auto-deducts the pool/slot (override-first). Undefined when the tracker has
   * no alternate cost.
   */
  altRecoveryCost?: AltRecoveryCost;
  /** Current usage from session state */
  used: number;
}

/** Structured summary data for combat action cards */
export interface ActionSummary {
  /** Attack bonus: +9 to hit */
  attackBonus?: number;
  /**
   * A carried weapon's own attack row only: which weapon it is (its place in
   * `weapons[]`) and the raw parts of its numbers — the effective die in each grip
   * (Martial Arts, Shillelagh), the flat damage modifier (ability, enchant and bound
   * spell, active grants), and proficiency. The inventory card and the printed sheet
   * read the weapon from this row, so they show what the Play card shows.
   */
  weaponParts?: {
    index: number;
    die: string;
    versatileDie: string | null;
    damageMod: number;
    proficient: boolean;
    /** The magic item bound to it (a Flame Tongue), whatever its attunement. */
    enchantItemId?: string;
  };
  /** What a target's successful save still puts on it, as catalogue states
   *  (Stunning Strike): the damage tray applies them to a row marked Saved. */
  saveSuccessEffects?: ReadonlyArray<CatalogueEffect & { activeKey: string }>;
  /** What a target's failed save puts on it as catalogue states, beyond the action's
   *  condition: the ones that hold whatever the save (`saveOutcome: "any"`). */
  saveFailedEffects?: ReadonlyArray<CatalogueEffect & { activeKey: string }>;
  /** What another feature of the user adds to this action's outcomes (a subclass
   *  feature on Stunning Strike, `action-outcome-rider`): its states, each held by
   *  that feature's `targetStates`. */
  outcomeRiders?: ReadonlyArray<{
    source: { kind: "feature"; id: string };
    effects: ReadonlyArray<CatalogueEffect & { activeKey: string }>;
  }>;
  /** What a hit puts on its target, as catalogue states (Guiding Bolt): the damage
   *  tray applies them to a row marked Hit or Critical. */
  hitEffects?: ReadonlyArray<CatalogueEffect & { activeKey: string }>;
  /** The spell or feature whose catalogue holds those states (a spell's
   *  `while-active`, a feature's `targetStates`). */
  targetStateSource?: { kind: "spell" | "feature"; id: string };
  /** The Hit Point Dice the use lets someone spend (Arcane Vigor, Durable's
   *  Speedy Recovery): offered after the use. */
  hitPointDice?: HitPointDiceRule;
  /** The catalogue entry a condition that can end early comes from, so the fight
   *  keeps it as a sourced effect (Abjure Foes' Frightened ends on damage). */
  conditionSource?: { kind: "spell" | "feature"; id: string };
  /**
   * The generic riders the action's effects carry (push or pull, Speed loss, Hit
   * Point maximum drain, swallow) as display lines, distances in the reader's units;
   * `damageType` is the chip beside a line.
   */
  effectRiders?: ReadonlyArray<{ id: string; text: string; damageType?: DamageType }>;
  /** A deterministic held die delivered to the reviewed target. */
  grantedDie?: { kind: "bardic-inspiration"; die: string };
  /** A deterministic, non-stacking Heroic Inspiration grant. */
  grantsHeroicInspiration?: true;
  /** Set the selected 0-HP creature's death-save state to Stable. */
  stabilize?: true;
  /** Return the selected dead creature to life with these Hit Points. */
  revive?: SpellRevive;
  /** What reducing a target to 0 brings (Disintegrate: "disintegrated"). */
  onZeroHp?: ZeroHpConsequence["kind"];
  /** The target's current Hit Points pick the outcome (Power Word Kill / Stun). */
  hitPointThreshold?: {
    max: number;
    atOrBelow: "dies" | "condition";
    otherwise?: "speed-zero";
  };
  conditionApplication?: CombatConditionApplication;
  /** Damage formula: "8d6", "1d8+5", "3×(1d4+1)" */
  damage?: string;
  /** The formula against a target missing any Hit Points (`damageForTarget` picks). */
  damageIfHurt?: string;
  /** One observed incoming damage instance reduced by a physical roll plus a
   * deterministic bonus. The resolver applies the remainder through defenses. */
  damageReduction?: {
    dice: string;
    bonus: number;
    damageTypes: ReadonlyArray<DamageType>;
  };
  /** How a successful attack reaches its target. This is a deterministic trigger
   * fact for reactive effects; geometry and a thrown-weapon override stay at the table. */
  attackMode?: "melee" | "ranged";
  /** A melee weapon with the Thrown property: its attack can also be a ranged one.
   * Set by the presenter from the weapon's range; situational attack rules read it. */
  throwable?: true;
  /** Flat bonus that applies to exactly one damage roll of this cast. Kept separate
   * for multi-instance spells so the resolver cannot multiply it across darts/rays. */
  oneRollDamageBonus?: number;
  /** Damage types whose Resistance this spell ignores (Elemental Adept): the tray
   *  drops a target's resistance to them; immunity still applies. */
  ignoresResistance?: DamageType[];
  /**
   * The TWO-HANDED damage formula for a Versatile weapon (item g) — the larger
   * die from the weapon's "Versatile (1dX)" property, with the same ability mod
   * folded in as `damage` (the one-handed formula). Lets the Play action card
   * offer a stance toggle showing the two-handed damage, reading the SAME
   * versatile die the inventory WeaponCard parses (single source). Omitted for
   * non-versatile weapons.
   */
  versatileDamage?: string;
  /**
   * S12b — the number of SEPARATE damage instances a multi-instance spell creates
   * (Magic Missile's 3 darts, Scorching Ray's 3 rays), each dealing `damage` as
   * its OWN roll/attack. Carried alongside the per-instance `damage` (so any flat
   * rider folds per instance) — the UI renders "N × {damage}". Resolved at the
   * spell's BASE level here (the per-slot upcast bump is layered at the cast
   * modal). Omitted (or 1) for a single-roll spell.
   */
  instances?: number;
  /** The action can affect multiple creatures. This is target shape only: the
   * successful-save consequence lives independently in {@link damageOnSave}. */
  area?: boolean;
  /** Damage suffered after a successful save. Omitted means none. */
  damageOnSave?: "half";
  /** Damage suffered after a missed attack. Omitted means none. */
  damageOnMiss?: "half";
  damageResolution?: CombatResolutionGate;
  primaryTargetOnly?: boolean;
  /**
   * G24 — the self-side cadence on which this spell's damage RE-APPLIES (a moving
   * area's per-turn save, a bonus-action-moved hazard, a re-fired bolt). The
   * stable {@link SpellRecurrence} token (ids only — golden rule 7); the
   * combat card renders it as a localized cadence note. Omitted for a once-at-cast
   * spell.
   */
  recurrence?: SpellRecurrence;
  resolveOnCast?: false;
  /** This row reuses an already-active spell. It never spends another slot or starts
   * concentration; its formulas are scaled to the original cast level. */
  recurringUse?: true;
  endsOnSuccessfulSave?: true;
  /** Damage type: "fire", "piercing", "force" */
  damageType?: string;
  /**
   * Multiple damage types this action can deal — for spells the single
   * `damageType` cannot represent. Two cases (see {@link multiDamageTypeFlavor}):
   *  - SIMULTANEOUS (`flavor: "all"`): every type applies at once (Prismatic
   *    Spray's eight rays, Prismatic Wall's layers, Storm of Vengeance's rounds);
   *  - CHOICE (`flavor: "choice"`): the caster picks ONE of these (Chromatic Orb,
   *    Dragon's Breath, Glyph of Warding's Explosive Rune).
   * Carries the full list so the (UI-owned) renderer can show every chromatic
   * chip. Omitted for single-type spells (use `damageType`). Override-first —
   * the engine never picks; for `flavor: "choice"` it surfaces the options only.
   */
  damageTypes?: string[];
  /** Whether `damageTypes` are dealt all at once or are a player's pick. */
  multiDamageTypeFlavor?: "all" | "choice";
  /**
   * A SECOND simultaneous damage instance with its OWN dice + type, for the few
   * spells whose two components have DIFFERENT dice the single `damage`/
   * `damageType` pair can't hold (Ice Storm 2d10 Bldg + 4d6 Cold, Ice Knife 1d10
   * Prc + 2d6 Cold, Meteor Swarm 20d6 Fire + 20d6 Bldg). The combat verdict
   * appends "+ {dice} {type}" after the primary chip. `dice` is the BASE-level
   * roll (per-slot upcast is previewed in the cast modal); the type is a stable
   * {@link DamageType} id, localized at the render edge. Omitted otherwise.
   */
  secondaryDamage?: {
    dice: string;
    damageType: string;
    resolution?: "attack" | "save" | "automatic";
    area?: boolean;
    damageOnSave?: "half";
    damageOnMiss?: "half";
  };
  /**
   * Self-contained extra-damage riders that apply on a hit with this attack
   * (Paladin Radiant Strikes +1d8 Radiant, etc.). Rendered as extra damage
   * chips. `oncePerTurn` is informational (the rider applies once per turn).
   */
  extraDamage?: Array<{
    dice: string;
    fixedAmount?: number;
    damageType: string;
    /** Player-selectable types for this rider; `damageType` is the fallback. */
    damageTypeChoices?: ReadonlyArray<DamageType>;
    oncePerTurn: boolean;
    /** Localized provenance used by the resolution review. */
    sourceName?: string;
    /** Stable provenance stored in the structured combat log. */
    sourceLoc?: LocText;
    /**
     * The tracker this rider spends on each use (Psi Warrior Psionic Strike →
     * Psionic Energy Dice). Present only for riders with a `resourceCost`; the
     * combat UI debits it (the engine never auto-spends — override-first).
     */
    resourceTrackerId?: string;
    round1?: true;
    requiresRiderTrackerId?: string;
    /** Its toggle is off (Brutal Strike without Reckless Attack): never offered. */
    needsActive?: true;
    targetCreatureTypes?: ReadonlyArray<CreatureType>;
    excludeCreatureTypes?: ReadonlyArray<CreatureType>;
    /** Only when the attack's d20 shows a 20: never a hit-time optional part. */
    onRoll20?: true;
    /** The creature hit saves against the rider (Brew Poison): CON, DC 14. */
    save?: { ability: AbilityCode; dc: number };
    /** The conditions a failed save brings, and how long they last. */
    failedSaveConditions?: ReadonlyArray<ConditionId>;
    conditionsUntil?: "end-of-your-next-turn";
    /** The feature the conditions come from, so the fight can name their source. */
    conditionSourceId?: string;
  }>;
  /**
   * How this weapon's OWN damage dice are manipulated when rolled (Great Weapon
   * Fighting "treat 1-2 as 3", Savage Attacker "roll twice keep higher"). Pure
   * annotations the player applies when rolling externally — the engine never
   * rolls dice. Omitted when no such modifier applies. The off-hand ability-mod
   * (Two-Weapon Fighting) and the Unarmed Strike (Unarmed Fighting) are NOT
   * here — they fold directly into the `damage` formula / emit their own row.
   */
  dieModifiers?: Array<{
    mode: "floor" | "reroll-keep-higher";
    /** "floor": the highest replaced face (2). */
    floorBelow?: number;
    /** "floor": the value it becomes (3). */
    floorTo?: number;
    /** "reroll-keep-higher": once per turn. */
    oncePerTurn?: boolean;
  }>;
  /** Save DC (for save-based effects) */
  saveDC?: number;
  /** Save ability: "DEX", "WIS" */
  saveAbility?: string;
  /** The abilities the target picks from (2024 Grapple and Shove: STR or DEX). */
  saveAbilities?: AbilityCode[];
  /** Range: "120 feet", "Touch", "Self" */
  range?: string;
  /** Duration (omitted if Instantaneous) */
  duration?: string;
  /** Spell components (important for silence/restrained checks) */
  components?: { v: boolean; s: boolean; m: boolean };
  /**
   * Components a feature lets the caster WAIVE for this spell (Great Old One
   * Psychic Spells: cast Warlock Enchantment/Illusion spells without V/S). The
   * UI strikes/annotates these — the player CAN cast without them (e.g. while
   * Silenced). Omitted when nothing is waived.
   */
  componentsWaived?: ReadonlyArray<"v" | "s" | "m">;
  /**
   * Extra Weapon Mastery properties available on this attack beyond the
   * weapon's own mastery — a feature-granted extra (Battering Roots' Push /
   * Topple). Rendered as mastery chips in the unified weapon facts block.
   * Omitted when there are none. (A weapon's OWN owned mastery rides
   * {@link RawActionSummary.weaponMastery} instead.)
   */
  extraMasteries?: string[];
  /** Tracker uses remaining: { current: 2, total: 4, isPool?: true, unit?: "hp" } */
  uses?: {
    current: number;
    total: number;
    isPool?: boolean;
    unit?: TrackerUnit;
    /** The copies carried (a potion, a vial): read as "×2", never a "2/2" ratio. */
    stock?: true;
  };
  /** Feature die: "d6", "d8", "d10" */
  die?: string;
  /** The roll `die` is spent on: the triggering attack's damage or its attack
   *  roll (a maneuver's Superiority Die). Omitted when the die goes elsewhere. */
  dieAddsTo?: ManeuverDieTarget;
  /** Trigger condition (for reactions): "when hit by attack", "when creature casts spell" */
  trigger?: string;
  /** Healing formula: "1d10+9", "5×level" */
  healing?: string;
  /** A tracked resource restored by this action's atomic commit. */
  trackerTopUp?: { trackerId: string; upTo: number | "full" };
  /** A variable pool whose selected spend becomes this action's healing result. */
  poolSpendEffect?: "healing";
  /** Target-facing conditions this action can end. */
  conditionRemoval?: { options: ConditionId[]; max?: number };
  targeting?: CombatTargeting;
  healingMode?: "full" | "consumable" | "maximum";
  healingPool?: number;
  tempHpPool?: number;
  selfHealingFromDamage?: { fraction: number };
  /** One linked self-heal when this cast restores HP to another creature. */
  selfHealingOnOther?: { amount: number; perCastLevel: number };
  /**
   * Provenance lines for the heal chip's breakdown tip — present only on the
   * LOCALIZED summary (composed by `localizeHealBreakdown` from the engine's
   * evaluated {@link ResolvedActionHeal}), riding the SAME {@link BreakdownLine}
   * register as the weapon-damage tip + every value breakdown, so heal chips and
   * damage labels share ONE tip component (golden rule 3). Omitted when the heal
   * carries no provenance worth a tip (flat / dice-only).
   */
  healingBreakdown?: BreakdownLine[];
  /**
   * S8 ROLL-ENTRY — the heal a feature ACTION grants, structured so the card
   * can offer a roll-entry-then-apply affordance (golden rule 21: the app NEVER
   * rolls the die). `dice` is the rolled portion the PLAYER supplies (e.g. "1d10"
   * — Second Wind); `bonus` is the DETERMINISTIC part the engine resolved (the
   * Fighter level), added to the entered roll on apply. Present ONLY when the
   * action carries rolled healing. Targeting separately decides whether it affects
   * self, an ally or any creature. Mirrors `summary.heal`'s structure but survives
   * localization (the raw `heal` does not pass to the display summary). The card
   * applies `enteredRoll + bonus` via the store `applyHealing` seam (clamped, undoable).
   */
  healApply?: { dice: string; bonus: number };
  /**
   * On-hit self-heal paid for by EXPENDING a Hit Point Die (Lifedrinker: "expend
   * one of your Hit Point Dice … regain Hit Points equal to the roll plus your
   * Constitution modifier, minimum of 1"). Distinct from `healing` (a free heal):
   * this one COSTS a Hit Die, so the consumer surfaces it as a player-chosen
   * on-hit option, never auto-spent (override-first). `formula` is the
   * locale-agnostic display string ("1d8 + 2, min 1"), `dice` the Hit Die rolled
   * (the character's class Hit Die — d8 for a Warlock), `abilityMod` the flat
   * Constitution modifier added, `minimum` the SRD floor (1). Omitted unless a
   * rider declares `healFromHitDie`.
   */
  onHitHeal?: {
    formula: string;
    dice: string;
    abilityMod: number;
    minimum: number;
    spendsHitDie: boolean;
  };
  /**
   * Lowest natural d20 that CRITS on this weapon attack (`crit-range` —
   * Champion Improved/Superior Critical: 19 / 18). Omitted at the default 20.
   * Display-only — the player rolls externally (AX exposure audit).
   */
  critRange?: number;
  /**
   * On-crit movement rider (`on-crit-movement` — Champion Remarkable Athlete:
   * move up to this many feet without provoking after a crit). Omitted when no
   * rider applies. Display-only (AX exposure audit).
   */
  onCritMoveFt?: number;
  /**
   * Forced-movement rider on a hit with THIS cantrip (`cantrip-effect-rider` —
   * Warlock Repelling Blast: push a Large-or-smaller creature 10 ft). Resolved
   * per spell id by `resolveCantripForcedMovement`; the UI renders it as an
   * on-hit note. Informational — the player adjudicates; no RNG, no geometry.
   */
  forcedMovement?: {
    direction: "push" | "pull";
    distanceFt: number;
    maxTargetSize: CreatureSize;
  };
  /**
   * Grant-derived range INCREASE in feet for this cantrip (`cantrip-range-bonus`
   * — Warlock Eldritch Spear: +30 ft × Warlock level). Annotates the printed
   * `range` (which stays the spell's catalogue string); the UI shows "+N ft".
   */
  rangeBonusFt?: number;
  /** Brief effect text (for non-damage actions): "+5 AC", "Invisible", "Extra action" */
  effect?: string;
  /**
   * G23 — a "spend a resource to add a die to a FAILED ability check" affordance
   * (Fighter Tactical Mind: expend a use of Second Wind, roll `dice`, add it to a
   * failed check; `refundOnFail` ⇒ the use is NOT expended if the check still
   * fails). Locale-FREE structured data (carried unchanged through localization):
   * `dice` is the roll-entry die (the app never rolls — golden rule 21), and the
   * presenter composes the localized "spend → +1d10 to a failed check (refunded on
   * a fail)" line from it. Omitted for non-check actions.
   */
  checkBonus?: { dice: string; refundOnFail: boolean };
  /** What the use does to a roll already rolled (Cutting Words), carried verbatim
   *  from the catalogue; `roll-reactions.ts` reads it with the resolved `die`. */
  rollEffect?: ActionRollEffect;
  /**
   * RA-12 — a flat-DC SKILL CHECK this action resolves through (the 2024 Hide
   * action: DC 15 Dexterity (Stealth); success = the Invisible condition +
   * the check total becomes the DC to find you). Ids only (golden rule 7):
   * `skill` is the stable skill id; the render edge localizes the skill name
   * and composes the character's live bonus from the ONE shared skills
   * derivation (`deriveSavesAndChecks`), so the roll-entry and the Skills
   * panel can never disagree (golden rule 6). Locale-free — passes through
   * localization untouched. Omitted for actions with no flat-DC check.
   */
  skillCheck?: { dc: number; skill: string };
  /** The skills a check action (Search, Study, Influence) lets the player pick for
   *  the d20 they rolled; the DC is the DM's. */
  checkSkills?: string[];
  /**
   * RA-13 — resolved Weapon-Mastery NUMBERS for this attack row (SRD "Mastery
   * Properties"): Topple's save DC (8 + the attack ability modifier + PB — a
   * Constitution save, per the mastery's glossary text) and Graze's on-miss
   * damage (= the attack ability modifier, floored at 0 — damage is never
   * negative). Emitted only when the row actually carries that mastery (its
   * own owned mastery or a feature-granted extra), so the mastery chip prints
   * the live number instead of leaving the formula to memory. Locale-free;
   * consumed by `buildWeaponFacts` (both weapon surfaces read it identically).
   */
  masteryDetail?: { toppleDc?: number; grazeDamage?: number; cleaveDamage?: string };
  /**
   * RA-14 — the TRACKED ammunition this ranged weapon fires: the SRD gear row's
   * stable id (arrows / crossbow-bolts / sling-bullets / blowgun-needles) + the
   * live remaining count summed over the character's matching inventory rows.
   * Present ONLY when the weapon has the Ammunition property AND a matching
   * inventory row exists — a player who doesn't track ammo sees nothing and is
   * never debited or nagged (override-first). The commit seam debits one unit
   * per attack (undoable); at 0 the card dims with an advisory, never a block.
   */
  ammo?: { itemId: string; remaining: number };
  /**
   * RA-14 — the weapon has the Loading property (SRD: one shot per action /
   * Bonus Action / Reaction used to fire, regardless of extra attacks). The
   * card surfaces the once-per-action advisory when a second Extra-Attack
   * swing with this weapon would break it (dimmed, tappable — adjudicable).
   */
  loading?: true;
  /**
   * G19 — conditions this action can NEUTRALIZE by expending pool HP (Paladin Lay
   * On Hands: 5 HP ends Poisoned; +Restoring Touch's six conditions at Paladin
   * 14). Locale-FREE: `condition` is a stable {@link ConditionId} the presenter
   * localizes via `conditionLabel`, `costHp` the HP drawn from the pool. The pool
   * is charged by the shared resolver as part of the action's exact pool debit.
   * Already filtered to the conditions
   * available at the character's level. Omitted when the action cures nothing.
   */
  cureOptions?: Array<{ condition: ConditionId; costHp: number }>;
  /**
   * G22 — a die-rolled Temporary-HP gain that RIDES this action (Monk Heightened
   * Focus: spending a Focus Point on Patient Defense grants Temp HP equal to two
   * rolls of the Martial Arts die). The engine resolves the die at the action's
   * OWNING-class level and emits the concrete formula (`{ dice: "2d8" }` at Monk
   * L10, "2d10" at L11, …) — a ROLL-ENTRY the player supplies (golden rule 21 —
   * the app never rolls). Level-gated at emission (a Monk below L10 gets no field).
   * The presenter shows the formula and the universal resolver applies the reviewed
   * result with max-wins semantics. Omitted when the action grants no rolled temp HP.
   */
  tempHpRoll?: { dice: string; bonus?: number; multiplier?: number };
  /**
   * Per-spell Temporary-HP APPLY seam (False Life: 2d4 + 4, +5/slot level above
   * 1st) — the roll-entry-then-apply sibling of {@link healApply}, but for Temp HP.
   * `dice` is the portion the PLAYER rolls (golden rule 21 — the app never rolls);
   * `bonus` is the DETERMINISTIC part the app adds to the entered roll (False Life's
   * +4). When the caster casts via a MAXIMIZING at-will source (Warlock Fiendish
   * Vigor), the engine emits a dice-FREE `{ bonus: 12 }` instead — the deterministic
   * maximum one-taps (S8). Locale-free (dice string + numbers): it survives
   * localization untouched (unlike `healApply`, which the view derives from `heal`).
   * The card applies `enteredRoll + bonus` (or the flat one-tap) via the store
   * `gainTempHp` seam (max-wins, undoable). Omitted for spells with no rolled Temp HP.
   */
  tempHpApply?: { dice?: string; bonus: number };
}

/** A resolved combat action card */
export interface ResolvedAction {
  /** Unique ID */
  id: string;
  /** Display name (localized) */
  name: string;
  /**
   * English name, when the source has one. Carried alongside the localized
   * `name` so the combat action search can match either language (an IT player
   * typing "dash" finds "Scatto"). Omitted for custom/player-named entries that
   * have no separate English title.
   */
  nameEn?: string;
  /**
   * The action's NAME as the engine's localizable {@link LocText} reference — the
   * SAME `name` ref the raw action carried (an `srd` catalogue id-ref for an SRD
   * spell/weapon/feature, a `lit` bilingual constant for a base action like Dash,
   * a `custom` string for homebrew). Carried so the combat LOG can store a stable,
   * re-localizable reference (golden rule 7) and resolve it via
   * `localizeText` — never the economy-suffixed row `id` nor the frozen localized
   * `name`. (The dual-wield off-hand "(off-hand)" suffix is appended to the display
   * `name` AFTER localization, so this base ref logs the bare weapon name without
   * the suffix — an acceptable minor residual.)
   */
  nameLoc: LocText;
  /** Action economy type */
  type: ActionType;
  /** Source: "spell", "weapon", "feature" */
  source: "spell" | "weapon" | "feature";
  /** Spell level (null for non-spells) */
  spellLevel: number | null;
  /** SRD spell id (set for SRD spell actions) — lets the Combat page build the
   *  spell's cast options (upcast / free-cast) for rich in-combat casting. */
  spellId?: string;
  /** Exact stored index for a custom spell. Its action id is index-based too, so
   * duplicate homebrew names remain independently castable. */
  customSpellIndex?: number;
  /**
   * A structured homebrew spell as catalogue spell data (`homebrewSpellData`): what
   * the cast seams read where a catalogue cast reads `getSpellById(spellId)` (the
   * cast-level scaling, the ritual check). Set only on a homebrew spell that
   * declares mechanics; its Concentration keys on `customSpellInstanceId`.
   */
  homebrewSpell?: SrdSpellData;
  /** A custom spell's stable `instanceId` (its Concentration and any per-spell state
   * key on it, never on the name). */
  customSpellInstanceId?: string;
  /** Canonical casting-time class. Present only on spell casts. */
  castTiming?: SpellCastTiming;
  /** SRD weapon id (set for equipped SRD weapon actions, incl. their off-hand
   *  rows) — lets the combat card pick the per-weapon-type seal glyph
   *  (`weaponSealIcon`). Undefined for custom / manifested / pact weapons (→
   *  generic sword). */
  weaponId?: string;
  /** The carried weapon this row attacks with (`encodeWeaponAddress`): which weapon
   *  dealt a hit's damage, for a state that ends on its own weapon's damage only
   *  (Brew Poison's coat). Absent for a row with no carried weapon. */
  weaponAddress?: string;
  /** Catalogue id of the magic item behind a bounded spell-pool opener. The
   * runtime `castPoolSourceId` stays instance-bound; presentation uses this
   * stable id without parsing or exposing the physical copy's UUID. */
  castPoolItemId?: string;
  /** True for the dual-wield OFF-HAND bonus attack (Two-Weapon Fighting). The UI
   *  surfaces it ONLY once a Light-weapon Attack has been committed this turn —
   *  RAW 2024: the off-hand attack follows the Attack action with a Light weapon.
   *  (Data declares the mechanic; the UI enforces the turn-state prerequisite.) */
  offhand?: boolean;
  /** True for a Light melee weapon's MAIN attack row — committing it as the
   *  Attack action is what unlocks the {@link offhand} bonus attack. */
  lightWeapon?: boolean;
  /** A feature's Bonus Action attack with this weapon (`weapon-bonus-attack`, Pole
   *  Strike): the id of the weapon's main row, whose committed attack unlocks it. */
  bonusAttackAfter?: string;
  /** That feature attack's name; the view adds it to the weapon's name. */
  bonusAttackName?: LocText;
  /** True for a natural-weapon attack a FORM grants (Wild Shape beast bite,
   *  Starry Form attack, Armorer Thunder Pulse / Lightning Launcher). Present
   *  ONLY while the form toggle is lit (the row retracts when toggled off); lets
   *  the board tag it as a form weapon. */
  formAttack?: boolean;
  /** The class feature whose form this action assumes (Wild Shape): using it opens
   *  the form picker, read from `formPool`. */
  assumesForm?: string;
  /** Is concentration spell */
  concentration: boolean;
  /** Turn-scoped deterministic effects produced by this use. */
  grantsNextAttackAdvantage?: true;
  locksMovement?: true;
  requiresActionThisTurn?: string;
  requiresOutcomeThisTurn?: SrdActionDef["requiresOutcomeThisTurn"];
  requiresActionCategoryThisTurn?: ActionEconomyCategory;
  maxUsesPerTurn?: number;
  /** A once-per-turn free action whose next use this turn takes another action:
   *  that action's id (a second object interaction is the Utilize action). */
  repeatUseCosts?: string;
  /** A free use that rides on the turn's action or move (an object interaction): with
   *  neither (Unconscious: no action, Speed 0) a condition blocks it too. */
  ridesOnActionOrMove?: true;
  /** The use names a creature even with nothing to resolve (Help): the optional
   *  "On whom?" step tags the log line with the pick. */
  namesTarget?: true;
  /** The check entered on the card for this use (Search, Study, Influence); its log
   *  line carries the result. */
  checkResult?: CheckResult;
  /** Active state this action explicitly maintains for the current round. */
  maintainsActiveKey?: string;
  economyCategory?: ActionEconomyCategory;
  /** Structured summary for at-a-glance display */
  summary: ActionSummary;
  /** Whether it costs a spell slot */
  costsSlot: boolean;
  /** A slot cast keeps its slot when countered (Counterspell 2024): the player says
   *  so on the turn and the slot comes back (`lib/play/countered`). */
  refund?: { on: "countered" };
  /** Spell slot level required (if costsSlot) */
  slotLevel?: number;
  /** Tracker ID consumed (if feature with tracker) */
  costTracker?: string;
  /** Exact item-resource payment address for an instance-bound item action. */
  resourcePayment?: Extract<ResourcePayment, { kind: "item-resource" }>;
  /** Units spent from `resourcePayment` when the action itself has a fixed cost. */
  resourceCost?: number;
  /** Stable source id of the bounded spell pool this action opens. Kept separate
   * from `costTracker`: homebrew features may share one resource without sharing
   * their eligible spell lists. */
  castPoolSourceId?: string;
  /** Whether the associated tracker is a pool resource (Lay on Hands, etc.) */
  costTrackerIsPool?: boolean;
  /** Stable pool unit token (e.g. "hp", "points") — localized at the render boundary. */
  costTrackerUnit?: TrackerUnit;
  /**
   * Number of tracker uses consumed when this action fires.
   * Defaults to 1 if omitted.
   */
  trackerCost?: number;
  /** Whether this action is pinned */
  pinned: boolean;
  /**
   * Whether this action is pinned by default (e.g. weapons).
   * Controls which list `togglePinnedAction` targets:
   * true → unpinnedActions blacklist; false → pinnedActions whitelist.
   */
  defaultPinned: boolean;
  /** Full description text (for expanded view) */
  description?: string;
  /**
   * Equipment lookup key consumed on End Turn (potions only).
   * Format: srdId for SRD items, `custom-${instanceId}` for custom.
   * Distinct from `id` which has an `item-` prefix.
   */
  costEquipment?: string;
  /**
   * Alternate-action-cost — a SECOND, independent payment route the player may
   * pick INSTEAD of the primary cost (Wild Companion: "expend a spell slot OR a
   * use of Wild Shape"). Carried verbatim from `SrdActionDef.alternateCost`;
   * `getActionCostOptions` enumerates it alongside the primary cost.
   */
  alternateCost?: CostSpec;
  /**
   * The `while-active` toggle key this action ESTABLISHES when used (Rage →
   * "barbarian-rage", Bladesong, Innate Sorcery, …). INFERRED, never declared
   * twice: an SRD feature whose `mechanics.actions` sit beside a `while-active`
   * grant is an activation feature — using its action IS entering the state
   * (declare the least). The combat commit loop flips the key into the session
   * active set (lighting the rail chip + every while-active grant) and its
   * reverse-applier clears it on undo; the player taps the lit chip to end the
   * state. Omitted for actions on features with no `while-active` grant.
   */
  activatesKey?: string;
  /** Immediate-drop triggers declared by the activated state (Rage cannot be
   * entered in Heavy armor and ends under the Incapacitated family). */
  activationEndsEarlyOn?: ReadonlyArray<string>;
  /** Source-specific duration for an activated cast state (for example War
   * God's Blessing's concentration-free 1-minute spell). */
  activeDurationRounds?: number;
  /** Exact future owner-turn boundary for a short active state (Shield). */
  activeTurnBoundary?: {
    phase: "turn-start" | "turn-end";
    turns: number;
  };
  /** A recurring save can end this already-active state without re-activating it. */
  endsActiveKeyOnSuccessfulSave?: string;
  /** The actor's live effect from this source owns the recurring action's exact
   * target. The resolver defaults to that creature while retaining explicit
   * table override through its existing "any creature" control. */
  persistentTargetSourceId?: string;
  /**
   * A standing spell grant that belongs on the selected creature rather than on
   * the caster. The action carries only the catalogue reference; the encounter
   * resolver creates the target-bound lifetime record after target selection.
   * Grants themselves stay owned by the spell data.
   */
  standingEffect?: {
    sourceId: string;
    sourceKind?: "spell" | "feature";
    activeKey: string;
    markScope?: "marked" | "cursed" | "vowed";
    targetAffinity: CombatTargeting["affinity"];
    excludeSelf?: boolean;
    /** Deterministic combat cap declared by the while-active grant, when any. */
    maxRounds?: number;
    /** Exact source-turn boundary declared by the while-active grant, when any. */
    turnBoundary?: { phase: "turn-start" | "turn-end"; turns: number };
    /** The effect occurrence exists only when this cast's Temporary HP replace the
     * target's current pool. */
    requiresAppliedTempHp?: true;
  };
  /**
   * USE-APPLIES (2026-06-12) — deterministic, dice-free effects this action
   * AUTO-APPLIES to session state on use (Task 1): a same-source slot-gated
   * `temp-hp` grant resolved to a number (Orc Adrenaline Rush → PB temp HP).
   * The combat commit loop applies each one with undo (reverse-applier restores
   * the prior value); override-first — the applied value stays editable. Omitted
   * when the action has no deterministic side-effect. Carried identically on the
   * raw {@link RawResolvedAction} (the values are already locale-free numbers).
   */
  useEffects?: ReadonlyArray<ResolvedUseEffect>;
  /** Using it lets you move up to `fraction` of your Speed this turn (Tactical
   *  Shift, Instinctive Pounce), without Opportunity Attacks when it says so. */
  selfMove?: { fraction: number; noOpportunityAttacks?: true };
}

/**
 * The engine-emitted (locale-FREE) action summary. Identical to
 * {@link ActionSummary} EXCEPT the fields that used to carry a localized string
 * are carried as DATA: `range`/`duration`/`effect`/`trigger` as `LocaleText`,
 * weapon range as a structured {@link WeaponRangeSpec}, plus the RAW weapon
 * facts (`properties` / `weaponCategory` / `weaponMastery`) the presenter
 * turns into the unified weapon facts block. Every numeric / token / formula
 * field is identical to {@link ActionSummary}.
 */
/**
 * An authored {@link ActionHeal} EVALUATED against the owning character. Every
 * additive term the data can declare (owning-class level, ability mod, flat)
 * is a quantity the engine KNOWS, so it resolves to a NUMBER at emission — the
 * chip reads "1d10+5", never "1d10 + Fighter level" (a value the player would
 * have to compute; owner doctrine 2026-06-12). `term` keeps the provenance so
 * the view can compose the breakdown tip; a flat term carries none (the number
 * IS its own provenance). Locale-free by construction (digits + the dice
 * token), like every engine emission.
 */
export interface ResolvedActionHeal {
  /** The rolled portion ("1d10", "2d4") — rolled externally, never by the app. */
  dice?: string;
  /** The evaluated additive bonus; 0 when the heal is dice-only. */
  bonus: number;
  /** Provenance of `bonus` for the breakdown tip (class-level / ability-mod). */
  term?: Extract<HealTerm, { kind: "class-level" | "ability-mod" }>;
}

/**
 * USE-APPLIES (2026-06-12) — a DETERMINISTIC (dice-free) effect that using an
 * action AUTO-APPLIES to session state, with the same immediate-commit-with-undo
 * model the combat economy already uses (Task 1). Resolved to a NUMBER at
 * emission (locale-free), so the commit loop just applies it — no per-feature
 * special case, no prose parsing. Override-first: the applied value stays
 * user-editable (temp HP is an editable rail field). Currently one kind — the
 * slot-gated temp-HP grant (Orc Adrenaline Rush, Shifter Shifting, Chef) — the
 * register the field is built to grow (self-heal, self-condition) without a new
 * commit path. Dice-bearing quantities never enter this immediate-use register
 * (golden rule 21): they use the universal roll-entry resolver instead, so this
 * register carries only a resolved, deterministic amount.
 */
export type ResolvedUseEffect = {
  /**
   * Temporary HP the action grants on use — resolved from a same-source
   * `temp-hp` grant carrying a `slot` (the deliberate-spend marker). `amount`
   * is `resolveTempHp(formula)`; temp HP never stack, so the consumer applies
   * `max(current, amount)`. `sourceId` is provenance for the toast.
   */
  kind: "temp-hp";
  amount: number;
  sourceId: string;
};

/**
 * Resolve a VARIABLE {@link DiceCount} (`"PB"` or an ability mod) plus a die face
 * into a concrete dice string — the ONE place a variable die COUNT is multiplied
 * out (shared by the heal side AND the save-attack side). PB derives from the
 * TOTAL level (override-aware), matching every other PB use; an ability mod is
 * floored at 1 (Sear Undead's "minimum of 1d8"). Emits a number the player never
 * has to compute (owner doctrine 2026-06-12): `WIS` mod 3 → `"3d8"`.
 */
function resolveDiceCount(
  count: DiceCount,
  dieFace: string,
  charData: CharacterDoc["character"],
  scores: Record<AbilityCode, number>
): string {
  const n =
    count === "PB"
      ? effectiveProficiencyBonus(totalLevel(charData), charData.proficiencyBonusOverride)
      : Math.max(1, abilityModifier(scores[count]));
  return `${n}${dieFace}`;
}

function resolveActionDie(
  die: string | undefined,
  sourceId: string,
  character: CharacterDoc
): string | undefined {
  if (!die) return undefined;
  const sentinelKey = /^classSpecific:(.+)$/.exec(die)?.[1];
  if (!sentinelKey) return die;
  const resolved = featureClassRow(sourceId, character)?.[sentinelKey];
  return typeof resolved === "string" && resolved.length > 0 ? resolved : undefined;
}

function resolveHealTerm(
  term: HealTerm | undefined,
  charData: CharacterDoc["character"],
  scores: Record<AbilityCode, number>
): number {
  if (!term) return 0;
  switch (term.kind) {
    case "class-level":
      return classEntryLevel(charData, term.classId);
    case "ability-mod":
      return abilityModifier(scores[term.ability]);
    case "flat":
      return term.value;
  }
}

/**
 * Evaluate a declared heal term against the character — the ONE place an
 * {@link ActionHeal} becomes numbers. The class-level term reads the OWNING
 * class entry's level (multiclass-correct: Fighter 3 / Wizard 5 → +3); the
 * ability term reads the current ability modifier.
 */
function resolveActionHeal(
  heal: ActivityDice | undefined,
  sourceId: string,
  character: CharacterDoc,
  // D2 — the EFFECTIVE ability scores (set-score item floors), so a heal-on-action
  // ability term (e.g. +WIS) reflects an equipped set-score item. Passed in from the
  // resolution ctx (the single source).
  scores: Record<AbilityCode, number>
): ResolvedActionHeal {
  const charData = character.character;
  // A VARIABLE die count (PB, or an ability mod ≥1) is multiplied out to a
  // concrete dice string at emission via the shared resolver, so the chip reads
  // "3d4"/"3d8" — a number the player never has to compute (owner 2026-06-12).
  const resolvedDice = heal?.count
    ? resolveDiceCount(heal.count.of, heal.count.face, charData, scores)
    : resolveActionDie(heal?.dice, sourceId, character);
  const dice = resolvedDice?.startsWith("d") ? `1${resolvedDice}` : resolvedDice;
  const term = healTermOf(heal);
  const bonus = resolveHealTerm(term, charData, scores);
  return term?.kind === "class-level" || term?.kind === "ability-mod"
    ? { dice, bonus, term }
    : { dice, bonus };
}

/** The one catalogue heal term a feature formula adds, when it adds one. */
function healTermOf(formula: ActivityDice | undefined): HealTerm | undefined {
  return formula?.plus?.find(
    (term): term is HealTerm =>
      term.kind === "class-level" || term.kind === "ability-mod" || term.kind === "flat"
  );
}

/**
 * G14 — resolve the ACTIVE Celestial-Revelation-style form's once-per-turn
 * `attack-or-spell` damage rider(s) into the {@link RawActionSummary.extraDamage}
 * chips that surface as a SELF-SIDE reminder on the transforming action's card.
 *
 * The signature payload is a flat +Proficiency-Bonus extra-damage rider the
 * player adds to ONE attack OR spell per turn while transformed (Radiant for
 * Heavenly Wings / Inner Radiance, Necrotic for Necrotic Shroud). It is a
 * `damage-rider` with `appliesTo: "attack-or-spell"` — DELIBERATELY excluded from
 * every weapon row (it isn't weapon-bound), so without this consumer the mechanic
 * aggregates and then renders NOWHERE. This surfaces it exactly when the form is
 * active: a generic walk of the trait's `choice-grant-bundle` for the option the
 * session currently has chosen, emitting its `attack-or-spell` riders.
 *
 * Generic (no species-specific branch): any race trait whose bundle option grants such a
 * rider gets the same reminder. The flat `amount: "PB"` resolves to a number
 * string (`"3"`) so the SHARED rider chip (`+3 Necrotic`, once-per-turn,
 * provenance = the trait's own name) renders it with zero new render code; the
 * `scope: "attack-or-spell"` qualifier disambiguates it from a weapon-bound rider
 * in the chip's tooltip ("on an attack or a spell"). The app rolls nothing
 * (golden rule 21).
 */
function resolveActiveFormRiders(
  trait: SrdRaceTrait,
  session: CharacterDoc["session"],
  charData: CharacterDoc["character"],
  traitName: LocText
): NonNullable<RawActionSummary["extraDamage"]> {
  const out: NonNullable<RawActionSummary["extraDamage"]> = [];
  for (const grant of trait.grants ?? []) {
    if (grant.type !== "choice-grant-bundle") continue;
    const chosen = session.grantBundleChoices?.[grant.bundleKey];
    if (chosen === undefined) continue;
    const option = grant.options.find((o) => o.id === chosen);
    if (!option) continue;
    for (const g of option.grants) {
      if (g.type !== "damage-rider" || g.appliesTo !== "attack-or-spell") continue;
      // The only non-dice rider is the flat PB sentinel (a species revelation form); a dice-bearing
      // `attack-or-spell` rider would surface its die unchanged. `same-as-weapon`
      // is meaningless off a weapon, so it never reaches here.
      const dice =
        g.amount === "PB"
          ? String(
              effectiveProficiencyBonus(
                totalLevel(charData),
                charData.proficiencyBonusOverride
              )
            )
          : resolveRiderDice(g, totalLevel(charData), characterScalarBindings(charData));
      const damageType =
        g.damageTypeChoices?.[0] ??
        (g.damageType === "same-as-weapon" ? "radiant" : g.damageType);
      if (!damageType) continue;
      out.push({
        dice,
        damageType,
        ...(g.damageTypeChoices ? { damageTypeChoices: [...g.damageTypeChoices] } : {}),
        oncePerTurn: g.oncePerTurn ?? false,
        scope: "attack-or-spell",
        source: traitName,
      });
    }
  }
  return out;
}

/**
 * USE-APPLIES (2026-06-12) — resolve the deterministic effects an action
 * AUTO-APPLIES on use (Task 1) from its OWNING source's grants. The clean,
 * generic discriminant (no per-feature branch): a `temp-hp` grant carrying a
 * `slot` is a DELIBERATE-spend gain tied to an action (Orc Adrenaline Rush:
 * `{ type: "temp-hp", formula: "PB", slot: "bonus" }` beside a bonus action) —
 * so using the action grants the temp HP. A slot-LESS temp-hp grant is a
 * triggered/passive gain (Dark One's Blessing fires "when you reduce an enemy to
 * 0 HP", Boon of the Bright Sun's emanation tick) and must NOT fire on a button,
 * so it is skipped here. The `slot` is matched to the action's economy type so a
 * feature whose temp-HP rides a bonus action only attaches to that action.
 *
 * `resolveTempHp` is deterministic + dice-free by construction (the `temp-hp`
 * grant grammar excludes dice — golden rule 21), so every emitted effect is a
 * concrete number the commit loop applies directly.
 */
function resolveActionUseEffects(
  grants: ReadonlyArray<import("@/lib/grants").Grant> | undefined,
  actionType: ActionType,
  character: CharacterDoc,
  sourceId: string
): ResolvedUseEffect[] {
  if (!grants) return [];
  const out: ResolvedUseEffect[] = [];
  for (const g of grants) {
    if (g.type === "temp-hp" && g.slot !== undefined && g.slot === actionType) {
      out.push({
        kind: "temp-hp",
        amount: resolveTempHp(g.formula, character),
        sourceId,
      });
    }
  }
  return out;
}

export interface RawActionSummary extends Omit<
  ActionSummary,
  | "range"
  | "duration"
  | "effect"
  | "trigger"
  | "properties"
  | "healingBreakdown"
  | "extraDamage"
  | "dieModifiers"
  | "onHitHeal"
  | "effectRiders"
> {
  /** The generic riders of the action's Activity, locale-free; the presenter
   *  (`actionRiderLines`) turns them into the card's lines. */
  effectRiders?: ReadonlyArray<RiderEffect>;
  /**
   * Self-contained extra-damage riders on a hit (Berserker Frenzy +2d6, Psi
   * Warrior Psionic Strike +1d8+INT Force, Lifedrinker +1d6 Necrotic). The
   * locale-FREE engine emission: each carries a `source` NAME ref ({@link LocText})
   * the presenter (`buildRiders`) resolves into the rider's provenance, on top of
   * the rendered fields ({@link ActionSummary.extraDamage}). A rider with a
   * `resourceTrackerId` is CONSUMABLE (the combat UI debits the tracker); one
   * without is always-on display-only.
   */
  extraDamage?: Array<{
    dice: string;
    fixedAmount?: number;
    damageType: string;
    /** Player-selectable types for this rider; `damageType` is the fallback. */
    damageTypeChoices?: ReadonlyArray<DamageType>;
    oncePerTurn: boolean;
    resourceTrackerId?: string;
    round1?: true;
    requiresRiderTrackerId?: string;
    targetCreatureTypes?: ReadonlyArray<CreatureType>;
    /** Not against these creature types (Sword of Life Stealing). */
    excludeCreatureTypes?: ReadonlyArray<CreatureType>;
    /** Only when the attack's d20 shows a 20 (Sword of Sharpness's extra 14). */
    onRoll20?: true;
    /** The creature hit saves against the rider (Brew Poison): CON, DC 14. */
    save?: { ability: AbilityCode; dc: number };
    /** The conditions a failed save brings, and how long they last. */
    failedSaveConditions?: ReadonlyArray<ConditionId>;
    conditionsUntil?: "end-of-your-next-turn";
    /** The feature the conditions come from, so the fight can name their source. */
    conditionSourceId?: string;
    /**
     * G14 — an `attack-or-spell` rider is NOT weapon-bound (a celestial-revelation
     * Revelation's +PB): it rides ONE attack OR spell per turn, surfaced as a
     * self-side reminder on the form's action card. The presenter routes this to
     * the chip tooltip ("on an attack or a spell") so it never reads as a
     * weapon-only bonus. Absent → a weapon-bound rider (the default scope).
     */
    scope?: "attack-or-spell";
    /**
     * A per-hit "vs a specific marked/cursed creature" rider (Hunter's Mark /
     * Hex) — the presenter appends a "vs marked / cursed target" label to the chip
     * so the player applies it only on the right hit (never auto-summed). The
     * token picks the localized noun. Absent → an always-applies rider.
     */
    vsMarkedTarget?: MarkedTargetScope;
    /** Source feature/feat/invocation NAME ref — provenance (e.g. "Frenzy"). */
    source: LocText;
    /** The toggle the rider needs and that is off now (Brutal Strike without Reckless
     *  Attack): the chip says «needs <toggle>» and the hit never offers the die. */
    needsActiveName?: LocText;
    /**
     * `true` when the rider rides a `while-active` toggle that is currently up
     * (Divine Favor). The presenter appends a "· active"
     * suffix so the chip reads as conditional — mirrors the weapon-damage
     * breakdown note. Absent → an unconditional rider.
     */
    whileActive?: boolean;
    /**
     * The rider's plain-language explanation, COMPOSED from the grant's own
     * fields (dice, damage type, once-per-turn, resource cost) rather than
     * hand-authored per feature — so every current AND future rider explains
     * itself with zero per-feature prose. Locale-free; the presenter resolves it.
     */
    why?: BreakdownWhy;
  }>;
  /**
   * Damage-die roll manipulations on this weapon's own dice (Great Weapon
   * Fighting floor, Savage Attacker reroll). Locale-FREE; each carries its
   * `source` NAME ref ({@link LocText}) the presenter resolves.
   */
  dieModifiers?: Array<{
    mode: "floor" | "reroll-keep-higher";
    floorBelow?: number;
    floorTo?: number;
    oncePerTurn?: boolean;
    /** Source feature/feat NAME ref — provenance (e.g. "Savage Attacker"). */
    source: LocText;
  }>;
  /**
   * On-hit self-heal paid by expending a Hit Point Die (Lifedrinker). Locale-FREE;
   * carries the `source` NAME ref ({@link LocText}) the presenter resolves on top
   * of {@link ActionSummary.onHitHeal}.
   */
  onHitHeal?: NonNullable<ActionSummary["onHitHeal"]> & { source: LocText };
  /** Locale-free damage composition — `localizeAction` localizes each part's
   *  label and folds it onto `weaponFacts.breakdown` (the unified facts VM). */
  damageBreakdown?: ReadonlyArray<RawBreakdownPart>;
  /** The lines of {@link ActionSummary.saveDC} (8, PB, the ability, a grant
   *  bonus), set wherever `saveDC` is set and from the same builders. Absent when
   *  a manual or source override pins the DC. Read it through {@link actionSaveDc}. */
  saveDcParts?: ReadonlyArray<RawBreakdownPart>;
  /** Locale-free to-hit composition (#94) — `localizeAction` localizes each
   *  part's label and folds it onto `weaponFacts.attackBreakdown`. The to-hit
   *  total derives from `breakdownTotal(parts)` so they can't drift. */
  attackBreakdown?: ReadonlyArray<RawBreakdownPart>;
  /** Spell/feature range as a {@link LocText} ref (Touch / Self / 120 feet). */
  range?: LocText;
  /** Weapon range as structured feet (mutually exclusive with `range`). */
  weaponRange?: WeaponRangeSpec;
  /** Duration as a {@link LocText} ref. */
  duration?: LocText;
  /**
   * The one-line effect text as a {@link LocText} ref — for SRD sources this is
   * the catalogue ref {@link srdEffectText} chose (the authored `summary` when
   * present, else the full `description`); for engine literals/custom content it
   * is the text itself. The presenter NEVER slices it: a resolved line longer
   * than `EFFECT_LINE_BUDGET` is omitted from the collapsed card (the full
   * description stays one tap away in the accordion) — mid-sentence "…" is a
   * deleted mechanism (owner mandate 2026-06-12). The subtitle-budget guard
   * makes an over-budget SRD line unrepresentable at CI time.
   */
  effect?: LocText;
  /**
   * Pact-weapon Prone-rider NAME refs (Eldritch Smite). The engine can't compose
   * the bilingual "<rider>: spend a Pact Magic slot; target Prone …" note (no
   * locale), so it surfaces the rider name refs and the view composes the note
   * into `effect` at the presenter edge (`localizeSummary`). Omitted when none.
   */
  pactProneRiders?: ReadonlyArray<LocText>;
  /** Reaction trigger as a {@link LocText} ref (engine-parsed phrase / custom). */
  trigger?: LocText;
  /** Every reaction trigger when there are several (any of them): the presenter
   *  joins them with "or". */
  triggers?: ReadonlyArray<LocText>;
  /** RAW (untranslated) weapon-property tokens, AS PRINTED on the weapon
   *  (incl. "Thrown (Range 20/60)" / "Ammunition (…)") — the presenter turns
   *  them into the unified facts block's chips (`buildWeaponFacts`). */
  properties?: string[];
  /** The weapon's category id ("simple" / "martial"), when known. */
  weaponCategory?: string;
  /**
   * The weapon's OWN mastery token ("Vex") — present ONLY when the character
   * actually owns it: a `classes[].weaponMasteries` pick covering this weapon,
   * or a free mastery (Soulknife Psychic Blades). The unowned case is simply
   * never emitted, so no surface can show an unowned mastery chip (owner
   * mandate 2026-06-12). Feature-granted EXTRAS ride {@link extraMasteries}.
   */
  weaponMastery?: string;
  /**
   * RA-17 — the Heavy-property attack-roll Disadvantage is ACTIVE for this weapon
   * (Heavy + the relevant EFFECTIVE score < 13: STR for Melee, DEX for Ranged).
   * The presenter folds it onto `weaponFacts`; omitted when not applicable.
   */
  heavyDisadvantage?: boolean;
  /**
   * STRUCTURED heal amount for a feature/trait action chip, EVALUATED against
   * the owning character (Second Wind on a Fighter 5: `{ dice: "1d10",
   * bonus: 5, term: { kind: "class-level", classId: "fighter" } }`). The
   * authored {@link ActionHeal} term names a quantity the engine KNOWS (the
   * class entry's level, an ability mod), so `resolveActionHeal` resolves it to
   * a NUMBER at emission — a derived value the user must compute is a defect
   * (owner doctrine 2026-06-12). The presenter renders the compact chip
   * ("1d10+5") and composes the provenance into the breakdown tip from `term`.
   * Mutually exclusive with the word-free string `healing` (spells/potions set
   * that directly — pure dice+flat). Omitted for non-heal rows.
   */
  heal?: ResolvedActionHeal;
}

/**
 * A resolved combat action as the ENGINE emits it — locale-FREE. `name` and
 * `description` are `LocText` REFS (the display `nameEn` is `localizeText(name,
 * "en")`), and the summary is a {@link RawActionSummary}. The view's
 * `localizeAction` resolves it to the display {@link ResolvedAction} at the
 * presenter edge — and carries this raw `name` ref through unchanged as the
 * display action's `nameLoc` (the stable, re-localizable reference the combat LOG
 * stores). So the raw shape needs no separate `nameLoc`: its `name` IS that ref.
 * Every other field is identical between the two shapes.
 */
export interface RawResolvedAction extends Omit<
  ResolvedAction,
  "name" | "nameEn" | "nameLoc" | "description" | "summary"
> {
  /**
   * Localizable display name (a {@link LocText} ref — localized in the view).
   * The view derives both the display name and `nameEn` (the search FACT) from
   * this ref via `localizeText(name, locale)` / `localizeText(name, "en")`.
   */
  name: LocText;
  /** Localizable full description (a {@link LocText} ref). */
  description?: LocText;
  /** Locale-free structured summary. */
  summary: RawActionSummary;
}

/**
 * Sum the `weapon-reach-bonus` riders that apply to a melee attack (Barbarian
 * World Tree Battering Roots: +10 ft on Heavy/Versatile weapons; Monk Elemental
 * Attunement: +10 ft on every melee attack, including the Unarmed Strike, while
 * the toggle is lit). `isHeavyOrVersatile` gates the `"heavy-or-versatile"`
 * riders; `"all-melee"` always applies. The single source of truth shared by the
 * carried-weapon row and the Unarmed Strike rows (golden rule 6) — `extraMasteries`
 * are pooled for the weapon row that needs them.
 */
export function resolveMeleeReachBonus(
  reachBonuses: AggregatedGrants["weaponReachBonuses"],
  isHeavyOrVersatile: boolean
): { reachBonusFt: number; masteries: string[] } {
  let reachBonusFt = 0;
  const masteries: string[] = [];
  for (const r of reachBonuses) {
    if (r.appliesTo === "heavy-or-versatile" && !isHeavyOrVersatile) continue;
    reachBonusFt += r.bonusFt;
    for (const m of r.extraMasteries) {
      if (!masteries.includes(m)) masteries.push(m);
    }
  }
  return { reachBonusFt, masteries };
}

/**
 * RA-14 — the character's total stock of one SRD gear item, summed over every
 * matching inventory row. Returns null when NO row exists (untracked — distinct
 * from a tracked-but-empty 0, which keeps the count + advisory visible).
 */
export function equipmentQuantityOf(
  equipment: CharacterDoc["character"]["equipment"],
  srdId: string
): number | null {
  let found = false;
  let total = 0;
  for (const ref of equipment) {
    if ("custom" in ref || ref.srdId !== srdId) continue;
    found = true;
    total += ref.quantity ?? 1;
  }
  return found ? total : null;
}

// ============================================================
// Universal Base Combat Actions
// ============================================================

/**
 * Actions every character can take regardless of class or equipment.
 * Injected at the end of resolveActions() so they always appear in the
 * combat panel. defaultPinned = false — players pin the ones they want.
 * Their words (name, effect line, trigger) live in the `rule` catalogue under
 * `baseActionKey` (`base-action-states.ts`).
 */
// Exported for the subtitle-budget guard: every base-action effect/trigger is a
// collapsed-card line and must fit `EFFECT_LINE_BUDGET` in both locales.
export const BASE_ACTIONS: ReadonlyArray<{
  id: string;
  type: ActionType;
  /** The card carries a reaction trigger line (the catalogue's `trigger`). */
  hasTrigger?: true;
  /** The action a second use this turn takes (see `ResolvedAction.repeatUseCosts`). */
  repeatUseCosts?: string;
  /** See `ResolvedAction.ridesOnActionOrMove`. */
  ridesOnActionOrMove?: true;
  /** The condition the action is offered under; absent = always on the board. */
  whileCondition?: string;
}> = [
  {
    id: "base-dash",
    type: "action",
  },
  {
    id: "base-dodge",
    type: "action",
  },
  {
    id: "base-disengage",
    type: "action",
  },
  {
    id: "base-help",
    type: "action",
  },
  {
    // RA-12 — the 2024 Hide action: a DC 15 Dexterity (Stealth) check; on a
    // success you have the Invisible condition (the concrete roll-entry +
    // condition apply are stamped per-character in the resolver via
    // `skillCheck`), not a bare freeform "Stealth check".
    id: "base-hide",
    type: "action",
  },
  {
    // RA-20 — 2024 Influence action: a Charisma or Wisdom check (Deception/
    // Intimidation/Performance/Persuasion, or Animal Handling) to sway a
    // creature's attitude. The DM sets the ability + DC (override-first).
    id: "base-influence",
    type: "action",
  },
  {
    // RA-20 — 2024 Magic action: cast a spell, or use a magic item or a special
    // ability that requires the Magic action.
    id: "base-magic",
    type: "action",
  },
  {
    id: "base-ready",
    type: "action",
  },
  {
    // RA-20 — 2024 Search is a Wisdom action (Insight/Medicine/Perception/
    // Survival); Investigation is an Intelligence skill of the Study action, so
    // it moved to `base-study`. Which skill applies is the DM's call — no
    // structured DC (override-first, no dice).
    id: "base-search",
    type: "action",
  },
  {
    // RA-20 — 2024 Study action: an Intelligence check (Arcana/History/
    // Investigation/Nature/Religion) to recall or work out lore.
    id: "base-study",
    type: "action",
  },
  {
    // RA-20 — 2024 Utilize action: use a nonmagical object that needs an action
    // (pull a lever, pour a flask).
    id: "base-utilize",
    type: "action",
  },
  {
    // 2024 "Interacting with Things": one object interaction (draw or stow a
    // weapon, open a door) is free during your move or action, once per turn; a
    // second one in the same turn takes the Utilize action.
    id: "base-object-interaction",
    type: "free",
    repeatUseCosts: "base-utilize",
    ridesOnActionOrMove: true,
  },
  {
    // RA-04 — 2024 Unarmed Strike option: the target makes a Strength or
    // Dexterity save vs 8 + STR + PB (the concrete DC is stamped per-character in
    // the resolver via `unarmedStrikeSaveDc`), NOT the 2014 STR contest.
    id: "base-grapple",
    type: "action",
  },
  {
    // RA-04 — 2024 Unarmed Strike option (save vs 8 + STR + PB), not a contest.
    id: "base-shove",
    type: "action",
  },
  {
    // 2024 "Unarmed Strike": a Grappled creature can use its action to make an
    // Athletics or Acrobatics check against the escape DC (`play/escape-grapple`).
    id: "base-escape-grapple",
    type: "action",
    whileCondition: "grappled",
  },
  {
    id: "base-opportunity-attack",
    type: "reaction",
    hasTrigger: true,
  },
] as const;

/** The Unarmed Strike's name, shared with the glossary's term. */
const UNARMED_STRIKE_NAME: LocText = uiText("glossary.name.unarmedStrike");

// ============================================================
// Resolution Functions
// ============================================================

/**
 * Resolve a tracker total formula to a concrete number.
 *
 * Formulas: "PB", "CHA", "INT", "WIS", "STR", "DEX", "CON",
 *           "level", "level*5", "PB*2", "INT*2",
 *           "floor(EXPR/N)", "ceil(EXPR/N)", "A-B", "A/N" (CQ5 — supports half-level patterns
 *             like Wizard Arcane Recovery "ceil(level/2)"),
 *           or a numeric string.
 *
 * Unknown formulas fall back to 1 but emit a dev-time console warning so data
 * typos aren't silently masked.
 */
/**
 * Per-character evaluation context for `resolveTrackerExpr`. Built ONCE in the
 * public `resolveTrackerTotal` entry point so the 6-key abilityMap is allocated
 * a single time per call tree rather than once per recursion level / per term.
 */
interface TrackerExprCtx {
  level: number;
  pb: number;
  abilityMap: Record<string, number>;
}

/**
 * Resolve a free-cast `chargesFormula` to a concrete per-rest charge count. The
 * formula is the SAME tracker-expression vocabulary `resolveTrackerTotal`
 * understands (`"PB"`, an ability code like `"WIS"`/`"INT"`, `"level"`, and the
 * arithmetic forms) — so a Star-Map / Misty-Wanderer / Mapping-Magic free cast
 * scaled by an ability modifier resolves through the one shared resolver rather
 * than a per-site literal match (single source of truth — golden rule 6). A
 * blank/absent formula falls back to the grant's fixed `chargesPerRest`. When
 * `capacityByLevel` has an eligible step, its formula/fixed capacity replaces
 * that base pair; the highest eligible `minLevel` wins.
 */
export function resolveChargesFormula(
  formula: string | undefined,
  chargesPerRest: number,
  character: CharacterDoc,
  capacityByLevel: ReadonlyArray<FreeCastCapacityStep> = []
): number {
  const level = totalLevel(character.character);
  const step = capacityByLevel
    .filter((candidate) => candidate.minLevel <= level)
    .reduce<
      FreeCastCapacityStep | undefined
    >((best, candidate) => (!best || candidate.minLevel > best.minLevel ? candidate : best), undefined);
  const resolvedFormula = step ? step.chargesFormula : formula;
  const resolvedFixed = step ? step.chargesPerRest : chargesPerRest;
  if (!resolvedFormula) return resolvedFixed;
  // LATENT (B2 lesson): this passes NO `scalingLevel`, so a `"level"` term resolves
  // on the TOTAL character level. That is correct for every shipped `chargesFormula`
  // (race/feat/subclass free casts, which scale on character level by RAW). If a
  // MULTICLASS magic-item charge formula ever references CLASS level, it must resolve
  // on the OWNING-class level instead — thread `featureScalingLevel(...)` as the
  // 3rd arg here, exactly as `resolveTrackerTotal` already does for class trackers.
  // No shipped item triggers this today.
  return resolveTrackerTotal(resolvedFormula, character);
}

/**
 * @param scalingLevel the level a tracker's `total` formula's `"level"` term
 *   scales on — the feature's OWNING-class level for a class feature
 *   (multiclass-correct, via {@link featureScalingLevel}), the TOTAL character
 *   level (the default) for a feat / race trait / custom tracker, which scale on
 *   character level by RAW. Note `pb` stays on the TOTAL character level: a
 *   character's proficiency bonus is set by total level even in a multiclass.
 */
export function resolveTrackerTotal(
  formula: string,
  character: CharacterDoc,
  scalingLevel?: number
): number {
  return resolveTrackerExpr(formula, trackerExprCtx(character, scalingLevel));
}

/** The level, Proficiency Bonus and modifiers a tracker formula reads. */
function trackerExprCtx(character: CharacterDoc, scalingLevel?: number): TrackerExprCtx {
  const { character: charData } = character;
  const characterLevel = totalLevel(charData);
  const level = scalingLevel ?? characterLevel;
  const pb = effectiveProficiencyBonus(characterLevel, charData.proficiencyBonusOverride);
  // D2 — tracker totals (a maneuver/feature save DC, a uses formula) read the
  // EFFECTIVE scores so a set-score item (Gauntlets / Headband / Amulet / Belt)
  // reaches everything that ability drives. Behaviour-preserving with no such item.
  const scores = combatAbilityScores(character);
  const abilityMap: Record<string, number> = {
    STR: abilityModifier(scores.STR),
    DEX: abilityModifier(scores.DEX),
    CON: abilityModifier(scores.CON),
    INT: abilityModifier(scores.INT),
    WIS: abilityModifier(scores.WIS),
    CHA: abilityModifier(scores.CHA),
  };
  return { level, pb, abilityMap };
}

/**
 * The parts of a tracker total (how many uses a resource has), for the "where does
 * this number come from?" tip (re-foundation phase 2). It mirrors
 * `resolveTrackerExpr` term by term: an ability modifier (raised to the minimum of 1
 * with the reason on tap), the Proficiency Bonus, the level, a fixed count, a
 * multiplier or division explained on tap, and a sum's terms one by one with the
 * minimum of 1 the whole sum gets. `breakdownTotal(parts)` equals
 * `resolveTrackerTotal` with the same arguments; the guard pins it.
 */
export function trackerTotalBreakdown(
  formula: string,
  character: CharacterDoc,
  scalingLevel?: number
): RawBreakdownPart[] {
  return trackerExprParts(formula, trackerExprCtx(character, scalingLevel));
}

const MIN_ONE_WHY = { term: "breakdown.why.trackerMinimumOne" } as const;

/** A bare term's label and raw value ("level", "PB", an ability code, a number). */
function trackerTermPart(
  term: string,
  value: number,
  ctx: TrackerExprCtx
): RawBreakdownPart {
  if (term in ctx.abilityMap) return abilityPart(term as AbilityCode, value);
  if (term === "PB") return termPart("character.proficiencyBonus", value);
  if (term === "level") return termPart("common.level", value);
  return termPart("breakdown.tracker.fixed", value);
}

function trackerRawTerm(term: string, ctx: TrackerExprCtx): number {
  if (term === "level") return ctx.level;
  if (term === "PB") return ctx.pb;
  if (term in ctx.abilityMap) return ctx.abilityMap[term] ?? 0;
  return parseInt(term, 10) || 0;
}

function trackerExprParts(formula: string, ctx: TrackerExprCtx): RawBreakdownPart[] {
  const total = resolveTrackerExpr(formula, ctx);
  const num = parseInt(formula, 10);
  if (!isNaN(num) && formula === String(num))
    return [termPart("breakdown.tracker.fixed", num)];
  if (formula in ctx.abilityMap) {
    const mod = ctx.abilityMap[formula] ?? 0;
    return [
      mod < 1
        ? abilityPart(formula as AbilityCode, 1, undefined, MIN_ONE_WHY)
        : abilityPart(formula as AbilityCode, mod),
    ];
  }
  if (formula === "PB" || formula === "level") {
    return [trackerTermPart(formula, trackerRawTerm(formula, ctx), ctx)];
  }
  const maxMatch = formula.match(/^max\(([^,()]+),([^,()]+)\)$/);
  if (maxMatch) {
    const left = (maxMatch[1] ?? "0").trim();
    const right = (maxMatch[2] ?? "0").trim();
    const winner =
      resolveTrackerExpr(left, ctx) >= resolveTrackerExpr(right, ctx) ? left : right;
    return trackerExprParts(winner, ctx);
  }
  const roundMatch = formula.match(/^(floor|ceil)\((.+)\/(\d+)\)$/);
  if (roundMatch) {
    const inner = roundMatch[2] ?? "0";
    return [
      termPart(
        inner === "level" ? "common.level" : "breakdown.tracker.fixed",
        total,
        undefined,
        {
          term: `breakdown.why.trackerDivided.${roundMatch[1] === "ceil" ? "up" : "down"}`,
          params: {
            value: resolveTrackerExpr(inner, ctx),
            divisor: parseInt(roundMatch[3] ?? "1", 10) || 1,
          },
        }
      ),
    ];
  }
  const mulMatch = formula.match(/^(\w+)\*(\d+)$/);
  if (mulMatch) {
    const term = mulMatch[1] ?? "";
    const factor = parseInt(mulMatch[2] ?? "1", 10);
    const part = trackerTermPart(term, total, ctx);
    return [
      {
        ...part,
        why: {
          term: "breakdown.why.trackerTimes",
          params: { value: trackerRawTerm(term, ctx), factor },
        },
      },
    ];
  }
  const sumMatch = formula.match(/^(.+)([+-])(\w+)$/);
  if (sumMatch) {
    const left = trackerExprParts(sumMatch[1] ?? "0", ctx);
    const sign = sumMatch[2] === "-" ? -1 : 1;
    const term = sumMatch[3] ?? "";
    const parts = [...left, trackerTermPart(term, sign * trackerRawTerm(term, ctx), ctx)];
    const sum = breakdownTotal(parts);
    if (total > sum)
      parts.push(
        termPart("breakdown.tracker.minimum", total - sum, undefined, MIN_ONE_WHY)
      );
    return parts;
  }
  const divMatch = formula.match(/^(\w+)\/(\d+)$/);
  if (divMatch) {
    const term = divMatch[1] ?? "";
    return [
      {
        ...trackerTermPart(term, total, ctx),
        why: {
          term: "breakdown.why.trackerDivided.down",
          params: {
            value: trackerRawTerm(term, ctx),
            divisor: parseInt(divMatch[2] ?? "1", 10) || 1,
          },
        },
      },
    ];
  }
  return [termPart("breakdown.tracker.fixed", total)];
}

const compiledTrackerFormulas = new Map<string, CompiledTrackerFormula>();

/**
 * A tracker formula's value: the formula compiled once to the shared Scalar
 * language (`@/lib/tracker-formula`, which keeps the grammar's minimum-1 floors),
 * evaluated on this character's level, Proficiency Bonus and modifiers.
 */
function resolveTrackerExpr(formula: string, ctx: TrackerExprCtx): number {
  let compiled = compiledTrackerFormulas.get(formula);
  if (!compiled) {
    compiled = compileTrackerFormula(formula);
    compiledTrackerFormulas.set(formula, compiled);
    // CQ5: dev-warn on fallback so data typos aren't silently masked.
    if (compiled.unknown.length > 0 && import.meta.env.MODE !== "production") {
      console.warn(
        `[smart-tracker] Unknown tracker formula "${formula}" — falling back to 1`
      );
    }
  }
  const bindings: Record<string, number> = {
    [SCALAR_BINDINGS.featureLevel]: ctx.level,
    [SCALAR_BINDINGS.proficiencyBonus]: ctx.pb,
  };
  for (const [ability, mod] of Object.entries(ctx.abilityMap)) {
    bindings[SCALAR_BINDINGS.abilityModifier(ability as AbilityCode)] = mod;
  }
  return evaluateIntegerExpression(compiled.expression, bindings) ?? 1;
}

/**
 * Resolve a Temporary-HP grant formula (`temp-hp` Grant kind) to a concrete
 * number. Pure — deterministic, NO dice, NO RNG.
 *
 * Distinct from `resolveTrackerTotal` because Temporary-HP grants always carry
 * a single "minimum of 1" floor on the WHOLE total (2024 RAW), not a per-term
 * floor. e.g. Warlock Fiend "Dark One's Blessing" = CHA modifier + Warlock
 * level (minimum 1): for a level-3 Warlock with CHA 8 (mod −1) RAW gives
 * max(1, −1 + 3) = 2, whereas a per-term-floored tracker formula would
 * wrongly give max(1, −1) + 3 = 4. So intermediate ability modifiers stay
 * signed and the floor applies once at the end.
 *
 * Supported grammar (a small superset of the common temp-HP patterns):
 *   ability mod ("CHA", "WIS", …), "PB", "level", a numeric literal,
 *   "A+B", "A-B", "N*TERM" / "TERM*N" (e.g. "2*WIS", "3*level"),
 *   and parenthesis-free chains thereof. Unknown tokens resolve to 0 (the
 *   final max(1, …) keeps the result a legal temp-HP value).
 */
export function resolveTempHp(formula: string, character: CharacterDoc): number {
  const { character: charData } = character;
  const level = totalLevel(charData);
  const pb = effectiveProficiencyBonus(level, charData.proficiencyBonusOverride);
  // D2 — temp-HP formulas (e.g. a CON-based grant) read the EFFECTIVE scores so an
  // Amulet of Health's set CON reaches them. Behaviour-preserving with no such item.
  const scores = combatAbilityScores(character);
  const abilityMap: Record<string, number> = {
    STR: abilityModifier(scores.STR),
    DEX: abilityModifier(scores.DEX),
    CON: abilityModifier(scores.CON),
    INT: abilityModifier(scores.INT),
    WIS: abilityModifier(scores.WIS),
    CHA: abilityModifier(scores.CHA),
  };

  /** A bare token, or "N*TERM" / "TERM*N" — signed, no floor. */
  function readTerm(raw: string): number {
    const s = raw.trim();
    if (s === "") return 0;
    const mul = s.match(/^(\w+)\*(\w+)$/);
    if (mul) return readToken(mul[1] ?? "") * readToken(mul[2] ?? "");
    return readToken(s);
  }
  function readToken(s: string): number {
    if (s === "level") return level;
    if (s === "PB") return pb;
    if (s in abilityMap) return abilityMap[s] ?? 0;
    const n = parseInt(s, 10);
    return isNaN(n) ? 0 : n;
  }

  // max(A,B) — substitute the higher of two terms in place (Inspiring Leader:
  // "your character level plus the modifier of the ability you increased with
  // this feat", a Wis-or-Cha pick → "max(WIS,CHA)+level"; the higher modifier
  // is the auto-default, override-first covers an off-stat pick). Signed, no
  // per-term floor — the single RAW floor still applies once at the end.
  const resolved = formula.replace(
    /max\(([^,()]+),([^,()]+)\)/g,
    (_, a: string, b: string) => String(Math.max(readTerm(a), readTerm(b)))
  );

  // Split on + / − at the top level (no parentheses in temp-HP formulas), then
  // sum the signed terms. e.g. "CHA+level" → CHA mod + level; "2*WIS" → one term.
  let total = 0;
  for (const m of resolved.matchAll(/([+-]?)\s*([^+-]+)/g)) {
    const sign = m[1] === "-" ? -1 : 1;
    total += sign * readTerm(m[2] ?? "");
  }
  return Math.max(1, total);
}

/**
 * Apply level-gated `levels[]` overrides to a TrackerSpec.
 * Returns a new spec with the highest applicable override merged in.
 */
function resolveTrackerSpec(spec: TrackerSpec, level: number): TrackerSpec {
  if (!spec.levels || spec.levels.length === 0) return spec;

  // Collect all overrides whose `from` ≤ current level, sorted ascending
  const applicable = spec.levels
    .filter((o) => level >= o.from)
    .sort((a, b) => a.from - b.from);

  if (applicable.length === 0) return spec;

  // Merge all applicable overrides into base spec (later overrides win)
  let result: TrackerSpec = { ...spec };
  for (const override of applicable) {
    result = {
      ...result,
      ...(override.total !== undefined && { total: override.total }),
      ...(override.recovery !== undefined && { recovery: override.recovery }),
      ...(override.die !== undefined && { die: override.die }),
      ...(override.shortRestRecovery !== undefined && {
        shortRestRecovery: override.shortRestRecovery,
      }),
      ...(override.refreshOnActivationOf !== undefined && {
        refreshOnActivationOf: override.refreshOnActivationOf,
      }),
    };
  }
  return result;
}

/**
 * Normalize an `altRecoveryCost` to `undefined` when it is the "no cost"
 * sentinel: a pool-funded `{ amount: 0 }` CLEARS the alternate recovery (the
 * documented override-clear sentinel). A slot-funded cost has no amount and
 * always applies. Returns the cost unchanged otherwise.
 */
function nonZeroAltRecovery(cost: AltRecoveryCost): AltRecoveryCost | undefined {
  if (isPoolAltRecovery(cost)) return cost.amount > 0 ? cost : undefined;
  return cost;
}

/**
 * Merge per-character `trackerOverrides` onto an already level-resolved spec.
 * Every defined override field (total / recovery / die / recordedRolls / isPool /
 * unit / shortRestRecovery) wins over the base. Applied ON TOP of the level-resolved
 * base — do NOT re-run `resolveTrackerSpec` after this, or the feature's
 * `levels[]` would clobber a user's die/total override on a scaling tracker.
 */
function applyTrackerOverrides(
  spec: TrackerSpec,
  overrides?: Partial<TrackerData>
): TrackerSpec {
  if (!overrides) return spec;
  return {
    ...spec,
    ...(overrides.total !== undefined && { total: overrides.total }),
    ...(overrides.recovery !== undefined && { recovery: overrides.recovery }),
    ...(overrides.die !== undefined && { die: overrides.die }),
    ...(overrides.recordedRolls !== undefined && {
      recordedRolls: overrides.recordedRolls,
    }),
    ...(overrides.isPool !== undefined && { isPool: overrides.isPool }),
    ...(overrides.unit !== undefined && { unit: overrides.unit }),
    ...(overrides.shortRestRecovery !== undefined && {
      shortRestRecovery: overrides.shortRestRecovery,
    }),
    ...(overrides.refreshOnActivationOf !== undefined && {
      refreshOnActivationOf: overrides.refreshOnActivationOf || undefined,
    }),
    // Override-first for the alternate-recovery cost: a defined override wins.
    // For a pool-funded override, `{ amount: 0 }` is the documented sentinel that
    // CLEARS the inherited cost (an exhausted use can no longer be spent-
    // restored), so it maps to `undefined`. A slot-funded override always applies.
    ...(overrides.altRecoveryCost !== undefined && {
      altRecoveryCost: nonZeroAltRecovery(overrides.altRecoveryCost),
    }),
  };
}

/**
 * A {@link LocText} `srd` ref for one field of an SRD feature source (R6+R3 SLICE
 * 7c) — the catalogue key the codemod wrote for this class-feature / feat / race
 * trait. The engine emits these on the resolved trackers/actions; the view
 * resolves them. No display-string read (golden rule 7).
 */
function featLoc(
  src: SrdClassFeatureData | SrdFeatData | RaceFeatureEntry,
  field: string
): LocText {
  const ref = srdRefForFeatureSource(src);
  return srdText(ref.kind, ref.key, field);
}

/** A {@link LocText} `srd` ref for one field of a race trait. */
function raceTraitLoc(raceId: string, trait: SrdRaceTrait, field: string): LocText {
  return srdText("race", rawRaceTraitCatKey(raceId, trait), field);
}

/**
 * The collapsed-card EFFECT ref for one SRD catalogue entry: the authored
 * one-line `summary` when the catalogue carries one (a FACT gate via
 * {@link srdEn} — the field either exists in both locales or in neither, the
 * parity guard pins that), else the full `description`. ONE chooser shared by
 * every action emitter (feat / class-feature / race-trait / item) AND the
 * subtitle-budget guard test, so the line a card shows and the line the guard
 * measures are identical by construction (golden rule 6). The guard fails CI
 * when the chosen line exceeds the presenter's `EFFECT_LINE_BUDGET` in either
 * locale — i.e. any new SRD action whose description doesn't fit MUST ship an
 * authored summary; a sliced/ellipsized subtitle is unrepresentable.
 */
export function srdEffectText(kind: SrdKind, key: string): LocText {
  return srdText(kind, key, srdEn(kind, key, "summary") ? "summary" : "description");
}

/** The composite catalogue key of a race trait's nested action. */
function raceActionKey(raceId: string, trait: SrdRaceTrait, actionIndex: number): string {
  return srdKey(
    rawRaceTraitCatKey(raceId, trait),
    "mechanics",
    "actions",
    String(actionIndex)
  );
}

/**
 * R4 — the class-progression `classSpecific` row that applies to a class FEATURE on
 * this character: the feature's OWNING class (`SrdClassFeatureData.class`) resolved
 * at the character's level IN that class (`classEntryLevel`). So a Monk Unarmored
 * Movement rider reads the Monk class level, a Rogue feature the Rogue level — RAW
 * for a multiclass character, identical to the single class for a single-class one.
 * Returns `undefined` when the feature isn't a class feature or the class is absent.
 */
export function featureClassRow(
  featureId: string,
  character: CharacterDoc
): Record<string, string | number> | undefined {
  const feat = classFeatureIndex.get(featureId);
  if (!feat) return undefined;
  const classLevel = classEntryLevel(character.character, feat.class);
  if (classLevel <= 0) return undefined;
  const table = getClassTable(feat.class);
  const row = table?.levels.find((l) => l.level === classLevel)?.classSpecific;
  // Subclass override: Circle of the Moon's Circle Forms (L3+) raises the Wild
  // Shape max Challenge Rating from the base druid cap (1/4 → 1/2 → 1) to
  // floor(Druid level / 3). The base table is subclass-agnostic, so we patch
  // the one `wildShapeMaxCR` key here on a FRESH row (never mutate the static
  // table) when the owning druid entry is Circle of the Moon. Branches on the
  // stable subclassId (golden rule 7), resolved at the druid class level.
  return moonWildShapeMaxCROverride(feat.class, classLevel, character, row);
}

/**
 * Circle of the Moon raises the Wild Shape max CR to floor(Druid level / 3) from
 * level 3 (Circle Forms), superseding the base druid cap. Returns the row with
 * only `wildShapeMaxCR` patched when the owning class is druid, the entry's
 * subclass is Circle of the Moon, and the druid level is ≥ 3; otherwise the row
 * is returned unchanged. Pure — the static class table is never mutated.
 */
function moonWildShapeMaxCROverride(
  owningClassId: string,
  classLevel: number,
  character: CharacterDoc,
  row: Record<string, string | number> | undefined
): Record<string, string | number> | undefined {
  if (owningClassId !== "druid" || classLevel < 3 || !row) return row;
  const isMoon = getClasses(character.character).some(
    (e) => e.classId === "druid" && e.subclassId === "circle-of-the-moon"
  );
  if (!isMoon) return row;
  return { ...row, wildShapeMaxCR: String(Math.floor(classLevel / 3)) };
}

/**
 * The level a level-SCALING effect borne by a source feature should resolve at:
 * a CLASS feature scales by the character's level IN its OWNING class
 * (`classEntryLevel`) — Ranger Colossus Slayer's `diceByLevel` upgrade fires at
 * Ranger level 11, not the total character level (multiclass-correct). A
 * non-class source (feat/race/item — not in `classFeatureIndex`, or a class the
 * character doesn't have) has no per-class progression, so it falls back to the
 * TOTAL character level.
 */
function featureScalingLevel(
  sourceId: string | undefined,
  character: CharacterDoc
): number {
  const feat = sourceId ? classFeatureIndex.get(sourceId) : undefined;
  if (!feat) return totalLevel(character.character);
  const classLevel = classEntryLevel(character.character, feat.class);
  return classLevel > 0 ? classLevel : totalLevel(character.character);
}

/**
 * The CLASS a source feature belongs to and the character's level in it — the
 * provenance a die-upgrade explanation needs to say "1d6 at Monk level 3"
 * (multiclass-correct: a College of Dance upgrade reads the BARD level). `null`
 * for a non-class source (feat / race trait / item) or a class the character
 * doesn't have — such a source simply carries no class-level phrasing.
 */
function featureSourceClass(
  sourceId: string | undefined,
  character: CharacterDoc
): { classId: string; level: number } | null {
  const feat = sourceId ? classFeatureIndex.get(sourceId) : undefined;
  if (!feat) return null;
  const level = classEntryLevel(character.character, feat.class);
  return level > 0 ? { classId: feat.class, level } : null;
}

/**
 * The WHY for a die a feature REPLACED (Monk Martial Arts turning a Dagger's
 * printed 1d4 into 1d6; College of Dance's Dazzling Footwork). Composed from the
 * winner the SEAM reported ({@link effectiveWeaponDie}) — never re-derived, never
 * regexed out of prose (golden rule 2).
 *
 * A CLASS feature can say "at {class} level N"; a feat / race trait / item can't,
 * so it falls back to the class-free sentence rather than returning nothing — the
 * tip must never show a bare `1d4 → 1d6` arrow with no explanation behind it.
 * `undefined` only when nothing was replaced at all.
 */
export function weaponDieWhy(
  resolved: ResolvedWeaponDie,
  character: CharacterDoc,
  /** The class-level prose key — the weapon wording by default; an Unarmed
   *  Strike replaces a flat 1 rather than a printed die, so it passes its own. */
  term = "breakdown.why.dieUpgrade"
): BreakdownWhy | undefined {
  if (!resolved.replaced) return undefined;
  const rule = { loc: featureNameLoc(resolved.sourceId) };
  const owner = featureSourceClass(resolved.sourceId, character);
  if (!owner) {
    return {
      term: "breakdown.why.dieUpgradeFeature",
      params: { die: resolved.die, printed: resolved.replaced },
      rule,
    };
  }
  return {
    term,
    params: {
      die: resolved.die,
      printed: resolved.replaced,
      level: owner.level,
      cls: { loc: srdText("class", owner.classId, "name") },
    },
    rule,
  };
}

/**
 * The plain-language WHY for one on-hit damage rider, COMPOSED from the grant's
 * own declarative fields — never hand-authored per feature. Four sentence shapes
 * cover every rider the taxonomy can express: with/without a once-per-turn
 * limiter x with/without a spent resource. The dice string already carries any
 * folded ability modifier ("1d6+3"), and the damage-type WORD + the tracker NAME
 * ride as `LocText` params, so a NEW rider added tomorrow is self-explaining the
 * moment it declares its grant (golden rule 2).
 */
/**
 * The bound magic weapon's own extra-damage entries for its row. A rider inside a
 * `while-active` counts only while a copy of that item in the bag has the state lit
 * (per copy, or an un-numbered legacy copy).
 */
function itemBoundRiderEntries(
  itemId: string,
  weaponDamageType: DamageType,
  charData: CharacterDoc["character"],
  session: CharacterDoc["session"]
): NonNullable<RawActionSummary["extraDamage"]> {
  const lit = new Set(session.activeFeatures ?? []);
  const copies = charData.equipment.filter(
    (ref): ref is SrdEquipmentRef => !("custom" in ref) && ref.srdId === itemId
  );
  const isLit = (authoredKey: string) =>
    copies.some((ref) =>
      lit.has(
        isValidItemInstanceId(ref.instanceId)
          ? resolveGrantActiveKey(
              {
                id: `magic-item:${ref.instanceId}`,
                item: { itemId, instanceId: ref.instanceId },
              },
              authoredKey
            )
          : authoredKey
      )
    );
  return boundRiderEntries(getMagicItem(itemId)?.grants, isLit, weaponDamageType, {
    sourceId: itemId,
    source: srdText("magic-item", itemId, "name"),
  });
}

/**
 * A structured homebrew weapon's OWN extra damage (`item-bound-damage-rider` in its
 * mechanics): this row only. A rider inside a `while-active` counts while the
 * weapon's own state is lit (keyed by its copy, like a catalogue item's).
 */
function homebrewWeaponRiderEntries(
  weapon: CustomWeapon,
  weaponDamageType: DamageType,
  session: CharacterDoc["session"]
): NonNullable<RawActionSummary["extraDamage"]> {
  const item = homebrewItemData(weapon);
  if (!item) return [];
  const lit = new Set(session.activeFeatures ?? []);
  const source = {
    id: `magic-item:${weapon.instanceId}`,
    item: { itemId: item.id, instanceId: weapon.instanceId },
  };
  return boundRiderEntries(
    item.grants,
    (authoredKey) => lit.has(resolveGrantActiveKey(source, authoredKey)),
    weaponDamageType,
    { source: customText(weapon.name) }
  );
}

/** One magic weapon's bound riders as its row's extra-damage entries. */
function boundRiderEntries(
  grants: SrdMagicItemData["grants"],
  isLit: (authoredKey: string) => boolean,
  weaponDamageType: DamageType,
  owner: { sourceId?: string; source: LocText }
): NonNullable<RawActionSummary["extraDamage"]> {
  const { sourceId } = owner;
  return resolveItemBoundDamageRiders(grants, isLit).map((r) => {
    const damageType =
      r.damageType === "same-as-weapon" ? weaponDamageType : r.damageType;
    // A plain number ("14") is a fixed amount: nothing to roll.
    const fixedAmount = /^\d+$/.test(r.dice) ? Number(r.dice) : undefined;
    return {
      dice: r.dice,
      ...(fixedAmount !== undefined ? { fixedAmount } : {}),
      damageType,
      oncePerTurn: false,
      why: riderWhy({
        dice: r.dice,
        damageType,
        oncePerTurn: false,
        ...(sourceId ? { sourceId } : {}),
        ...(r.onRoll20 ? { onRoll20: true as const } : {}),
      }),
      ...(r.targetCreatureTypes ? { targetCreatureTypes: r.targetCreatureTypes } : {}),
      ...(r.excludeCreatureTypes ? { excludeCreatureTypes: r.excludeCreatureTypes } : {}),
      ...(r.onRoll20 ? { onRoll20: true as const } : {}),
      source: owner.source,
    };
  });
}

function riderWhy(rider: {
  dice: string;
  damageType: string;
  damageTypeChoices?: ReadonlyArray<DamageType>;
  oncePerTurn: boolean;
  /** The tracker each use spends — its id IS the owning feature's ("monk-focus"). */
  trackerId?: string;
  sourceId?: string;
  onRoll20?: true;
}): BreakdownWhy {
  const term = rider.onRoll20
    ? "breakdown.why.riderOnRoll20"
    : rider.oncePerTurn
      ? rider.trackerId
        ? "breakdown.why.riderOnceCost"
        : "breakdown.why.riderOnce"
      : rider.trackerId
        ? "breakdown.why.riderCost"
        : "breakdown.why.rider";
  return {
    term,
    params: {
      dice: rider.dice,
      type: {
        loc: uiText(
          rider.damageTypeChoices?.length
            ? "combat.chosenDamageType"
            : `srd.damage_${rider.damageType}`
        ),
      },
      ...(rider.trackerId ? { tracker: { loc: featureNameLoc(rider.trackerId) } } : {}),
    },
    ...(rider.sourceId ? { rule: { loc: featureNameLoc(rider.sourceId) } } : {}),
  };
}

/** The damage a plain 2024 Unarmed Strike deals before any feature die — the
 *  value a `unarmed-strike-die` upgrade REPLACES (shown as `1 → 1d6`). */
const BASE_UNARMED_DAMAGE = "1";

/**
 * The Unarmed Strike's damage breakdown — the Monk's MAIN attack finally gets
 * the same tip a carried weapon has, through the SAME builder (golden rule 6).
 * BOTH of its numbers come from a silent rule, and both are explained: the
 * feature die replaced the plain strike's flat 1, and its damage ability may be
 * one the base strike never uses.
 *
 * Returns `[]` for a plain 1 + STR strike (no upgrade): a flat total has no
 * composition to decompose, so no tip renders at all (rule 19).
 */
/** A damage formula with a flat bonus folded in: `"5"` + 2 → `"7"`, `"1d8+3"` + 2 →
 *  `"1d8+5"`, `"1d6"` + 2 → `"1d6+2"`. */
function withFlatDamage(formula: string, bonus: number): string {
  if (bonus === 0) return formula;
  if (/^-?\d+$/.test(formula)) return String(Number(formula) + bonus);
  const match = /^(.*?)([+-]\d+)$/.exec(formula);
  const base = match ? match[1] : formula;
  const flat = (match ? Number(match[2]) : 0) + bonus;
  return flat === 0
    ? (base ?? formula)
    : `${base ?? formula}${flat > 0 ? "+" : ""}${flat}`;
}

function buildUnarmedDamageBreakdown(
  profile: UnarmedStrikeProfile,
  name: LocText,
  scores: Record<AbilityCode, number>,
  character: CharacterDoc,
  featureBonuses: ReadonlyArray<ResolvedWeaponDamageBonus> = []
): RawBreakdownPart[] {
  const { die, damageAbility, dieSourceId } = profile;
  if (!die || !damageAbility || !dieSourceId) return [];
  const dieWhy = weaponDieWhy(
    { die, replaced: BASE_UNARMED_DAMAGE, sourceId: dieSourceId },
    character,
    "breakdown.why.unarmedDie"
  );
  // The base strike's damage uses STR; an upgrade that names a different damage
  // ability silently changed which modifier applies. This is NOT the attack
  // roll's best-of choice — `effectiveUnarmedStrike` takes the upgrade's
  // `damageAbility` UNCONDITIONALLY here — so the copy states the substitution
  // plainly and never promises "the higher modifier applies". Feature-agnostic:
  // Monk Martial Arts and a Dance Bard's Dazzling Footwork read alike.
  const abilityWhy: BreakdownWhy | undefined =
    damageAbility === "STR"
      ? undefined
      : {
          term: "breakdown.why.damageAbility",
          params: {
            chosen: { loc: uiText(`abilities.${damageAbility}`) },
            usual: { loc: uiText("abilities.STR") },
          },
          rule: { loc: featureNameLoc(dieSourceId) },
        };
  return buildWeaponDamageBreakdown({
    damageDie: die,
    replacedDie: BASE_UNARMED_DAMAGE,
    ...(dieWhy ? { dieWhy } : {}),
    weaponName: name,
    attackStat: damageAbility,
    abilityMod: abilityModifier(scores[damageAbility]),
    ...(abilityWhy ? { abilityWhy } : {}),
    ...(featureBonuses.length > 0 ? { featureBonuses } : {}),
  });
}

/**
 * The WHY for the ability a weapon attack/damage row resolved to, when the
 * choice was not the weapon's own default: the Finesse best-of, or a feature
 * swap (Monk Martial Arts' DEX-for-STR, Bladesong's INT). `undefined` for a
 * plain STR longsword — there is nothing non-obvious to explain (rule 19).
 */
export function attackStatWhy(
  resolved: ResolvedWeaponAttackStat
): BreakdownWhy | undefined {
  switch (resolved.reason) {
    case "default":
      return undefined;
    case "finesse":
      // The gold lead-in IS the property name — the sentence must not repeat it.
      return {
        term: "breakdown.why.finesse",
        rule: { loc: srdText("weapon-property", "finesse", "name") },
      };
    case "monk-swap":
      return {
        term: "breakdown.why.monkAbilitySwap",
        ...(resolved.sourceId
          ? { rule: { loc: featureNameLoc(resolved.sourceId) } }
          : {}),
      };
    case "swap":
      // A generic feature swap: name both abilities so the sentence stands on
      // its own for any current or future `weapon-attack-ability` grant.
      if (!resolved.sourceId || !resolved.displaced) return undefined;
      return {
        term: "breakdown.why.abilitySwap",
        params: {
          chosen: { loc: uiText(`abilities.${resolved.ability}`) },
          usual: { loc: uiText(`abilities.${resolved.displaced}`) },
        },
        rule: { loc: featureNameLoc(resolved.sourceId) },
      };
  }
}

/**
 * H10 / Phase D — Compute the rider chip (if any) for a given SRD feature
 * on this character. Reads the feature's **declarative** `mechanics.rider`
 * (formerly the hard-coded `FEATURE_RIDERS` map), looks up
 * `classSpecific[sourceKey]` on the character's class-table level row,
 * and formats it per the declared `format`.
 *
 * Exported so non-tracker passive features can surface their rider
 * (e.g. Monk Unarmored Movement, Monk Martial Arts die) on the Features
 * page without needing a fake tracker.
 */
export function resolveFeatureRider(
  featureId: string,
  character: CharacterDoc
): { label: LocText; value: string } | undefined {
  const srdFeature = getSrdFeatureSource(featureId);
  if (!srdFeature || !("mechanics" in srdFeature)) return undefined;
  // Riders live on SrdClassFeatureData.mechanics only; feats + race traits
  // don't carry one. We narrow with `"rider" in mechanics` so the type-checker
  // accepts the conditional read across the discriminated union.
  const mechanics = srdFeature.mechanics;
  const rider = mechanics && "rider" in mechanics ? mechanics.rider : undefined;
  if (!rider) return undefined;

  // R4 — resolve against the feature's OWNING class at the character's level IN it.
  return resolveRiderFromRow(
    rider,
    featureClassRow(featureId, character),
    riderLabel(featureId)
  );
}

/**
 * The full LIST of rider chips for a feature — the primary rider PLUS any
 * `rider.extra[]` entries, each resolved from the SAME owning-class row and
 * formatted by the SAME `resolveRiderFromRow` recipe. One feature can thus
 * surface several scaling values as sibling chips (Artificer Replicate Magic
 * Item: "Plans Known N" + "Magic Items N") without a parallel widget. Each
 * resolved chip is `{ label, value }` exactly like {@link resolveFeatureRider};
 * a chip resolving to 0/undefined (not yet unlocked) is dropped. Returns `[]`
 * when the feature has no rider.
 */
export function resolveFeatureRiders(
  featureId: string,
  character: CharacterDoc
): { label: LocText; value: string }[] {
  const srdFeature = getSrdFeatureSource(featureId);
  if (!srdFeature || !("mechanics" in srdFeature)) return [];
  const mechanics = srdFeature.mechanics;
  const rider = mechanics && "rider" in mechanics ? mechanics.rider : undefined;
  if (!rider) return [];

  const row = featureClassRow(featureId, character);
  const chips: { label: LocText; value: string }[] = [];
  // The primary chip reads `<featureId>.mechanics.rider.label`; each extra
  // chip its own id-derived `<featureId>.mechanics.rider.<sourceKey>.label`.
  const primary = resolveRiderFromRow(rider, row, riderLabel(featureId));
  if (primary) chips.push(primary);
  for (const e of rider.extra ?? []) {
    const chip = resolveRiderFromRow(e, row, riderLabel(featureId, e.sourceKey));
    if (chip) chips.push(chip);
  }
  return chips;
}

/**
 * The `LocText` for a rider chip's label. The primary rider's label lives at
 * `<featureId>.mechanics.rider.label`; an `extra` rider keys its label by its
 * stable `sourceKey` — `<featureId>.mechanics.rider.<sourceKey>.label` (rule 7:
 * a stable id-derived key, never a display string).
 */
function riderLabel(featureId: string, sourceKey?: string): LocText {
  const key = sourceKey
    ? srdKey(featureId, "mechanics", "rider", sourceKey)
    : srdKey(featureId, "mechanics", "rider");
  return srdText("class-feature", key, "label");
}

/** One `weapon-damage-bonus` entry resolved against a concrete weapon attack. */
export interface ResolvedWeaponDamageBonus {
  /** The concrete flat bonus (a `sourceKey` already resolved to its number). */
  amount: number;
  /** Source feature id (provenance). */
  sourceId: string;
  /** Source feature NAME ref — the breakdown's display label. */
  label: LocText;
  /** True when the bonus rides a `while-active` toggle (it is currently up —
   *  an inactive toggle's grants never reach the aggregate at all). */
  whileActive: boolean;
}

/**
 * Resolve the aggregated `weapon-damage-bonus` entries against ONE weapon
 * attack: keep the scope-matching entries and resolve each `sourceKey` to its
 * number on the source feature's OWNING class table at the character's level
 * IN that class — the SAME `classSpecific` row the feature's tracker `rider`
 * chip reads (Rage Damage 2/3/4), so the chip and the damage formula resolve
 * from ONE value (issue #27, golden rule 6). An unresolvable entry is skipped
 * (declare the least — never guess a number).
 */
export function resolveWeaponDamageBonuses(
  entries: AggregatedGrants["weaponDamageBonuses"],
  character: CharacterDoc,
  opts: { attackStat: AbilityCode; isRanged: boolean; isHeavy?: boolean }
): ResolvedWeaponDamageBonus[] {
  const out: ResolvedWeaponDamageBonus[] = [];
  for (const e of entries) {
    const applies =
      e.scope === "any" ||
      (e.scope === "ranged" && opts.isRanged) ||
      (e.scope === "melee" && !opts.isRanged) ||
      (e.scope === "strength" && opts.attackStat === "STR") ||
      (e.scope === "heavy" && (opts.isHeavy ?? false));
    if (!applies) continue;
    // `amount` is a flat number, the "PB" sentinel (→ the character's
    // Proficiency Bonus — GWM Heavy Weapon Mastery's +PB), or a `sourceKey`
    // resolved against the source feature's owning class table (Rage Damage).
    let amount: number | undefined;
    if (e.amount === "PB") {
      amount = effectiveProficiencyBonus(
        totalLevel(character.character),
        character.character.proficiencyBonusOverride
      );
    } else {
      amount = e.amount;
    }
    if (amount === undefined && e.sourceKey) {
      const raw = featureClassRow(e.sourceId, character)?.[e.sourceKey];
      if (typeof raw === "number") amount = raw;
    }
    if (amount === undefined || amount === 0) continue;
    out.push({
      amount,
      sourceId: e.sourceId,
      // The feature's ONE catalogue name ref (unknown id → the id literal).
      label: featureNameLoc(e.sourceId),
      whileActive: e.whileActiveKey !== undefined,
    });
  }
  return out;
}

/**
 * Compose a weapon row's damage-breakdown parts — the ONE place the per-source
 * composition of a weapon damage formula is assembled (combat attack rows AND
 * the inventory WeaponCard call this, so the tooltip always matches the
 * formula). Returns `[]` when a per-weapon `damageOverride` pins the figure —
 * a hand-pinned value has no engine composition to explain (override-first).
 */
export function buildWeaponDamageBreakdown(opts: {
  /** The (one-handed) damage die, e.g. "2d6". */
  damageDie: string;
  /** The PRINTED die a rule REPLACED (Monk Martial Arts) — renders `1d4 → 1d6`.
   *  Absent when the weapon rolls its own printed die. */
  replacedDie?: string;
  /** Why the die was replaced ({@link weaponDieWhy}) — makes the row tappable. */
  dieWhy?: BreakdownWhy;
  /** The weapon NAME ref — labels the die line. */
  weaponName: LocText;
  attackStat: AbilityCode;
  abilityMod: number;
  /** Why THIS ability won the roll ({@link attackStatWhy}) — Finesse best-of, a
   *  Monk swap. Absent for the weapon's plain default. */
  abilityWhy?: BreakdownWhy;
  /** The bound magic enchant's +N and its item NAME ref (0/absent = none). */
  enchantBonus?: number;
  enchantName?: LocText;
  /** Resolved scope-matching `weapon-damage-bonus` entries (Rage). */
  featureBonuses?: ReadonlyArray<ResolvedWeaponDamageBonus>;
  /** A pinned per-weapon damageOverride suppresses the whole breakdown. */
  hasOverride?: boolean;
}): RawBreakdownPart[] {
  if (opts.hasOverride) return [];
  // The die row is a `loc` part whose `dice` string the tip shows verbatim
  // (it is not summed into a scalar total — damage HAS no scalar total, it is a
  // formula). The ability mod + named bonuses are signed numeric parts.
  const parts: RawBreakdownPart[] = [
    {
      label: { loc: opts.weaponName },
      dice: opts.damageDie,
      ...(opts.replacedDie ? { fromDice: opts.replacedDie } : {}),
      ...(opts.dieWhy ? { why: opts.dieWhy } : {}),
    },
  ];
  if (opts.abilityMod !== 0) {
    parts.push(abilityPart(opts.attackStat, opts.abilityMod, undefined, opts.abilityWhy));
  }
  if (opts.enchantBonus && opts.enchantName) {
    parts.push(locPart(opts.enchantName, opts.enchantBonus));
  }
  for (const b of opts.featureBonuses ?? []) {
    parts.push(
      locPart(b.label, b.amount, b.whileActive ? { whileActive: true } : undefined)
    );
  }
  return parts;
}

/** One `weapon-attack-bonus` entry resolved against a concrete weapon attack —
 *  the to-hit counterpart of {@link ResolvedWeaponDamageBonus}. */
export interface ResolvedWeaponAttackBonus {
  /** The concrete to-hit bonus (Archery → +2; Sacred Weapon's +CHA mod already
   *  resolved to its number with the min floor applied). */
  amount: number;
  /** Source feature/feat id (provenance). */
  sourceId: string;
  /** Source feature NAME ref — the to-hit breakdown's display label. */
  label: LocText;
  /** True when the bonus rides a `while-active` toggle (it is currently up — an
   *  inactive toggle's grants never reach the aggregate at all). Mirrors
   *  {@link ResolvedWeaponDamageBonus.whileActive}. */
  whileActive: boolean;
}

/**
 * Resolve the aggregated `weapon-attack-bonus` entries against ONE weapon
 * attack: keep the scope-matching entries (the SAME scope predicate the attack
 * row already applies to compute `flatAtkBonus`) and attribute each to its
 * granting entity's ONE catalogue name (golden rule 6) — so the to-hit
 * breakdown labels Archery's +2 by the Archery feat's canonical name, never a
 * bespoke term. Mirrors {@link resolveWeaponDamageBonuses}; `flatAtkBonus`
 * remains `sum(amount)` so the headline can't drift from the breakdown.
 *
 * `amount` is EITHER a flat number OR the ability-derived `{ ability, min }`
 * variant (Sacred Weapon → +CHA mod, min +1) — the evaluator can't resolve the
 * latter (no scores), so it lands here and is resolved against the EFFECTIVE
 * ability scores (passed in, already computed once by the caller) with the min
 * floor clamped UP (`max(modifier, min)`, the SAME clamp `saveBonusFromAbilities`
 * applies to Aura of Protection). A resolved 0 is dropped.
 */
export function resolveWeaponAttackBonuses(
  entries: AggregatedGrants["weaponAttackBonuses"],
  opts: { isRanged: boolean; scores: Record<AbilityCode, number> }
): ResolvedWeaponAttackBonus[] {
  const out: ResolvedWeaponAttackBonus[] = [];
  for (const e of entries) {
    const applies =
      e.scope === "any" ||
      (e.scope === "ranged" && opts.isRanged) ||
      (e.scope === "melee" && !opts.isRanged);
    if (!applies) continue;
    // Flat amount, or +ability modifier clamped up to `min` (default 0).
    const amount =
      typeof e.amount === "number"
        ? e.amount
        : Math.max(abilityModifier(opts.scores[e.amount.ability]), e.amount.min ?? 0);
    if (amount === 0) continue;
    out.push({
      amount,
      sourceId: e.sourceId,
      // The feature's ONE catalogue name ref (unknown id → the id literal).
      label: featureNameLoc(e.sourceId),
      whileActive: e.whileActiveKey !== undefined,
    });
  }
  return out;
}

/**
 * Compose a weapon row's to-hit (attack-bonus) breakdown parts — the to-hit
 * sibling of {@link buildWeaponDamageBreakdown} (issue #94). The exact source
 * values the to-hit total already sums: the attack ability modifier, the
 * Proficiency Bonus (only when proficient), each named flat bonus (Archery and
 * other fighting styles), the magic-weapon enchant +N (named by its item), and
 * the exhaustion penalty. The displayed to-hit is `breakdownTotal(parts)`, so
 * the number a player sees and the tip's decomposition are the same arithmetic
 * by construction (golden rule 6; the AC pattern). A pinned per-weapon
 * `attackBonusOverride` keeps those lines and adds the manual adjustment
 * ({@link withOverride}); Exhaustion and a fading penalty still apply on top of it.
 */
export function buildWeaponAttackBreakdown(opts: {
  attackStat: AbilityCode;
  abilityMod: number;
  /** Why THIS ability won the roll ({@link attackStatWhy}) — Finesse best-of, a
   *  Monk swap. Absent for the weapon's plain default. */
  abilityWhy?: BreakdownWhy;
  /** Proficiency Bonus contribution (already 0 when not proficient). */
  proficiencyBonus: number;
  /** The bound magic enchant's +N and its item NAME ref (0/absent = none). */
  enchantBonus?: number;
  enchantName?: LocText;
  /** Resolved scope-matching `weapon-attack-bonus` entries (Archery, …). */
  featureBonuses?: ReadonlyArray<ResolvedWeaponAttackBonus>;
  /** Exhaustion to-hit penalty (≤ 0). */
  exhaustionPenalty?: number;
  /** A fading D20 Test penalty's named rows (Raise Dead −4). */
  fadingParts?: ReadonlyArray<RawBreakdownPart>;
  /** A pinned per-weapon `attackBonusOverride` (null/absent = computed). */
  override?: number | null;
}): RawBreakdownPart[] {
  const parts: RawBreakdownPart[] = [
    abilityPart(opts.attackStat, opts.abilityMod, undefined, opts.abilityWhy),
  ];
  if (opts.proficiencyBonus !== 0) {
    parts.push(termPart("character.proficiencyBonus", opts.proficiencyBonus));
  }
  for (const b of opts.featureBonuses ?? []) {
    parts.push(
      locPart(b.label, b.amount, b.whileActive ? { whileActive: true } : undefined)
    );
  }
  if (opts.enchantBonus && opts.enchantName) {
    parts.push(locPart(opts.enchantName, opts.enchantBonus));
  }
  if (opts.exhaustionPenalty && opts.exhaustionPenalty !== 0) {
    parts.push(termPart("character.exhaustion", opts.exhaustionPenalty));
  }
  const fading = opts.fadingParts ?? [];
  parts.push(...fading);
  if (opts.override == null) return parts;
  return withOverride(
    parts,
    opts.override + (opts.exhaustionPenalty ?? 0) + breakdownTotal(fading)
  );
}

/**
 * A Rogue Cunning Strike option resolved against the character — the aggregated
 * catalogue entry plus the concrete save DC. `saveDc` is `null` when the option
 * forces no save (Withdraw / Stealth Attack); otherwise it is the character's
 * Cunning Strike DC = 8 + DEX modifier + Proficiency Bonus (honoring the PB
 * override). Override-first — purely informational; the engine never deducts
 * dice or imposes effects on its own.
 */
export interface ResolvedCunningStrikeOption {
  sourceId: string;
  optionId: string;
  name: LocText;
  /** Sneak Attack dice forgone to add this effect. */
  cost: number;
  description: LocText;
  /** Ability the TARGET saves with, or `null` if the option forces no save. */
  saveAbility: AbilityCode | null;
  /** Resolved save DC, or `null` when there is no save. */
  saveDc: number | null;
  /** The lines of `saveDc` (8, PB, DEX), or `null` when there is no save. */
  saveDcParts: RawBreakdownPart[] | null;
  condition?: ConditionId;
}

/**
 * Resolve the Rogue Cunning Strike catalogue the character knows into display
 * rows with the concrete save DC. Aggregates every `cunning-strike-option`
 * grant (base L5 Poison/Trip/Withdraw, Devious Strikes L14, plus subclass
 * adders like Thief Supreme Sneak "Stealth Attack" and Scion "Terrify"), then
 * computes the shared DC. Pure — no session/RNG; the consumer never auto-spends
 * dice (override-first). Returns `[]` for non-Rogues / pre-L5 Rogues.
 *
 * The DC formula (rogue:main Cunning Strike) is **8 + DEX mod + PB**; the
 * `proficiencyBonusOverride` is honored so a manual PB flows through.
 *
 * `maxSimultaneous` is 2 when the character has Improved Cunning Strike (L11)
 * and 1 otherwise — the engine surfaces how many options can stack per Sneak
 * Attack so the UI/player can plan dice spend without combat-code.
 */
export function resolveCunningStrikeOptions(character: CharacterDoc): {
  options: ResolvedCunningStrikeOption[];
  maxSimultaneous: number;
} {
  const { character: charData } = character;
  const agg = evaluateGrants(
    resolveGrantSourcesForFeatures(charData.features),
    sessionActiveKeys(character.session),
    new Map(Object.entries(character.session.grantBundleChoices ?? {}))
  );
  if (agg.cunningStrikeOptions.length === 0) {
    return { options: [], maxSimultaneous: 1 };
  }

  // Cunning Strike's save DC is a generic feature DC (8 + PB + DEX mod) — routed
  // through the shared `featureSaveDc` so it can never drift from the formula. D2 —
  // the DEX read is the EFFECTIVE score (set-score item floor applied).
  const computedDc = featureSaveDc(
    totalLevel(charData),
    combatAbilityScores(character).DEX,
    charData.proficiencyBonusOverride
  );
  const computedParts = featureSaveDcBreakdown(
    totalLevel(charData),
    "DEX",
    combatAbilityScores(character).DEX,
    charData.proficiencyBonusOverride
  );
  // A hand-set Cunning Strike DC, keyed by the feature id, wins (manual adjustment).
  const pin = charData.saveDcOverrides?.["rogue-cunning-strike"];
  const dc = pin ?? computedDc;
  const dcParts = pin === undefined ? computedParts : withOverride(computedParts, pin);

  // Stable display order: by cost ascending, then by EN name — so the cheap
  // options surface first regardless of which source contributed them.
  const options = agg.cunningStrikeOptions
    .map((o) => ({
      sourceId: o.sourceId,
      optionId: o.optionId,
      name: o.name,
      cost: o.cost,
      description: o.description,
      saveAbility: o.save ?? null,
      saveDc: o.save ? dc : null,
      saveDcParts: o.save ? dcParts : null,
      ...(o.condition ? { condition: o.condition } : {}),
    }))
    // Stable order by cost, then by the stable `optionId` (golden rule 7 — the
    // engine never sorts on a display string; the view re-sorts by the localized
    // label if it must). Locale-free + strip-safe.
    .sort((a, b) => a.cost - b.cost || a.optionId.localeCompare(b.optionId));

  const hasImproved = charData.features.some(
    (f) => !("custom" in f) && f.srdId === "rogue-improved-cunning-strike"
  );

  return { options, maxSimultaneous: hasImproved ? 2 : 1 };
}

/**
 * D4 — a resolved free-cast-FROM-LIST pool the Play board's guided picker renders.
 * The player picks ONE spell from `spellIds` (a class list ≤ a level cap) and casts
 * it without a slot, debiting its exact `payment` owner (Cleric Divine
 * Intervention's tracker or one physical item's resource). `remaining` is the
 * available amount in that payment owner.
 */
export interface FreeCastFromListPool {
  /** Runtime grant attribution. Item pools use their per-instance source id. */
  sourceId: string;
  /** Stable catalogue identity for item-pool presentation. */
  itemId?: string;
  /** Exact payment owner; `trackerId` remains only as a legacy routing field. */
  payment?: ResourcePayment;
  trackerId: string;
  /** The eligible spell ids (class list ≤ maxSpellLevel, sorted by level then id). */
  spellIds: string[];
  maxSpellLevel: number;
  /** Recovery owned by the exact payment source. */
  recovery: CastRecoveryCadence;
  /** Capacity of the bounded payment source (Divine Intervention = 1). */
  charges: number;
  /** Currently available units in the payment source. */
  remaining: number;
  /**
   * S9 — per-spell charge cost, keyed by spell id, with a value for EVERY eligible
   * spell (default 1 — single source, golden rule 6). A feature pool is uniform 1;
   * a variable-cost item pool (Wand of Binding → Hold Monster 5 / Hold Person 2)
   * carries the real costs. The confirm debits `costBySpell[spellId]` charges and
   * the picker disables a row when `remaining < costBySpell[spellId]`.
   */
  costBySpell: Record<string, number>;
  casterAbility?: AbilityCode;
  castOverrides?: CastSourceOverrides;
}

export interface ItemResourceAvailability {
  identity: ItemResourceIdentity;
  capacity: number;
  current: number;
  /** Exact boundaries declared by the typed resource. No boundary aliases. */
  recoveryTriggers: ReadonlyArray<ResourceRecoveryTrigger>;
}

/** Resolve one exact physical resource without deriving identity from a source id. */
export function resolveItemResourceAvailability(
  character: CharacterDoc,
  identity: ItemResourceIdentity
): ItemResourceAvailability | null {
  const resolved = resolveItemResources({
    equipment: itemCopies(character.character),
    catalogue: SRD_MAGIC_ITEMS,
    itemResources: character.session.itemResources,
  }).resources.find(
    (resource) =>
      resource.key === identity.key &&
      resource.itemId === identity.itemId &&
      resource.instanceId === identity.instanceId &&
      resource.resourceId === identity.resourceId
  );
  if (
    !resolved ||
    resolved.capacity === undefined ||
    resolved.current === undefined ||
    resolved.state?.disabled === true ||
    (resolved.itemState && resolved.itemState.disposition !== "magical")
  ) {
    return null;
  }
  return {
    identity,
    capacity: resolved.capacity,
    current: resolved.current,
    recoveryTriggers: (resolved.spec.recoveries ?? []).map(({ trigger }) => trigger),
  };
}

const CAST_SOURCE_ACTIVE_PREFIX = "cast-source:";

/** Stable active/timer key for a source-specific persistent spell cast. */
export function castSourceActiveKey(sourceId: string, spellId: string): string {
  return `${CAST_SOURCE_ACTIVE_PREFIX}${sourceId}:${spellId}`;
}

export function castSourceIdFromActiveKey(key: string): string | null {
  if (!key.startsWith(CAST_SOURCE_ACTIVE_PREFIX)) return null;
  const spellSeparator = key.lastIndexOf(":");
  return spellSeparator > CAST_SOURCE_ACTIVE_PREFIX.length
    ? key.slice(CAST_SOURCE_ACTIVE_PREFIX.length, spellSeparator)
    : null;
}

/** Whether a source pool admits this spell, for both fixed and class-list pools. */
function freeCastEntryIncludesSpell(
  entry: FreeCastFromListEntry,
  spell: (typeof spells)[number]
): boolean {
  return entry.spellIds
    ? entry.spellIds.includes(spell.id)
    : spell.level >= 1 &&
        spell.level <= (entry.maxSpellLevel ?? 0) &&
        spell.classes.some(
          (classId) => classId.toLowerCase() === entry.spellList?.toLowerCase()
        );
}

/**
 * Resolve every free-cast-FROM-LIST pool the character has (Cleric Divine
 * Intervention). For each `free-cast-from-list` grant, the eligible spell ids are
 * the grant's class list at level ≤ `maxSpellLevel`. The L20 Greater Divine
 * Intervention extends the SAME pool to include Wish (cleric:main, "you can cast
 * the Wish spell") — single source of truth (no separate L20 tracker). Pure — the
 * consumer (Play board) opens a picker; casting debits the tracker (override-first,
 * never auto-cast). Returns `[]` when the character has no such grant.
 */
export function resolveFreeCastFromList(character: CharacterDoc): FreeCastFromListPool[] {
  const { character: charData, session } = character;
  const grantSources = resolveAllGrantSources(charData, session.itemResources);
  const agg = evaluateGrants(
    grantSources,
    sessionActiveKeys(session),
    new Map(Object.entries(session.grantBundleChoices ?? {}))
  );
  if (agg.freeCastFromList.length === 0) return [];

  // L20 Greater Divine Intervention adds Wish to the Cleric Divine Intervention pool.
  const hasGreaterDI = charData.features.some(
    (f) => !("custom" in f) && f.srdId === "cleric-improved-divine-intervention"
  );

  // When a pool omits `chargesPerRest`/`rest`, its cap IS the debited tracker's
  // resolved total (War God's Blessing rides the whole Channel Divinity pool —
  // 2/3/4 by level — single source of truth; golden rules 2/6). Resolved once.
  const trackerById = new Map(resolveTrackers(character).map((tr) => [tr.id, tr]));
  const itemIdBySourceId = new Map(
    grantSources.flatMap((source) =>
      source.ref?.kind === "magic-item" ? [[source.id, source.ref.key] as const] : []
    )
  );

  const pools: FreeCastFromListPool[] = [];
  for (const entry of agg.freeCastFromList) {
    // Two pool shapes: a FIXED set of named ids (War God's Blessing) or a class
    // list ≤ a level cap (Divine Intervention).
    const eligible = spells
      .filter((spell) => freeCastEntryIncludesSpell(entry, spell))
      .map((spell) => spell.id);
    // L20 — Greater Divine Intervention's Wish addition (a 9th-level spell off the
    // Cleric list, so it isn't picked up by the class-list filter above).
    if (
      hasGreaterDI &&
      entry.sourceId === "cleric-divine-intervention" &&
      spellIndex.has("wish") &&
      !eligible.includes("wish")
    ) {
      eligible.push("wish");
    }
    // Stable order: by level then stable id (golden rule 7 — never a display string).
    eligible.sort((a, b) => {
      const la = spellIndex.get(a)?.level ?? 0;
      const lb = spellIndex.get(b)?.level ?? 0;
      return la - lb || a.localeCompare(b);
    });
    // The level cap the modal groups by: the declared cap, or (fixed set) the
    // highest level among the eligible spells.
    const maxSpellLevel =
      entry.maxSpellLevel ??
      eligible.reduce((max, id) => Math.max(max, spellIndex.get(id)?.level ?? 0), 0);
    // Capacity + recovery cadence come from the exact payment owner. Typed item
    // resources keep their declared boundaries; trackers retain short/long rest.
    const availability =
      entry.payment.kind === "item-resource"
        ? resolveItemResourceAvailability(character, entry.payment)
        : null;
    if (entry.payment.kind === "item-resource" && !availability) continue;
    const tracker =
      entry.payment.kind === "tracker"
        ? trackerById.get(entry.payment.trackerId)
        : undefined;
    const charges = availability
      ? availability.capacity
      : entry.payment.kind === "tracker"
        ? (entry.chargesPerRest ?? tracker?.total ?? 1)
        : 0;
    const recovery: CastRecoveryCadence = availability
      ? { kind: "item-resource", triggers: availability.recoveryTriggers }
      : {
          kind: "tracker",
          rest: entry.rest ?? (tracker?.recovery === "long-rest" ? "long" : "short"),
        };
    const remaining = availability
      ? availability.current
      : entry.payment.kind === "tracker"
        ? Math.max(0, charges - (session.trackers[entry.payment.trackerId]?.used ?? 0))
        : 0;
    // S9 — per-spell cost for EVERY eligible spell (default 1). Feature pools carry
    // no `spellCosts`, so every entry defaults to 1 and the two existing consumers
    // are unaffected; a variable-cost item pool overlays its real per-spell costs.
    const costBySpell: Record<string, number> = {};
    for (const id of eligible) {
      costBySpell[id] = entry.spellCosts?.[id] ?? 1;
    }
    const itemId = itemIdBySourceId.get(entry.sourceId);
    pools.push({
      sourceId: entry.sourceId,
      ...(itemId ? { itemId } : {}),
      payment: entry.payment,
      trackerId:
        entry.payment.kind === "tracker" ? entry.payment.trackerId : entry.sourceId,
      spellIds: eligible,
      maxSpellLevel,
      recovery,
      charges,
      remaining,
      costBySpell,
      ...(entry.casterAbility ? { casterAbility: entry.casterAbility } : {}),
      ...(entry.castOverrides ? { castOverrides: entry.castOverrides } : {}),
    });
  }
  return pools;
}

/** Exhaustiveness guard local to this pure module (do NOT import the
 * cost-engine one — that would pull combat-engine into the tracker module
 * and trip the pure-modules-guard test). */
function assertNever(x: never): never {
  throw new Error(`Unhandled rider format: ${String(x)}`);
}

/**
 * Format a feature rider from an already-resolved `classSpecific` map. Pure —
 * takes the precomputed per-level map so the caller can hoist the class-id
 * resolution + table lookup + level-row find out of a per-tracker loop. The
 * `format` switch is exhaustive: a future 4th `format` value becomes a compile
 * error rather than silently rendering as passthrough.
 */
function resolveRiderFromRow(
  rider: { sourceKey: string; format: "additive" | "feet" | "passthrough" },
  classSpecific: Record<string, number | string> | undefined,
  label: LocText
): { label: LocText; value: string } | undefined {
  const raw = classSpecific?.[rider.sourceKey];

  // classSpecific entries are typed `number | string`. Numbers are formatted
  // per the declared format; strings are passed through as-is (the display
  // value IS the string, e.g. martialArtsDie = "d8").
  if (typeof raw === "number") {
    // 0 means "not yet unlocked" (e.g. Monk Unarmored Movement at L1) → hide.
    if (raw === 0) return undefined;
    let value: string;
    switch (rider.format) {
      case "additive":
        value = `+${raw}`;
        break;
      case "feet":
        value = `+${raw} ft`;
        break;
      case "passthrough":
        value = `${raw}`;
        break;
      default:
        value = assertNever(rider.format);
    }
    return { label, value };
  }
  if (typeof raw === "string") {
    return { label, value: raw };
  }
  return undefined;
}

/**
 * Sum every active speed bonus granted by feature riders whose
 * `appliesTo === "speed"`. Reads the per-level classSpecific value from
 * each feature's source class table — so the sheet header's displayed
 * Speed picks up Monk Unarmored Movement's +10/+15/+20/+25/+30 ft tier
 * automatically as the character levels up, with no Monk-specific code
 * in the consumer.
 */
export function resolveActiveSpeedRiderBonus(
  character: CharacterDoc,
  resolveSrd?: (id: string) => SrdEquipmentData | undefined
): number {
  return activeSpeedRiderParts(character, resolveSrd).reduce(
    (sum, p) => sum + p.value,
    0
  );
}

/** Each active speed rider as (feature id, feet). A `whileUnarmored` rider counts
 *  only when no armor or Shield is worn (unknown without a resolver: counted). */
function activeSpeedRiderParts(
  character: CharacterDoc,
  resolveSrd?: (id: string) => SrdEquipmentData | undefined
): Array<{ featureId: string; value: number }> {
  const armored = resolveSrd
    ? isArmorOrShieldEquipped(character.character.equipment, resolveSrd)
    : false;
  const out: Array<{ featureId: string; value: number }> = [];
  for (const f of character.character.features) {
    if ("custom" in f) continue;
    const srdFeature = classFeatureIndex.get(f.srdId);
    if (!srdFeature?.mechanics) continue;
    const rider =
      "rider" in srdFeature.mechanics ? srdFeature.mechanics.rider : undefined;
    if (rider?.appliesTo !== "speed") continue;
    if (rider.whileUnarmored && armored) continue;
    // R4 — read each rider's tier from its OWNING class at the character's level IN
    // that class (a multiclass Monk's Unarmored Movement uses the Monk level).
    const raw = featureClassRow(f.srdId, character)?.[rider.sourceKey];
    if (typeof raw === "number" && raw > 0) out.push({ featureId: f.srdId, value: raw });
  }
  return out;
}

/**
 * Extract all resolved trackers for a character.
 * Reads mechanics.tracker from each SRD feature referenced by the character.
 */
export function resolveTrackers(character: CharacterDoc): RawResolvedTracker[] {
  const { character: charData } = character;

  // Total character level — the fallback scaling level for feats / race-trait
  // trackers (a class feature scales by its OWNING class level, resolved per
  // feature in the loop via `featureClassRow`).
  const level = totalLevel(charData);

  // Coordinator: feature-derived trackers (custom + SRD, with the cross-feature
  // alternate-recovery overlay) then race-trait trackers — same order the
  // monolith emitted (docs/ARCHITECTURE.md).
  //
  // Dedup by STABLE tracker id (first-emission-wins, order preserved) — the SAME
  // by-construction invariant `resolveActions` enforces (golden rule 7). A
  // tracker id (the feature srdId, the `race:<id>:<trait.id>` session id) names
  // ONE resource pool; two emissions are the SAME pool surfaced twice (an
  // over-declared doc whose stored `features[]` hand-declares a race-trait pool
  // the engine already auto-grants → the "Adrenaline Rush appears twice in the
  // rail" report). One pip row per distinct id can never reach the rail.
  const seen = new Set<string>();
  const out: RawResolvedTracker[] = [];
  for (const t of [
    ...resolveSrdTrackers(character),
    ...resolveRaceTrackers(character, level),
    ...resolveInvocationTrackers(character),
    ...resolveEquipmentTrackers(character),
    ...resolveMagicItemTrackers(character),
    ...resolveFreeCastFeatTrackers(character),
  ]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

/** Declarative use pools owned by ordinary equipment. The stable tracker key is
 * namespaced from feature/item ids, while the label and rules remain catalogue data. */
function resolveEquipmentTrackers(character: CharacterDoc): RawResolvedTracker[] {
  const out: RawResolvedTracker[] = [];
  for (const ref of character.character.equipment) {
    if ("custom" in ref || (ref.quantity ?? 1) <= 0) continue;
    const item = getEquipment(ref.srdId);
    const spec = item?.mechanics?.tracker;
    if (!item || !spec) continue;
    const id = `equipment:${item.id}`;
    const total = resolveTrackerTotal(spec.total, character);
    if (total <= 0) continue;
    out.push({
      id,
      label: srdText("equipment", item.id, "name"),
      description: srdText("equipment", item.id, "description"),
      total,
      recovery: spec.recovery,
      ...(spec.autoRecover === false ? { autoRecover: false } : {}),
      ...(spec.longRestRecovery !== undefined
        ? { longRestRecovery: spec.longRestRecovery }
        : {}),
      die: spec.die,
      recordedRolls: spec.recordedRolls,
      rolls: character.session.trackers[id]?.rolls,
      isPool: spec.isPool,
      unit: spec.unit,
      shortRestRecovery: spec.shortRestRecovery,
      refreshOnActivationOf: spec.refreshOnActivationOf,
      used: vitalTrackerUsed(character.session, id),
    });
  }
  return out;
}

/**
 * The largest `free-cast-spell` per-rest charge count on a grant list — a
 * charged magic item's charge-pool CAP (multiple grants on one item share the
 * one pool, first-charge-count wins). ONE derivation shared by the rail's
 * item tracker (`resolveMagicItemTrackers`) and the Inventory row's charge
 * display, so the two surfaces can never disagree (golden rule 6). Returns 0
 * when the grants carry no pool.
 */
function freeCastItemChargeMax(grants: ReadonlyArray<Grant> | undefined): number {
  let charges = 0;
  for (const g of grants ?? []) {
    // A single-fixed-spell wand's `free-cast-spell` pool OR a multi-spell item's
    // `free-cast-from-list` pool (Wand of Binding / Fear, Ring of Animal Influence,
    // Staff of Charming) — both key their SHARED charge pool by the item id, so a
    // charged multi-spell item surfaces its pool row the same way (S9).
    const perRest =
      g.type === "free-cast-spell"
        ? (g.chargesPerRest ?? 0)
        : g.type === "free-cast-from-list"
          ? (g.chargesPerRest ?? 0)
          : 0;
    if (perRest > charges) charges = perRest;
  }
  return charges;
}

/**
 * Legacy grant-owned item charge cap. Resource-backed items own their capacity in
 * `resources`; older tracker-backed items retain this compatibility projection.
 */
export function magicItemChargeMax(grants: ReadonlyArray<Grant> | undefined): number {
  let charges = freeCastItemChargeMax(grants);
  for (const g of grants ?? []) {
    if (g.type !== "while-active" || !g.activation?.tracker) continue;
    const total = Number(g.activation.tracker.total);
    if (Number.isFinite(total) && total > charges) charges = total;
  }
  return charges;
}

/**
 * Compatibility trackers for equipped magic items whose older grant still owns
 * its charge capacity/recovery. Resource-backed items do not enter this path:
 * their exact per-instance state is resolved by `resolveItemResources`.
 *
 * Walks ONLY equipped, attunement-satisfied magic-item sources (the same gate
 * `resolveGrantSourcesForEquipment` applies for every other item effect), so
 * an unequipped wand contributes no phantom row. Cast-only pools keep the
 * established `dawn` default; an activated property may supply an exact tracker
 * cadence and opt out of automatic refill when the amount needs table input.
 * Legacy rows are deduped by catalogue item id; multiple grants on one item share
 * the one compatibility pool, first charge declaration wins.
 */
function resolveMagicItemTrackers(character: CharacterDoc): RawResolvedTracker[] {
  const out: RawResolvedTracker[] = [];
  const seen = new Set<string>();
  for (const source of resolveGrantSourcesForEquipment(
    character.character.equipment,
    character.session.itemResources
  )) {
    if (source.ref?.kind !== "magic-item") continue;
    const itemId = source.ref.key;
    if (seen.has(itemId)) continue;
    const charges = magicItemChargeMax(source.grants);
    if (charges <= 0) continue;
    const activationTracker = (source.grants ?? []).find(
      (g) => g.type === "while-active" && g.activation?.tracker
    );
    const activationSpec =
      activationTracker?.type === "while-active"
        ? activationTracker.activation?.tracker
        : undefined;
    const castSpec = (source.grants ?? []).find(
      (g): g is Extract<Grant, { type: "free-cast-spell" | "free-cast-from-list" }> =>
        (g.type === "free-cast-spell" || g.type === "free-cast-from-list") &&
        g.resourceCost === undefined &&
        (g.chargesPerRest ?? 0) > 0
    );
    const autoRecover = activationSpec?.autoRecover ?? castSpec?.autoRecover;
    const longRestRecovery =
      activationSpec?.longRestRecovery ?? castSpec?.longRestRecovery;
    seen.add(itemId);
    out.push({
      id: itemId,
      // The charge pool's label is the magic item's own name (single source —
      // the rail and the cast row attribute the same item, golden rule 6).
      label: srdText("magic-item", itemId, "name"),
      total: charges,
      recovery: activationSpec?.recovery ?? "dawn",
      ...(autoRecover === false ? { autoRecover: false } : {}),
      ...(longRestRecovery !== undefined ? { longRestRecovery } : {}),
      isPool: true,
      // No raw `unit`: the rail falls back to the localized "uses"/usesWord word
      // (a charge IS a use of the pool) — keeps the unit i18n-clean (no English
      // leak) and consistent with every other pool row.
      used: vitalTrackerUsed(character.session, itemId),
    });
  }
  return out;
}

/**
 * Equipped magic-item activated properties enter the same action → tracker →
 * active-state → timer pipeline as Rage/Bladesong. The grant is the only source
 * of the action economy, cost, state key, and duration; no item ids are branched
 * on here.
 */
function resolveMagicItemActivationActions(character: CharacterDoc): RawResolvedAction[] {
  const { session } = character;
  const pinnedSet = new Set(session.pinnedActions);
  const out: RawResolvedAction[] = [];
  for (const source of resolveGrantSourcesForEquipment(
    character.character.equipment,
    session.itemResources
  )) {
    if (source.ref?.kind !== "magic-item") continue;
    const itemId = source.ref.key;
    for (const [grantIndex, grant] of (source.grants ?? []).entries()) {
      if (grant.type !== "while-active" || !grant.activation) continue;
      const resourcePayment =
        grant.activation.resourceCost && source.item
          ? ({
              kind: "item-resource",
              ...makeItemResourceIdentity(
                source.item.itemId,
                source.item.instanceId,
                grant.activation.resourceCost.resourceId
              ),
            } as const)
          : undefined;
      if (grant.activation.resourceCost && !resourcePayment) continue;
      const availability = resourcePayment
        ? resolveItemResourceAvailability(character, resourcePayment)
        : null;
      if (resourcePayment && !availability) continue;
      const tracker = grant.activation.tracker;
      const total = availability
        ? availability.capacity
        : tracker
          ? resolveTrackerTotal(tracker.total, character)
          : 0;
      const current = availability
        ? availability.current
        : tracker
          ? Math.max(0, total - (session.trackers[itemId]?.used ?? 0))
          : 0;
      // Economy and the status it lights come from the activation's Activity; the
      // charge it spends is this equipped copy's (resolved above).
      const activity = activityFromItemActivation(itemId, grant);
      const type = activity ? actionTypeOf(activity.cost) : undefined;
      const [status] = activity ? effectsOfKind(activity, "status") : [];
      if (!type || !status) continue;
      const endsEarlyOn = status.endsOn.flatMap((end) =>
        end.kind === "trigger" ? [end.trigger] : []
      );
      const id = `item-activate-${source.id}-${grant.activeKey}`;
      const grantRef = topGrantRef(source, grant, grantIndex);
      out.push({
        id,
        name: hasGrantField(grantRef, "label", grant.label)
          ? grantField(grantRef, "label", grant.label)
          : srdText("magic-item", itemId, "name"),
        description: srdText("magic-item", itemId, "description"),
        type,
        source: "feature",
        spellLevel: null,
        concentration: false,
        costsSlot: false,
        ...(tracker
          ? {
              costTracker: itemId,
              costTrackerIsPool: tracker.isPool ?? true,
              trackerCost: 1,
            }
          : {}),
        ...(resourcePayment ? { resourcePayment, resourceCost: 1 } : {}),
        pinned: pinnedSet.has(id),
        defaultPinned: false,
        activatesKey: resolveGrantActiveKey(source, status.key),
        ...(endsEarlyOn.length > 0 ? { activationEndsEarlyOn: endsEarlyOn } : {}),
        ...(status.lifetime.kind === "turn-edge"
          ? {
              activeTurnBoundary: {
                phase: status.lifetime.phase,
                turns: status.lifetime.round,
              },
            }
          : {}),
        summary:
          tracker || availability
            ? {
                uses: {
                  current,
                  total,
                  isPool: tracker?.isPool ?? true,
                  ...(tracker?.unit ? { unit: tracker.unit } : {}),
                },
              }
            : {},
      });
    }
  }
  return out;
}

/**
 * S9 — the item→multi-spell-pool ACTION bridge. A charged magic item that casts
 * one of several spells carries a `free-cast-from-list` grant but no ordinary
 * action, so this emits one picker opener per equipped, attunement-satisfied
 * physical copy. Typed items expose an exact `resourcePayment`; legacy items keep
 * their tracker payment. The picker supplies the selected spell's variable cost.
 */
function resolveItemPoolCastActions(character: CharacterDoc): RawResolvedAction[] {
  const { session } = character;
  const pinnedSet = new Set(session.pinnedActions);
  const out: RawResolvedAction[] = [];
  const seen = new Set<string>();
  for (const source of resolveGrantSourcesForEquipment(
    character.character.equipment,
    session.itemResources
  )) {
    if (source.ref?.kind !== "magic-item") continue;
    if (seen.has(source.id)) continue;
    const entry = evaluateGrants([source]).freeCastFromList[0];
    if (!entry) continue;
    const availability =
      entry.payment.kind === "item-resource"
        ? resolveItemResourceAvailability(character, entry.payment)
        : null;
    if (entry.payment.kind === "item-resource" && !availability) continue;
    const charges = availability
      ? availability.capacity
      : freeCastItemChargeMax(source.grants);
    if (charges <= 0) continue;
    seen.add(source.id);
    const remaining = availability
      ? availability.current
      : entry.payment.kind === "tracker"
        ? Math.max(0, charges - (session.trackers[entry.payment.trackerId]?.used ?? 0))
        : 0;
    const id = `item-cast-${source.id}`;
    out.push({
      id,
      // The card title is the item's own name (single source — the rail row, the
      // cast action, and the picker rubric all attribute the same item, rule 6);
      // the description says WHAT the card does (a chrome hint, both locales).
      name: srdText("magic-item", source.ref.key, "name"),
      description: uiText("combat.itemPoolCastActionHint"),
      type: "action",
      // Not a real spell/weapon row — a pool picker opener, like the Divine
      // Intervention feature action it reuses.
      source: "feature",
      spellLevel: null,
      concentration: false,
      // The pool spends item CHARGES, never a spell slot.
      costsSlot: false,
      ...(entry.payment.kind === "tracker"
        ? { costTracker: entry.payment.trackerId }
        : { resourcePayment: entry.payment }),
      castPoolSourceId: source.id,
      castPoolItemId: source.ref.key,
      costTrackerIsPool: true,
      pinned: pinnedSet.has(id),
      defaultPinned: false,
      // The charge pool shown as the card's uses chip (isPool → the rail-style pool
      // display); `current <= 0` greys the card via `isDepletedAction`.
      summary: { uses: { current: remaining, total: charges, isPool: true } },
    });
  }
  return out;
}

/**
 * One feat/feature/species free-cast spell, resolved to its INDEPENDENT per-spell
 * tracker spec. The single iterator that drives BOTH the visible rail row
 * (`resolveFreeCastFeatTrackers`) and the short-rest recovery map
 * (`getShortRestRecoveries`) — so the row, the cap gate (spell-cast-sources), the
 * spend (characterStore) and the recovery can never desync on the `${featId}:
 * ${spellId}` key (the lifecycle desync risk).
 *
 * Two origins, both keyed `${featId}:${spellId}`:
 *  (a) Selected tracker-backed `free-cast-spell` grants on a feat/feature/species
 *      source (including grants nested in the selected lineage bundle) — NOT magic
 *      items (their shared charge pool is `resolveMagicItemTrackers`).
 *  (b) CHOSEN free-cast spells (the player's div/ench pick) — stamped on the spell
 *      ref's `freeCastSource` (already `${featId}:${spellId}` at pick time), so
 *      resolved from `character.spells`, not from a grant.
 */
interface FeatFreeCastSpec {
  /** The per-spell tracker key `${featId}:${spellId}` every consumer debits. */
  id: string;
  /** The granting feat/feature id (the source-name tooltip). */
  sourceId: string;
  /** The free-cast spell id (the row label). */
  spellId: string;
  total: number;
  rest: "short" | "long";
}

type TrackerBackedFreeCast = Extract<FreeCastEntry, { payment: { kind: "tracker" } }>;

function isTrackerBackedFreeCast(entry: FreeCastEntry): entry is TrackerBackedFreeCast {
  return entry.payment.kind === "tracker";
}

function forEachFeatFreeCast(
  character: CharacterDoc,
  cb: (spec: FeatFreeCastSpec) => void
): void {
  const charData = character.character;
  const level = totalLevel(charData);
  const seen = new Set<string>();

  // (a) Every selected per-spell tracker-backed grant. Evaluating the sources is
  // the same descent used by cast options, so a free cast inside a selected
  // lineage bundle cannot be castable yet invisible from the resource rail.
  const sources = [
    ...resolveGrantSourcesForFeatures(charData.features),
    ...resolveGrantSourcesForRace(charData.race),
  ];
  const freeCasts = evaluateGrants(
    sources,
    sessionActiveKeys(character.session),
    new Map(Object.entries(character.session.grantBundleChoices ?? {}))
  ).freeCasts;
  for (const entry of freeCasts) {
    if (!isTrackerBackedFreeCast(entry)) continue;
    if (entry.minLevel != null && level < entry.minLevel) continue;
    const id = entry.payment.trackerId;
    const suffix = `:${entry.spellId}`;
    // Bare ids remain owned by their source's normal tracker. Only explicitly
    // per-spell addresses get a derived spell-labelled row.
    if (!id.endsWith(suffix) || seen.has(id)) continue;
    const total = resolveChargesFormula(
      entry.chargesFormula,
      entry.chargesPerRest,
      character,
      entry.capacityByLevel
    );
    if (total <= 0) continue;
    seen.add(id);
    cb({
      id,
      sourceId: id.slice(0, -suffix.length),
      spellId: entry.spellId,
      total,
      rest: entry.rest,
    });
  }

  // (b) Chosen free-cast spells (the player's pick). Only the MULTI case is a
  //     derived row — its stamp is the suffixed `${featId}:${spellId}` key (it has
  //     a `:`). A single-chosen feat (Genie Magic, …) stamps the bare feat id and
  //     keeps its own `mechanics.tracker`, so skip those.
  for (const ref of charData.spells) {
    if ("custom" in ref || !ref.freeCastSource) continue;
    const { sourceId: id, usesPerRest, rest } = ref.freeCastSource;
    if (!id.includes(":") || seen.has(id) || usesPerRest <= 0) continue;
    seen.add(id);
    cb({
      id,
      sourceId: id.split(":")[0] ?? id,
      spellId: ref.srdId,
      total: usesPerRest,
      rest,
    });
  }
}

/**
 * Visible rail rows for every feat/feature/species free-cast spell — ONE
 * INDEPENDENT pip row per spell (RAW "cast EACH of these spells once per rest"),
 * DERIVED from the grants/stamps (golden rules 2 + 6) rather than a hand-declared
 * `mechanics.tracker` that mirrored "how many free-casts" by hand (which collapsed
 * two spells onto one shared 0/2 pool where casting either locked both). The
 * generalization of the magic-item tracker bridge to feats — same RawResolvedTracker
 * shape, same debit key, no new tracker concept. Row label = the SPELL name; the
 * granting feat name rides along as the hover tooltip (`description`).
 */
export function resolveFreeCastFeatTrackers(
  character: CharacterDoc
): RawResolvedTracker[] {
  const out: RawResolvedTracker[] = [];
  forEachFeatFreeCast(character, (fc) => {
    const src = getSrdFeatureSource(fc.sourceId);
    out.push({
      id: fc.id,
      label: srdText("spell", fc.spellId, "name"),
      ...(src ? { description: featLoc(src, "name") } : {}),
      total: fc.total,
      recovery: fc.rest === "short" ? "short-rest" : "long-rest",
      isPool: false,
      used: vitalTrackerUsed(character.session, fc.id),
    });
  });
  return out;
}

/**
 * Resolve the cross-feature alternate-recovery overlay for one SRD feature's
 * tracker: a `tracker-alt-recovery` grant (Sorcery Incarnate → Innate Sorcery)
 * indexed by target id wins over the tracker's own inline `altRecoveryCost` (the
 * self-contained Sorcerer trackers). Returns `undefined` when neither applies.
 */
function resolveTrackerWithAltRecovery(
  srdFeatureId: string,
  inlineCost: AltRecoveryCost | undefined,
  altRecoveryByTarget: Map<string, { amount: number; fromTracker: string }>
): AltRecoveryCost | undefined {
  return altRecoveryByTarget.get(srdFeatureId) ?? inlineCost;
}

/**
 * Feature-derived trackers: inline custom-feature trackers + SRD class-feature /
 * feat trackers (with multiclass-correct class-level scaling, overrides, the
 * cross-feature alternate-recovery overlay, riders, and `extraTrackers`). Mirrors
 * the original `features[]` loop verbatim — same emit order.
 */
function resolveSrdTrackers(character: CharacterDoc): RawResolvedTracker[] {
  const { character: charData, session } = character;
  const trackers: RawResolvedTracker[] = [];

  // Cross-feature alternate-recovery grants (Sorcery Incarnate L7 declares the
  // "spend 2 Sorcery Points" gate on the L1 Innate Sorcery tracker). Evaluate
  // the aggregate once and index by target tracker id (last grant wins) so the
  // per-tracker loop can overlay the alternate cost onto its target.
  const altRecoveryByTarget = new Map<string, { amount: number; fromTracker: string }>();
  for (const entry of evaluateGrants(
    resolveGrantSourcesForFeatures(charData.features),
    sessionActiveKeys(session),
    new Map(Object.entries(session.grantBundleChoices ?? {}))
  ).trackerAltRecoveries) {
    altRecoveryByTarget.set(entry.targetTracker, {
      amount: entry.amount,
      fromTracker: entry.fromTracker,
    });
  }

  for (const featureRef of charData.features) {
    if ("custom" in featureRef) {
      // Custom features with inline trackers
      if (featureRef.trackers) {
        for (const t of featureRef.trackers) {
          trackers.push({
            id: t.id,
            // Custom-feature trackers carry a single user string (no translation).
            label: customText(t.label),
            total: resolveTrackerTotal(t.total, character),
            recovery: t.recovery,
            die: t.die,
            recordedRolls: t.recordedRolls,
            rolls: session.trackers[t.id]?.rolls,
            isPool: t.isPool,
            unit: t.unit,
            refreshOnActivationOf: t.refreshOnActivationOf,
            ...(t.altRecoveryCost &&
              nonZeroAltRecovery(t.altRecoveryCost) && {
                altRecoveryCost: t.altRecoveryCost,
              }),
            used: vitalTrackerUsed(session, t.id),
          });
        }
      }
      continue;
    }

    // SRD feature — look up in class feature index, then feats
    const srdFeature = getSrdFeatureSource(featureRef.srdId);
    if (!srdFeature?.mechanics?.tracker) continue;

    // B2 — scale a CLASS feature's tracker (both its `levels[]` gating AND its
    // `total` formula's `"level"` term) by the character's level IN that
    // feature's OWNING class (Bardic Inspiration scales with Bard level, not
    // total); a feat / race trait has no class entry, so it falls back to the
    // total level. ONE shared resolver — `featureScalingLevel` — fed to BOTH
    // `resolveTrackerSpec` and `resolveTrackerTotal`, so the rail, the action
    // card, and short-rest recovery can't disagree (golden rule 6).
    const scalingLevel = featureScalingLevel(featureRef.srdId, character);
    const baseTracker = resolveTrackerSpec(srdFeature.mechanics.tracker, scalingLevel);
    const tracker = applyTrackerOverrides(baseTracker, featureRef.trackerOverrides);

    const resolvedTotal = resolveTrackerTotal(tracker.total, character, scalingLevel);
    // Level-gated features (e.g. a species revelation trait, available
    // from L3) use `total: "0"` at the base + a `levels[]` entry that
    // promotes to a positive number once the threshold is reached. Skip
    // emitting the tracker entirely when it resolves to 0 so the UI
    // doesn't render a phantom "0/0" row at lower levels.
    if (resolvedTotal <= 0) continue;

    // Resolve the rider from the feature's OWNING class row (R4 — multiclass-correct;
    // single-class reduces to the same primary row). The rider lives on
    // SrdClassFeatureData.mechanics only.
    const riderSpec =
      "rider" in srdFeature.mechanics ? srdFeature.mechanics.rider : undefined;
    const rider = riderSpec
      ? resolveRiderFromRow(
          riderSpec,
          featureClassRow(featureRef.srdId, character),
          riderLabel(featureRef.srdId)
        )
      : undefined;

    // Alternate-recovery cost: a cross-feature `tracker-alt-recovery` grant
    // (Sorcery Incarnate → Innate Sorcery) wins over an inline
    // `TrackerSpec.altRecoveryCost`; otherwise fall back to the inline cost the
    // tracker's own feature declared (the 5 self-contained Sorcerer trackers).
    const altRecoveryCost = resolveTrackerWithAltRecovery(
      srdFeature.id,
      tracker.altRecoveryCost,
      altRecoveryByTarget
    );

    trackers.push({
      id: srdFeature.id,
      label: featLoc(srdFeature, "name"),
      description: featLoc(srdFeature, "description"),
      total: resolvedTotal,
      recovery: tracker.recovery,
      ...(tracker.autoRecover === false ? { autoRecover: false } : {}),
      ...(tracker.longRestRecovery !== undefined
        ? { longRestRecovery: tracker.longRestRecovery }
        : {}),
      die: tracker.die,
      recordedRolls: tracker.recordedRolls,
      rolls: session.trackers[srdFeature.id]?.rolls,
      isPool: tracker.isPool,
      unit: tracker.unit,
      shortRestRecovery: tracker.shortRestRecovery,
      refreshOnActivationOf: tracker.refreshOnActivationOf,
      rider,
      ...(altRecoveryCost && { altRecoveryCost }),
      used: vitalTrackerUsed(session, srdFeature.id),
    });

    // Multi-tracker features (Psi Warrior Psionic Power → Telekinetic Movement
    // recharge gate): emit each `extraTrackers` entry as its own resolved row,
    // keyed by its OWN id so session state stays distinct from the primary pool.
    // `extraTrackers` lives on class-feature mechanics only (narrow the union).
    const extraTrackers =
      "extraTrackers" in srdFeature.mechanics
        ? (srdFeature.mechanics.extraTrackers ?? [])
        : [];
    for (const extraSpec of extraTrackers) {
      // An extra tracker rides the SAME owning class feature → same scaling level.
      const extra = resolveTrackerSpec(extraSpec, scalingLevel);
      const extraTotal = resolveTrackerTotal(extra.total, character, scalingLevel);
      if (extraTotal <= 0) continue;
      trackers.push({
        id: extraSpec.id,
        label: srdText(
          "class-feature",
          srdKey(srdFeature.id, "mechanics", "extraTrackers", extraSpec.id),
          "name"
        ),
        total: extraTotal,
        recovery: extra.recovery,
        ...(extra.autoRecover === false ? { autoRecover: false } : {}),
        ...(extra.longRestRecovery !== undefined
          ? { longRestRecovery: extra.longRestRecovery }
          : {}),
        die: extra.die,
        recordedRolls: extra.recordedRolls,
        rolls: session.trackers[extraSpec.id]?.rolls,
        isPool: extra.isPool,
        unit: extra.unit,
        shortRestRecovery: extra.shortRestRecovery,
        refreshOnActivationOf: extra.refreshOnActivationOf,
        used: vitalTrackerUsed(session, extraSpec.id),
      });
    }
  }

  return trackers;
}

/**
 * Race-trait trackers (Orc Adrenaline Rush = PB uses/short-or-long, Relentless
 * Endurance = 1/long). Race traits live OUTSIDE features[] — resolved via
 * resolveGrantSourcesForRace for their GRANTS — so their `mechanics.tracker`
 * never reached the features loop; surfaced here, mirroring the SRD-feature
 * branch. Keyed by the same `race:<id>:<trait.id>` id the grant pipeline +
 * session use.
 */
function resolveRaceTrackers(
  character: CharacterDoc,
  level: number
): RawResolvedTracker[] {
  const { character: charData, session } = character;
  const trackers: RawResolvedTracker[] = [];

  const race = getRace(charData.race) ?? getRace(charData.race.toLowerCase());
  if (race) {
    for (const trait of race.traits) {
      if (!trait.mechanics?.tracker) continue;
      const spec = resolveTrackerSpec(trait.mechanics.tracker, level);
      const total = resolveTrackerTotal(spec.total, character);
      if (total <= 0) continue;
      // `race:<id>:<trait.id>` — the persisted session id (live data); the third
      // segment is the trait's stable slug, never an English display name (GR 12+22).
      const id = raceTraitSessionId(race.id, trait);
      trackers.push({
        id,
        label: raceTraitLoc(race.id, trait, "name"),
        description: raceTraitLoc(race.id, trait, "description"),
        total,
        recovery: spec.recovery,
        ...(spec.autoRecover === false ? { autoRecover: false } : {}),
        ...(spec.longRestRecovery !== undefined
          ? { longRestRecovery: spec.longRestRecovery }
          : {}),
        die: spec.die,
        recordedRolls: spec.recordedRolls,
        rolls: session.trackers[id]?.rolls,
        isPool: spec.isPool,
        unit: spec.unit,
        shortRestRecovery: spec.shortRestRecovery,
        refreshOnActivationOf: spec.refreshOnActivationOf,
        used: vitalTrackerUsed(session, id),
      });
    }
  }

  return trackers;
}

/**
 * Invocation counters (Gift of the Protectors, 1/Long Rest). Invocations live
 * outside `features[]` on the per-class `invocationChoices`, so their
 * `mechanics.tracker` is surfaced here like a race trait's, keyed
 * `invocation:<id>` and scaled by the Warlock level.
 */
function resolveInvocationTrackers(character: CharacterDoc): RawResolvedTracker[] {
  const { character: charData, session } = character;
  const trackers: RawResolvedTracker[] = [];
  const known = allEntryPicks(charData, "invocationChoices");
  if (known.length === 0) return trackers;
  const level = classEntryLevel(charData, "warlock") || totalLevel(charData);
  for (const invId of known) {
    const inv = INVOCATION_BY_ID.get(invId);
    if (!inv?.mechanics?.tracker) continue;
    const spec = resolveTrackerSpec(inv.mechanics.tracker, level);
    const total = resolveTrackerTotal(spec.total, character);
    if (total <= 0) continue;
    const id = invocationTrackerId(inv.id);
    trackers.push({
      id,
      label: srdText("invocation", inv.id, "name"),
      description: srdText("invocation", inv.id, "description"),
      total,
      recovery: spec.recovery,
      ...(spec.autoRecover === false ? { autoRecover: false } : {}),
      ...(spec.longRestRecovery !== undefined
        ? { longRestRecovery: spec.longRestRecovery }
        : {}),
      die: spec.die,
      recordedRolls: spec.recordedRolls,
      rolls: session.trackers[id]?.rolls,
      isPool: spec.isPool,
      unit: spec.unit,
      shortRestRecovery: spec.shortRestRecovery,
      refreshOnActivationOf: spec.refreshOnActivationOf,
      used: vitalTrackerUsed(session, id),
    });
  }
  return trackers;
}

/** The resolved alternate-recovery state of a single tracker for one character. */
export interface AltRecoveryState {
  /** Units spent from the pool to restore one use. */
  amount: number;
  /** The funding pool's tracker id (e.g. `"sorcerer-font-of-magic"`). */
  fromTracker: string;
  /**
   * `true` when the owning tracker is currently exhausted (no normal uses left)
   * AND the pool holds at least `amount` units — i.e. the player can pay the
   * alternate cost right now. `false` when there are still normal uses, or the
   * pool can't cover the cost.
   */
  canRestore: boolean;
  /** Remaining units in the funding pool after a hypothetical restore (≥ 0). */
  poolAfter: number;
}

/**
 * CONSUMER for the POOL-funded `alt-recovery-cost` primitive. Given a resolved
 * tracker that carries a pool-funded `altRecoveryCost`, the pool tracker it draws
 * from, and the funding pool's current remaining units, report whether an
 * exhausted use can be restored by paying the alternate cost — and what the pool
 * would hold after.
 *
 * Pure / override-first: this NEVER mutates session state and NEVER auto-spends
 * the pool. It only answers "can the player pay?" so the UI can offer the
 * "Spend N {pool} to restore" affordance. Returns `null` when the tracker has
 * no alternate cost OR its cost is slot-funded (use {@link resolveSlotAltRecovery}
 * for that). Edge cases:
 *  - tracker still has normal uses → `canRestore: false` (no need to pay yet);
 *  - pool short of `amount` → `canRestore: false`, `poolAfter` floored at 0.
 *
 * @param tracker   the owning tracker (must be the resolved `ResolvedTracker`).
 * @param poolRemaining  units left in the funding pool (pool.total − pool.used).
 */
export function resolveAltRecovery(
  tracker: Pick<ResolvedTracker, "total" | "used" | "altRecoveryCost">,
  poolRemaining: number
): AltRecoveryState | null {
  const cost = tracker.altRecoveryCost;
  if (!cost || !isPoolAltRecovery(cost)) return null;
  const remaining = tracker.total - tracker.used;
  const exhausted = remaining <= 0;
  const canAfford = poolRemaining >= cost.amount;
  return {
    amount: cost.amount,
    fromTracker: cost.fromTracker,
    canRestore: exhausted && canAfford,
    poolAfter: canAfford ? poolRemaining - cost.amount : Math.max(0, poolRemaining),
  };
}

/** The resolved slot-funded alternate-recovery state of a single tracker. */
export interface SlotAltRecoveryState {
  /** Minimum spell-slot level that can fund the restore. */
  minSlotLevel: number;
  /**
   * `true` when the owning tracker is currently exhausted (no normal uses left)
   * AND an unspent spell slot of level ≥ `minSlotLevel` exists — i.e. the player
   * can pay the alternate cost right now.
   */
  canRestore: boolean;
  /** The cheapest fundable slot level (the lowest eligible unspent slot), or
   *  `null` when none is available. */
  slotLevel: number | null;
}

/**
 * CONSUMER for the SLOT-funded `alt-recovery-cost` primitive. Given a resolved
 * tracker that carries a slot-funded `altRecoveryCost` and the list of currently
 * UNSPENT spell-slot levels, report whether an exhausted use can be restored by
 * expending an eligible slot (level ≥ `fromSpellSlot`).
 *
 * Pure / override-first: NEVER mutates session state and NEVER auto-spends a
 * slot — it only answers "can the player pay?" so the UI can offer the "spend a
 * spell slot to restore" affordance, and surfaces the cheapest eligible slot.
 * Returns `null` when the tracker has no alternate cost OR its cost is
 * pool-funded (use {@link resolveAltRecovery} for that).
 *
 * @param tracker  the owning tracker (must be the resolved `ResolvedTracker`).
 * @param availableSlotLevels  unspent spell-slot levels (any order).
 */
export function resolveSlotAltRecovery(
  tracker: Pick<ResolvedTracker, "total" | "used" | "altRecoveryCost">,
  availableSlotLevels: readonly number[]
): SlotAltRecoveryState | null {
  const cost = tracker.altRecoveryCost;
  if (!cost || !isSlotAltRecovery(cost)) return null;
  const exhausted = tracker.total - tracker.used <= 0;
  // Cheapest unspent slot of level ≥ the minimum the feature requires.
  const eligible = availableSlotLevels
    .filter((lvl) => lvl >= cost.fromSpellSlot)
    .sort((a, b) => a - b);
  const slotLevel = eligible[0] ?? null;
  return {
    minSlotLevel: cost.fromSpellSlot,
    canRestore: exhausted && slotLevel !== null,
    slotLevel,
  };
}

/**
 * Resolve a damage rider's dice string. A dice string is fixed; a dice table or
 * formula (`@/lib/scalar`) resolves from the character's bindings (Sneak Attack
 * steps with the Rogue level). `_level` is kept for existing callers only.
 */
/**
 * The scalar bindings a rider's dice read: the character's, plus `cast.level` when
 * the rider comes from a running spell (Conjure Minor Elementals at 5th: 3d8). The
 * level is the one the spell state was cast with, else the held Concentration's,
 * else the spell's own.
 */
function riderBindings(
  rider: { sourceId?: string; whileActiveKey?: string },
  character: CharacterDoc
): IntegerBindings {
  const bindings = characterScalarBindings(character.character);
  const spell = rider.sourceId ? spellIndex.get(rider.sourceId) : undefined;
  if (!spell) return bindings;
  const { session } = character;
  const castLevel =
    (rider.whileActiveKey && session.activeSpellCastLevels?.[rider.whileActiveKey]) ||
    (session.concentration === spell.id ? session.concentrationCastLevel : undefined) ||
    spell.level;
  return { ...bindings, [SCALAR_BINDINGS.castLevel]: castLevel };
}

/** Whether a rider rides any attack because a running spell grants it (Conjure Minor
 *  Elementals), not a species form's once-per-turn rider (Celestial Revelation). */
function spellStateAttackRider(rider: { appliesTo: string; sourceId?: string }): boolean {
  return (
    rider.appliesTo === "attack-or-spell" &&
    rider.sourceId !== undefined &&
    spellIndex.has(rider.sourceId)
  );
}

export function resolveRiderDice(
  rider: { dice?: DiceScalar },
  _level: number,
  bindings: IntegerBindings = {}
): string {
  if (rider.dice === undefined) return "";
  return typeof rider.dice === "string"
    ? rider.dice
    : (resolveDice(rider.dice, bindings)?.formula ?? "");
}

/**
 * G25 — THE one resolver for the self-contained `damage-rider`s that ride a
 * melee attack (Radiant Strikes, Colossus Slayer, Berserker Frenzy, Zealot Divine
 * Fury …), shared by BOTH the carried-weapon row AND the Monk/Bard Unarmed-Strike
 * row — so an applicable rider shows on Unarmed Strike BY CONSTRUCTION (2024 RAW:
 * a "weapon OR an Unarmed Strike" rider rides the Unarmed Strike too).
 *
 * Scope semantics (mirrors {@link AggregatedGrants.damageRiders}.appliesTo):
 *   - `"attack-or-spell"` — never a per-attack chip (a revelation form +PB rides ONE
 *     attack/spell per turn; surfaced by `resolveActiveFormRiders`). Always skipped.
 *   - `"melee-weapon"` — Melee weapon OR Unarmed Strike. Rides a melee weapon and
 *     Unarmed Strike; skips a Ranged weapon.
 *   - `"weapon"` — any WEAPON attack (melee or ranged). Does NOT ride an Unarmed
 *     Strike (it isn't a weapon).
 *   - `"weapon-or-unarmed"` — any weapon attack (melee or ranged) OR an Unarmed
 *     Strike.
 *   - `"unarmed"` — an Unarmed Strike only. Never rides a carried weapon.
 *   - `"one-handed-melee"` — a Melee weapon held in ONE hand (Dueling): rides a
 *     melee weapon that is NEITHER Ranged NOR a Two-Handed-property weapon, and
 *     NEVER an Unarmed Strike. A Versatile weapon qualifies via its one-handed
 *     grip (the rider rides the primary, one-handed damage; the two-handed
 *     `versatileDamage` stance is a separate display formula it doesn't touch).
 *     The "no other weapons" clause is informational — the engine can't know the
 *     live wielded set, so only the determinable grip is gated (override-first).
 *
 * `target` is the attack the riders ride: a carried `weapon` (with `isRanged`,
 * `isTwoHanded` for the one-handed-grip gate, + its own `damageType` for a
 * `"same-as-weapon"` rider) or the `unarmed` strike (its own `damageType`, e.g.
 * Bludgeoning). Pure; the engine rolls nothing. Exported for unit testing of the
 * scope semantics.
 */
export function resolveAttackDamageRiders(
  damageRiders: AggregatedGrants["damageRiders"],
  target:
    | {
        kind: "weapon";
        isRanged: boolean;
        isFinesse?: boolean;
        isTwoHanded?: boolean;
        damageType: DamageType;
      }
    | { kind: "unarmed"; damageType: DamageType },
  character: CharacterDoc,
  scores: Record<AbilityCode, number>
): NonNullable<RawActionSummary["extraDamage"]> {
  return damageRiders
    .filter((r) => {
      // A running spell's "any attack" rider rides every weapon and Unarmed Strike;
      // a species form's (Celestial Revelation) has its own card.
      if (r.appliesTo === "attack-or-spell") return spellStateAttackRider(r);
      if (target.kind === "unarmed")
        return (
          r.appliesTo === "melee-weapon" ||
          r.appliesTo === "weapon-or-unarmed" ||
          r.appliesTo === "unarmed"
        );
      if (r.appliesTo === "unarmed") return false;
      if (r.appliesTo === "finesse-or-ranged-weapon")
        return target.isFinesse === true || target.isRanged;
      // Carried weapon. "one-handed-melee" (Dueling): a melee weapon that isn't
      // Two-Handed (a Versatile weapon's one-handed grip qualifies). "melee-weapon"
      // skips ranged. "weapon" rides all.
      if (r.appliesTo === "one-handed-melee")
        return !target.isRanged && !target.isTwoHanded;
      return (
        r.appliesTo === "weapon" ||
        r.appliesTo === "weapon-or-unarmed" ||
        !target.isRanged
      );
    })
    .map((r) => {
      // Fold an optional ability modifier into the surfaced die (Psi Warrior
      // Psionic Strike: `1d6` → `1d6+3`); a +0 modifier shows the bare die. A
      // `diceByLevel` rider scales by ITS source feature's OWNING class level
      // (Ranger Colossus Slayer → Ranger 11), not the total character level.
      const fixedAmount =
        typeof r.amount === "object"
          ? classEntryLevel(character.character, r.amount.classId)
          : undefined;
      const dice = appendAbilityModToDice(
        fixedAmount === undefined
          ? resolveRiderDice(
              r,
              featureScalingLevel(r.sourceId, character),
              riderBindings(r, character)
            )
          : String(fixedAmount),
        r.addAbilityMod === undefined
          ? undefined
          : // D2 — effective score (set-score item floor) for the rider's ability mod.
            abilityModifier(scores[r.addAbilityMod])
      );
      const damageType =
        r.damageType === "same-as-weapon" ? target.damageType : r.damageType;
      return {
        dice,
        ...(fixedAmount === undefined ? {} : { fixedAmount }),
        // "same-as-weapon" (Colossus Slayer) resolves to the attack's OWN damage
        // type so the UI receives a real type, never the sentinel.
        damageType,
        ...(r.damageTypeChoices ? { damageTypeChoices: [...r.damageTypeChoices] } : {}),
        oncePerTurn: r.oncePerTurn,
        // The plain-language "what is this and when does it apply?" — COMPOSED
        // from this grant's own fields, so every rider (present and future)
        // explains itself without a line of per-feature prose.
        why: riderWhy({
          dice,
          damageType,
          ...(r.damageTypeChoices ? { damageTypeChoices: r.damageTypeChoices } : {}),
          oncePerTurn: r.oncePerTurn,
          ...(r.resourceCost ? { trackerId: r.resourceCost.trackerId } : {}),
          sourceId: r.sourceId,
        }),
        // A per-hit "vs marked/cursed target" rider (Hunter's Mark, Hex) — carried
        // so the presenter labels the chip; the player applies it only when the hit
        // lands on the marked creature (never auto-summed — no modeled enemy).
        ...(r.vsMarkedTarget ? { vsMarkedTarget: r.vsMarkedTarget } : {}),
        // Each use spends a tracker (Psionic Energy Dice) — surfaced so the combat
        // UI can debit it; the engine never auto-spends (override-first).
        ...(r.resourceCost ? { resourceTrackerId: r.resourceCost.trackerId } : {}),
        ...(r.round1 ? { round1: true as const } : {}),
        ...(r.requiresRiderTrackerId
          ? { requiresRiderTrackerId: r.requiresRiderTrackerId }
          : {}),
        // Provenance NAME ref (the source feature/feat/invocation) — the view
        // resolves it into the rider token's "(Frenzy)" attribution. A rider with
        // no `sourceId` (defensive — every SRD rider carries one) falls back to a
        // generic "extra damage" label resolved at the edge.
        source: featureNameLoc(r.sourceId),
        ...(r.requiresActiveKey && !r.requiredActiveOn
          ? { needsActiveName: featureNameLoc(r.requiresActiveKey) }
          : {}),
        // A rider gated on a `while-active` toggle that is up marks the chip as a
        // conditional, currently-active source ("· active") — same flag the
        // weapon-damage breakdown reads from `whileActiveKey`.
        ...(r.whileActiveKey ? { whileActive: true } : {}),
        // The creature hit saves against it (Brew Poison): DC 8 + PB + the best
        // of the rider's DC abilities; a failure brings its conditions.
        ...(r.save ? { save: riderSave(r.save, character, scores) } : {}),
        ...(r.save && r.onFailedSave
          ? {
              failedSaveConditions: [...r.onFailedSave.conditions],
              ...(r.onFailedSave.until ? { conditionsUntil: r.onFailedSave.until } : {}),
              ...(r.sourceId ? { conditionSourceId: r.sourceId } : {}),
            }
          : {}),
      };
    });
}

/** A rider's save: its ability and DC 8 + PB + the best DC-ability modifier. */
function riderSave(
  save: NonNullable<AggregatedGrants["damageRiders"][number]["save"]>,
  character: CharacterDoc,
  scores: Record<AbilityCode, number>
): { ability: AbilityCode; dc: number } {
  const pb = effectiveProficiencyBonus(
    totalLevel(character.character),
    character.character.proficiencyBonusOverride
  );
  const best = Math.max(...save.dcAbilities.map((a) => abilityModifier(scores[a])));
  return { ability: save.ability, dc: 8 + pb + best };
}

/**
 * Resolve the marked-target damage riders (Hex "+1d6 Necrotic vs cursed target",
 * Hunter's Mark "+1d6 Force vs marked target") that ride a SPELL ATTACK row —
 * Eldritch Blast + Hex is the canonical pair. RAW: Hex / Hunter's Mark deal their
 * extra die "each time you hit the target with an attack roll", which includes a
 * SPELL attack — not only weapon attacks. The shipped `resolveAttackDamageRiders`
 * surfaces these on WEAPON rows (they carry `appliesTo: "weapon"`); this sibling
 * surfaces the SAME riders on a spell-attack card, keyed purely off the
 * `vsMarkedTarget` flag (so the `appliesTo` scope stays weapon-only and the marked
 * chip appears on BOTH surfaces by construction, rule 6). DISPLAY-ONLY — the die
 * is NEVER auto-summed into the spell's damage (the app models no enemy, so it
 * can't know which beam hits the marked creature; the player applies it on the
 * right hit). Pure; the engine rolls nothing. Exported for unit testing.
 */
export function resolveSpellAttackMarkedRiders(
  damageRiders: AggregatedGrants["damageRiders"],
  character: CharacterDoc
): NonNullable<RawActionSummary["extraDamage"]> {
  return damageRiders.flatMap((r) => {
    // The marked-target riders and a running spell's "any attack" rider (Conjure
    // Minor Elementals) ride a spell attack; never the "same-as-weapon" sentinel (a
    // spell attack has no wielded weapon type). The early return narrows
    // `r.damageType` to a concrete `DamageType` below.
    if (r.damageType === "same-as-weapon") return [];
    if (spellStateAttackRider(r)) {
      return [
        {
          dice: resolveRiderDice(
            r,
            featureScalingLevel(r.sourceId, character),
            riderBindings(r, character)
          ),
          damageType: r.damageType,
          ...(r.damageTypeChoices ? { damageTypeChoices: [...r.damageTypeChoices] } : {}),
          oncePerTurn: r.oncePerTurn,
          source: featureNameLoc(r.sourceId),
          ...(r.whileActiveKey ? { whileActive: true } : {}),
        },
      ];
    }
    if (r.vsMarkedTarget == null) return [];
    return [
      {
        dice: resolveRiderDice(
          r,
          featureScalingLevel(r.sourceId, character),
          riderBindings(r, character)
        ),
        damageType: r.damageType,
        oncePerTurn: r.oncePerTurn,
        // The "vs marked / cursed target" label the render edge shows so the
        // player applies the die only when the spell attack lands on the marked
        // creature (never auto-summed — the app models no enemy).
        vsMarkedTarget: r.vsMarkedTarget,
        source: featureNameLoc(r.sourceId),
        ...(r.whileActiveKey ? { whileActive: true } : {}),
      },
    ];
  });
}

/**
 * Resolve the FLAG-style damage-die annotations (`floor`, `reroll-keep-higher`)
 * that apply to one weapon's own damage roll, from the aggregate's
 * `damageDieModifiers`. These are the Great Weapon Fighting "treat 1-2 as 3"
 * floor (scoped to a two-handed-capable Melee weapon) and the Savage Attacker
 * "roll twice, keep higher" reroll (any weapon attack). They are pure
 * annotations the UI shows beside the damage — the engine never rolls dice.
 *
 * The off-hand ability-mod and the Unarmed Strike modes are NOT returned here
 * (they fold into a damage formula / emit their own attack row).
 *
 * @param modifiers the aggregate's `damageDieModifiers`
 * @param weapon    `isRanged` (a Ranged weapon is excluded from melee-only
 *                  floors) and `isTwoHandedCapable` (has the Two-Handed or
 *                  Versatile property — required for the Great Weapon Fighting
 *                  floor). Both default to "not applicable" when omitted.
 * Pure: no I/O, no mutation. Exported for unit testing.
 */
export function resolveWeaponDieModifiers(
  modifiers: ReadonlyArray<DamageDieModifierEntry>,
  weapon: { isRanged: boolean; isTwoHandedCapable: boolean }
): NonNullable<RawActionSummary["dieModifiers"]> {
  const out: NonNullable<RawActionSummary["dieModifiers"]> = [];
  for (const m of modifiers) {
    if (m.mode === "floor") {
      // Great Weapon Fighting: Melee weapon held in two hands (Two-Handed or
      // Versatile property). Skip ranged weapons and weapons that can't be
      // wielded two-handed.
      if (
        m.appliesTo === "two-handed-melee" &&
        !weapon.isRanged &&
        weapon.isTwoHandedCapable
      ) {
        out.push({
          mode: "floor",
          ...(m.floorBelow !== undefined ? { floorBelow: m.floorBelow } : {}),
          ...(m.floorTo !== undefined ? { floorTo: m.floorTo } : {}),
          source: featureNameLoc(m.sourceId),
        });
      }
    } else if (m.mode === "reroll-keep-higher") {
      // Savage Attacker: any weapon attack (melee or ranged) — "a weapon".
      if (m.appliesTo === "weapon") {
        out.push({
          mode: "reroll-keep-higher",
          ...(m.oncePerTurn !== undefined ? { oncePerTurn: m.oncePerTurn } : {}),
          source: featureNameLoc(m.sourceId),
        });
      }
    }
  }
  return out;
}

/**
 * Resolve the Unarmed Strike attack row from an `unarmed-strike` damage-die
 * modifier (Unarmed Fighting fighting style). RAW: the Unarmed Strike deals
 * Bludgeoning = `baseDie` (1d6) + the wielder's `abilityMod` (STR) modifier,
 * upgraded to `unburdenedDie` (1d8) when not holding any weapon or Shield. Plus
 * a start-of-turn `grappleDie` (1d4) to one creature Grappled by you.
 *
 * Returns the resolved action row, or `null` when the modifier carries no
 * `unarmed-strike` mode (defensive — the caller already filters). To-hit =
 * abilityMod + PB (an Unarmed Strike is always proficient) + exhaustion penalty.
 * The "unburdened d8" and "1d4 to a Grappled creature" are surfaced as a note +
 * extra-damage chip since the engine can't know the live holding/grapple state
 * (override-first — the player applies the right die). NO dice are rolled.
 *
 * Pure: no character mutation, no I/O. Exported for unit testing.
 */
export function resolveUnarmedFightingAttack(
  mod: DamageDieModifierEntry,
  ctx: {
    abilityScores: Record<AbilityCode, number>;
    pb: number;
    exPenalty: number;
    unpinnedSet: ReadonlySet<string>;
    /** Self-contained damage riders that ride an Unarmed Strike (Zealot Divine
     *  Fury — a "melee-weapon" rider rides the Unarmed Strike too). Routed through
     *  the SAME {@link resolveAttackDamageRiders} the carried-weapon + Monk rows
     *  use (golden rule 6); omitted (or empty) → only the grapple die. */
    damageRiders?: AggregatedGrants["damageRiders"];
    character?: CharacterDoc;
  }
): RawResolvedAction | null {
  if (mod.mode !== "unarmed-strike") return null;
  const ability: AbilityCode = mod.abilityMod ?? "STR";
  const abilityMod = abilityModifier(ctx.abilityScores[ability]);
  const baseDie = mod.baseDie ?? "1d6";
  const unburdenedDie = mod.unburdenedDie ?? "1d8";
  const damageType = mod.damageType ?? "bludgeoning";
  const attackBonus = abilityMod + ctx.pb + ctx.exPenalty;
  const damage = appendAbilityModToDice(baseDie, abilityMod);
  const id = "unarmed-strike";
  const name: LocText = UNARMED_STRIKE_NAME;
  // G25 — self-contained riders that ride this Unarmed Strike (Zealot Divine
  // Fury), via the SAME shared resolver as the carried-weapon + Monk rows
  // (golden rule 6): "melee-weapon" rides an Unarmed Strike, "weapon" does not.
  const riderDamage =
    ctx.damageRiders && ctx.character
      ? resolveAttackDamageRiders(
          ctx.damageRiders,
          { kind: "unarmed", damageType },
          ctx.character,
          ctx.abilityScores
        )
      : [];
  // The start-of-turn 1d4 to a Grappled creature is Unarmed Fighting's OWN
  // recurring extra-damage option — kept alongside any feature riders (merge,
  // never drop either).
  const extraDamage = [
    ...(mod.grappleDie
      ? [
          {
            dice: mod.grappleDie,
            damageType,
            oncePerTurn: true,
            source: featureNameLoc(mod.sourceId),
          },
        ]
      : []),
    ...riderDamage,
  ];
  // "If you aren't holding any weapon or Shield, the d6 becomes a d8" — a live
  // holding-state condition the engine can't auto-resolve, surfaced as a note.
  const summary: RawActionSummary = {
    attackBonus,
    damage,
    damageType,
    // Melee 5 ft reach — structured; the view formats it.
    weaponRange: { kind: "melee", reachFt: 5 },
    effect: uiText("combat.unarmedUnburdenedDie", { die: unburdenedDie }),
    ...(extraDamage.length > 0 ? { extraDamage } : {}),
  };
  return {
    id,
    name,
    type: "action",
    source: "weapon",
    spellLevel: null,
    concentration: false,
    summary,
    costsSlot: false,
    pinned: !ctx.unpinnedSet.has(id),
    defaultPinned: true,
  };
}

/**
 * Resolve a pact-weapon rider's effective extra-damage dice.
 *
 * Fixed riders (Lifedrinker: `1d6`, `scalesPerSlotLevel: false`) return `dice`
 * unchanged.
 *
 * Slot-cost-scaled riders (Eldritch Smite: `1d8`, `scalesPerSlotLevel: true`)
 * encode the 2024 PHB rule verbatim: "an extra **1d8** Force damage … **plus
 * another 1d8 per level of the spell slot**". The base die is dealt IN ADDITION
 * TO the per-slot-level dice, so the count is `baseCount × (slotLevel + 1)` —
 * NOT `baseCount × slotLevel`. For a Warlock the spent slot's level is the Pact
 * Magic slot level, so:
 *   slot L1 → 2d8 · L2 → 3d8 · L3 (Warlock 5) → 4d8 · L4 → 5d8 · L5 (Warlock 9) → 6d8.
 * `pactSlotLevel` ≤ 0 (no slots) degrades to the base `1d8`; the die FACE
 * (`d8`) is preserved — only the count scales.
 *
 * Pure: no character mutation, no dice rolled (only the formula STRING is
 * produced). Exported for unit testing.
 */
export function resolvePactWeaponRiderDice(
  rider: Pick<PactWeaponRider, "dice" | "scalesPerSlotLevel">,
  pactSlotLevelValue: number
): string {
  if (!rider.scalesPerSlotLevel) return rider.dice;
  const match = /^(\d+)d(\d+)$/.exec(rider.dice);
  if (!match) return rider.dice;
  const baseCount = Number(match[1]);
  const face = match[2];
  // Base die + one die per slot level → (slotLevel + 1) instances. Clamp to the
  // base die when there is no slot to spend (slot level ≤ 0).
  const slotLevel = Math.max(0, pactSlotLevelValue);
  const totalCount = baseCount * (slotLevel + 1);
  return `${totalCount}d${face}`;
}

/**
 * Resolve the player-facing damage TYPE of a pact-weapon rider, override-first.
 * A fixed-type rider (Eldritch Smite → Force) returns its type. A multi-type
 * rider (Lifedrinker → Necrotic / Psychic / Radiant) returns the player's pick
 * when it is one of the offered choices, else the first choice as the default.
 * Returns `""` only for the (data-invalid) case of no type at all.
 */
export function resolvePactWeaponRiderType(
  rider: Pick<PactWeaponRider, "damageType" | "damageTypeChoices">,
  chosen?: string | null
): string {
  if (rider.damageType) return rider.damageType;
  const choices = rider.damageTypeChoices ?? [];
  if (chosen && choices.some((t) => t === chosen)) return chosen;
  return choices[0] ?? "";
}

/**
 * The on-hit self-heal facet of the `healFromHitDie` pact-weapon rider
 * (Lifedrinker). The 2024 PHB rule: "you can EXPEND one of your Hit Point Dice
 * to roll it and regain a number of Hit Points equal to the roll plus your
 * Constitution modifier (minimum of 1 Hit Point)." So the heal is the
 * character's class Hit Die (`hitDieFace` — 8 for a Warlock → `1d8`) PLUS the
 * flat Constitution modifier, clamped to a 1-HP minimum.
 *
 * `spendsHitDie: true` records that taking the heal COSTS a Hit Die — the
 * marker the (UI-owned) renderer uses to gate the option behind an explicit
 * spend, and the reason the engine never auto-applies it (override-first: no
 * Hit Die is spent, no die is rolled here — only the formula STRING is built).
 *
 * The `+ N` clause is omitted when the Constitution modifier is 0, and rendered
 * as `- N` for a negative modifier (a low-CON character). The `min 1` floor is
 * always shown because a single Hit Die roll plus a negative modifier can fall
 * below 1. Pure: no character mutation, no dice rolled. Exported for testing.
 */
export function resolvePactWeaponRiderHeal(
  hitDieFace: number,
  conMod: number
): {
  formula: string;
  dice: string;
  abilityMod: number;
  minimum: number;
  spendsHitDie: boolean;
} {
  const dice = `1d${hitDieFace}`;
  const modClause =
    conMod === 0 ? "" : conMod > 0 ? ` + ${conMod}` : ` - ${Math.abs(conMod)}`;
  return {
    formula: `${dice}${modClause}, min 1`,
    dice,
    abilityMod: conMod,
    minimum: 1,
    spendsHitDie: true,
  };
}

/**
 * Resolve the attack rows for a feature-MANIFESTED weapon (Soulknife's Psychic
 * Blades). A manifested weapon is not in `character.weapons`, so the carried-
 * weapon loop never sees it — this turns each `manifestedWeapon` aggregate
 * entry into one (or two — main + bonus-action second blade) `ResolvedAction`
 * attack rows, computing to-hit / damage from the character's scores exactly
 * like a carried weapon:
 *
 *   • attack stat = best of STR/DEX for Finesse (ranged → DEX), unioned with any
 *     `weapon-attack-ability` grant (Bladesong-style INT) like the carried loop;
 *   • to-hit = ability mod + PB (when proficient) + exhaustion penalty;
 *   • damage = `damageDie` + ability mod (the second blade uses its smaller die);
 *   • range = melee reach / thrown / ranged string from the declared properties;
 *   • a free mastery (`masteryIsFree`) is surfaced as an `extraMasteries` chip so
 *     it lights up even when the class has no Weapon Mastery feature or its slots
 *     are full.
 *
 * Override-first: when `session.manifestedWeaponOverrides[id]` (or `…[bonusId]`)
 * pins an `attackBonus` / `damage`, those values replace the computed ones —
 * mirroring a carried weapon's `attackBonusOverride` / `damageOverride`.
 *
 * Pure: no character mutation, no dice. Exported so it can be unit-tested in
 * isolation and reused by any future manifested-weapon consumer.
 */
/**
 * A 2024 "Monk weapon": a Simple Melee weapon, or a Martial Melee weapon with the
 * Light property. Used to scope Martial Arts' DEX-for-attack to those weapons only
 * (so DEX never leaks to a Greatsword). Custom / unknown weapons → false (no SRD
 * category to classify; a custom weapon already carries its own `attackStat`).
 */
export function isMonkMeleeWeapon(weapon?: {
  weaponType?: string;
  weaponCategory?: string;
  properties?: ReadonlyArray<string>;
}): boolean {
  if (!weapon || weapon.weaponType !== "melee") return false;
  if (weapon.weaponCategory === "simple") return true;
  if (weapon.weaponCategory === "martial") {
    return (weapon.properties ?? []).some((p) => p.toLowerCase() === "light");
  }
  return false;
}

export function resolveManifestedWeaponAttacks(
  manifestedWeapons: ReadonlyArray<ManifestedWeapon>,
  ctx: {
    abilityScores: Record<AbilityCode, number>;
    classWeaponProfs: ReadonlyArray<ProficiencyToken>;
    weaponAttackAbilities: ReadonlyArray<{
      ability: AbilityCode;
      magicOnly: boolean;
      weaponScope?: "monk-melee";
    }>;
    pb: number;
    exPenalty: number;
    overrides?: Record<string, { attackBonus?: number | null; damage?: string | null }>;
    unpinnedSet: ReadonlySet<string>;
    /** Self-contained damage riders that ride this weapon. A Psychic Blade IS a
     *  weapon (RAW), so a "weapon"/"melee-weapon" rider rides it — routed through
     *  the SAME {@link resolveAttackDamageRiders} the carried-weapon row uses
     *  (golden rule 6); omitted (or empty) → no extra-damage chip. */
    damageRiders?: AggregatedGrants["damageRiders"];
    character?: CharacterDoc;
  }
): RawResolvedAction[] {
  const rows: RawResolvedAction[] = [];

  for (const mw of manifestedWeapons) {
    const properties = [...mw.properties];
    const isRanged = mw.weaponType === "ranged";

    // Attack stat through the SHARED authority (the SAME `resolveWeaponAttackStat`
    // the carried-weapon + inventory rows use — golden rule 6): ranged → DEX;
    // finesse → best of STR/DEX; Monk Martial Arts' DEX swap on Monk weapons; the
    // best of any Bladesong-style `weapon-attack-ability`.
    const attackStat: AbilityCode = resolveWeaponAttackStat({
      weaponType: isRanged ? "ranged" : "melee",
      properties,
      scores: ctx.abilityScores,
      weaponAttackAbilities: ctx.weaponAttackAbilities,
      isMonkMelee: isMonkMeleeWeapon(mw),
    }).ability;

    const mod = abilityModifier(ctx.abilityScores[attackStat]);
    const proficient =
      mw.proficient &&
      // A manifested weapon has no SRD id — only the tier/property tokens apply,
      // never a weapon-type group (golden rule 7).
      isWeaponProficient(mw.category, undefined, mw.weaponType, properties, [
        ...ctx.classWeaponProfs,
      ]);
    const computedAtkBonus = mod + (proficient ? ctx.pb : 0) + ctx.exPenalty;

    // Structured range (feet) — the view formats it (mirrors the carried loop).
    const range = buildWeaponRange(properties, { isRanged });

    // Raw property tokens AS PRINTED — the presenter localizes them.
    const displayProps = [...properties];
    // A free mastery (Psychic Blades' Vex) doesn't count against Weapon Mastery
    // picks — it IS the weapon's own, always-owned mastery, so it rides the
    // `weaponMastery` field like a picked mastery does.
    const weaponMastery = mw.mastery && mw.masteryIsFree ? mw.mastery : undefined;

    // G25 — a manifested weapon (Psychic Blade) IS a weapon (RAW), so feature
    // riders ride it via the SAME shared resolver as the carried-weapon row
    // (golden rule 6). A thrown-but-melee blade is `isRanged: false`, so a
    // "melee-weapon" rider rides it like any thrown melee weapon. Same chip on
    // both the main and the bonus-action blade (one weapon, one rider).
    const extraDamage =
      ctx.damageRiders && ctx.character
        ? resolveAttackDamageRiders(
            ctx.damageRiders,
            {
              kind: "weapon",
              isRanged,
              isFinesse: properties.some((p) => p.toLowerCase() === "finesse"),
              isTwoHanded: properties.some((p) => /\btwo-?handed\b/i.test(p)),
              damageType: mw.damageType,
            },
            ctx.character,
            ctx.abilityScores
          )
        : [];

    const mainId = `manifested-weapon-${mw.id}`;
    const mainOverride = ctx.overrides?.[mainId];
    const mainBonus = mainOverride?.attackBonus ?? computedAtkBonus;
    const mainDamage = mainOverride?.damage ?? appendAbilityModToDice(mw.damageDie, mod);

    rows.push({
      id: mainId,
      name: mw.name,
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      summary: {
        attackBonus: mainBonus,
        damage: mainDamage,
        damageType: mw.damageType,
        weaponRange: range,
        properties: displayProps,
        weaponCategory: mw.category,
        ...(weaponMastery ? { weaponMastery } : {}),
        ...(extraDamage.length > 0 ? { extraDamage } : {}),
      },
      costsSlot: false,
      pinned: !ctx.unpinnedSet.has(mainId),
      defaultPinned: true,
    });

    // Optional second blade (Bonus Action) at the smaller die — same to-hit.
    if (mw.bonusAction) {
      const bonusId = `${mainId}-bonus`;
      const bonusOverride = ctx.overrides?.[bonusId];
      rows.push({
        id: bonusId,
        name: mw.bonusAction.name,
        type: mw.bonusAction.slot,
        source: "weapon",
        spellLevel: null,
        concentration: false,
        summary: {
          attackBonus: bonusOverride?.attackBonus ?? mainBonus,
          damage:
            bonusOverride?.damage ??
            appendAbilityModToDice(mw.bonusAction.damageDie, mod),
          damageType: mw.damageType,
          weaponRange: range,
          properties: displayProps,
          weaponCategory: mw.category,
          ...(weaponMastery ? { weaponMastery } : {}),
          ...(extraDamage.length > 0 ? { extraDamage } : {}),
        },
        costsSlot: false,
        pinned: !ctx.unpinnedSet.has(bonusId),
        defaultPinned: true,
      });
    }
  }

  return rows;
}

/**
 * Resolve the attack rows for the character's ACTIVE transformation forms (Druid
 * Wild Shape beast bite/claw, Stars Druid Starry Form attack, Artificer Armorer
 * Thunder Pulse / Lightning Launcher). A form swaps the available attacks
 * while it is lit — the AC is ALREADY swapped by a `while-active` `ac-formula`
 * grant (untouched here); this fills the matching ATTACK row. The aggregate's
 * `formAttacks` contains rows ONLY from currently-active forms (the evaluator
 * collects them inside the active `while-active` branch), so this returns the
 * form's rows while the toggle is lit and the EMPTY array when no form is active
 * — no extra gating needed in this resolver (it just maps what is active).
 *
 * To-hit / damage compute from the character's scores exactly like a carried /
 * manifested weapon:
 *   • attack stat = the form's mandated `attackAbility` (Armorer INT) when set,
 *     else ranged → DEX / Finesse → best-of STR/DEX / else STR;
 *   • to-hit = mod + PB (when proficient) + exhaustion penalty;
 *   • damage = `damageDie` + the attack mod;
 *   • range = melee reach / thrown / ranged string from the declared properties.
 *
 * Override-first: each row honours `session.manifestedWeaponOverrides[id]` (the
 * SAME session weapon-swap store the Soulknife manifested weapon uses — the
 * precedent), keyed by the stable row id `form-attack-${id}`, so a player can
 * pin custom numbers exactly like a carried weapon's override.
 *
 * Pure: no character mutation, no dice. Exported for unit testing + reuse.
 */
export function resolveFormAttacks(
  formAttacks: ReadonlyArray<FormAttack>,
  ctx: {
    /** RAW stored physical scores — what a PHYSICAL Wild Shape natural weapon (a
     *  beast's STR-keyed bite/claw, no mandated ability) attacks with. A set-score
     *  item (Gauntlets STR 19) sets YOUR Strength, but in beast form you use the
     *  FORM's body, so an item STR floor does NOT carry to a physical natural weapon. */
    abilityScores: Record<AbilityCode, number>;
    /** B7 — EFFECTIVE scores (set-score floors + additive item bonuses) — what a
     *  MENTAL / spellcasting form attack (a form-mandated `attackAbility`: Armorer's
     *  Thunder Pulse INT, Starry Form Archer WIS) uses, since those keep your own
     *  mind: a Headband of Intellect Armorer attacks at the boosted INT, like every
     *  other INT-keyed combat row (rule 6). */
    effectiveScores: Record<AbilityCode, number>;
    pb: number;
    exPenalty: number;
    /** S12b — the character level the form-attack die scales on (Stars Archer
     *  1d8→2d8 at L10 via {@link FormAttack.damageDieByLevel}). */
    level: number;
    overrides?: Record<string, { attackBonus?: number | null; damage?: string | null }>;
    unpinnedSet: ReadonlySet<string>;
  }
): RawResolvedAction[] {
  const rows: RawResolvedAction[] = [];

  for (const fa of formAttacks) {
    const properties = [...fa.properties];
    const isRanged = fa.weaponType === "ranged";
    const isFinesse = properties.some((p) => p.toLowerCase() === "finesse");

    // B7 — a form-MANDATED ability (Armorer INT, Starry WIS) is a MENTAL/spellcasting
    // form: it keeps your own mind, so it reads the EFFECTIVE scores (a Headband of
    // Intellect lifts it) like every sibling combat row. A physical natural weapon
    // (no mandated ability) uses the FORM's body → the RAW stored physical scores (an
    // item STR floor does not carry into beast form). Selected per row, NOT a blanket
    // swap — the deeper "model the beast's own STR" gap is separate (out of scope).
    const scores = fa.attackAbility ? ctx.effectiveScores : ctx.abilityScores;

    // Attack stat: a form-mandated ability (Armorer INT) wins outright; else the
    // weapon rule — ranged → DEX, finesse → best of STR/DEX, otherwise STR.
    let attackStat: AbilityCode;
    if (fa.attackAbility) {
      attackStat = fa.attackAbility;
    } else if (isRanged) {
      attackStat = "DEX";
    } else if (isFinesse) {
      attackStat =
        abilityModifier(scores.DEX) >= abilityModifier(scores.STR) ? "DEX" : "STR";
    } else {
      attackStat = "STR";
    }

    const mod = abilityModifier(scores[attackStat]);
    // A form's natural weapon is proficient BY THE FORM (a beast is proficient
    // with its natural weapons, Armorer with its model weapons, a Starry Form
    // spell attack always) — no class weapon-proficiency lookup, unlike a carried
    // weapon. `proficient: false` (a data opt-out) drops the PB.
    const proficient = fa.proficient;
    const computedAtkBonus = mod + (proficient ? ctx.pb : 0) + ctx.exPenalty;

    const range = buildWeaponRange(properties, { isRanged });
    const displayProps = [...properties];

    const rowId = `form-attack-${fa.id}`;
    const override = ctx.overrides?.[rowId];
    const atkBonus = override?.attackBonus ?? computedAtkBonus;
    // S12b — the form-attack die scales by level when a `damageDieByLevel` map is
    // present (Stars Archer 1d8→2d8 at L10), via the SAME shared "highest
    // threshold ≤ level" helper the aura + action resolvers use; `damageDie` is
    // the floor below the first threshold.
    const formDie = pickDiceByLevel(fa.damageDieByLevel, ctx.level) ?? fa.damageDie;
    const damage = override?.damage ?? appendAbilityModToDice(formDie, mod);

    rows.push({
      id: rowId,
      name: fa.name,
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      formAttack: true,
      summary: {
        attackBonus: atkBonus,
        damage,
        damageType: fa.damageType,
        weaponRange: range,
        properties: displayProps,
        weaponCategory: fa.category,
        // A once-per-turn extra-damage rider on the form weapon (Infiltrator
        // Lightning Launcher +1d6 Lightning) surfaces as the SAME self-side
        // extra-damage chip a `damage-rider` does, sourced to the weapon's own
        // name (no modeled enemy — golden rule 21).
        ...(fa.oncePerTurnExtra
          ? {
              extraDamage: [
                {
                  dice: fa.oncePerTurnExtra.dice,
                  damageType: fa.oncePerTurnExtra.damageType,
                  oncePerTurn: true,
                  source: fa.name,
                },
              ],
            }
          : {}),
        // An on-hit self-side reminder (Guardian Disadvantage, Dreadnaught
        // push/pull) rides the one-line `effect` channel.
        ...(fa.note ? { effect: fa.note } : {}),
      },
      costsSlot: false,
      pinned: !ctx.unpinnedSet.has(rowId),
      defaultPinned: true,
    });
  }

  return rows;
}

/**
 * S7 — the attack rows of an ACTIVE Polymorph SELF-form, resolved DIRECTLY from
 * the Beast catalogue at the render edge (keeps `form-attack` unchanged). Unlike
 * a Wild-Shape `FormAttack` (whose to-hit/damage the engine derives from the
 * character's scores), a Beast form REPLACES the caster's statistics wholesale, so
 * every row is the Beast's own PRINTED value — `toHit` + `damageDice` verbatim,
 * never re-scaled. Returns `[]` when the character is not polymorphed (the common
 * case) or the stored form id is unknown. Pinned by default (a form's attacks are
 * the caster's headline actions while transformed).
 */
export function resolveBeastFormAttacks(
  session: CharacterDoc["session"],
  unpinnedSet: ReadonlySet<string>
): RawResolvedAction[] {
  const form = currentForm(session);
  if (!form) return [];
  const beast = formStatBlock(form);
  if (!beast) return [];
  const nameKind = formNameKind(form);

  return beast.attacks.map((atk, i): RawResolvedAction => {
    const rowId = `beast-attack-${beast.id}-${i}`;
    const activity = activityFromBeastAttack(beast, atk);
    const { target, attack } = activity;
    const damage = primaryDamage(activity);
    const range = target?.rangeFt;
    const weaponRange: WeaponRangeSpec = range
      ? { kind: "ranged", nearFt: range.near, farFt: range.far ?? range.near }
      : { kind: "melee", reachFt: target?.reachFt ?? 5 };
    return {
      id: rowId,
      name: srdText(nameKind, formAttackNameKey(form, atk.nameKey), "name"),
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      formAttack: true,
      summary: {
        ...(attack?.bonus.kind === "printed" ? { attackBonus: attack.bonus.value } : {}),
        ...(damage?.dice?.dice ? { damage: damage.dice.dice } : {}),
        ...(damage?.types?.[0] ? { damageType: damage.types[0] } : {}),
        weaponRange,
      },
      costsSlot: false,
      pinned: !unpinnedSet.has(rowId),
      defaultPinned: true,
    };
  });
}

/**
 * Resolve the attack row for a feature-CONJURED pact weapon (Warlock's Pact of
 * the Blade). Unlike a manifested weapon (a fixed profile), the pact weapon's
 * form is a player choice, so this reads the per-character `pactWeaponConfig`
 * (override-first) and falls back to a generic conjured blade:
 *
 *   • attack stat = the grant's `attackAbility` (CHA) — the pact lets you use
 *     it for attack AND damage rolls "instead of using Strength or Dexterity",
 *     so it is used outright (not best-of) for this row;
 *   • to-hit = CHA mod + PB (always proficient — the bond grants proficiency) +
 *     exhaustion penalty;
 *   • damage = the configured/`defaultDamageDie` + CHA mod;
 *   • damage type = the player's `chosenDamageType` (one of the grant's
 *     `damageTypeChoices`: Necrotic/Psychic/Radiant) if set, else the weapon's
 *     normal type (`baseDamageType` / `defaultDamageType`);
 *   • the conjure action's economy (Bonus Action) is surfaced via the grant.
 *
 * Override-first: `pactWeaponConfig[id]` can pin `weaponName`, `damageDie`,
 * `baseDamageType`, `chosenDamageType`, and full numeric `attackBonus` /
 * `damage` (mirroring a carried weapon's overrides). An out-of-catalogue
 * `chosenDamageType` is ignored (falls back to the normal type) so a stale
 * config can never produce an illegal element.
 *
 * Pact-of-the-Blade RIDERS (Eldritch Smite, Lifedrinker — the `pactWeaponRiders`
 * aggregate) fire only on a pact-weapon hit, so they attach HERE, not to every
 * weapon attack. Each becomes an `extraDamage` chip on this row (Eldritch
 * Smite's base `1d8` PLUS `1d8` per slot level scales to `(slotLevel + 1)d8` at
 * the warlock's pact-slot level — passed in as `pactSlotLevel`). Their secondary
 * clauses: Eldritch Smite's Prone surfaces in the row `effect` text;
 * Lifedrinker's on-hit self-heal (HD-spend) is MODELED as a structured
 * `summary.onHitHeal` facet (Hit Die + CON mod, min 1 — see
 * {@link resolvePactWeaponRiderHeal}). Override-first: the rider is never
 * auto-applied — it is a player-chosen on-hit option (no slot / Hit Die is
 * spent by the engine, no dice rolled).
 *
 * Pure: no character mutation, no dice. Exported for unit testing + reuse.
 */
export function resolvePactWeaponAttacks(
  pactWeapons: ReadonlyArray<PactWeapon>,
  ctx: {
    abilityScores: Record<AbilityCode, number>;
    pb: number;
    exPenalty: number;
    config?: Record<
      string,
      {
        weaponName?: string;
        damageDie?: string;
        baseDamageType?: string;
        chosenDamageType?: string | null;
        attackBonus?: number | null;
        damage?: string | null;
      }
    >;
    unpinnedSet: ReadonlySet<string>;
    /**
     * On-hit pact-weapon riders (Eldritch Smite, Lifedrinker). Empty when the
     * character has no Pact-of-the-Blade rider invocations.
     */
    riders?: ReadonlyArray<PactWeaponRider>;
    /**
     * The warlock's Pact Magic slot level (all slots share one level). Drives
     * Eldritch Smite's per-slot-level dice scaling. Defaults to 1.
     */
    pactSlotLevel?: number;
    /**
     * Per-rider chosen damage type (Lifedrinker's Necrotic/Psychic/Radiant
     * pick), keyed by rider id. Override-first; an out-of-set value falls back
     * to the rider's first offered type.
     */
    riderTypeChoices?: Record<string, string | null | undefined>;
    /**
     * The character's Constitution modifier — the flat bonus added to a
     * `healFromHitDie` rider's self-heal (Lifedrinker). Defaults to 0.
     */
    conMod?: number;
    /**
     * The character's class Hit Die face (8 for a Warlock) — the die rolled
     * (and Hit Point Die expended) by a `healFromHitDie` rider. Defaults to 8
     * (Pact of the Blade is a Warlock feature, d8).
     */
    hitDieFace?: number;
  }
): RawResolvedAction[] {
  const rows: RawResolvedAction[] = [];
  const riders = ctx.riders ?? [];
  const slotLevel = ctx.pactSlotLevel ?? 1;

  // The riders fire only with a pact weapon, so they ride EVERY pact-weapon row.
  const extraDamage = riders.map((r) => ({
    dice: resolvePactWeaponRiderDice(r, slotLevel),
    damageType: resolvePactWeaponRiderType(r, ctx.riderTypeChoices?.[r.id]),
    // Every Pact-of-the-Blade rider is "Once per turn" per the SRD.
    oncePerTurn: true,
    // Provenance — the invocation's own NAME ref (Lifedrinker / Eldritch Smite).
    source: r.name,
  }));

  // Secondary, non-damage rider clauses. `prone` stays a prose note (no
  // creature-size engine). `healFromHitDie` (Lifedrinker) is MODELED as a
  // structured on-hit self-heal facet — the heal formula (Hit Die + CON mod,
  // min 1) the (UI-owned) renderer surfaces behind an explicit Hit-Die spend.
  // Prone-rider NAME refs (Eldritch Smite) — the view composes the localized
  // "<rider>: spend a Pact Magic slot; target Prone …" note (engine can't, no
  // locale). `healFromHitDie` (Lifedrinker) stays a structured on-hit-heal facet.
  const pactProneRiders: LocText[] = [];
  let onHitHeal: RawActionSummary["onHitHeal"];
  for (const r of riders) {
    if (r.prone) {
      pactProneRiders.push(r.name);
    } else if (r.healFromHitDie && !onHitHeal) {
      // First heal rider wins (only Lifedrinker exists; the SRD never stacks two).
      // Carries the invocation NAME ref as provenance for the on-hit heal token.
      onHitHeal = {
        ...resolvePactWeaponRiderHeal(ctx.hitDieFace ?? 8, ctx.conMod ?? 0),
        source: r.name,
      };
    }
  }

  for (const pw of pactWeapons) {
    const rowId = `pact-weapon-${pw.id}`;
    const cfg = ctx.config?.[rowId];

    // The pact lets you use the spellcasting ability for attack + damage rolls
    // "instead of" STR/DEX — used outright, always with proficiency.
    const mod = abilityModifier(ctx.abilityScores[pw.attackAbility]);
    const computedAtkBonus = mod + ctx.pb + ctx.exPenalty;
    const attackBonus = cfg?.attackBonus ?? computedAtkBonus;

    const damageDie = cfg?.damageDie ?? pw.defaultDamageDie;
    const damage = cfg?.damage ?? appendAbilityModToDice(damageDie, mod);

    // Damage type: chosen elemental (must be one the grant allows) > weapon's
    // normal type (configured base) > the grant default.
    const baseType = cfg?.baseDamageType ?? pw.defaultDamageType;
    const chosen = cfg?.chosenDamageType ?? null;
    const damageType =
      chosen && pw.damageTypeChoices.some((t) => t === chosen) ? chosen : baseType;

    // A configured custom weapon name is user text (both locales); otherwise the
    // pact weapon's own SRD name ref (its EN still feeds the search via the view).
    const name: LocText = cfg?.weaponName ? customText(cfg.weaponName) : pw.name;

    rows.push({
      id: rowId,
      name,
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      summary: {
        attackBonus,
        damage,
        damageType,
        // Pact weapons are melee (5 ft reach) — structured; view formats it.
        weaponRange: { kind: "melee", reachFt: 5 },
        ...(extraDamage.length > 0 ? { extraDamage } : {}),
        ...(onHitHeal ? { onHitHeal } : {}),
        ...(pactProneRiders.length > 0 ? { pactProneRiders } : {}),
      },
      costsSlot: false,
      pinned: !ctx.unpinnedSet.has(rowId),
      defaultPinned: true,
    });
  }

  return rows;
}

/**
 * Shared, once-derived context for the combat-action resolvers. `resolveActions`
 * computes this once from the character + session and threads the SAME instance
 * into each section resolver so the per-section derivations (level, PB, exhaustion
 * penalty, the pinned/unpinned id sets) are identical by construction — never
 * recomputed (and never drifting) per resolver.
 */
interface ActionResolveCtx {
  /** The character sheet shape (`character.character`). */
  charData: CharacterDoc["character"];
  /** The play-state shape (`character.session`). */
  session: CharacterDoc["session"];
  /** D2 — the EFFECTIVE ability scores (set-score item floors applied), the SINGLE
   *  source every combat-math read in the resolution tree uses for attack/damage/
   *  save/DC/cast-score. Computed once per `resolveActions` call so a Gauntlets /
   *  Headband / Amulet / Belt user's rows reflect the set score. */
  abilityScores: Record<AbilityCode, number>;
  /** Total character level (multiclass-summed) — the fallback scaling level. */
  level: number;
  /** Proficiency bonus (override-aware). */
  pb: number;
  /** The to-hit D20 Test penalty (≤ 0): Exhaustion plus any fading penalty (Raise Dead). */
  exPenalty: number;
  /** Ids the player explicitly pinned (non-default actions surface when present). */
  pinnedSet: Set<string>;
  /** Ids the player explicitly unpinned (default-pinned rows hidden when present). */
  unpinnedSet: Set<string>;
  /** Combat omits non-turn casts and unprepared spellbook rows; the spellbook
   * scope retains them so its Cast CTA resolves through this same action model. */
  scope: ActionResolveScope;
  /** What the character's features add to another feature's action outcome, read
   *  once per resolution when an action asks (`action-outcome-rider`). */
  actionOutcomeRiders: () => ReadonlyArray<ActionOutcomeRider>;
}

export type ActionResolveScope = "combat" | "spellbook";

/**
 * Extract all combat actions for a character.
 * Sources: features with mechanics.actions, spells, weapons.
 *
 * Thin coordinator: derive the shared context once, then concatenate the four
 * section resolvers (feature → spell → weapon → base/temp-HP) in the SAME order
 * the monolithic implementation emitted them. The public signature and output
 * ORDER are preserved — consumers and the smart-tracker test suite must not
 * notice the internal decomposition (docs/ARCHITECTURE.md).
 */
export function resolveActions(
  character: CharacterDoc,
  scope: ActionResolveScope = "combat"
): RawResolvedAction[] {
  const { character: charData, session } = character;
  const level = totalLevel(charData);
  let riders: ReadonlyArray<ActionOutcomeRider> | undefined;
  const ctx: ActionResolveCtx = {
    charData,
    session,
    // D2 — effective scores (set-score item floors) computed ONCE for the whole
    // resolution tree; every attack/damage/save/DC/cast read below uses ctx.abilityScores.
    abilityScores: combatAbilityScores(character),
    level,
    pb: effectiveProficiencyBonus(level, charData.proficiencyBonusOverride),
    exPenalty:
      exhaustionPenalty(exhaustionOf(session)) +
      fadingD20Penalty(session.fadingPenalties),
    pinnedSet: new Set(session.pinnedActions),
    unpinnedSet: new Set(session.unpinnedActions ?? []),
    scope,
    actionOutcomeRiders: () =>
      (riders ??= aggregateCharacterGrants(charData, session).actionOutcomeRiders),
  };
  // Dedup by STABLE action id (golden rule 7 — never by display string). An
  // action id (`<featureId>-<type>` / `spell-<id>` / `weapon-<id>` …) uniquely
  // identifies ONE card; two emissions of the same id are the SAME action surfaced
  // twice (e.g. a feat materialized twice in `features[]` by an upstream build path,
  // the "bonus action card appears twice" report). One card per distinct id is an
  // invariant of the board BY CONSTRUCTION — first emission wins, order preserved —
  // not a render-side filter, so the duplicate can never reach any consumer.
  const seenIds = new Set<string>();
  const deduped: RawResolvedAction[] = [];
  for (const a of [
    ...resolveFeatureActions(character, ctx),
    ...grantedActionRows(character),
    ...resolveEquipmentActions(character, ctx),
    ...resolveSpellActions(character, ctx),
    ...resolveScrollActions(character, ctx),
    ...resolveWeaponActions(character, ctx),
    ...resolveTemporaryHpActions(character, ctx),
    // S9 — charged multi-spell items (Wand of Binding/Fear, Ring of Animal
    // Influence, Staff of Charming) surface a pool-picker cast card.
    ...resolveItemPoolCastActions(character),
    ...resolveMagicItemActivationActions(character),
  ]) {
    if (seenIds.has(a.id)) continue;
    seenIds.add(a.id);
    deduped.push(withSaveDcPin(a, charData.saveDcOverrides?.[a.id]));
  }
  return deduped;
}

/**
 * A hand-set save DC (`saveDcOverrides[action.id]`) on a resolved action: the DC
 * becomes the pin and its lines keep the computed ones plus the manual adjustment
 * ({@link withOverride}). One seam after resolution, so every action source (feature,
 * maneuver, Grapple/Shove, spell) honours it the same way. A DC-less action is unchanged.
 */
function withSaveDcPin(action: RawResolvedAction, pin: number | undefined) {
  const { summary } = action;
  if (pin === undefined || summary.saveDC == null) return action;
  return {
    ...action,
    summary: {
      ...summary,
      saveDC: pin,
      saveDcParts: withOverride(summary.saveDcParts ?? [], pin),
    },
  };
}

/**
 * S11 — the damage type a Breath-Weapon-style action deals, DERIVED from the
 * chosen option of a `choice-grant-bundle` on the SAME source (single source of
 * truth — the damage type is declared ONCE on the ancestry's `damage-resistance`
 * grant; the action reuses it). Reads `session.grantBundleChoices[bundleKey]` →
 * that option's `damage-resistance` grant. `undefined` until the player picks
 * (no damage type then). Race traits are the only `damageTypeFromBundle` source
 * today (Dragonborn ancestry), so it scans the character's race traits.
 */
function resolveBundleDamageType(
  bundleKey: string,
  character: CharacterDoc
): DamageType | undefined {
  const chosen = character.session.grantBundleChoices?.[bundleKey];
  if (!chosen) return undefined;
  const race = getRace(character.character.race);
  for (const trait of race?.traits ?? []) {
    for (const grant of trait.grants ?? []) {
      if (grant.type !== "choice-grant-bundle" || grant.bundleKey !== bundleKey) {
        continue;
      }
      const option = grant.options.find((o) => o.id === chosen);
      const res = option?.grants.find((g) => g.type === "damage-resistance");
      if (res) return res.damageType;
    }
  }
  return undefined;
}

/**
 * The ONE way to read an action's save DC with its lines: the shown number and
 * the parts it sums to (8, PB, the ability, a grant bonus), or `parts: null`
 * when a manual or source override pins the DC (override-first, like
 * `buildSpellSaveDcBreakdown`). `null` when the action forces no save.
 */
export function actionSaveDc(
  summary: Pick<RawActionSummary, "saveDC" | "saveDcParts">
): { total: number; parts: RawBreakdownPart[] | null } | null {
  if (summary.saveDC == null) return null;
  return {
    total: summary.saveDC,
    parts: summary.saveDcParts ? [...summary.saveDcParts] : null,
  };
}

/** A spell save DC and its lines from the two spell builders (override-first:
 *  `parts` is `null` when `override` pins the number). */
function spellSaveDcWithParts(
  level: number,
  ability: AbilityCode,
  abilityScore: number,
  castingModifier: number,
  override: number | null | undefined,
  pbOverride: number | null | undefined
): { total: number; parts: RawBreakdownPart[] | null } {
  return {
    total: effectiveSpellSaveDc(
      level,
      abilityScore,
      castingModifier,
      override,
      pbOverride
    ),
    parts: buildSpellSaveDcBreakdown({
      level,
      abilityScore,
      ability,
      pbOverride,
      override,
      castingModifier,
    }),
  };
}

/**
 * S11 — resolve an action's SAVE + ATTACK halves onto its summary, SHARED by
 * every feature-action source (class features, feats, species traits, equipment,
 * invocations, homebrew) so a save-based attack surfaces identically wherever the
 * action lives (single source of truth — golden rule 6). The save half routes the
 * DC through the one `featureSaveDc` formula (8 + PB + mod, override-aware); the
 * damage half resolves the dice at `scalingLevel` and the damage type (fixed id /
 * player-choice / ancestry-bundle-derived) onto the SAME
 * `summary.damage`/`damageType`(`/damageTypes`) a damage spell uses — so the
 * existing chip + facts recipe renders "2d10 Fire · DC N DEX" with no view code.
 */
/** A condition that can end early, or that lasts while its source does (Web), names
 *  its catalogue source, so the fight keeps it as a sourced effect (`conditionEndsOf`)
 *  and ends it with the source (its caster's Concentration ending revokes it). */
function stampConditionSource(summary: RawActionSummary, activity: Activity): void {
  const application = summary.conditionApplication;
  if (!application?.ends?.length && application?.lifetime?.kind !== "source") return;
  const source = activity.source;
  if (source.kind === "spell")
    summary.conditionSource = { kind: "spell", id: source.spellId };
  if (source.kind === "feature" && source.owner === "class-feature") {
    summary.conditionSource = { kind: "feature", id: source.ownerId };
  }
}

function applySaveAttackSummary(
  summary: RawActionSummary,
  activity: Activity,
  character: CharacterDoc,
  ctx: ActionResolveCtx,
  scalingLevel: number
): void {
  // Save-forcing SELF-SIDE affordance: the action declares the TARGET's save
  // ability + the character ability that GOVERNS the DC. The DC routes through
  // the ONE `featureSaveDc` formula (PB derives from TOTAL level) so it can't
  // drift; the app never models the enemy (BG3 on-rails — golden rule 21).
  const { save, target } = activity;
  if (save && save.dc?.kind === "ability") {
    summary.saveAbility = save.ability;
    const score = ctx.abilityScores[save.dc.ability];
    const pbOverride = character.character.proficiencyBonusOverride;
    summary.saveDC = featureSaveDc(ctx.level, score, pbOverride);
    summary.saveDcParts = featureSaveDcBreakdown(
      ctx.level,
      save.dc.ability,
      score,
      pbOverride
    );
  }
  const [condition] = effectsOfKind(activity, "condition");
  if (condition) {
    summary.conditionApplication = condition.apply;
    stampConditionSource(summary, activity);
  }
  if (target?.affinity) {
    summary.targeting = resolveActionTargeting(
      {
        affinity: target.affinity,
        ...(target.excludeSelf ? { excludeSelf: true } : {}),
        ...(target.creatureTypes ? { creatureTypes: target.creatureTypes } : {}),
        ...(target.count !== undefined ? { maxTargets: target.count } : {}),
        ...(target.countPerUpcast !== undefined
          ? { maxTargetsPerUpcast: target.countPerUpcast }
          : {}),
        ...(target.sharedAmount ? { sharedAmount: true } : {}),
        ...(target.includesDead ? { includesDead: true as const } : {}),
      },
      ctx
    );
  }
  if (target?.area) summary.area = true;
  // Declarative damage half (S11) — dice scale from the class/feature table at
  // the action's scaling level (golden rule 5 — scale from data, never hardcode);
  // the damage type is an id resolved at the render edge (golden rule 7).
  const [damage] = effectsOfKind(activity, "damage");
  if (damage) {
    const charData = character.character;
    const formula = damage.dice;
    // The rolled portion: a variable die COUNT (S11b — Sear Undead's WIS-many d8,
    // resolved via the SHARED helper the heal side uses), else the level-scaled
    // table, else a fixed die.
    const baseDice = formula?.count
      ? resolveDiceCount(
          formula.count.of,
          formula.count.face,
          charData,
          ctx.abilityScores
        )
      : (pickDiceByLevel(formula?.byLevel, scalingLevel) ?? formula?.dice);
    // S11b — the additive total folded into the rolled dice (Divine Spark +WIS,
    // Radiance +Cleric level), resolved to a NUMBER so the chip reads "1d8+3" /
    // "2d10+5" — never a value the player must compute (owner 2026-06-12). The
    // level additive resolves on the OWNING-class `scalingLevel` (B2 lesson).
    let bonus = 0;
    let modTerm: Extract<HealTerm, { kind: "ability-mod" }> | undefined;
    for (const term of formula?.plus ?? []) {
      if (term.kind === "ability-mod") {
        bonus += abilityModifier(ctx.abilityScores[term.ability]);
        modTerm = term;
      }
      if (term.kind === "owner-level") bonus += scalingLevel * (term.times ?? 1);
    }
    if (baseDice) {
      // `appendAbilityModToDice` is the SAME flat-fold the spell/heal formulas use.
      summary.damage = appendAbilityModToDice(baseDice, bonus);
    }
    if (damage.onSave) summary.damageOnSave = damage.onSave;
    if (damage.gate) summary.damageResolution = damage.gate;
    const fixedType = !damage.choose ? damage.types?.[0] : undefined;
    if (fixedType) {
      summary.damageType = fixedType;
    } else {
      const damageTypeChoices =
        pickByLevel(damage.chooseByLevel, scalingLevel) ??
        (damage.choose ? damage.types : undefined);
      if (damageTypeChoices && damageTypeChoices.length > 0) {
        // Player picks one each use — surface every option (the chip joins them
        // "/"); the primary `damageType` keeps the damage chip + facts row lit.
        summary.damageType = damageTypeChoices[0];
        summary.damageTypes = [...damageTypeChoices];
        summary.multiDamageTypeFlavor = "choice";
      } else if (damage.fromBundle) {
        const derived = resolveBundleDamageType(damage.fromBundle, character);
        if (derived) summary.damageType = derived;
      }
    }
    // S11b — heal-or-damage (Divine Spark): the SAME resolved total is ALSO a heal
    // the player may apply instead. Surface BOTH chips on the one card — the heal
    // rides the existing `summary.heal` register (so it formats + applies through
    // the same seam as Second Wind), carrying the SAME `baseDice` + `bonus`. The
    // player picks one each use; the engine never chooses (override-first).
    if (damage.orHeal && baseDice) {
      summary.heal = { dice: baseDice, bonus, ...(modTerm ? { term: modTerm } : {}) };
    }
  }
}

/** Collapse authored ability-derived target limits before the action reaches UI. */
function resolveActionTargeting(
  authored: ActionTargeting,
  ctx: ActionResolveCtx
): CombatTargeting {
  const { maxTargets, ...targeting } = authored;
  return {
    ...targeting,
    ...(typeof maxTargets === "number"
      ? { maxTargets }
      : maxTargets === "PB"
        ? { maxTargets: ctx.pb }
        : maxTargets
          ? {
              maxTargets: Math.max(1, abilityModifier(ctx.abilityScores[maxTargets])),
            }
          : {}),
  };
}

/** One canonical Unarmed Strike profile for both the ordinary attack row and
 * feature-owned sequences such as Martial Arts and Flurry of Blows. */
function resolveUnarmedAttackSummary(
  character: CharacterDoc,
  ctx: ActionResolveCtx,
  aggregate: AggregatedGrants
): RawActionSummary {
  const deferredResolve = (sourceId: string | undefined, key: string) =>
    sourceId ? featureClassRow(sourceId, character)?.[key] : undefined;
  // A spell-granted upgrade (Alter Self's Natural Weapons) uses that spell's
  // casting ability on this sheet.
  const spellAbility = (sourceId: string | undefined): AbilityCode | undefined => {
    const ref = ctx.charData.spells.find((s) => "srdId" in s && s.srdId === sourceId);
    const spell = sourceId ? spellIndex.get(sourceId) : undefined;
    return ref && spell
      ? (resolveSpellAbility(ref, ctx.charData, spell.classes) ?? undefined)
      : undefined;
  };
  const profile = effectiveUnarmedStrike(
    aggregate.unarmedStrikeDice,
    ctx.abilityScores,
    ctx.level,
    deferredResolve,
    ctx.charData.proficiencyBonusOverride,
    undefined,
    spellAbility
  );
  const altTypes = (
    ruleFlagIds(aggregate.values, "unarmed:damage-type:") as DamageType[]
  ).filter((type) => type !== profile.damageType);
  const extraDamage = resolveAttackDamageRiders(
    aggregate.damageRiders,
    { kind: "unarmed", damageType: profile.damageType },
    character,
    ctx.abilityScores
  );
  const { reachBonusFt } = resolveMeleeReachBonus(aggregate.weaponReachBonuses, false);
  const name = UNARMED_STRIKE_NAME;
  // Flat damage bonuses on an attack using Strength (Rage Damage: "with either a
  // weapon or an Unarmed Strike"), scope-matched as on a weapon row.
  const featureBonuses = resolveWeaponDamageBonuses(
    aggregate.weaponDamageBonuses,
    character,
    {
      attackStat: profile.attackAbility,
      isRanged: false,
    }
  );
  const flatBonus = featureBonuses.reduce((sum, b) => sum + b.amount, 0);
  const damageBreakdown = buildUnarmedDamageBreakdown(
    profile,
    name,
    ctx.abilityScores,
    character,
    featureBonuses
  );
  return {
    attackBonus: profile.attackBonus + ctx.exPenalty,
    damage: withFlatDamage(profile.damage, flatBonus),
    ...(damageBreakdown.length > 0 ? { damageBreakdown } : {}),
    damageType: profile.damageType,
    weaponRange: { kind: "melee", reachFt: 5 + reachBonusFt },
    ...(aggregate.critThreshold < 20 ? { critRange: aggregate.critThreshold } : {}),
    ...(extraDamage.length > 0 ? { extraDamage } : {}),
    ...(altTypes.length > 0
      ? {
          damageTypes: [profile.damageType, ...altTypes],
          multiDamageTypeFlavor: "choice" as const,
        }
      : {}),
  };
}

/**
 * A feature action's Activity, as the card's target, check and effect facts read
 * it. The tracker it spends is resolved by each source loop, so the Activity's
 * cost carries no tracker here.
 */
function featureActionActivity(
  action: SrdActionDef,
  where: { owner: FeatureOwnerKind; ownerId: string; index: number },
  grants?: ReadonlyArray<Grant>
): Activity {
  return activityFromAction(action, {
    source: {
      kind: "feature",
      ...where,
      ...(action.id ? { actionId: action.id } : {}),
    },
    ...(grants ? { grants } : {}),
  });
}

/** The state a feature's action rows enter, and which rows may (`activatedByAction`). */
type FeatureActivation = Pick<
  ResolvedAction,
  "activatesKey" | "activationEndsEarlyOn" | "activeTurnBoundary"
> & { activatedByAction?: readonly string[] };

/**
 * Activation inference (issue #27 dogfood) — a feature carrying BOTH actions AND
 * a `while-active` grant is an ACTIVATION feature (Rage, Bladesong, Innate
 * Sorcery, Starry Form, a homebrew stance): using its action IS entering the
 * state. Inferred from the two facts the data already declares — no second
 * declaration (declare the least). The combat commit loop flips this key into
 * `session.activeFeatures` (lighting the rail chip + every while-active grant)
 * and clears it on undo. The first `while-active` grant is the one it lights.
 */
function featureActivation(grants: ReadonlyArray<Grant> | undefined): FeatureActivation {
  const state = grants?.find((g) => g.type === "while-active");
  if (state?.type !== "while-active") return {};
  const duration = state.duration;
  return {
    ...(state.activatedByAction ? { activatedByAction: state.activatedByAction } : {}),
    activatesKey: state.activeKey,
    activationEndsEarlyOn:
      duration?.kind === "maintained" || duration?.kind === "timed"
        ? duration.endsEarlyOn
        : undefined,
    activeTurnBoundary:
      duration?.kind === "turn-boundary"
        ? { phase: duration.phase, turns: duration.turns }
        : undefined,
  };
}

/** What a hit, or a target's successful save, puts on the target as catalogue
 *  states, with the catalogue entry that holds them. */
function stampTargetStates(summary: RawActionSummary, activity: Activity): void {
  const dice = activity.effects.find((effect) => effect.kind === "hit-point-dice");
  if (dice?.kind === "hit-point-dice") summary.hitPointDice = hitPointDiceRuleOf(dice);
  const states = activity.effects.filter(isCatalogueStateEffect);
  if (states.length === 0) return;
  const source = activity.source;
  const kind =
    source.kind === "spell"
      ? { kind: "spell" as const, id: source.spellId }
      : source.kind === "feature" && source.owner === "class-feature"
        ? { kind: "feature" as const, id: source.ownerId }
        : undefined;
  if (!kind) return;
  const onSave = stateEffectsFor(states, "save-success");
  const onFailed = stateEffectsFor(states, "save-failed");
  const onHit = stateEffectsFor(states, "hit");
  if (onSave.length > 0) summary.saveSuccessEffects = onSave;
  if (onFailed.length > 0) summary.saveFailedEffects = onFailed;
  if (onHit.length > 0) summary.hitEffects = onHit;
  if (onSave.length > 0 || onHit.length > 0 || onFailed.length > 0)
    summary.targetStateSource = kind;
}

/** What the user's other features add to a class feature's action outcome
 *  (`action-outcome-rider`), each with the feature that holds its states. */
function stampOutcomeRiders(
  summary: RawActionSummary,
  activity: Activity,
  ctx: ActionResolveCtx
): void {
  const source = activity.source;
  if (source.kind !== "feature" || source.owner !== "class-feature") return;
  const riders = ctx.actionOutcomeRiders().flatMap((rider) => {
    if (rider.actionOf !== source.ownerId) return [];
    const effects = rider.effects.filter(isCatalogueStateEffect).flatMap((effect) => {
      const activeKey = "activeKey" in effect ? effect.activeKey : undefined;
      return activeKey ? [{ ...effect, activeKey }] : [];
    });
    return effects.length > 0
      ? [{ source: { kind: "feature" as const, id: rider.sourceId }, effects }]
      : [];
  });
  if (riders.length > 0) summary.outcomeRiders = riders;
}

/** A `hit-point-dice` effect's spend, without the effect's own gating fields. */
function hitPointDiceRuleOf(effect: HitPointDiceRule): HitPointDiceRule {
  return {
    max: effect.max,
    ...(effect.perUpcast !== undefined ? { perUpcast: effect.perUpcast } : {}),
    ...(effect.bonus ? { bonus: effect.bonus } : {}),
    ...(effect.into ? { into: effect.into } : {}),
    ...(effect.evenOnly ? { evenOnly: effect.evenOnly } : {}),
    ...(effect.oddInto ? { oddInto: effect.oddInto } : {}),
    ...(effect.spender ? { spender: effect.spender } : {}),
    ...(effect.exactly ? { exactly: effect.exactly } : {}),
  };
}

/** An Activity effect the catalogue can author as a target state. */
function isCatalogueStateEffect(effect: ActivityEffect): effect is CatalogueEffect {
  return (
    effect.kind === "speed-zero" ||
    effect.kind === "speed-halved" ||
    effect.kind === "next-attack-advantage" ||
    effect.kind === "next-attack-disadvantage" ||
    effect.kind === "save-disadvantage"
  );
}

/** Apply every target-facing capability a feature/homebrew action declares,
 * read from its Activity. All source kinds use this one projection. */
function applyActionEffectSummary(
  summary: RawActionSummary,
  activity: Activity,
  sourceId: string,
  character: CharacterDoc,
  ctx: ActionResolveCtx,
  scalingLevel: number
): void {
  const unlocked = (effect: { fromLevel?: number }) =>
    effect.fromLevel === undefined || scalingLevel >= effect.fromLevel;
  const { attack, repeats } = activity;
  // A weapon-profile attack sequence: today only the Unarmed Strike (Flurry of Blows).
  if (attack?.bonus.kind === "weapon") {
    const aggregate = aggregateCharacterGrants(character.character, character.session);
    Object.assign(summary, resolveUnarmedAttackSummary(character, ctx, aggregate));
    summary.instances = pickByLevel(repeats?.byLevel, scalingLevel) ?? repeats?.count;
    summary.targeting = { affinity: "enemy", maxTargets: summary.instances };
    summary.attackMode = "melee";
  }
  const heals = effectsOfKind(activity, "heal");
  const heal = heals.find((effect) => !effect.fromPool);
  if (heal) {
    summary.heal = resolveActionHeal(heal.dice, sourceId, character, ctx.abilityScores);
  }
  const [reduction] = effectsOfKind(activity, "reduce-damage");
  if (reduction) {
    // A flat reduction (Slow Fall) has no die: "" stands for "no physical roll".
    const die = reduction.dice.dice
      ? resolveActionDie(reduction.dice.dice, sourceId, character)
      : "";
    const damageTypes = pickByLevel(reduction.typesByLevel, scalingLevel);
    if (die !== undefined && damageTypes) {
      let bonus = 0;
      for (const term of reduction.dice.plus ?? []) {
        if (term.kind === "ability-mod") {
          bonus += abilityModifier(ctx.abilityScores[term.ability]);
        }
        if (term.kind === "owner-level") bonus += scalingLevel * (term.times ?? 1);
      }
      summary.damageReduction = { dice: die, bonus, damageTypes };
    }
  }
  const [topUp] = effectsOfKind(activity, "restore-resource");
  if (topUp) summary.trackerTopUp = { trackerId: topUp.trackerId, upTo: topUp.upTo };
  const [grantDie] = effectsOfKind(activity, "grant-die");
  if (grantDie) {
    const die = resolveActionDie(grantDie.die, sourceId, character);
    if (die) summary.grantedDie = { kind: "bardic-inspiration", die };
  }
  if (effectsOfKind(activity, "heroic-inspiration").length > 0) {
    summary.grantsHeroicInspiration = true;
  }
  if (effectsOfKind(activity, "stabilize").length > 0) summary.stabilize = true;
  const riders = activity.effects.filter(isRiderEffect);
  if (riders.length > 0) summary.effectRiders = riders;
  stampTargetStates(summary, activity);
  stampOutcomeRiders(summary, activity, ctx);
  if (heals.some((effect) => effect.fromPool)) summary.poolSpendEffect = "healing";
  if (activity.skill) summary.skillCheck = activity.skill;
  const removals = effectsOfKind(activity, "end-condition");
  const removal = removals.find((effect) => effect.costHp === undefined);
  if (removal && unlocked(removal)) {
    summary.conditionRemoval = {
      options: [...removal.options],
      ...(removal.max === undefined ? {} : { max: removal.max }),
    };
  }
  const cures = removals.flatMap((effect) => {
    const [condition] = effect.options;
    return effect.costHp !== undefined && condition && unlocked(effect)
      ? [{ condition, costHp: effect.costHp }]
      : [];
  });
  if (cures.length > 0) summary.cureOptions = cures;
  const tempHp = effectsOfKind(activity, "temp-hp").find(
    (effect) => effect.dice !== undefined
  );
  if (tempHp?.dice && unlocked(tempHp)) {
    const die = resolveActionDie(tempHp.dice.dice, sourceId, character);
    if (die) {
      const bonus = resolveHealTerm(
        healTermOf(tempHp.dice),
        character.character,
        ctx.abilityScores
      );
      const multiplier = tempHp.dice.multiplier;
      summary.tempHpRoll = {
        dice: `${tempHp.dice.rolls}${die}`,
        ...(bonus === 0 ? {} : { bonus }),
        ...(multiplier === undefined || multiplier === 1 ? {} : { multiplier }),
      };
    }
  }
  applySaveAttackSummary(summary, activity, character, ctx, scalingLevel);
}

/**
 * The row facts a feature action declares beyond its card summary, shared by the
 * catalogue and the homebrew feature branches: its alternate cost, the state it
 * enters or maintains, its turn rules and the mark it binds.
 */
function featureActionRowFacts(
  action: SrdActionDef,
  sourceId: string,
  activation: FeatureActivation
) {
  // A state that names its entering actions (Step of the Wind: only the Focus
  // version) is entered by those alone; every other row leaves it alone.
  const enters =
    !activation.activatedByAction ||
    (action.id !== undefined && activation.activatedByAction.includes(action.id));
  const { activatesKey, activationEndsEarlyOn, activeTurnBoundary } = enters
    ? activation
    : {};
  return {
    // Alternate-cost primitive — carried verbatim so `getActionCostOptions`
    // can offer it as a second payment route (Wild Companion: slot OR Wild Shape).
    ...(action.alternateCost ? { alternateCost: action.alternateCost } : {}),
    // Using this action establishes its feature's while-active state (Rage).
    ...(activatesKey && !action.maintainsActiveKey ? { activatesKey } : {}),
    ...(activationEndsEarlyOn?.length ? { activationEndsEarlyOn } : {}),
    ...(activeTurnBoundary ? { activeTurnBoundary } : {}),
    ...(action.grantsNextAttackAdvantage
      ? { grantsNextAttackAdvantage: true as const }
      : {}),
    ...(action.locksMovement ? { locksMovement: true as const } : {}),
    ...actionTurnConstraints(action),
    ...(action.maintainsActiveKey
      ? { maintainsActiveKey: action.maintainsActiveKey }
      : {}),
    ...(action.economyCategory ? { economyCategory: action.economyCategory } : {}),
    ...(action.targetMark
      ? {
          standingEffect: {
            sourceId,
            sourceKind: "feature" as const,
            activeKey: activatesKey ?? sourceId,
            markScope: action.targetMark.scope,
            targetAffinity: action.targeting?.affinity ?? ("enemy" as const),
            ...(action.targeting?.excludeSelf ? { excludeSelf: true } : {}),
            ...(action.targetMark.maxRounds !== undefined
              ? { maxRounds: action.targetMark.maxRounds }
              : {}),
          },
        }
      : {}),
  };
}

function actionTurnConstraints(
  action: Pick<
    SrdActionDef,
    | "requiresActionThisTurn"
    | "requiresOutcomeThisTurn"
    | "requiresActionCategoryThisTurn"
    | "maxUsesPerTurn"
  >
): Pick<
  ResolvedAction,
  | "requiresActionThisTurn"
  | "requiresOutcomeThisTurn"
  | "requiresActionCategoryThisTurn"
  | "maxUsesPerTurn"
> {
  return {
    ...(action.requiresActionThisTurn
      ? { requiresActionThisTurn: action.requiresActionThisTurn }
      : {}),
    ...(action.requiresOutcomeThisTurn
      ? { requiresOutcomeThisTurn: action.requiresOutcomeThisTurn }
      : {}),
    ...(action.requiresActionCategoryThisTurn
      ? { requiresActionCategoryThisTurn: action.requiresActionCategoryThisTurn }
      : {}),
    ...(action.maxUsesPerTurn !== undefined
      ? { maxUsesPerTurn: action.maxUsesPerTurn }
      : {}),
  };
}

/** Ordinary equipment actions use the same authored action projection and tracker
 * transaction as features. The resolver has no item-id branch; the catalogue owns
 * action economy, targeting, effect and use count. */
function resolveEquipmentActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const actions: RawResolvedAction[] = [];
  for (const ref of character.character.equipment) {
    if ("custom" in ref || (ref.quantity ?? 1) <= 0) continue;
    const item = getEquipment(ref.srdId);
    if (!item?.mechanics?.actions?.length) continue;
    const tracker = item.mechanics.tracker;
    const trackerId = tracker ? `equipment:${item.id}` : undefined;
    const total = tracker ? resolveTrackerTotal(tracker.total, character) : 0;
    const used = trackerId ? (character.session.trackers[trackerId]?.used ?? 0) : 0;
    for (const [index, action] of item.mechanics.actions.entries()) {
      const copies = ref.quantity ?? 1;
      const summary: RawActionSummary = {
        effect: srdEffectText("equipment", item.id),
        ...(tracker
          ? {
              uses: {
                current: Math.max(0, total - used),
                total,
                isPool: tracker.isPool,
                unit: tracker.unit,
              },
            }
          : item.isConsumable
            ? // The copies left (Basic Poison's vials), as a potion's card counts them.
              { uses: { current: copies, total: copies, stock: true } }
            : {}),
      };
      applyActionEffectSummary(
        summary,
        featureActionActivity(action, { owner: "equipment", ownerId: item.id, index }),
        item.id,
        character,
        ctx,
        ctx.level
      );
      const id = `equipment-action-${item.id}-${action.id ?? index}`;
      actions.push({
        id,
        name: srdText("equipment", item.id, "name"),
        description: srdText("equipment", item.id, "description"),
        type: action.type,
        // The state the item's action lights (Basic Poison's coat), as a feature's.
        ...featureActionRowFacts(action, item.id, featureActivation(item.grants)),
        // A consumable with no use pool of its own spends one copy per use.
        ...(!tracker && item.isConsumable ? { costEquipment: item.id } : {}),
        source: "feature",
        spellLevel: null,
        concentration: false,
        summary,
        costsSlot: false,
        ...(trackerId
          ? {
              costTracker: trackerId,
              trackerCost: action.trackerCost ?? 1,
              costTrackerIsPool: tracker?.isPool,
              costTrackerUnit: tracker?.unit,
            }
          : {}),
        pinned: ctx.pinnedSet.has(id),
        defaultPinned: false,
      });
    }
  }
  return actions;
}

/** Invocation id → row, for the 1c invocation-action pass below (mirrors the
 *  `INVOCATION_BY_ID` lookup `resolve-grant-sources.ts` builds for the grant seam). */
const INVOCATION_BY_ID = new Map(SRD_INVOCATIONS.map((inv) => [inv.id, inv]));

/**
 * Section 1 + 1b + 1c — feature actions: SRD class-feature / feat
 * `mechanics.actions`, inline custom-feature actions, race-trait actions, and
 * invocation actions (which live outside `features[]`). Each row's uses/die/
 * cost is gated on its OWNING tracker (the own-feature override, the primary
 * tracker, or a cross-feature reference).
 */
function resolveFeatureActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const { charData, session, pinnedSet } = ctx;
  const actions: RawResolvedAction[] = [];

  // 1. Feature actions (from mechanics.actions)
  for (const featureRef of charData.features) {
    if ("custom" in featureRef) {
      if (featureRef.actions) {
        // A homebrew feature's grants make its action an activation exactly as
        // a catalogue feature's do (a homebrew stance entered by its action).
        const customGrants = homebrewFeatureGrants(featureRef);
        const activation = featureActivation(customGrants);
        for (const [index, stored] of featureRef.actions.entries()) {
          // The stored action is read only through its one validator: a field
          // the schema rejects is out of play, the stored action untouched.
          const a = homebrewActionDef(stored);
          const id = `custom-${featureRef.instanceId}-${a.id ?? a.type}`;
          // Build summary from custom feature data. Custom content carries a
          // single user string (no translation); surface it in both locales so
          // the LocaleText contract holds.
          const summary: RawActionSummary = {};
          // Custom user text (no translation) — emit the full string; the
          // presenter's budget gate OMITS (never slices) a line that doesn't
          // fit the collapsed card, and the full text stays in the accordion.
          summary.effect = customText(stored.description);
          // Check for custom trackers
          const cTracker =
            featureRef.trackers?.find((tracker) => tracker.id === a.costTracker) ??
            featureRef.trackers?.[0];
          if (cTracker) {
            const total = resolveTrackerTotal(cTracker.total, character);
            const used = session.trackers[cTracker.id]?.used ?? 0;
            summary.uses = {
              current: Math.max(0, total - used),
              total,
              isPool: cTracker.isPool,
              unit: cTracker.unit,
            };
            if (cTracker.die) summary.die = cTracker.die;
          }
          applyActionEffectSummary(
            summary,
            featureActionActivity(
              a,
              {
                owner: "custom-feature",
                ownerId: featureRef.instanceId,
                index,
              },
              customGrants
            ),
            `custom-${featureRef.instanceId}`,
            character,
            ctx,
            ctx.level
          );
          // CQ8 — honor ActionData.costTracker / trackerCost (added in the
          // unification). If the custom action doesn't specify a costTracker
          // but the feature has trackers, fall back to the first one (mirrors
          // SRD-feature behavior).
          actions.push({
            id,
            name: customText(stored.label || featureRef.title),
            type: a.type,
            source: "feature",
            spellLevel: null,
            concentration: false,
            summary,
            costsSlot: false,
            costTracker: a.costTracker ?? featureRef.trackers?.[0]?.id,
            trackerCost: a.trackerCost,
            costTrackerIsPool: cTracker?.isPool,
            costTrackerUnit: cTracker?.unit,
            pinned: pinnedSet.has(id),
            defaultPinned: false,
            description: customText(stored.description),
            ...featureActionRowFacts(a, featureRef.instanceId, activation),
          });
        }
      }
      continue;
    }

    const srdFeature = getSrdFeatureSource(featureRef.srdId);
    if (!srdFeature?.mechanics?.actions) continue;
    // The catalogue base key for this feature's strings (name/desc/action descs).
    const featRef = srdRefForFeatureSource(srdFeature);

    const activation = featureActivation(
      "grants" in srdFeature ? srdFeature.grants : undefined
    );

    // B2 — a CLASS feature's tracker + scaling dice scale by its OWNING-class
    // level (Wild Shape uses scale with Druid level, not the total; Divine Spark's
    // d8 count is the Cleric level); a feat / race trait falls back to the total
    // level. The SAME `featureScalingLevel` the rail + short-rest + S11 dice use.
    // The PB-derived feature save DC uses the TOTAL level (`ctx.level`) inside the
    // shared `applySaveAttackSummary`.
    const scalingLevel = featureScalingLevel(featureRef.srdId, character);
    const resolvedTracker = srdFeature.mechanics.tracker
      ? resolveTrackerSpec(srdFeature.mechanics.tracker, scalingLevel)
      : undefined;

    let actionIndex = -1;
    for (const authoredAction of srdFeature.mechanics.actions) {
      actionIndex += 1;
      // A stored override is the player's text: only the fields its schema
      // accepts merge over the catalogue action (`homebrewActionOverride`).
      const storedOverride =
        featureRef.actionOverrides?.find(
          (candidate) => candidate.id && candidate.id === authoredAction.id
        ) ?? featureRef.actionOverrides?.[actionIndex];
      const actionOverride = storedOverride
        ? homebrewActionOverride(storedOverride)
        : undefined;
      const action = { ...authoredAction, ...actionOverride } as SrdActionDef &
        Partial<Pick<ActionData, "label" | "description">>;
      if (
        action.maintainsActiveKey &&
        !sessionActiveKeys(session).has(action.maintainsActiveKey)
      )
        continue;
      const id = `${srdFeature.id}-${action.id ?? action.type}`;
      // Build structured summary for feature action
      const summary: RawActionSummary = {};

      // Effect = the authored one-line summary when the catalogue carries one,
      // else the description (the srdEffectText chooser — never sliced).
      // Keyed by the composite catalogue key `<featKey>.mechanics.actions.<i>`.
      const actionDescKey = srdKey(
        featRef.key,
        "mechanics",
        "actions",
        String(actionIndex)
      );
      summary.effect = actionOverride?.description
        ? customText(actionOverride.description)
        : srdEffectText(featRef.kind, actionDescKey);

      // Per-action NAME — a feature whose mechanics declare MULTIPLE distinct
      // actions (e.g. Polearm Master: a Bonus-Action "Pole Strike" + a Reaction
      // "Reactive Strike") names each card by its own `name` field on the action's
      // catalogue key, so the two cards read as the two SEPARATE abilities they are
      // instead of both inheriting the feat name (the "appears twice" report). The
      // name is a FACT gate via `srdEn`: present ⇒ the per-action name; absent ⇒ the
      // feature name (single-action features keep one card titled by the feature).
      const actionNameEn = srdEn(featRef.kind, actionDescKey, "name");
      const actionName: LocText = actionOverride?.label
        ? customText(actionOverride.label)
        : actionNameEn
          ? srdText(featRef.kind, actionDescKey, "name")
          : featLoc(srdFeature, "name");

      // `costTrackerOverride` binds THIS action to a specific tracker on its own
      // feature (Psi Warrior Telekinetic Movement → the recharge gate) instead
      // of the primary `mechanics.tracker`. Honored only when the named extra
      // tracker actually exists; otherwise the primary tracker applies (the cost
      // is never silently dropped).
      const overrideExtra =
        action.costTrackerOverride !== undefined &&
        "extraTrackers" in srdFeature.mechanics
          ? srdFeature.mechanics.extraTrackers?.find(
              (e) => e.id === action.costTrackerOverride
            )
          : undefined;

      // If a tracker exists, show uses remaining + die. The override extra wins
      // over the primary tracker for the uses/die summary.
      if (overrideExtra && !action.maintainsActiveKey) {
        const extra = resolveTrackerSpec(overrideExtra, scalingLevel);
        const total = resolveTrackerTotal(extra.total, character, scalingLevel);
        const used = session.trackers[overrideExtra.id]?.used ?? 0;
        summary.uses = {
          current: Math.max(0, total - used),
          total,
          isPool: extra.isPool,
          unit: extra.unit,
        };
        if (extra.die) summary.die = extra.die;
      } else if (resolvedTracker && !action.maintainsActiveKey) {
        const effectiveTracker = applyTrackerOverrides(
          resolvedTracker,
          featureRef.trackerOverrides
        );
        const total = resolveTrackerTotal(
          effectiveTracker.total,
          character,
          scalingLevel
        );
        const used = session.trackers[srdFeature.id]?.used ?? 0;
        summary.uses = {
          current: Math.max(0, total - used),
          total,
          isPool: effectiveTracker.isPool,
          unit: effectiveTracker.unit,
        };
        if (effectiveTracker.die) {
          summary.die = effectiveTracker.die;
        }
      }

      // Trigger for reactions (replaces verbose effect) — the STRUCTURED
      // `action.trigger` token (golden rule 7), localized at the render edge via
      // `combat.reactionTrigger_<token>`. No English prose is parsed: the engine
      // emits a stable id; a reaction without a token simply shows no trigger line.
      if (action.type === "reaction") {
        if (action.trigger) {
          summary.trigger = uiText(`combat.reactionTrigger_${action.trigger}`);
        }
        // Don't show effect text for reactions — trigger + name is enough
        summary.effect = undefined;
      }

      // G23 — Tactical Mind: spend a Second Wind use to add 1d10 to a FAILED
      // ability check (refunded if the check still fails). Carried verbatim onto
      // the summary; the die is roll-entry (golden rule 21) and the presenter
      // composes the localized "spend → +1d10 to a failed check (refunded on a
      // fail)" line. The Second Wind uses + the d10 show via the `costTracker`
      // pool block below.
      if (action.rollEffect) summary.rollEffect = action.rollEffect;
      if (action.checkBonus) {
        summary.checkBonus = {
          dice: action.checkBonus.dice,
          refundOnFail: action.checkBonus.refundOnFail ?? false,
        };
      }

      applyActionEffectSummary(
        summary,
        featureActionActivity(
          action,
          "raceId" in srdFeature
            ? {
                owner: "race-trait",
                ownerId: `${srdFeature.raceId}:${srdFeature.id}`,
                index: actionIndex,
              }
            : {
                owner: "category" in srdFeature ? "feat" : "class-feature",
                ownerId: srdFeature.id,
                index: actionIndex,
              },
          "grants" in srdFeature ? srdFeature.grants : undefined
        ),
        featureRef.srdId,
        character,
        ctx,
        scalingLevel
      );

      // Determine cost tracker: an own-feature override (Telekinetic Movement
      // gate), the feature's own primary tracker, or a cross-feature reference.
      let actionCostTracker: string | undefined;
      let actionCostIsPool: boolean | undefined;
      let actionCostUnit: TrackerUnit | undefined;

      if (overrideExtra && !action.maintainsActiveKey) {
        // Bound to a specific extra tracker on this feature.
        actionCostTracker = overrideExtra.id;
        actionCostIsPool = overrideExtra.isPool;
        actionCostUnit = overrideExtra.unit;
      } else if (resolvedTracker && !action.maintainsActiveKey) {
        // Feature has its own tracker — use it
        actionCostTracker = srdFeature.id;
        actionCostIsPool = resolvedTracker.isPool;
        actionCostUnit = resolvedTracker.unit;
      } else if (action.costTracker && !action.maintainsActiveKey) {
        // Action references another feature's tracker (e.g. monk-focus)
        actionCostTracker = action.costTracker;
        const crossFeature = getSrdFeatureSource(action.costTracker);
        if (crossFeature?.mechanics?.tracker) {
          actionCostIsPool = crossFeature.mechanics.tracker.isPool;
          actionCostUnit = crossFeature.mechanics.tracker.unit;
          // Also show uses remaining from the cross-referenced tracker —
          // scaled on the CROSS-REFERENCED tracker's OWNING-class level (B2),
          // not the total. A Monk 5 / Rogue 3 Flurry-of-Blows card references
          // the Focus pool: it must read 5 (Monk level), matching the Focus
          // tracker card + rail, never 8 (total). The SAME owning-class
          // resolver the rail + own-feature action card + short-rest use, fed
          // the cross-referenced feature id (`action.costTracker`).
          const crossTotal = resolveTrackerTotal(
            crossFeature.mechanics.tracker.total,
            character,
            featureScalingLevel(action.costTracker, character)
          );
          const crossUsed = session.trackers[action.costTracker]?.used ?? 0;
          summary.uses = {
            current: Math.max(0, crossTotal - crossUsed),
            total: crossTotal,
            isPool: crossFeature.mechanics.tracker.isPool,
            unit: crossFeature.mechanics.tracker.unit,
          };
          const crossSpec = resolveTrackerSpec(
            crossFeature.mechanics.tracker,
            featureScalingLevel(action.costTracker, character)
          );
          if (crossSpec.die) summary.die = crossSpec.die;
        }
      }

      // USE-APPLIES — deterministic side-effects this action grants on use
      // (a same-source slot-gated temp-hp grant matching this action's economy
      // type). Read from the feature's own grants ("grants" in srdFeature).
      const srdUseEffects = resolveActionUseEffects(
        "grants" in srdFeature ? srdFeature.grants : undefined,
        action.type,
        character,
        srdFeature.id
      );

      actions.push({
        id,
        name: actionName,
        type: action.type,
        source: "feature",
        spellLevel: null,
        concentration: false,
        summary,
        costsSlot: false,
        costTracker: actionCostTracker,
        ...("formRule" in srdFeature && srdFeature.formRule
          ? { assumesForm: srdFeature.id }
          : {}),
        ...("grants" in srdFeature &&
        (srdFeature.grants ?? []).some(
          (grant) =>
            grant.type === "free-cast-from-list" &&
            (grant.trackerId ?? srdFeature.id) === actionCostTracker
        )
          ? { castPoolSourceId: srdFeature.id }
          : {}),
        costTrackerIsPool: actionCostIsPool,
        costTrackerUnit: actionCostUnit,
        trackerCost: action.trackerCost,
        pinned: pinnedSet.has(id),
        defaultPinned: false,
        description: actionOverride?.description
          ? customText(actionOverride.description)
          : featLoc(srdFeature, "description"),
        ...featureActionRowFacts(action, srdFeature.id, activation),
        // USE-APPLIES — deterministic effects this action auto-applies on use
        // (a slot-gated same-source temp-hp grant: Chef's PB temp HP).
        ...(srdUseEffects.length ? { useEffects: srdUseEffects } : {}),
      });
    }
  }

  // 1b. Race-trait actions (Orc Adrenaline Rush = bonus-action Dash + PB temp HP).
  // Race traits live OUTSIDE features[], so their `mechanics.actions` are surfaced
  // here, mirroring the SRD-feature branch and gated on the trait's own tracker
  // (the `race:<id>:<trait.id>` id the trait's tracker + session state share).
  const raceForActions = getRace(charData.race) ?? getRace(charData.race.toLowerCase());
  if (raceForActions) {
    for (const trait of raceForActions.traits) {
      if (!trait.mechanics?.actions?.length) continue;
      // `race:<id>:<trait.id>` — the persisted session id (live data); the third
      // segment is the trait's stable slug, never an English display name (GR 12+22).
      const trackerId = raceTraitSessionId(raceForActions.id, trait);
      const tspec = trait.mechanics.tracker
        ? resolveTrackerSpec(trait.mechanics.tracker, totalLevel(charData))
        : undefined;
      let raceActionIndex = -1;
      for (const action of trait.mechanics.actions) {
        raceActionIndex += 1;
        // S11b — a form-gated sub-action (Necrotic Shroud's CHA save) surfaces ONLY
        // when its bundle option is the active selection; the other forms force no
        // save. The index still advanced above so the remaining actions' i18n keys
        // stay stable.
        if (
          action.requiresBundleOption &&
          session.grantBundleChoices?.[action.requiresBundleOption.bundleKey] !==
            action.requiresBundleOption.optionId
        ) {
          continue;
        }
        const id = `${trackerId}-${action.id ?? action.type}`;
        const summary: RawActionSummary = {
          // Effect = the trait action's summary-or-description ref (never sliced).
          effect: srdEffectText(
            "race",
            raceActionKey(raceForActions.id, trait, raceActionIndex)
          ),
        };
        // A reaction's structured trigger token, as the feature and invocation
        // branches emit it.
        if (action.type === "reaction" && action.trigger) {
          summary.trigger = uiText(`combat.reactionTrigger_${action.trigger}`);
        }
        if (tspec) {
          const total = resolveTrackerTotal(tspec.total, character);
          const used = session.trackers[trackerId]?.used ?? 0;
          summary.uses = {
            current: Math.max(0, total - used),
            total,
            isPool: tspec.isPool,
            unit: tspec.unit,
          };
        }
        applyActionEffectSummary(
          summary,
          featureActionActivity(
            action,
            {
              owner: "race-trait",
              ownerId: `${raceForActions.id}:${trait.id}`,
              index: raceActionIndex,
            },
            trait.grants
          ),
          trait.id,
          character,
          ctx,
          ctx.level
        );
        // G14 — the TRANSFORM action (a species revelation's Bonus Action,
        // the activation that picks the form) surfaces the ACTIVE form's
        // once-per-turn +PB `attack-or-spell` rider as a self-side reminder chip:
        // it isn't weapon-bound, so the weapon rows DELIBERATELY skip it and it
        // would otherwise render nowhere. Gated on the active bundle choice, so the
        // chip appears only while a form is up — and shows the chosen form's type
        // (Radiant / Necrotic).
        if (action.type === "bonus") {
          const formRiders = resolveActiveFormRiders(
            trait,
            session,
            charData,
            raceTraitLoc(raceForActions.id, trait, "name")
          );
          if (formRiders.length) summary.extraDamage = formRiders;
        }
        // Per-action NAME, as the feat branch does: a trait whose actions are
        // distinct abilities (Giant Ancestry's six boons) titles each row by its
        // own catalogue `name`; otherwise the row carries the trait name.
        const raceActionNameKey = raceActionKey(
          raceForActions.id,
          trait,
          raceActionIndex
        );
        actions.push({
          id,
          name: srdEn("race", raceActionNameKey, "name")
            ? srdText("race", raceActionNameKey, "name")
            : raceTraitLoc(raceForActions.id, trait, "name"),
          type: action.type,
          source: "feature",
          spellLevel: null,
          concentration: false,
          summary,
          costsSlot: false,
          costTracker: tspec ? trackerId : action.costTracker,
          costTrackerIsPool: tspec?.isPool,
          costTrackerUnit: tspec?.unit,
          trackerCost: action.trackerCost,
          pinned: pinnedSet.has(id),
          defaultPinned: false,
          description: raceTraitLoc(raceForActions.id, trait, "description"),
          ...(action.economyCategory ? { economyCategory: action.economyCategory } : {}),
          ...actionTurnConstraints(action),
          // USE-APPLIES — Orc Adrenaline Rush: the bonus-action Dash grants PB
          // temp HP (its same-trait `temp-hp` grant carries `slot: "bonus"`).
          ...(() => {
            const eff = resolveActionUseEffects(
              trait.grants,
              action.type,
              character,
              trackerId
            );
            return eff.length ? { useEffects: eff } : {};
          })(),
        });
      }
    }
  }

  // 1c. Invocation actions (Gaze of Two Minds, …). Invocations live outside
  // `features[]` on the flattened per-class-entry `invocationChoices`
  // (`allEntryPicks`), so their `mechanics.actions` are surfaced here —
  // mirroring the race-trait branch (1b) field-for-field (own-tracker aside:
  // no invocation declares one, see the type doc in `data/invocations.ts`).
  // Every invocation is Warlock-only, so the owning-class scaling level is
  // always the character's Warlock level (falls back to the total, matching
  // `featureScalingLevel`'s own defensive fallback, for the unreachable edge
  // case of a stray pick surviving a full Warlock respec).
  const knownInvocationIds = allEntryPicks(charData, "invocationChoices");
  if (knownInvocationIds.length > 0) {
    const warlockLevel = classEntryLevel(charData, "warlock") || totalLevel(charData);
    for (const invId of knownInvocationIds) {
      const inv = INVOCATION_BY_ID.get(invId);
      if (!inv?.mechanics?.actions?.length) continue;
      let invActionIndex = -1;
      for (const action of inv.mechanics.actions) {
        invActionIndex += 1;
        const id = `${inv.id}-${action.id ?? action.type}`;
        const summary: RawActionSummary = {
          effect: srdEffectText(
            "invocation",
            srdKey(inv.id, "mechanics", "actions", String(invActionIndex))
          ),
        };
        if (action.type === "reaction") {
          if (action.trigger) {
            summary.trigger = uiText(`combat.reactionTrigger_${action.trigger}`);
          }
          summary.effect = undefined;
        }
        applyActionEffectSummary(
          summary,
          featureActionActivity(
            action,
            { owner: "invocation", ownerId: inv.id, index: invActionIndex },
            inv.grants
          ),
          inv.id,
          character,
          ctx,
          warlockLevel
        );
        actions.push({
          id,
          name: srdText("invocation", inv.id, "name"),
          type: action.type,
          source: "feature",
          spellLevel: null,
          concentration: false,
          summary,
          costsSlot: false,
          costTracker: action.costTracker,
          trackerCost: action.trackerCost,
          pinned: pinnedSet.has(id),
          defaultPinned: false,
          description: srdText("invocation", inv.id, "description"),
          ...(action.economyCategory ? { economyCategory: action.economyCategory } : {}),
          ...actionTurnConstraints(action),
          ...(() => {
            const eff = resolveActionUseEffects(
              inv.grants,
              action.type,
              character,
              inv.id
            );
            return eff.length ? { useEffects: eff } : {};
          })(),
        });
      }
    }
  }

  return actions;
}

const MANEUVER_BY_ID = new Map(SRD_MANEUVERS.map((m) => [m.id, m]));

/** The economies a granted action's source already has a `mechanics.actions` row
 *  for: a granted action of one of them is that row's duplicate (Superior
 *  Hunter's Defense), the rule the catalogue applies too. */
function ownRowEconomies(sourceId: string): Set<ActionType> {
  const actions =
    getSrdFeatureSource(sourceId)?.mechanics?.actions ??
    INVOCATION_BY_ID.get(sourceId)?.mechanics?.actions ??
    [];
  return new Set(actions.map((action) => action.type));
}

/** A granted action's name: the maneuver's catalogue name, the grant's own name,
 *  else its source feature's (an SRD grant whose catalogue entry has none). */
function grantedActionName(granted: GrantedAction): LocText {
  if (MANEUVER_BY_ID.has(granted.sourceId)) {
    return srdText("maneuver", granted.sourceId, "name");
  }
  const { name } = granted;
  if ("srd" in name && !srdEn(name.srd.kind, name.srd.key, name.srd.field)) {
    return featureNameLoc(granted.sourceId);
  }
  return name;
}

/**
 * A character's granted actions — the option a choice bundle holds (Horde
 * Breaker under Hunter's Prey), each learned maneuver, a homebrew grant — as
 * board rows, read from their Activities: the economy, the once-per-turn cap,
 * the trigger, the tracker each use spends (with its uses and die), the save a
 * target rolls and, for a maneuver, the DC (8 + PB + the better of STR and DEX)
 * with its lines and the roll its Superiority Die adds to. The aggregate holds
 * only the chosen bundle option, so the row follows the player's pick. A granted
 * action whose source already has a row of its economy adds nothing.
 */
export function grantedActionRows(
  character: CharacterDoc,
  grantedActions: ReadonlyArray<GrantedAction> = aggregateCharacterGrants(
    character.character,
    character.session
  ).grantedActions
): RawResolvedAction[] {
  const { character: charData, session } = character;
  const pinned = new Set(session.pinnedActions);
  const activities = grantedActionActivities(grantedActions);
  const rows: RawResolvedAction[] = [];
  // An action a trigger rule offers (moving Vow of Enmity) is its own row even when
  // its source has a row of that economy: the offer names it.
  const offered = new Set(
    aggregateForCharacter(character).triggers.flatMap((rule) =>
      rule.do.kind === "offer" ? [`${rule.sourceId}:${rule.do.actionId}`] : []
    )
  );
  grantedActions.forEach((granted, index) => {
    const activity = activities[index];
    if (!activity) return;
    if (
      ownRowEconomies(granted.sourceId).has(granted.slot) &&
      !offered.has(`${granted.sourceId}:${granted.id ?? ""}`)
    )
      return;
    const maneuver = MANEUVER_BY_ID.get(granted.sourceId);
    const type = actionTypeOf(activity.cost) ?? granted.slot;
    const summary: RawActionSummary = {};
    const effect = maneuver
      ? srdEffectText("maneuver", maneuver.id)
      : granted.description;
    // A reaction reads by its trigger, as a feature reaction does.
    if (effect && !(type === "reaction" && granted.trigger)) summary.effect = effect;
    if (granted.trigger) summary.trigger = granted.trigger;

    const pay = activity.cost.pay?.find((cost) => cost.kind === "tracker");
    const trackerId = pay?.kind === "tracker" ? pay.trackerId : undefined;
    const tracker = trackerId
      ? getSrdFeatureSource(trackerId)?.mechanics?.tracker
      : undefined;
    if (trackerId && tracker) {
      const scalingLevel = featureScalingLevel(trackerId, character);
      const spec = resolveTrackerSpec(tracker, scalingLevel);
      const total = resolveTrackerTotal(spec.total, character, scalingLevel);
      summary.uses = {
        current: Math.max(0, total - (session.trackers[trackerId]?.used ?? 0)),
        total,
        isPool: spec.isPool,
        unit: spec.unit,
      };
      if (spec.die) summary.die = spec.die;
    }
    if (maneuver?.dieAddsTo && summary.die) summary.dieAddsTo = maneuver.dieAddsTo;

    if (activity.save) {
      summary.saveAbility = activity.save.ability;
      const scores = combatAbilityScores(character);
      const level = totalLevel(charData);
      const pbOverride = charData.proficiencyBonusOverride;
      const dc = activity.save.dc;
      if (maneuver) {
        const { STR, DEX } = scores;
        summary.saveDC = maneuverSaveDc(STR, DEX, level, pbOverride);
        summary.saveDcParts = maneuverSaveDcBreakdown(STR, DEX, level, pbOverride);
      } else if (dc?.kind === "ability") {
        // "DC 8 plus your Constitution modifier and Proficiency Bonus".
        const score = scores[dc.ability];
        summary.saveDC = featureSaveDc(level, score, pbOverride);
        summary.saveDcParts = featureSaveDcBreakdown(
          level,
          dc.ability,
          score,
          pbOverride
        );
      }
    }

    const description = maneuver
      ? srdText("maneuver", maneuver.id, "description")
      : granted.description;
    const move = activity.effects.find((effect) => effect.kind === "self-move");
    rows.push({
      id: activity.id,
      name: grantedActionName(granted),
      ...(move?.kind === "self-move"
        ? {
            selfMove: {
              fraction: move.fraction,
              ...(move.noOpportunityAttacks
                ? { noOpportunityAttacks: true as const }
                : {}),
            },
          }
        : {}),
      type,
      source: "feature",
      spellLevel: null,
      concentration: false,
      summary,
      costsSlot: false,
      ...(pay?.kind === "tracker"
        ? {
            costTracker: pay.trackerId,
            ...(pay.amount !== undefined ? { trackerCost: pay.amount } : {}),
            ...(tracker?.isPool ? { costTrackerIsPool: true } : {}),
            ...(tracker?.unit ? { costTrackerUnit: tracker.unit } : {}),
          }
        : {}),
      ...(activity.cost.maxUsesPerTurn !== undefined
        ? { maxUsesPerTurn: activity.cost.maxUsesPerTurn }
        : {}),
      ...(granted.requiresActionThisTurn
        ? { requiresActionThisTurn: granted.requiresActionThisTurn }
        : {}),
      pinned: pinned.has(activity.id),
      defaultPinned: false,
      ...(description ? { description } : {}),
    });
  });
  return rows;
}

/**
 * Section 2 — spells → combat actions. Filters to the spells the character can
 * actually cast on their turn (`isSpellCombatCastable`), resolves the per-spell
 * attack/DC and the spell-damage / heal / damage-type-override / component-waiver
 * riders (aggregated once), and surfaces custom (homebrew) spells too.
 */
/** The Spell Scroll magic item (its spell is on the copy, `scrollSpell`). */
const SPELL_SCROLL_ID = "spell-scroll";

/**
 * Spell Scrolls (edge-case M13): a scroll of a spell on one of the character's class
 * lists casts it without a slot or Material components, and is used up (the item's
 * quantity, the `equipment` cost, as a potion). The cast is the spell's own action,
 * resolved as if the spell were prepared, so its targets, save, damage and
 * Concentration are the same. A spell above the levels the character can cast needs
 * a spellcasting ability check, DC 10 + its level, which the card says.
 */
function resolveScrollActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const lists = new Set(
    casterClassAbilities(character.character).map((c) => c.spellListId)
  );
  if (lists.size === 0) return [];
  const highestSlot = Math.max(
    0,
    ...character.character.spellSlots.map((slot) => slot.level)
  );
  const out: RawResolvedAction[] = [];
  for (const itemRef of character.character.equipment) {
    if ("custom" in itemRef || itemRef.srdId !== SPELL_SCROLL_ID) continue;
    if ((itemRef.quantity ?? 1) <= 0 || !itemRef.scrollSpell) continue;
    const spell = spellIndex.get(itemRef.scrollSpell);
    if (!spell?.classes.some((classId) => lists.has(classId))) continue;
    const reading: CharacterDoc = {
      ...character,
      character: {
        ...character.character,
        spells: [{ srdId: spell.id, prepared: true }],
      },
    };
    const cast = resolveSpellActions(reading, {
      ...ctx,
      charData: reading.character,
    }).find((action) => action.spellId === spell.id && !action.summary.recurringUse);
    if (!cast) continue;
    const fromScroll = { ...cast };
    // No slot to pay or keep: the scroll is the cost.
    delete fromScroll.refund;
    delete fromScroll.slotLevel;
    out.push({
      ...fromScroll,
      id: `item-scroll-${spell.id}`,
      source: "feature",
      costsSlot: false,
      costEquipment: itemRef.instanceId ?? `${SPELL_SCROLL_ID}#${spell.id}`,
      summary: {
        ...cast.summary,
        uses: { current: itemRef.quantity ?? 1, total: itemRef.quantity ?? 1 },
      },
      description:
        spell.level > highestSlot
          ? uiText("combat.scrollCheck", { dc: 10 + spell.level })
          : uiText("combat.scrollCast"),
      pinned: ctx.pinnedSet.has(`item-scroll-${spell.id}`),
      defaultPinned: false,
    });
  }
  return out;
}

function resolveSpellActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const { charData, session, level, pinnedSet } = ctx;
  const actions: RawResolvedAction[] = [];

  // 2. Spells → combat actions
  const castAbility = charData.spellcasting?.ability ?? "CHA";
  // D2 — effective score (set-score item floor applied), so a Headband of Intellect
  // wizard's spell rows derive their cast modifier from INT 19.
  const castScore = ctx.abilityScores[castAbility];

  // Spell-damage riders (Draconic Sorcery Elemental Affinity → +CHA on the chosen
  // element, Celestial Radiant Soul → +CHA on Radiant/Fire, Cleric Potent
  // Spellcasting → +WIS on any Cleric cantrip). Aggregated once so each spell row
  // can append the resolved modifier to its damage formula. `while-active` /
  // bundle-gated riders (Elemental Affinity is a chosen bundle option) flow through
  // the same active-feature + bundle-choice context as the weapon-row aggregate.
  // AX exposure audit — the sources are the CANONICAL `resolveAllGrantSources`
  // assembler (features + equipped/attuned items + invocations + background +
  // standing spell buffs), so item-borne casting riders (Rod of the Pact Keeper)
  // reach the combat cards too — previously features+invocations only.
  const activeFeatureKeys = sessionActiveKeys(session);
  const spellGrantAggregate = evaluateGrants(
    [
      ...resolveAllGrantSources(charData, session.itemResources),
      // A fading D20 Test penalty (Raise Dead) lowers the spell attack too.
      ...resolveFadingPenaltySources(session.fadingPenalties),
    ],
    activeFeatureKeys,
    new Map(Object.entries(session.grantBundleChoices ?? {}))
  );

  // Grant-derived bumps to the save DC / spell attack (`spell-save-dc-bonus` /
  // `spell-attack-bonus` — Rod of the Pact Keeper, "+1 to your Sorcerer spells").
  // Added ONLY when no manual override is set (override-first: an override
  // replaces the whole number). Previously aggregated but never consumed.
  const dcGrantBonus = resolveCastingModifier(
    spellGrantAggregate.spellSaveDcBonus,
    primaryClassId(charData)
  );
  const atkGrantBonus = resolveCastingModifier(
    spellGrantAggregate.spellAttackBonus,
    primaryClassId(charData)
  );
  const dc = charData.spellcasting
    ? spellSaveDcWithParts(
        level,
        castAbility,
        castScore,
        dcGrantBonus,
        charData.spellcasting.saveDCOverride,
        charData.proficiencyBonusOverride
      )
    : null;
  const atkBonus = charData.spellcasting
    ? effectiveSpellAttackBonus(
        level,
        castScore,
        atkGrantBonus,
        charData.spellcasting.attackBonusOverride,
        exhaustionOf(session),
        charData.proficiencyBonusOverride
      )
    : null;
  const spellDamageBonuses = spellGrantAggregate.spellDamageBonuses;
  // Heal-amount riders (Cleric Disciple of Life: +2 + spell level) — appended to
  // a healing spell's heal verdict below, mirroring the damage-bonus path.
  const healBonuses = spellGrantAggregate.healBonuses;
  // Spell damage-type overrides (Great Old One Psychic Spells → Psychic) — folded
  // into a damaging spell's damage-type CHOICE chip below.
  const spellDamageTypeOverrides = spellGrantAggregate.spellDamageTypeOverrides;
  // Component waivers (Great Old One Psychic Spells: Enchantment/Illusion without
  // V/S) — marked on the spell's verdict below so the UI can strike them.
  const componentWaivers = spellGrantAggregate.componentWaivers;
  // The casting class scopes a rider (Elemental Affinity → sorcerer); resolved once.
  const castClassId = primaryClassId(charData);
  // Per-class levels — feeds the level-scaled cantrip range bonus (Eldritch
  // Spear: +30 ft × Warlock level). Resolved once.
  const classLevels: Partial<Record<string, number>> = Object.fromEntries(
    charData.classes.map((e) => [e.classId, e.level])
  );

  // Only spells the character can actually cast on their turn belong in the
  // combat panel. For a prepared caster (Cleric/Wizard/…) that excludes
  // unprepared level-1+ spells — cantrips, always-prepared grants, Spell
  // Mastery / Signature picks, and free-cast spells stay castable; known-style
  // casters show their whole list. See `isSpellCombatCastable`.
  const preparedCaster = charData.spellcasting?.preparedCaster === true;

  // Effective spells = stored + always-prepared inferred from grants (subclass
  // expanded spells, species legacy spells like Tiefling Fire Bolt, etc.) — so a
  // granted/inferred spell is castable even when it was never written into
  // `spells[]` (minimal representation; imported docs). Deduped by srd id.
  for (const [spellIndexInBook, spellRef] of resolveEffectiveSpells(
    charData,
    character.session
  ).entries()) {
    const srdId = "custom" in spellRef ? undefined : spellRef.srdId;
    const spell = srdId ? spellIndex.get(srdId) : undefined;

    // ── Custom spell path ────────────────────────────────────────────────────
    if ("custom" in spellRef) {
      // A homebrew spell with structured mechanics is catalogue-shaped spell data
      // and resolves through the SAME cast below; only its words are the player's.
      const homebrew = homebrewSpellData(spellRef);
      if (homebrew) {
        castSpell(homebrew, spellRef, {
          actionId: homebrew.id,
          name: customText(spellRef.name),
          description: customText(spellRef.description),
          ...(spellRef.range ? { range: customText(spellRef.range) } : {}),
          duration: customText(spellRef.duration),
          // Keyed on the spell's stable instanceId, never its (shareable) name.
          concentrationRef: customSpellConcentrationValue(spellRef),
          fields: {
            customSpellIndex: spellIndexInBook,
            customSpellInstanceId: spellRef.instanceId,
            homebrewSpell: homebrew,
          },
        });
        continue;
      }
      const customSpell = spellRef;
      // Unprepared homebrew spell on a prepared caster → not castable in combat.
      if (
        ctx.scope === "combat" &&
        !isSpellCombatCastable({
          level: customSpell.level,
          preparedCaster,
          prepared: customSpell.prepared,
        })
      ) {
        continue;
      }
      const customCastTiming = classifySpellCastingTime(customSpell.castingTime);
      if (ctx.scope === "combat" && customCastTiming === "extended") continue;
      const customActionType: ActionType =
        customCastTiming === "extended" ? "free" : customCastTiming;
      const ct = customSpell.castingTime.toLowerCase();

      // Custom (homebrew) spells carry single user strings (no translation).
      const customSummary: RawActionSummary = {};
      if (customSpell.range) customSummary.range = customText(customSpell.range);
      if (
        customSpell.duration &&
        customSpell.duration.toLowerCase() !== "instantaneous"
      ) {
        customSummary.duration = customText(customSpell.duration);
      }
      customSummary.components = {
        v: customSpell.components.v,
        s: customSpell.components.s,
        m: customSpell.components.m,
      };
      if (customActionType === "reaction") {
        // The lazy 5–40-char match already bounds the phrase at the first
        // period/comma — no hard slice (a mid-word cut is the same sin as an
        // ellipsized subtitle; the trigger is a complete phrase or nothing).
        const match = ct.match(/when\s+(?:you\s+)?(.{5,40}?)(?:\s*\.|,|$)/i);
        if (match?.[1]) {
          customSummary.trigger = customText(match[1].trim());
        }
      }

      // Keyed on the spell's own stable identity — never its (possibly
      // duplicated) display name — so two homebrew spells sharing a name stay
      // distinct without an index-suffix fallback (an index shifts on reorder).
      const customSpellId = `custom-spell-${customSpell.instanceId}`;
      actions.push({
        id: customSpellId,
        name: customText(customSpell.name),
        type: customActionType,
        source: "spell",
        customSpellIndex: spellIndexInBook,
        customSpellInstanceId: customSpell.instanceId,
        castTiming: customCastTiming,
        spellLevel: customSpell.level,
        concentration: customSpell.concentration,
        summary: customSummary,
        costsSlot: customSpell.level > 0,
        ...(customSpell.level > 0 && COUNTERED_SPELL_KEEPS_SLOT
          ? { refund: { on: "countered" as const } }
          : {}),
        slotLevel: customSpell.level > 0 ? customSpell.level : undefined,
        pinned: pinnedSet.has(customSpellId),
        defaultPinned: false,
        description: customText(customSpell.description),
      });
      continue;
    }

    if (!spell) continue;
    castSpell(spell, spellRef, {
      actionId: `spell-${spell.id}`,
      name: srdText("spell", spell.id, "name"),
      description: srdText("spell", spell.id, "description"),
      ...(srdEn("spell", spell.id, "range")
        ? { range: srdText("spell", spell.id, "range") }
        : {}),
      duration: srdText("spell", spell.id, "duration"),
      concentrationRef: spell.id,
      fields: { spellId: spell.id },
    });
  }

  return actions;

  /**
   * One spell's cast row (and its recurring row): a catalogue spell, or a homebrew
   * spell's catalogue-shaped data. `identity` carries what differs — the words
   * (catalogue strings or the player's own), the action key and the Concentration
   * ref; every mechanic is read off the same spell data.
   */
  function castSpell(
    spell: SrdSpellData,
    spellRef: SrdSpellRef | CustomSpell,
    identity: CastSpellIdentity
  ): void {
    const srdRef = "custom" in spellRef ? undefined : spellRef;

    // Unprepared level-1+ spell on a prepared caster → not castable in combat.
    // Cantrips, always-prepared grants, Spell Mastery / Signature picks, and
    // free-cast spells all stay castable (see `isSpellCombatCastable`).
    if (
      ctx.scope === "combat" &&
      !isSpellCombatCastable({
        level: spell.level,
        preparedCaster,
        prepared: spellRef.prepared,
        alwaysPrepared: srdRef?.alwaysPrepared,
        wizardSpellMastery: srdRef?.wizardSpellMastery,
        wizardSignatureSpell: srdRef?.wizardSignatureSpell,
        hasFreeCast: srdRef?.freeCastSource != null,
      })
    ) {
      return;
    }

    // The spell's facts (cost, targets, check, effects, duration) are read off
    // its Activity; the character's numbers and riders are layered on here.
    const activity = activityFromSpell(spell);
    const { cost, target, save } = activity;
    const castTiming: SpellCastTiming =
      cost.economy === "reaction" || cost.economy === "bonus" || cost.economy === "action"
        ? cost.economy
        : "extended";
    if (ctx.scope === "combat" && castTiming === "extended") return;

    // Per-spell casting ability (MULTICLASS RAW + feat/species pins). A
    // Cleric / Wizard's Guiding Bolt uses WIS, their Fireball INT — derived from
    // the spell's owning caster class. Single-class casters resolve to the one
    // ability (== `castAbility`), so `spellDc`/`spellAtkBonus` equal the global
    // `dc`/`atkBonus` and nothing changes. Override-first: a per-spell ability
    // override (Magic Initiate) wins; a GLOBAL DC/attack override still pins the
    // whole number; the class-scoped grant bump matches the OWNING class.
    const spellCastAbility =
      resolveSpellAbility(spellRef, charData, spell.classes) ?? castAbility;
    const spellOwningClassId = spellAbilityPinned(spellRef, charData)
      ? castClassId
      : resolveSpellOwningClassId(spell.classes, charData, castClassId);
    // Recompute when the ability OR the owning class diverges from the primary
    // (B6): the global `dc`/`atkBonus` fold the PRIMARY-class-scoped bump, so a
    // class-scoped grant (Innate Sorcery → `scope:"sorcerer"`, Rod of the Pact
    // Keeper → `scope:"warlock"`) on a non-primary owning class would be dropped —
    // or OVER-counted on a primary-owned spell — if we gated on ability alone.
    const spellDiverges =
      spellCastAbility !== castAbility || spellOwningClassId !== castClassId;
    // D2 — effective score (set-score item floor applied) for a per-spell divergent
    // casting ability (multiclass / item-granted spell with its own ability).
    const spellCastScore = ctx.abilityScores[spellCastAbility];
    const sc = charData.spellcasting;
    // A species/feat-granted spell is a complete casting source even when the
    // character has no class Spellcasting block (Drow Rogue → Faerie Fire,
    // Magic Initiate on a martial, etc.). Derive from the per-spell ability in
    // that case instead of silently dropping the DC/attack bonus. The optional
    // class block contributes only its global manual overrides.
    const recomputeSpellNumbers = spellDiverges || sc == null;
    const spellDc = recomputeSpellNumbers
      ? spellSaveDcWithParts(
          level,
          spellCastAbility,
          spellCastScore,
          resolveCastingModifier(
            spellGrantAggregate.spellSaveDcBonus,
            spellOwningClassId
          ),
          sc?.saveDCOverride,
          charData.proficiencyBonusOverride
        )
      : dc;
    const spellAtkBonus = recomputeSpellNumbers
      ? effectiveSpellAttackBonus(
          level,
          spellCastScore,
          resolveCastingModifier(
            spellGrantAggregate.spellAttackBonus,
            spellOwningClassId
          ),
          sc?.attackBonusOverride,
          exhaustionOf(session),
          charData.proficiencyBonusOverride
        )
      : atkBonus;

    // Extended casts exist on the spellbook surface but claim no turn-economy
    // slot. Combat scope omits them above; `free` is only the compatible action
    // shape for the shared transaction API, not a claim that hours are instant.
    const actionType: ActionType = castTiming === "extended" ? "free" : castTiming;

    // Build structured summary
    const summary: RawActionSummary = {};

    // Range (always useful for positioning) — a spell-catalogue ref. The EN
    // presence is a FACT gate (a blank range emits nothing) via `srdEn`.
    if (identity.range) {
      summary.range = identity.range;
      // Cantrip range bonus (`cantrip-range-bonus` — Eldritch Spear): annotate
      // the printed range with the level-scaled increase. AX exposure audit —
      // previously aggregated but never consumed.
      const rangeBonusFt = resolveCantripRangeBonus(
        spellGrantAggregate.cantripRangeBonuses,
        spell.id,
        classLevels
      );
      if (rangeBonusFt > 0) summary.rangeBonusFt = rangeBonusFt;
    }

    // Weapon-attack cantrip (2024 True Strike) — its entire effect is "make ONE
    // attack with a held weapon, using the spellcasting ability, dealing Radiant
    // OR the weapon's normal type (choice), with level-scaled extra Radiant".
    // Resolve it FIRST so it shapes the attack/damage facets the generic blocks
    // below would otherwise leave bare. Override-first: this only surfaces the
    // facts; a manual per-spell override (UI-owned) wins. No RNG.
    const watCantrip = spell.weaponAttackCantrip;
    if (watCantrip) {
      const resolved = resolveWeaponAttackCantrip(watCantrip, level, spellCastAbility);
      // The attack uses the spellcasting ability → reuse the spell attack bonus.
      if (resolved.attackAbility != null && spellAtkBonus != null) {
        summary.attackBonus = spellAtkBonus;
      }
      // The damage type is the player's choice between Radiant and the wielded
      // weapon's normal type — the weapon's own type isn't known here (it's the
      // weapon the caster holds), so surface the override element as a single
      // choice the renderer can pair with the weapon's type. Mark as a choice.
      summary.damageTypes = [...resolved.damageTypeChoices];
      summary.multiDamageTypeFlavor = "choice";
      const firstChoice = resolved.damageTypeChoices[0];
      if (firstChoice) summary.damageType = firstChoice;
      // Scaling extra Radiant (levels 5/11/17) as an extra-damage chip — the
      // cantrip itself (True Strike) is its provenance.
      if (resolved.extraDamage) {
        summary.extraDamage = [
          {
            dice: resolved.extraDamage.dice,
            damageType: resolved.extraDamage.damageType,
            oncePerTurn: false,
            source: identity.name,
          },
        ];
      }
    }

    // Attack bonus (for attack spells)
    if (activity.attack && spellAtkBonus != null) {
      summary.attackBonus = spellAtkBonus;
      // A spell attack is melee or ranged; "either" is a stat-block weapon's.
      const mode = activity.attack.mode;
      if (mode !== "melee-or-ranged") summary.attackMode = mode;
    }

    // Damage + damage type. A spell's primary damage exposes ONE of three facets
    // (`damageTypeFacet`): a single fixed type, several simultaneous types
    // (Prismatic Spray/Wall, Storm of Vengeance), or a player-chosen set
    // (Chromatic Orb, Dragon's Breath, Glyph of Warding's Explosive Rune).
    // Skipped for weapon-attack cantrips (handled above — their damage IS the
    // wielded weapon's, not a spell facet).
    const primary = primaryDamage(activity);
    const damageFacet = watCantrip ? undefined : damageTypeFacet(primary);
    if (primary && damageFacet) {
      if (damageFacet.kind === "single") {
        summary.damageType = damageFacet.damageType;
      } else {
        // Multi-element / player-choice: carry the full list + the flavor so
        // the (UI-owned) renderer can show every chromatic chip. Keep the legacy
        // `damageType` string set to the FIRST type so existing single-chip
        // consumers still render something meaningful.
        summary.damageTypes = [...damageFacet.damageTypes];
        summary.multiDamageTypeFlavor = damageFacet.kind === "multi" ? "all" : "choice";
        const first = damageFacet.damageTypes[0];
        if (first) summary.damageType = first;
      }
      // Spell damage-type override (Great Old One Psychic Spells → Psychic): the
      // player may deal an alternate type INSTEAD of the spell's own. Fold the
      // in-scope alternates into a damage-type CHOICE chip (reusing the multi/
      // choice rendering) so both the spell's own type and the override are
      // offered. Skipped for "multi" (simultaneous-type) spells, where a single
      // swap can't be shown as a per-type pick without misrepresenting the spell.
      const typeOverrides = resolveSpellDamageTypeOverrides(
        spellDamageTypeOverrides,
        spellOwningClassId
      );
      if (typeOverrides.length > 0 && damageFacet.kind !== "multi") {
        const base =
          damageFacet.kind === "single"
            ? [damageFacet.damageType]
            : [...damageFacet.damageTypes];
        const merged = [...base];
        for (const t of typeOverrides) if (!merged.includes(t)) merged.push(t);
        summary.damageTypes = merged;
        summary.multiDamageTypeFlavor = "choice";
        summary.damageType = merged[0] ?? summary.damageType;
      }
      // Damage dice are the spell's base-level dice — the SAME fact the spell
      // cards read, so both surfaces show identical dice by construction (slot
      // upcast is layered elsewhere). A cantrip die steps up by character level
      // (5/11/17 → ×1/×2/×3/×4); a cantrip whose progression adds BEAMS
      // (Eldritch Blast) keeps its single die and multiplies the instance count.
      const baseDice = primary.dice?.dice;
      const dmgDice = primary.dice?.cantrip
        ? scaleCantripDice(baseDice, level)
        : baseDice;
      if (dmgDice) {
        summary.damage = addsSpellMod(primary.dice)
          ? appendAbilityModToDice(dmgDice, abilityModifier(spellCastScore))
          : dmgDice;
      }
      if (summary.damage && spell.damageDieIfHurt) {
        summary.damageIfHurt = hurtDice(summary.damage, spell.damageDieIfHurt);
      }

      // S12b — a multi-instance spell (Magic Missile 3 darts, Scorching Ray 3
      // rays) carries its instance COUNT so the card shows "N × {damage}". Resolved
      // at the spell's BASE level (the per-slot upcast bump is layered at the cast
      // modal); kept separate from `summary.damage` so a per-instance flat rider
      // folds onto the bare die first, then the UI multiplies.
      const repeats = activity.repeats;
      const instances = repeats?.cantrip
        ? repeats.count * (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1)
        : repeats?.count;
      if (instances && instances > 1) summary.instances = instances;

      // Damage-only outcome facts stay inside the damage facet. The generic AREA
      // shape is projected below because control spells such as Hypnotic Pattern
      // and Faerie Fire have no damage facet but still need free multi-selection.
      if (primary.onSave) summary.damageOnSave = primary.onSave;
      if (primary.onMiss) summary.damageOnMiss = primary.onMiss;
      for (const outcome of spellGrantAggregate.spellDamageOutcomes) {
        if (outcome.scope !== "all" && outcome.scope !== spellOwningClassId) continue;
        if (outcome.cantripOnly && spell.level !== 0) continue;
        if (outcome.damageOnSave) summary.damageOnSave = outcome.damageOnSave;
        if (outcome.damageOnMiss) summary.damageOnMiss = outcome.damageOnMiss;
      }
      if (primary.gate) summary.damageResolution = primary.gate;

      // Dual-damage-instance spells (Ice Storm 2d10 Bldg + 4d6 Cold, Ice Knife
      // 1d10 Prc + 2d6 Cold, Meteor Swarm 20d6 Fire + 20d6 Bldg) carry a SECOND
      // simultaneous instance with different dice the single damageType pair
      // can't represent. Surface its BASE-level dice + type so the combat chip
      // shows the FULL damage (the per-slot upcast is previewed in the cast
      // modal via the shared scaleUpcastDice helper). Both instances always apply.
      const secondary = secondaryDamage(activity);
      const secondaryDice = secondary?.dice?.dice;
      const secondaryType = secondary?.types?.[0];
      if (secondary && secondaryDice && secondaryType) {
        summary.secondaryDamage = {
          dice: secondaryDice,
          damageType: secondaryType,
          ...(secondary.gate ? { resolution: secondary.gate } : {}),
          ...(secondary.area ? { area: true } : {}),
          ...(secondary.onSave ? { damageOnSave: secondary.onSave } : {}),
          ...(secondary.onMiss ? { damageOnMiss: secondary.onMiss } : {}),
        };
      }

      // Spell-damage rider (Elemental Affinity +CHA / Radiant Soul +CHA / Potent
      // Spellcasting +WIS): append the resolved flat modifier to the damage chip
      // when the spell's damage type (and, for `cantripOnly` riders, its being a
      // cantrip) matches. Override-first: a manual per-spell `overrides.damage`
      // pins the whole formula, so the rider is skipped to avoid double-counting.
      // No RNG — we only annotate the formula the player rolls externally.
      const damageOverride =
        typeof srdRef?.overrides?.damage === "string" ? srdRef.overrides.damage : null;
      if (damageOverride != null) {
        summary.damage = damageOverride;
      } else if (summary.damage) {
        const spellTypes: DamageType[] =
          damageFacet.kind === "single"
            ? [damageFacet.damageType]
            : [...damageFacet.damageTypes];
        const oneRollBonus = resolveSpellDamageBonus(
          spellDamageBonuses,
          spellTypes,
          ctx.abilityScores, // D2 — effective scores (set-score floors)
          spellOwningClassId,
          spell.level,
          spell.school
        );
        // Per-cantrip flat damage bonus (`cantrip-damage-bonus` — Agonizing
        // Blast: +CHA mod on the chosen cantrip's damage rolls) applies to every
        // qualifying damage roll, unlike the spell-damage-bonus family above.
        const perRollBonus = resolveCantripDamageBonus(
          spellGrantAggregate.cantripDamageBonuses,
          spell.id,
          ctx.abilityScores // D2 — effective scores (set-score floors)
        );
        if (perRollBonus > 0) summary.damage = `${summary.damage}+${perRollBonus}`;
        if (oneRollBonus > 0) {
          if ((summary.instances ?? 1) > 1) summary.oneRollDamageBonus = oneRollBonus;
          else summary.damage = `${summary.damage}+${oneRollBonus}`;
        }
        // Elemental Adept: the chosen type ignores Resistance, and a 1 on its damage
        // dice counts as a 2 (edge-case family M4).
        const penetrates = spellTypes.filter((type) =>
          spellGrantAggregate.spellResistancePenetration.has(type)
        );
        if (penetrates.length > 0) summary.ignoresResistance = penetrates;
        const spellFloors = spellGrantAggregate.damageDieModifiers.filter(
          (m) =>
            m.mode === "floor" &&
            m.appliesTo === "spell" &&
            m.damageType !== undefined &&
            spellTypes.includes(m.damageType)
        );
        if (spellFloors.length > 0) {
          summary.dieModifiers = [
            ...(summary.dieModifiers ?? []),
            ...spellFloors.map((m) => ({
              mode: "floor" as const,
              ...(m.floorBelow !== undefined ? { floorBelow: m.floorBelow } : {}),
              ...(m.floorTo !== undefined ? { floorTo: m.floorTo } : {}),
              source: featureNameLoc(m.sourceId),
            })),
          ];
        }
      }
    }

    // Extra damage against creature types (Dawn's bonus vs Undead).
    for (const against of effectsOfKind(activity, "damage")) {
      const againstDice = against.dice?.dice;
      const againstType = against.types?.[0];
      if (!against.vsCreatureTypes || !againstDice || !againstType) continue;
      summary.extraDamage = [
        ...(summary.extraDamage ?? []),
        {
          dice: againstDice,
          damageType: againstType,
          oncePerTurn: false,
          targetCreatureTypes: against.vsCreatureTypes,
          source: identity.name,
        },
      ];
    }

    // AREA is target geometry, not a damage capability. Carry it for every area
    // spell — including condition-only/control spells — so a physical-table user
    // freely declares every creature caught without the app pretending to know
    // positions. A true single-target ranged spell remains capped at one.
    if (target?.area) summary.area = true;
    if (target?.primaryOnly) summary.primaryTargetOnly = true;

    // Marked-target rider on a SPELL ATTACK row (Eldritch Blast + Hex, a spell
    // attack + Hunter's Mark). RAW: Hex / Hunter's Mark deal their extra die "each
    // time you hit the target with an attack roll" — a spell attack counts. Surface
    // the SAME while-active marked-target rider the weapon rows show, keyed off the
    // `vsMarkedTarget` flag, on any attack-roll spell. DISPLAY-ONLY chip, never
    // auto-summed (the app models no enemy — the player applies the die on the hit
    // that lands on the marked creature).
    if (activity.attack) {
      const markedRiders = resolveSpellAttackMarkedRiders(
        spellGrantAggregate.damageRiders,
        character
      );
      if (markedRiders.length > 0) {
        summary.extraDamage = [...(summary.extraDamage ?? []), ...markedRiders];
      }
    }

    // G24 — a spell whose damage RE-APPLIES on a self-side cadence (Moonbeam /
    // Spirit Guardians per-turn area save, Flaming Sphere bonus-action move, Call
    // Lightning re-fire) carries its `recurrence` token so the combat card shows a
    // "when it recurs" note. A stable id (golden rule 7) — the presenter
    // localizes it. Informational; the engine tracks no geometry (golden rule 21).
    if (activity.recurrence) summary.recurrence = activity.recurrence;
    if (activity.resolveOnCast === false) summary.resolveOnCast = false;

    // Forced-movement rider (`cantrip-effect-rider` — Repelling Blast: push a
    // Large-or-smaller creature 10 ft on a hit with the chosen cantrip). AX
    // exposure audit — previously aggregated but never consumed. Informational.
    const forcedMovement = resolveCantripForcedMovement(
      spellGrantAggregate.cantripEffectRiders,
      spell.id
    );
    if (forcedMovement) summary.forcedMovement = forcedMovement;

    // Save DC + ability
    if (save && spellDc != null) {
      summary.saveDC = spellDc.total;
      if (spellDc.parts) summary.saveDcParts = spellDc.parts;
      summary.saveAbility = save.ability;
    }

    // Duration (skip "Instantaneous" — not useful info). The "is it instantaneous"
    // test is the STRUCTURED `instantaneous` FACT (golden rule 7 — never branch on
    // prose); the displayed duration is carried as bilingual DATA and localized in
    // the view (R6 §3.3).
    if (!activity.instantaneous) {
      summary.duration = identity.duration;
    }

    // Components (important for Silence, restrained, etc.)
    summary.components = {
      v: cost.components?.v === true,
      s: cost.components?.s === true,
      m: cost.components?.m === true,
    };
    // Component waiver (Great Old One Psychic Spells: cast Enchantment/Illusion
    // Warlock spells without V/S) — mark which of the spell's OWN components the
    // caster may drop, so the UI can strike them. Only flag components the spell
    // actually has.
    const waived = resolveComponentWaiver(
      componentWaivers,
      spell.school,
      castClassId
    ).filter((c) => summary.components?.[c]);
    if (waived.length > 0) summary.componentsWaived = waived;

    // Trigger for reactions (e.g. Counterspell) — the STRUCTURED
    // `spell.reactionTrigger` token (golden rule 7), localized at the render edge
    // via `combat.reactionTrigger_<token>` (the SAME key family the FEATURE-action
    // path uses). No casting-time prose is parsed: the engine emits a stable id; a
    // reaction spell without a token simply shows no trigger line.
    if (actionType === "reaction" && cost.trigger) {
      summary.trigger = uiText(`combat.reactionTrigger_${cost.trigger}`);
      if (cost.triggers) {
        summary.triggers = cost.triggers.map((token) =>
          uiText(`combat.reactionTrigger_${token}`)
        );
      }
    }

    // Healing is an independent capability, not the inverse of damage. Most spells
    // expose one or the other, but Conjure Celestial deliberately lets each target
    // receive damage OR healing in the same resolution. The structured facts remain
    // the sole gate; no spell-name branch or prose parser is involved.
    const heals = effectsOfKind(activity, "heal");
    const heal = heals.find((effect) => effect.fromDamage === undefined);
    const healDice = heal?.dice?.dice;
    if (heal && healDice && !heal.consumable) {
      const baseMod = addsSpellMod(heal.dice) ? abilityModifier(spellCastScore) : 0;
      const healBonus = resolveHealBonus(healBonuses, spellOwningClassId, spell.level);
      const flat = baseMod + healBonus;
      summary.healing = appendAbilityModToDice(healDice, flat);
      const selfHealEntries = spellGrantAggregate.selfHealOnOther.filter(
        (entry) =>
          (entry.scope === "all" || entry.scope === spellOwningClassId) &&
          spell.level >= entry.minSpellLevel
      );
      if (selfHealEntries.length > 0) {
        const perCastLevel = selfHealEntries.filter(
          (entry) => entry.perSpellLevel
        ).length;
        summary.selfHealingOnOther = {
          amount: selfHealEntries.reduce(
            (total, entry) =>
              total + entry.amount + (entry.perSpellLevel ? spell.level : 0),
            0
          ),
          perCastLevel,
        };
      }
      const maximized = spellGrantAggregate.maximizeSpellHealing.some(
        (entry) =>
          (entry.scope === "all" || entry.scope === spellOwningClassId) &&
          spell.level >= entry.minSpellLevel
      );
      if (maximized) summary.healingMode = "maximum";
    }
    const [removal] = effectsOfKind(activity, "end-condition");
    if (removal) {
      summary.conditionRemoval = {
        options: [...removal.options],
        ...(removal.max !== undefined ? { max: removal.max } : {}),
      };
    }
    const [condition] = effectsOfKind(activity, "condition");
    if (condition) {
      summary.conditionApplication = condition.apply;
      stampConditionSource(summary, activity);
    }
    stampTargetStates(summary, activity);
    // A push a failed save takes (Thunderwave): the card's rider line.
    const spellRiders = activity.effects.filter(isRiderEffect);
    if (spellRiders.length > 0) summary.effectRiders = spellRiders;
    if (effectsOfKind(activity, "stabilize").length > 0) summary.stabilize = true;
    const [revive] = effectsOfKind(activity, "revive");
    if (revive) {
      summary.revive = {
        hitPoints: revive.hitPoints,
        ...(revive.withinMinutes !== undefined
          ? { withinMinutes: revive.withinMinutes }
          : {}),
        ...(revive.fromDust ? { fromDust: true as const } : {}),
      };
    }
    // What dropping a target to 0 brings (Disintegrate: dust), past its savers.
    if (spell.onReduceToZero) summary.onZeroHp = spell.onReduceToZero;
    const [threshold] = effectsOfKind(activity, "hp-threshold");
    if (threshold) {
      summary.hitPointThreshold = {
        max: threshold.max,
        atOrBelow: threshold.atOrBelow,
        ...(threshold.otherwise ? { otherwise: threshold.otherwise } : {}),
      };
    }
    if (target?.affinity) {
      summary.targeting = {
        affinity: target.affinity,
        ...(target.excludeSelf ? { excludeSelf: true } : {}),
        ...(target.creatureTypes ? { creatureTypes: target.creatureTypes } : {}),
        ...(typeof target.count === "number" ? { maxTargets: target.count } : {}),
        ...(target.countPerUpcast !== undefined
          ? { maxTargetsPerUpcast: target.countPerUpcast }
          : {}),
        ...(target.sharedAmount ? { sharedAmount: true } : {}),
        ...(target.includesDead ? { includesDead: true as const } : {}),
      };
    }
    if (heal?.full) summary.healingMode = "full";
    if (heal?.consumable) summary.healingMode = "consumable";
    if (heal?.pool !== undefined) summary.healingPool = heal.pool;
    const tempHps = effectsOfKind(activity, "temp-hp");
    const tempHpPool = tempHps.find((effect) => effect.pool !== undefined)?.pool;
    if (tempHpPool !== undefined) summary.tempHpPool = tempHpPool;
    const selfHealFraction = heals.find((effect) => effect.fromDamage)?.fromDamage;
    if (selfHealFraction) summary.selfHealingFromDamage = { fraction: selfHealFraction };

    // Per-spell Temporary-HP roll-entry (False Life: 2d4 + 4). The dice are
    // ROLL-ENTRY (golden rule 21 — the app never rolls); the +4 is the
    // deterministic part the card adds to the entered roll (applied max-wins via
    // `gainTempHp`). When THIS caster casts the spell through a MAXIMIZING at-will
    // source (Warlock Fiendish Vigor → `autoMaxTempHpFormula`), the maximum is
    // dice-free (2d4+4 → 12), so emit a one-tap `{ bonus }` (no dice) instead —
    // the deterministic-number one-tap the S8 doctrine allows. The signal comes
    // from the SAME evaluated grant the Spells-page at-will row reads
    // (`atWillCasts[].autoMaxTempHp`), so the two surfaces can't disagree.
    const tempHpRoll = tempHps.find((effect) => effect.dice !== undefined)?.dice;
    if (tempHpRoll) {
      const maximized = spellGrantAggregate.atWillCasts.find(
        (e) => e.spellId === spell.id && e.autoMaxTempHp !== undefined
      )?.autoMaxTempHp;
      const flat = tempHpRoll.plus?.find((term) => term.kind === "flat");
      summary.tempHpApply =
        maximized !== undefined
          ? { bonus: maximized }
          : {
              dice: tempHpRoll.dice,
              bonus: flat?.kind === "flat" ? flat.value : 0,
            };
    }

    // S1 — a while-active BUFF spell (Shield of Faith's +2 AC, Divine Favor's
    // +1d4 radiant, Mage Armor, Haste, Fly…) lights a status when cast (a stable
    // key from its `while-active` grant). Casting it IS entering that state — so
    // stamp `activatesKey` on the action exactly like a FEATURE action
    // (Rage/Bladesong) does, and the source-agnostic combat commit/undo seam
    // (TurnEconomyProvider) auto-lights/clears its rail chip in one tap. A normal
    // attack/utility cast lights nothing. Read the stable key, NEVER the spell
    // name (golden rule 7).
    // A selected-recipient buff (Warding Bond — the CASTER never benefits) declares
    // that ownership on the grant itself. Targeting metadata describes legal targets;
    // it never silently re-homes an otherwise caster-owned standing grant.
    let spellActivatesKey: string | undefined;
    let spellActiveDurationRounds: number | undefined;
    let spellActiveTurnBoundary: ResolvedAction["activeTurnBoundary"];
    let standingEffect: ResolvedAction["standingEffect"];
    for (const status of effectsOfKind(activity, "status")) {
      const { lifetime } = status;
      const maxRounds = lifetime.kind === "rounds" ? lifetime.roundsLeft : undefined;
      const turnBoundary =
        lifetime.kind === "turn-edge"
          ? { phase: lifetime.phase, turns: lifetime.round }
          : undefined;
      if (status.recipient === "selected" || status.markScope) {
        // A retaliation buff (Armor of Agathys-style) only holds while the
        // recipient keeps the temporary HP; the rules grammar owns that inner grant.
        const retaliates = (spell.grants ?? []).some(
          (g) =>
            g.type === "while-active" &&
            g.activeKey === status.key &&
            g.grants.some((inner) => inner.type === "damage-retaliation")
        );
        standingEffect = {
          sourceId: spell.id,
          activeKey: status.key,
          ...(status.markScope ? { markScope: status.markScope } : {}),
          targetAffinity: target?.affinity ?? "ally",
          ...(target?.excludeSelf ? { excludeSelf: true } : {}),
          ...(maxRounds !== undefined ? { maxRounds } : {}),
          ...(turnBoundary ? { turnBoundary } : {}),
          ...(retaliates ? { requiresAppliedTempHp: true } : {}),
        };
      }
      if (status.recipient === "self") {
        spellActivatesKey = status.key;
        spellActiveDurationRounds = maxRounds;
        if (turnBoundary) spellActiveTurnBoundary = turnBoundary;
      }
    }

    const castAction: RawResolvedAction = {
      id: identity.actionId,
      name: identity.name,
      type: actionType,
      source: "spell",
      castTiming,
      spellLevel: spell.level,
      ...identity.fields,
      concentration: spell.concentration,
      summary,
      costsSlot: spell.level > 0,
      ...(spell.level > 0 && COUNTERED_SPELL_KEEPS_SLOT
        ? { refund: { on: "countered" as const } }
        : {}),
      slotLevel: spell.level > 0 ? spell.level : undefined,
      pinned: pinnedSet.has(identity.actionId),
      defaultPinned: false,
      description: identity.description,
      // Casting establishes the spell's while-active state (Shield of Faith's AC).
      ...(spellActivatesKey ? { activatesKey: spellActivatesKey } : {}),
      ...(spellActiveTurnBoundary ? { activeTurnBoundary: spellActiveTurnBoundary } : {}),
      ...(spellActiveDurationRounds !== undefined
        ? { activeDurationRounds: spellActiveDurationRounds }
        : {}),
      ...(standingEffect ? { standingEffect } : {}),
    };
    actions.push(castAction);

    // An active recurring concentration spell exposes a SECOND row that reuses the
    // established effect without spending another slot or restarting concentration.
    // The stored cast level preserves upcast math across later turns. Geometry and
    // timing remain table declarations.
    const sourceCast = spellGrantAggregate.freeCastFromList.find(
      (entry) =>
        entry.castOverrides?.maxRounds !== undefined &&
        freeCastEntryIncludesSpell(entry, spell) &&
        activeFeatureKeys.has(castSourceActiveKey(entry.sourceId, spell.id))
    );
    const sourceCastActiveKey = sourceCast
      ? castSourceActiveKey(sourceCast.sourceId, spell.id)
      : undefined;
    const recurringActiveKey = [spellActivatesKey, sourceCastActiveKey].find(
      (key) => key !== undefined && activeFeatureKeys.has(key)
    );
    const persistentSpellActive =
      session.concentration === identity.concentrationRef ||
      recurringActiveKey !== undefined;
    const follow = activity.followUp;
    if ((activity.recurrence || follow) && persistentSpellActive) {
      const castLevel = Math.max(
        spell.level,
        session.concentration === identity.concentrationRef
          ? (session.concentrationCastLevel ?? spell.level)
          : recurringActiveKey
            ? (session.activeSpellCastLevels?.[recurringActiveKey] ?? spell.level)
            : spell.level
      );
      const type: ActionType = follow
        ? (actionTypeOf(follow.cost) ?? "free")
        : activity.recurrence === "action-retrigger"
          ? "action"
          : activity.recurrence === "bonus-action-move" ||
              activity.recurrence === "bonus-action-retrigger"
            ? "bonus"
            : "free";
      const endsOnSave = activity.endsOnSave
        ? { endsOnSuccessfulSave: true as const }
        : {};
      let recurringSummary: RawActionSummary;
      if (follow) {
        // The action the active spell grants (Searing Smite's burn): its damage
        // at the stored cast level, the caster's own spell numbers.
        const [followDamage] = effectsOfKind(follow, "damage");
        const followBaseDamage = followDamage
          ? (followDamage.dice?.dice ??
            pickDiceByLevel(followDamage.dice?.byLevel, castLevel))
          : undefined;
        const followPerUpcast = followDamage?.dice?.perUpcast;
        const followDice =
          followBaseDamage && followPerUpcast
            ? scaleUpcastDice(
                {
                  level: spell.level,
                  damageDice: followBaseDamage,
                  damageDicePerUpcast: followPerUpcast,
                },
                castLevel
              )
            : followBaseDamage;
        const followType = !followDamage?.choose ? followDamage?.types?.[0] : undefined;
        const [followCondition] = effectsOfKind(follow, "condition");
        const followTarget = follow.target;
        recurringSummary = {
          ...(follow.attack && spellAtkBonus != null
            ? { attackBonus: spellAtkBonus }
            : {}),
          ...(followDice ? { damage: followDice } : {}),
          ...(followType ? { damageType: followType } : {}),
          ...(followDamage?.onSave ? { damageOnSave: followDamage.onSave } : {}),
          ...(followDamage?.gate ? { damageResolution: followDamage.gate } : {}),
          ...(follow.save && spellDc != null
            ? {
                saveAbility: follow.save.ability,
                // A casting source's printed DC pins the number (no lines).
                ...(sourceCast?.castOverrides?.saveDC !== undefined
                  ? { saveDC: sourceCast.castOverrides.saveDC }
                  : {
                      saveDC: spellDc.total,
                      ...(spellDc.parts ? { saveDcParts: spellDc.parts } : {}),
                    }),
              }
            : {}),
          ...(followCondition ? { conditionApplication: followCondition.apply } : {}),
          ...(followTarget?.affinity
            ? {
                targeting: resolveActionTargeting(
                  {
                    affinity: followTarget.affinity,
                    ...(followTarget.excludeSelf ? { excludeSelf: true } : {}),
                    ...(followTarget.creatureTypes
                      ? { creatureTypes: followTarget.creatureTypes }
                      : {}),
                    ...(followTarget.count !== undefined
                      ? { maxTargets: followTarget.count }
                      : {}),
                    ...(followTarget.countPerUpcast !== undefined
                      ? { maxTargetsPerUpcast: followTarget.countPerUpcast }
                      : {}),
                    ...(followTarget.sharedAmount ? { sharedAmount: true } : {}),
                  },
                  ctx
                ),
              }
            : {}),
          ...(followTarget?.area ? { area: true } : {}),
          ...(follow.cost.trigger
            ? { trigger: uiText(`combat.reactionTrigger_${follow.cost.trigger}`) }
            : {}),
          recurringUse: true,
          ...endsOnSave,
        };
      } else {
        recurringSummary = {
          ...scaleCombatSummaryAtCastLevel(summary, spell, castLevel),
          recurringUse: true,
          ...endsOnSave,
        };
      }
      actions.push({
        ...castAction,
        id: `${identity.actionId}-recurring`,
        type,
        // The rules action the active spell lets you take (Expeditious Retreat's
        // bonus-action Dash), so the turn economy counts it as that action.
        ...(follow?.cost.economyCategory
          ? { economyCategory: follow.cost.economyCategory }
          : {}),
        concentration: false,
        costsSlot: false,
        slotLevel: undefined,
        pinned: true,
        defaultPinned: true,
        summary: recurringSummary,
        activatesKey: undefined,
        activeDurationRounds: undefined,
        activeTurnBoundary: undefined,
        standingEffect: undefined,
        ...(standingEffect ? { persistentTargetSourceId: spell.id } : {}),
        ...(activity.endsOnSave && recurringActiveKey
          ? { endsActiveKeyOnSuccessfulSave: recurringActiveKey }
          : {}),
      });
    }
  }
}

/** What a spell's cast row takes from its source rather than its mechanics. */
interface CastSpellIdentity {
  /** The action key (pins, follow-ups): `spell-<id>` or the homebrew spell's id. */
  actionId: string;
  name: LocText;
  description: LocText;
  /** The printed range; absent when the spell prints none. */
  range?: LocText;
  duration: LocText;
  /** The `session.concentration` value this spell holds. */
  concentrationRef: string;
  /** The source's own action fields (catalogue id, or homebrew index + data). */
  fields: Pick<
    RawResolvedAction,
    "spellId" | "customSpellIndex" | "customSpellInstanceId" | "homebrewSpell"
  >;
}

/**
 * RA-13 — the engine-resolved Weapon-Mastery NUMBERS for the tokens riding an
 * attack: Topple's save DC (8 + the attack ability modifier + PB — a Constitution
 * save, per the mastery's glossary text) and Graze's on-miss damage (= the attack
 * ability modifier, floored at 0 — damage is never negative). Only the
 * number-bearing masteries contribute; every other token is ignored (its chip
 * keeps the plain glossary label). ONE source for all three weapon surfaces — the
 * main-hand and dual-wield off-hand rows here in `resolveWeaponActions`, and the
 * Inventory weapon row (`buildWeaponVM`) — so the combat card and the inventory
 * card can never disagree on the number (golden rule 6). Locale-free.
 */
export function masteryNumbers(
  tokens: ReadonlyArray<string>,
  mod: number,
  pb: number,
  /** The row's own damage parts; absent under a damage override (Cleave then has
   *  no number: the player's formula hides which part is the modifier). */
  damage?: { die: string; damageMod: number }
): { toppleDc?: number; grazeDamage?: number; cleaveDamage?: string } {
  const lower = tokens.map((tk) => tk.toLowerCase());
  return {
    ...(lower.includes("topple") ? { toppleDc: 8 + mod + pb } : {}),
    ...(lower.includes("graze") ? { grazeDamage: Math.max(0, mod) } : {}),
    // Cleave: the weapon's damage without the ability modifier, unless negative.
    ...(lower.includes("cleave") && damage
      ? {
          cleaveDamage: appendAbilityModToDice(
            damage.die,
            damage.damageMod - Math.max(0, mod)
          ),
        }
      : {}),
  };
}

/**
 * Section 3 + 4 + 5 — weapon & item actions: carried-weapon attack rows (incl.
 * Finesse/ability overrides, flat to-hit & damage riders, reach bonuses, dual-
 * wield off-hand, Unarmed Fighting/Strike), feature-conjured manifested & pact
 * weapons, and inventory potions/consumables. The grant aggregate (weapon profs,
 * damage riders, ability overrides, manifested/pact weapons) is evaluated once.
 */
function resolveWeaponActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const { charData, session, level, pb, exPenalty, pinnedSet, unpinnedSet } = ctx;
  const actions: RawResolvedAction[] = [];

  // 3. Weapons → attack actions
  /** Side list for dual-wield detection — light melee weapons only */
  interface LightMeleeEntry {
    weaponId: string;
    /** SRD weapon id for the per-weapon seal glyph (undefined for custom). */
    srdWeaponId?: string;
    /** The carried weapon's address (see `ResolvedAction.weaponAddress`). */
    weaponAddress: string;
    /** Weapon name as a {@link LocText} ref — localized in the view. */
    name: LocText;
    damageDie: string;
    damageFormula: string; // full formula including ability mod
    damageType: DamageType;
    attackBonus: number;
    /** Per-source to-hit composition (#94) — the off-hand attack shares the
     *  main hand's to-hit, so it carries the SAME breakdown (golden rule 6). */
    attackBreakdown: RawBreakdownPart[];
    /** Structured weapon range (feet) — formatted in the view. */
    range: WeaponRangeSpec;
    /** RAW (untranslated) property tokens — localized in the view. */
    properties: string[];
    /** Weapon category id ("simple"/"martial") for the off-hand row's chips. */
    weaponCategory?: string;
    /** The weapon's OWNED mastery token (mastery rides every attack with it). */
    weaponMastery?: string;
    /** RA-13 — this Light weapon's OWN attack ability modifier, feeding the
     *  off-hand row's resolved Topple DC / Graze number (each off-hand attack
     *  uses its own weapon's stat, not the main hand's). */
    mod: number;
    /** How many of this weapon the character carries. A Light weapon held in
     *  quantity ≥2 is itself two weapons, so it enables Two-Weapon Fighting on
     *  its own — the dual-wield gate sums quantities, not entries. */
    quantity: number;
  }
  const lightMeleeEntries: LightMeleeEntry[] = [];

  // Feature/feat grant aggregate (computed once): weapon proficiencies the
  // attack rows union with the class list, the self-contained damage riders
  // (Radiant Strikes, etc.), and the weapon-attack-ability overrides (Bladesong
  // → INT). The session active-feature set is passed so `while-active` grants
  // (Bladesong's INT weapon stat) apply only while toggled on.
  const grantAgg = evaluateGrants(
    [
      ...resolveGrantSourcesForFeatures(charData.features),
      // Chosen Eldritch Invocations carry combat-bearing grants too (Warlock's
      // Pact of the Blade conjured pact weapon, etc.). They must flow into the
      // attack-row aggregate or the invocation's mechanic would never appear on
      // the Combat page.
      ...resolveGrantSourcesForInvocations(allEntryPicks(charData, "invocationChoices")),
      // Prepared while-active BUFF spells carry weapon-row grants too — a
      // `damage-rider` (Divine Favor +1d4 Radiant; Hunter's Mark +1d6 Force / Hex
      // +1d6 Necrotic "vs marked/cursed target", S10). Without this the spell's
      // per-hit die never reaches the weapon rows (only feature/invocation riders
      // did). Gated by the SAME `activeFeatures` set below, so the rider surfaces
      // only while the spell's toggle is lit (auto-lit on cast, retracts on
      // concentration drop). Cast-time damage stays on the spell's own card.
      ...resolveGrantSourcesForSpells(charData.spells),
      // An item's lit state carries weapon riders too (Basic Poison's coat): the
      // carried item's, or the lit key's once the last copy is spent.
      ...resolveGrantSourcesForEquipment(charData.equipment).filter(
        (source) => source.ref?.kind === "equipment"
      ),
      ...spentGearStateSources(sessionActiveKeys(character.session), charData.equipment),
    ],
    sessionActiveKeys(character.session),
    // Bundle-gated weapon riders (Hunter Colossus Slayer) only apply once the
    // player has picked that option, so the chosen bundle option must flow into
    // the attack-row aggregate the same way `while-active` toggles do.
    new Map(Object.entries(character.session.grantBundleChoices ?? {}))
  );
  // Class weapon proficiencies — so the combat panel matches the Equipment page
  // (no PB on weapons the character isn't proficient with) instead of assuming it.
  // On-crit movement distance (max across riders; 0 = none) — resolved once.
  const onCritMoveFt = resolveOnCritMovement(character).reduce(
    (best, r) => Math.max(best, r.distanceFt),
    0
  );
  // Weapon proficiencies union across ALL classes (a multiclass character keeps
  // every class's weapon training — never just the primary's), plus grants.
  const classWeaponProfs = [
    ...getClasses(charData).flatMap(
      (e) => getClassTable(e.classId)?.weaponProficiencies ?? []
    ),
    ...grantAgg.weaponProficiencies,
  ];
  // The SRD weapon ids the character has MASTERED (union of every class
  // entry's weaponMasteries picks) — the ONE ownership truth the mastery chip
  // gates on. A weapon not in this set never emits `weaponMastery`, so no
  // surface can show an unowned mastery (owner mandate 2026-06-12).
  const masteredIds = new Set(allEntryPicks(charData, "weaponMasteries"));
  // The lit spells bound to one chosen weapon (Magic Weapon, Shillelagh), by the
  // index of that weapon — each change rides its own weapon's row only.
  const weaponBindings = resolveWeaponBindings(grantAgg.weaponBindings, character);
  // A state that binds one weapon keeps its riders on that weapon (Brew Poison's coat).
  const boundByState = boundWeaponIndexByState(grantAgg.weaponBindings, character);

  for (const [weaponIndex, weaponRef] of charData.weapons.entries()) {
    const isCustom = "custom" in weaponRef;
    const binding = weaponBindings.get(weaponIndex);
    const weaponAddress = encodeWeaponAddress(
      isCustom
        ? { kind: "custom", instanceId: weaponRef.instanceId }
        : { kind: "srd", index: weaponIndex, srdId: weaponRef.srdId }
    );
    const srdWeapon = isCustom ? undefined : WEAPONS_BY_ID.get(weaponRef.srdId);
    // Weapon name. `nameEn` is the canonical English FACT (action id + proficiency
    // lookup) — from the equipment catalogue via `srdEn`, else an id-derived title.
    // `name` is the localizable ref: a custom weapon carries user text; an SRD
    // weapon resolves from the equipment catalogue.
    const idTitle = isCustom
      ? weaponRef.name
      : weaponRef.srdId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const nameEn = isCustom
      ? homebrewTextKey(weaponRef.name)
      : (srdEn("equipment", weaponRef.srdId, "name") ?? homebrewTextKey(idTitle));
    const name: LocText =
      isCustom || !srdWeapon
        ? customText(idTitle)
        : srdText("equipment", weaponRef.srdId, "name");

    // Attack stat through the SHARED authority (golden rule 6 — the SAME
    // function the Inventory weapon row uses): ranged → DEX; finesse → best of
    // STR/DEX (by modifier); Monk Martial Arts' DEX swap on Monk weapons; the
    // best of any Bladesong-style `weapon-attack-ability`. D2 effective scores.
    // A custom weapon already carries its own `attackStat`.
    // A custom weapon carries a player-CHOSEN stat — the "default" reason, so
    // nothing to explain; an SRD weapon resolves through the shared authority,
    // which also reports WHY its ability won (Finesse best-of, the Monk swap).
    const statResolution: ResolvedWeaponAttackStat = isCustom
      ? { ability: weaponRef.attackStat, reason: "default" }
      : resolveWeaponAttackStat({
          weaponType: srdWeapon?.weaponType,
          properties: srdWeapon?.properties ?? [],
          scores: ctx.abilityScores,
          // Shillelagh's "spellcasting ability instead of Strength": one more
          // swap, won only when its modifier is higher, named by the spell.
          weaponAttackAbilities: binding?.attackAbility
            ? [
                ...grantAgg.weaponAttackAbilities,
                {
                  ability: binding.attackAbility,
                  magicOnly: false,
                  sourceId: binding.sourceId,
                },
              ]
            : grantAgg.weaponAttackAbilities,
          isMonkMelee: isMonkMeleeWeapon(srdWeapon),
        });
    const attackStat: AbilityCode = statResolution.ability;
    const abilityWhy = attackStatWhy(statResolution);

    // D2 — the attack/damage modifier reads the EFFECTIVE score (set-score item floor),
    // so a Gauntlets/Belt user's weapon to-hit + damage reflect the set STR.
    const score = ctx.abilityScores[attackStat];
    const mod = abilityModifier(score);
    // Custom weapons assume proficiency; SRD weapons are checked against the class
    // list by their STABLE id (group tokens map `longswords` → `longsword`), never
    // the localized name (golden rule 7).
    const proficient = isCustom
      ? true
      : isWeaponProficient(
          srdWeapon?.weaponCategory,
          srdWeapon ? weaponRef.srdId : undefined,
          srdWeapon?.weaponType,
          srdWeapon?.properties ?? [],
          classWeaponProfs
        );
    // Flat to-hit bonuses on weapon attacks (Archery fighting style → +2 with
    // Ranged weapons). Ranged weapons key off `weaponType === "ranged"`; every
    // other weapon (incl. Thrown used in melee, custom weapons) is melee for
    // this purpose. "any" rides all. Resolved with provenance so the to-hit
    // breakdown can NAME each one by its feat's canonical key (golden rule 6).
    const isRangedWeapon = !isCustom && srdWeapon?.weaponType === "ranged";
    const weaponAtkBonuses = resolveWeaponAttackBonuses(grantAgg.weaponAttackBonuses, {
      isRanged: isRangedWeapon,
      scores: ctx.abilityScores,
    });
    // PRIM-item-bound-bonus — the +N of a magic-item enchant bound to THIS
    // weapon (`weaponRef.enchantItemId` → the item's `item-bound-bonus` grant).
    // Auto-flows into BOTH the to-hit and the damage, superseding the manual
    // `attackBonusOverride`/`damageOverride` seam (which still wins when the
    // player pins a value by hand — override-first). 0 for a mundane weapon.
    // An enchant that requires attunement applies only while attuned (Flame Tongue).
    const enchantItemId =
      isCustom || !weaponAttunementSatisfied(weaponRef)
        ? undefined
        : weaponRef.enchantItemId;
    // A structured homebrew weapon IS its own magic item: its `item-bound-bonus`
    // rides this row, exactly as a bound catalogue enchant's does.
    const homebrewWeapon = isCustom ? homebrewItemData(weaponRef) : undefined;
    const enchantOnlyBonus = resolveItemBoundWeaponBonus(
      homebrewWeapon
        ? homebrewWeapon.grants
        : enchantItemId
          ? getMagicItem(enchantItemId)?.grants
          : undefined
    );
    // A spell's +N on this weapon (Magic Weapon) adds like an enchant; the tip
    // names the item when one is bound, else the spell.
    const itemBoundBonus = enchantOnlyBonus + (binding?.bonus ?? 0);
    const enchantName: LocText | undefined =
      isCustom && homebrewWeapon && enchantOnlyBonus !== 0
        ? customText(weaponRef.name)
        : enchantItemId && enchantOnlyBonus !== 0
          ? srdText("magic-item", enchantItemId, "name")
          : binding && binding.bonus !== 0
            ? featureNameLoc(binding.sourceId)
            : undefined;
    // Per-source to-hit composition for the breakdown tip (ability + PB + named
    // fighting styles + magic enchant + exhaustion), plus the manual adjustment
    // under an override. The to-hit total DERIVES from `breakdownTotal(parts)` so
    // the headline and the tip are the same arithmetic by construction (golden
    // rule 6; the AC pattern).
    const attackBreakdown = buildWeaponAttackBreakdown({
      attackStat,
      abilityMod: mod,
      ...(abilityWhy ? { abilityWhy } : {}),
      proficiencyBonus: proficient ? pb : 0,
      enchantBonus: itemBoundBonus,
      ...(enchantName ? { enchantName } : {}),
      featureBonuses: weaponAtkBonuses,
      // `exPenalty` is Exhaustion plus any fading penalty; the tip names each.
      exhaustionPenalty: exhaustionPenalty(exhaustionOf(session)),
      fadingParts: fadingPenaltyParts(session.fadingPenalties),
      override: weaponRef.attackBonusOverride,
    });
    // Override-first: a pinned per-weapon `attackBonusOverride` replaces the
    // entire to-hit (the flat grant bonus is NOT re-added on top); the builder's
    // manual-adjustment part makes the parts sum to it, Exhaustion included.
    const weaponAtkBonus = breakdownTotal(attackBreakdown);
    // Monk Martial Arts die upgrade: the MA die REPLACES the printed die when
    // larger, on Monk weapons (a Dagger 1d4 → 1d6, a Shortsword 1d6 → 1d8 at
    // Monk L5). Resolved against the Monk's OWN level (multiclass-correct) via
    // the same `featureClassRow` deferred resolver the Unarmed Strike row uses.
    // An SRD weapon's printed die and damage type come from its Activity, the one
    // shape every card reads (`translateWeapon`); a custom weapon carries its own.
    const weaponActivity = srdWeapon ? translateWeapon(srdWeapon)?.activity : undefined;
    const printedDie = isCustom
      ? weaponRef.damageDie
      : ((weaponActivity && primaryDamage(weaponActivity)?.dice?.dice) ?? "1d8");
    const dieResolution: ResolvedWeaponDie = binding?.damageDie
      ? // Shillelagh's die replaces the weapon's own, in either grip.
        { die: binding.damageDie, replaced: printedDie, sourceId: binding.sourceId }
      : isCustom
        ? { die: printedDie }
        : effectiveWeaponDie(
            printedDie,
            isMonkMeleeWeapon(srdWeapon),
            grantAgg.weaponAttackAbilities,
            (sid, key) => (sid ? featureClassRow(sid, character)?.[key] : undefined)
          );
    const damageDie = dieResolution.die;
    // The feature that REPLACED the printed die (Martial Arts) — the tip renders
    // `1d4 → 1d6` and unfolds this sentence on tap.
    const dieWhy = weaponDieWhy(dieResolution, character);
    const damageType =
      binding?.damageType ??
      (isCustom
        ? weaponRef.damageType
        : ((weaponActivity && fixedDamageType(weaponActivity)) ?? "bludgeoning"));
    const properties = isCustom
      ? weaponRef.properties
        ? weaponRef.properties
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean)
        : []
      : (srdWeapon?.properties ?? []);
    const isHeavyWeapon = properties.some((p) => /\bheavy\b/i.test(p));
    // RA-17 — a Heavy weapon imposes Disadvantage on attack rolls when the
    // relevant EFFECTIVE score is < 13 (STR for Melee, DEX for Ranged). Read off
    // `ctx.abilityScores` (effective — set-score item floors folded in), surfaced
    // as a quiet per-weapon advisory note.
    const heavyDisadvantage = heavyWeaponDisadvantage(
      isHeavyWeapon,
      isRangedWeapon,
      ctx.abilityScores
    );
    // Flat damage bonuses on weapon attacks (`weapon-damage-bonus` — Barbarian
    // Rage Damage while raging, issue #27; GWM Heavy Weapon Mastery's +PB on a
    // Heavy-weapon hit, "heavy" scope). Scope-matched against THIS attack
    // (Rage's "strength" scope keys off the resolved attack ability, so a
    // thrown Handaxe qualifies and a DEX-resolved Finesse blade does not) and
    // `sourceKey`/"PB"-resolved against the source feature's class table / the PB.
    const weaponDmgBonuses = resolveWeaponDamageBonuses(
      grantAgg.weaponDamageBonuses,
      character,
      { attackStat, isRanged: isRangedWeapon, isHeavy: isHeavyWeapon }
    );
    const flatDmgBonus = weaponDmgBonuses.reduce((sum, b) => sum + b.amount, 0);
    // Override-first: a per-weapon `damageOverride` (a +1 magic weapon's
    // "1d8+4") replaces the computed formula entirely — mirroring how
    // `attackBonusOverride` replaces the to-hit above. Previously dropped, so a
    // magic weapon's bonus damage never showed. Absent an override, the
    // item-bound +N and the flat grant bonuses fold into the damage modifier.
    const damageMod = mod + itemBoundBonus + flatDmgBonus;
    const damageFormula =
      weaponRef.damageOverride != null && weaponRef.damageOverride !== ""
        ? weaponRef.damageOverride
        : appendAbilityModToDice(damageDie, damageMod);

    // Weapon-reach-bonus riders (Barbarian World Tree Battering Roots: +10 ft
    // reach + Push/Topple on Heavy/Versatile melee weapons). Only melee weapons
    // qualify; "heavy-or-versatile" further gates on the property. The matching
    // riders sum their `bonusFt` onto the base reach and pool their masteries.
    const isHeavyOrVersatile =
      isHeavyWeapon || properties.some((p) => /\bversatile\b/i.test(p));
    const { reachBonusFt, masteries: reachMasteries } = isRangedWeapon
      ? { reachBonusFt: 0, masteries: [] as string[] }
      : resolveMeleeReachBonus(grantAgg.weaponReachBonuses, isHeavyOrVersatile);

    // Structured weapon range (feet) — the view formats it (domain rule D3).
    const range = buildWeaponRange(properties, {
      isRanged: srdWeapon?.weaponType === "ranged",
      reachBonusFt,
    });

    // Build structured summary. The action id keys off the STABLE EN name so it
    // is locale-INDEPENDENT (golden rule 7 — pinned/unpinned session state must
    // not differ between EN and IT). Previously derived from the localized name.
    const weaponId = `weapon-${nameEn.toLowerCase().replace(/\s+/g, "-")}`;
    // The stable SRD weapon id (e.g. "longsword") for the per-weapon seal glyph;
    // undefined for custom weapons (→ generic sword fallback). Distinct from the
    // name-derived `weaponId` action id above.
    const srdWeaponId = isCustom ? undefined : weaponRef.srdId;

    // The weapon's OWN mastery — only when the character mastered this weapon. A
    // homebrew weapon is its own kind: mastered when a pick names its instanceId.
    const ownedMastery = isCustom
      ? masteredIds.has(weaponRef.instanceId)
        ? homebrewWeaponMastery(weaponRef)
        : undefined
      : srdWeapon?.mastery && masteredIds.has(weaponRef.srdId)
        ? srdWeapon.mastery
        : undefined;

    // Dual-wield candidate: must be melee + have Light property
    const isLight = properties.some((p) => p.toLowerCase() === "light");
    if (isLight && !isRangedWeapon) {
      lightMeleeEntries.push({
        weaponId,
        srdWeaponId,
        weaponAddress,
        name,
        damageDie,
        damageFormula,
        damageType,
        attackBonus: weaponAtkBonus,
        attackBreakdown,
        // RA-13 — this Light weapon's OWN attack ability modifier (computed above
        // from its own attackStat), for the off-hand row's resolved mastery
        // numbers: each off-hand attack's Topple DC / Graze damage uses its own
        // weapon's attack modifier, not the main hand's.
        mod,
        range,
        // Raw property tokens AS PRINTED — the presenter localizes them.
        properties: [...properties],
        ...(srdWeapon?.weaponCategory
          ? { weaponCategory: srdWeapon.weaponCategory }
          : {}),
        ...(ownedMastery ? { weaponMastery: ownedMastery } : {}),
        quantity: weaponRef.quantity,
      });
    }

    // Self-contained damage riders (Radiant Strikes, Colossus Slayer, Frenzy …)
    // that apply on a hit with THIS weapon — resolved through the SHARED
    // `resolveAttackDamageRiders` (the SAME resolver the Unarmed Strike row uses,
    // golden rule 6). "melee-weapon" riders skip ranged weapons; "weapon" riders
    // apply to all; "one-handed-melee" (Dueling) further skips Two-Handed weapons
    // (a Versatile weapon's one-handed grip still qualifies); an "attack-or-spell"
    // rider surfaces elsewhere (excluded here). A strict Two-Handed-property check
    // (NOT the Versatile-inclusive `isTwoHandedCapable` below) gates the grip.
    const isTwoHandedOnly = properties.some((p) => /\btwo-?handed\b/i.test(p));
    const extraDamage = [
      ...resolveAttackDamageRiders(
        grantAgg.damageRiders.filter((rider) => {
          const bound = rider.whileActiveKey
            ? boundByState.get(rider.whileActiveKey)
            : undefined;
          return bound === undefined || bound === weaponIndex;
        }),
        {
          kind: "weapon",
          isRanged: isRangedWeapon,
          isFinesse: properties.some((p) => p.toLowerCase() === "finesse"),
          isTwoHanded: isTwoHandedOnly,
          damageType,
        },
        character,
        ctx.abilityScores
      ),
      // The bound magic weapon's OWN extra damage (Vicious Weapon's 2d6, Flame
      // Tongue's 2d6 Fire while ablaze) — this row only.
      ...(enchantItemId
        ? itemBoundRiderEntries(enchantItemId, damageType, charData, session)
        : []),
      ...(isCustom ? homebrewWeaponRiderEntries(weaponRef, damageType, session) : []),
    ];

    // Flag-style die manipulations on this weapon's own damage roll (Great
    // Weapon Fighting floor / Savage Attacker reroll). The GWF floor needs a
    // two-handed-capable weapon (Two-Handed or Versatile property).
    const isTwoHandedCapable = properties.some((p) =>
      /\b(two-?handed|versatile)\b/i.test(p)
    );
    const dieModifiers = resolveWeaponDieModifiers(grantAgg.damageDieModifiers, {
      isRanged: isRangedWeapon,
      isTwoHandedCapable,
    });

    // Versatile two-handed die (item g): parse "Versatile (1dX)" exactly as the
    // inventory WeaponCard does — ONE source — and fold in the same damage
    // modifier as the one-handed `damageFormula` (ability mod + bound enchant +
    // flat grant bonuses — the two stances differ ONLY by die), so the Play
    // card can offer a stance toggle. A per-weapon damageOverride takes
    // precedence (it already replaced the one-handed formula), so don't offer
    // a stance against an override.
    // A die a spell set (Shillelagh) is the die in either grip: no stance to offer.
    const rawVersatileDie = binding?.damageDie
      ? undefined
      : properties
          .map((p) => /Versatile\s*\(([^)]+)\)/i.exec(p)?.[1])
          .find((m): m is string => !!m);
    // The Monk Martial Arts die replaces a Monk weapon's printed die in EITHER
    // grip, so the two-handed die runs through the SAME `effectiveWeaponDie`
    // (max with the MA die, gated on `isMonkMeleeWeapon`, resolved at the Monk's
    // own level) the one-handed `damageDie` already uses — a Quarterstaff
    // (Versatile (1d8), a Monk weapon) two-handed at Monk L11+ shows the larger
    // MA die. A non-Monk versatile weapon (Longsword) is unaffected.
    const versatileDie =
      rawVersatileDie && !isCustom
        ? effectiveWeaponDie(
            rawVersatileDie,
            isMonkMeleeWeapon(srdWeapon),
            grantAgg.weaponAttackAbilities,
            (sid, key) => (sid ? featureClassRow(sid, character)?.[key] : undefined)
          ).die
        : rawVersatileDie;
    // The SAME damage modifier as the one-handed formula (incl. the item-bound
    // enchant +N — previously the bare ability mod, so a +1 longsword read
    // "1d8+4 / 1d10+3"; regression-pinned).
    const versatileDamage =
      versatileDie &&
      !(weaponRef.damageOverride != null && weaponRef.damageOverride !== "")
        ? appendAbilityModToDice(versatileDie, damageMod)
        : undefined;

    // Per-source damage composition for the damage tooltip (die + ability +
    // enchant + Rage-style flat bonuses) — empty under a damageOverride.
    const damageBreakdown = buildWeaponDamageBreakdown({
      damageDie,
      ...(dieResolution.replaced ? { replacedDie: dieResolution.replaced } : {}),
      ...(dieWhy ? { dieWhy } : {}),
      weaponName: name,
      attackStat,
      abilityMod: mod,
      ...(abilityWhy ? { abilityWhy } : {}),
      enchantBonus: itemBoundBonus,
      ...(enchantName ? { enchantName } : {}),
      featureBonuses: weaponDmgBonuses,
      hasOverride: weaponRef.damageOverride != null && weaponRef.damageOverride !== "",
    });

    // RA-13 — resolve the number-bearing masteries riding this row (own + any
    // feature-granted reach extras — Battering Roots' Topple carries the DC too),
    // through the ONE `masteryNumbers` seam. The chip prints the live number.
    const masteryDetail = masteryNumbers(
      [...(ownedMastery ? [ownedMastery] : []), ...reachMasteries],
      mod,
      pb,
      weaponRef.damageOverride != null && weaponRef.damageOverride !== ""
        ? undefined
        : { die: damageDie, damageMod }
    );

    // RA-14 — TRACKED ammunition: a ranged weapon DECLARES the gear id it fires
    // (`ammunitionId` on the SRD weapon — never parsed from the property prose,
    // which is ambiguous: the Sling and the firearms both print "; Bullet").
    // When the character carries a matching inventory row, the row surfaces the
    // live remaining count (and the commit seam debits one per attack). No
    // matching row = nothing stamped — no debit, no nag (override-first:
    // tracking ammo is the player's choice). Loading is a plain property flag
    // for the once-per-action advisory.
    // `isRangedWeapon` implies a resolved SRD weapon (aliased-condition narrowing
    // — `isRangedWeapon` is true only when `srdWeapon?.weaponType === "ranged"`).
    const ammoItemId = isRangedWeapon ? (srdWeapon.ammunitionId ?? null) : null;
    const ammoRemaining =
      ammoItemId != null ? equipmentQuantityOf(charData.equipment, ammoItemId) : null;
    const isLoadingWeapon = properties.some((p) => /^loading\b/i.test(p));

    const summary: RawActionSummary = {
      attackBonus: weaponAtkBonus,
      damage: damageFormula,
      ...(versatileDamage ? { versatileDamage } : {}),
      ...(damageBreakdown.length > 0 ? { damageBreakdown } : {}),
      // Per-source to-hit composition for the attack-bonus tooltip (ability + PB
      // + named fighting styles + magic enchant + exhaustion) — empty under an
      // attackBonusOverride. The to-hit headline DERIVES from this (golden rule
      // 6b), so the figure and the tip can never disagree.
      ...(attackBreakdown.length > 0 ? { attackBreakdown } : {}),
      damageType,
      weaponRange: range,
      // Expanded crit range on weapon attacks (`crit-range` — Champion
      // Improved/Superior Critical: 19/18). AX exposure audit — previously
      // aggregated but never surfaced. Display-only; the player rolls.
      ...(grantAgg.critThreshold < 20 ? { critRange: grantAgg.critThreshold } : {}),
      // On-crit movement rider (`on-crit-movement` — Champion Remarkable
      // Athlete: move half your Speed without provoking after a crit). AX
      // exposure audit — the resolver existed but nothing surfaced it.
      ...(onCritMoveFt > 0 ? { onCritMoveFt } : {}),
      ...(extraDamage.length > 0 ? { extraDamage } : {}),
      ...(dieModifiers.length > 0 ? { dieModifiers } : {}),
      // Potent Poison: this weapon's Poison damage ignores Resistance.
      ...(grantAgg.resistancePenetration.has(damageType)
        ? { ignoresResistance: [damageType] }
        : {}),
      // Extra masteries a reach-bonus rider activates on this weapon (Battering
      // Roots → Push/Topple). Surfaced only when a matching rider applied.
      ...(reachMasteries.length > 0 ? { extraMasteries: reachMasteries } : {}),
      // Raw property tokens AS PRINTED on the weapon (incl. thrown/ammunition
      // ranges) — the presenter localizes them into the unified facts chips.
      properties: [...properties],
      ...(srdWeapon?.weaponCategory ? { weaponCategory: srdWeapon.weaponCategory } : {}),
      // The weapon's OWN mastery — emitted ONLY when the character mastered
      // this weapon (an unowned mastery is never surfaced, by construction).
      ...(ownedMastery ? { weaponMastery: ownedMastery } : {}),
      // RA-13 — the resolved Topple DC / Graze number for the mastery chips.
      ...(Object.keys(masteryDetail).length > 0 ? { masteryDetail } : {}),
      // RA-17 — the Heavy-property attack-roll Disadvantage advisory flag.
      ...(heavyDisadvantage ? { heavyDisadvantage: true as const } : {}),
      weaponParts: {
        index: weaponIndex,
        die: damageDie,
        versatileDie: versatileDie ?? null,
        damageMod,
        proficient,
        // The bound magic item names the weapon (`weaponDisplayName`), attuned or not.
        ...(!isCustom && weaponRef.enchantItemId
          ? { enchantItemId: weaponRef.enchantItemId }
          : {}),
      },
      // RA-14 — tracked ammo (id + live count) + the Loading advisory flag.
      ...(ammoItemId != null && ammoRemaining != null
        ? { ammo: { itemId: ammoItemId, remaining: ammoRemaining } }
        : {}),
      ...(isLoadingWeapon ? { loading: true as const } : {}),
    };

    actions.push({
      id: weaponId,
      weaponId: srdWeaponId,
      weaponAddress,
      name,
      type: "action",
      source: "weapon",
      spellLevel: null,
      // Tag Light melee main attacks — taking one as the Attack action unlocks
      // the dual-wield off-hand bonus attack (gated in the UI).
      ...(isLight && !isRangedWeapon ? { lightWeapon: true } : {}),
      concentration: false,
      summary,
      costsSlot: false,
      pinned: !unpinnedSet.has(weaponId),
      defaultPinned: true,
    });

    // A feature's Bonus Action attack with this same weapon (Pole Strike): the
    // weapon's to-hit and modifier, the feature's die and damage type.
    if (!isRangedWeapon) {
      const has = (prop: string) =>
        properties.some((q) => q.toLowerCase().startsWith(prop.toLowerCase()));
      for (const extra of grantAgg.weaponBonusAttacks) {
        const qualifies = extra.weapons.some(
          (w) =>
            (w.ids?.includes(srdWeaponId ?? "") ?? false) ||
            (w.properties !== undefined &&
              w.properties.length > 0 &&
              w.properties.every(has))
        );
        if (!qualifies) continue;
        const id = `${weaponId}-${extra.id}`;
        actions.push({
          id,
          ...(srdWeaponId ? { weaponId: srdWeaponId } : {}),
          weaponAddress,
          name,
          bonusAttackAfter: weaponId,
          bonusAttackName: extra.name,
          type: "bonus",
          source: "weapon",
          spellLevel: null,
          concentration: false,
          summary: {
            attackBonus: weaponAtkBonus,
            ...(attackBreakdown.length > 0 ? { attackBreakdown } : {}),
            damage: appendAbilityModToDice(extra.damageDie, damageMod),
            damageType: extra.damageType,
            weaponRange: range,
            properties: [...properties],
            ...(srdWeapon?.weaponCategory
              ? { weaponCategory: srdWeapon.weaponCategory }
              : {}),
            ...(ownedMastery ? { weaponMastery: ownedMastery } : {}),
            ...(Object.keys(masteryDetail).length > 0 ? { masteryDetail } : {}),
            ...(extraDamage.length > 0 ? { extraDamage } : {}),
          },
          costsSlot: false,
          pinned: !unpinnedSet.has(id),
          defaultPinned: true,
        });
      }
    }
  }

  // 3b. Manifested weapons (Soulknife Psychic Blades): feature-created weapons
  //     that aren't in `character.weapons`, so the carried-weapon loop misses
  //     them. Resolve their attack rows (main + optional bonus-action blade)
  //     from the character's scores like a real weapon.
  for (const row of resolveManifestedWeaponAttacks(grantAgg.manifestedWeapons, {
    abilityScores: ctx.abilityScores, // D2 — effective scores (set-score floors)
    classWeaponProfs,
    weaponAttackAbilities: grantAgg.weaponAttackAbilities,
    pb,
    exPenalty,
    overrides: session.manifestedWeaponOverrides,
    unpinnedSet,
    // G25 — a Psychic Blade is a weapon (RAW), so a "weapon"/"melee-weapon" rider
    // rides it via the SHARED resolver (golden rule 6).
    damageRiders: grantAgg.damageRiders,
    character,
  })) {
    actions.push(row);
  }

  // 3b-bis. Form attacks (Wild Shape / Arcane Armor / Starry Form): natural
  //     weapons a form grants while its toggle is lit. `grantAgg.formAttacks`
  //     already contains ONLY the rows of currently-active forms (the evaluator
  //     gates them inside the active `while-active` branch), so this augments the
  //     board with the form's attacks while active and contributes nothing
  //     otherwise. The mundane weapon rows stay available per the player's
  //     adjudication (override-first — the form is a player toggle).
  for (const row of resolveFormAttacks(grantAgg.formAttacks, {
    // B7 — RAW physical scores for a beast's natural weapon; EFFECTIVE for a
    // mental/spellcasting form attack (Armorer INT, Starry WIS). The resolver picks
    // per row on `fa.attackAbility`, so an item INT/WIS floor reaches those forms
    // (matching every sibling row) while a physical bite stays on the form's body.
    abilityScores: charData.abilityScores,
    effectiveScores: ctx.abilityScores,
    pb,
    exPenalty,
    // S12b — the level the form-attack die scales on (Stars Archer 1d8→2d8 at L10).
    level,
    overrides: session.manifestedWeaponOverrides,
    unpinnedSet,
  })) {
    actions.push(row);
  }

  // 3b-ter. Polymorph SELF-form beast attacks (S7): while the caster is
  //     polymorphed, the Beast's own PRINTED attack rows render on the Play board,
  //     resolved directly from the Beast catalogue (self-contained to-hit + dice).
  //     `[]` when not polymorphed.
  for (const row of resolveBeastFormAttacks(session, unpinnedSet)) {
    actions.push(row);
  }

  // 3c. Pact weapons (Warlock Pact of the Blade): a CONJURED weapon whose form
  //     is a player choice. Emit its configurable attack row (CHA attack +
  //     damage, player-chosen weapon/damage-type), override-first from
  //     session.pactWeaponConfig.
  for (const row of resolvePactWeaponAttacks(grantAgg.pactWeapons, {
    abilityScores: ctx.abilityScores, // D2 — effective scores (set-score floors)
    pb,
    exPenalty,
    config: session.pactWeaponConfig,
    unpinnedSet,
    // Pact-of-the-Blade riders (Eldritch Smite, Lifedrinker) ride the pact
    // weapon. Eldritch Smite's per-slot-level scaling reads the warlock's
    // Pact Magic slot level (all slots share one level for a Warlock).
    riders: grantAgg.pactWeaponRiders,
    pactSlotLevel: pactSlotLevel(level),
    riderTypeChoices: session.pactWeaponRiderTypes,
    // Lifedrinker's on-hit self-heal = a Hit Die roll + CON mod (min 1). The
    // Hit Die is the character's class die; Pact of the Blade is a Warlock
    // feature → d8 by default, but read the sheet's actual `hitDieType`.
    conMod: abilityModifier(ctx.abilityScores.CON), // D2 — effective CON (Amulet of Health)
    hitDieFace: charData.hitDieType,
  })) {
    actions.push(row);
  }

  // 4. Dual-Wield: if the character carries ≥2 Light melee weapons, emit an
  //    off-hand bonus action for each TYPE. Counted by QUANTITY, not entries —
  //    a pair of daggers stored as one entry (quantity 2) is two weapons and
  //    enables Two-Weapon Fighting exactly like two different Light weapons do.
  //    Off-hand damage = die only (no ability modifier) per RAW, UNLESS a source
  //    declares the "offhand-ability-mod" die modifier (Two-Weapon Fighting
  //    fighting style), which adds the wielder's ability modifier back.
  const lightMeleeCount = lightMeleeEntries.reduce((n, w) => n + w.quantity, 0);
  if (lightMeleeCount >= 2) {
    const hasTWF = grantAgg.damageDieModifiers.some(
      (m) => m.mode === "offhand-ability-mod" && m.appliesTo === "light-melee"
    );
    for (const w of lightMeleeEntries) {
      const offHandId = `${w.weaponId}-offhand`;
      // Self-contained damage riders ride the off-hand hit too, through the SAME
      // shared `resolveAttackDamageRiders` the main-hand row uses (golden rule
      // 6b). A light off-hand weapon is always MELEE (the dual-wield gate excludes
      // ranged), so it sees "weapon" + "melee-weapon" riders alike. A TRACKED or
      // dependency-gated once-per-turn rider must remain available here: a Rogue
      // who misses with the main hand can still land Sneak Attack (and therefore
      // Assassinate) with the off hand. Untracked once-per-turn riders stay on the
      // main row until they gain a generic per-turn receipt; per-hit riders remain.
      const offHandExtraDamage = resolveAttackDamageRiders(
        grantAgg.damageRiders,
        {
          kind: "weapon",
          isRanged: false,
          isFinesse: w.properties.some((p) => p.toLowerCase() === "finesse"),
          damageType: w.damageType,
        },
        character,
        ctx.abilityScores
      ).filter(
        (rider) =>
          !rider.oncePerTurn ||
          rider.resourceTrackerId !== undefined ||
          rider.requiresRiderTrackerId !== undefined
      );
      // RA-13 Nick — SRD "Mastery Properties — Nick": the Light property's extra
      // attack is made AS PART OF the Attack action instead of as a Bonus Action
      // (once per turn). The mastery belongs to the weapon making the attack, so
      // a Nick-mastered OFF-HAND row costs no Bonus Action: it joins the FREE
      // economy group (still UI-gated behind a committed Light Attack action).
      // Nick changes the extra attack's ECONOMY, not its COUNT — the Light
      // property still grants only ONE off-hand attack per turn, so the UI caps
      // it as one per-turn resource mutually exclusive across the free+bonus
      // slots (PlayTab `committedOffHandId` → the committed-card "Used" grammar),
      // since the uncapped free slot can't enforce that on its own.
      const nickRides = w.weaponMastery?.toLowerCase() === "nick";
      // RA-13 — the off-hand row's resolved mastery numbers, from this off-hand
      // weapon's OWN attack modifier (each off-hand attack uses its own stat).
      const offMasteryDetail = masteryNumbers(
        w.weaponMastery ? [w.weaponMastery] : [],
        w.mod,
        pb
      );
      actions.push({
        id: offHandId,
        weaponId: w.srdWeaponId,
        weaponAddress: w.weaponAddress,
        // The weapon's own name ref; the "(off-hand)" suffix is appended by the
        // view (it's a fixed bilingual token, composed at the presenter edge from
        // the `offhand` flag below — the engine can't localize).
        name: w.name,
        type: nickRides ? "free" : "bonus",
        source: "weapon",
        offhand: true,
        spellLevel: null,
        concentration: false,
        summary: {
          attackBonus: w.attackBonus,
          // The off-hand shares the main hand's to-hit, so it carries the SAME
          // breakdown (#94) — surfaced on its own to-hit value.
          ...(w.attackBreakdown.length > 0 ? { attackBreakdown: w.attackBreakdown } : {}),
          damage: hasTWF ? w.damageFormula : w.damageDie,
          damageType: w.damageType,
          weaponRange: w.range,
          properties: w.properties,
          ...(w.weaponCategory ? { weaponCategory: w.weaponCategory } : {}),
          // The mastery rides every attack with the weapon, off-hand included.
          ...(w.weaponMastery ? { weaponMastery: w.weaponMastery } : {}),
          ...(Object.keys(offMasteryDetail).length > 0
            ? { masteryDetail: offMasteryDetail }
            : {}),
          ...(offHandExtraDamage.length > 0 ? { extraDamage: offHandExtraDamage } : {}),
        },
        costsSlot: false,
        pinned: !unpinnedSet.has(offHandId),
        defaultPinned: true,
      });
    }
  }

  // 4b. Unarmed Fighting (fighting style): the Unarmed Strike deals 1d6/1d8 +
  //     STR Bludgeoning, plus 1d4 to a Grappled creature each turn. Emit its
  //     attack row from the `unarmed-strike` die modifier — there is no carried
  //     "weapon" for it, so the carried-weapon loop never produces this row.
  for (const m of grantAgg.damageDieModifiers) {
    const row = resolveUnarmedFightingAttack(m, {
      abilityScores: ctx.abilityScores, // D2 — effective scores (set-score floors)
      pb,
      exPenalty,
      unpinnedSet,
      // G25 — route feature riders through the SHARED resolver here too (block 4b
      // and 4c are mutually exclusive, so without this an Unarmed-Fighting build's
      // Divine Fury rider would silently vanish). The grapple die is merged in.
      damageRiders: grantAgg.damageRiders,
      character,
    });
    if (row) actions.push(row);
  }

  // 4c. Universal Unarmed Strike, optionally upgraded by an
  //     `unarmed-strike-die` grant (Monk Martial Arts, College of Dance Bardic
  //     Damage). Every creature can choose the damage option (1 + STR Bldg), so
  //     the row must exist even with no upgrade; `effectiveUnarmedStrike` owns
  //     that base formula and upgrades it to the best die/ability when present.
  //     Skipped when 4b already produced an Unarmed Strike row (Unarmed Fighting).
  if (!actions.some((a) => a.id === "unarmed-strike")) {
    const id = "unarmed-strike";
    const unarmedName = UNARMED_STRIKE_NAME;
    actions.push({
      id,
      name: unarmedName,
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      // The whole character's grants (items and species too, like Flurry of
      // Blows reads them): Demon Armor's claws upgrade this row as well.
      summary: resolveUnarmedAttackSummary(
        character,
        ctx,
        aggregateCharacterGrants(character.character, character.session)
      ),
      costsSlot: false,
      pinned: !unpinnedSet.has(id),
      defaultPinned: true,
    });
  }

  // 4d. Universal improvised weapon (SRD 5.2.1 Improvised Weapons): a table leg, a
  //     bottle. 1d4 of a type the DM picks, Strength, thrown 20/60 ft, the
  //     Proficiency Bonus only with proficiency in improvised weapons. An object that
  //     resembles a weapon is that weapon's own card (the DM's call).
  {
    const id = "improvised-weapon";
    const attack = improvisedWeaponAttack({
      str: ctx.abilityScores.STR,
      level: ctx.level,
      proficient: classWeaponProfs.includes(asProficiencyToken("improvised-weapons")),
      pbOverride: charData.proficiencyBonusOverride,
    });
    actions.push({
      id,
      name: uiText("combat.improvisedWeapon"),
      type: "action",
      source: "weapon",
      spellLevel: null,
      concentration: false,
      summary: {
        attackBonus: attack.attackBonus + ctx.exPenalty,
        damage: withFlatDamage(attack.damageDice, attack.damageBonus),
        damageType: "bludgeoning",
        damageTypes: ["bludgeoning", "piercing", "slashing"],
        multiDamageTypeFlavor: "choice",
        weaponRange: {
          kind: "melee",
          reachFt: 5,
          thrown: { nearFt: attack.thrownFt.normal, farFt: attack.thrownFt.long },
        },
      },
      costsSlot: false,
      pinned: ctx.pinnedSet.has(id),
      defaultPinned: false,
    });
  }

  // 5. Potions from the inventory (Bonus Action to drink — 2024 rules).
  //    Potion-ness + heal formula are DERIVED from the SRD catalogue via the SHARED
  //    `resolveItemConsumable` (the SAME source the inventory panel uses — golden
  //    rule 6), NOT read off the ref: the minimal/imported ref carries only quantity,
  //    so a freshly imported `potion-of-healing` (a magic item) still surfaces here.
  //    Consuming one spends the item's quantity (the cost-engine `equipment` cost).
  for (const itemRef of charData.equipment) {
    const { isPotion, potionFormula, isConsumable } = resolveItemConsumable(itemRef);
    if (!isPotion) continue;
    const qty = itemRef.quantity ?? 1;
    if (qty <= 0) continue;

    const isCustomItem = "custom" in itemRef;
    const id = isCustomItem
      ? `item-custom-${itemRef.instanceId}`
      : `item-${itemRef.srdId}`;
    // Resolve the name through the MAGIC-ITEM index too (Potion of Healing is a
    // magic item, not gear) so the action localizes off the catalogue. Custom
    // items carry user text; the SRD fallback derives a title from the id.
    let name: LocText;
    if (isCustomItem) {
      name = customText(itemRef.name);
    } else if (getMagicItem(itemRef.srdId)) {
      name = srdText("magic-item", itemRef.srdId, "name");
    } else if (getEquipment(itemRef.srdId)) {
      name = srdText("equipment", itemRef.srdId, "name");
    } else {
      name = customText(
        itemRef.srdId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      );
    }

    const equipmentKey = isCustomItem ? `custom-${itemRef.instanceId}` : itemRef.srdId;

    // A healing potion shows its heal verdict; any other potion (Giant Strength,
    // Fire Breath, …) shows a short effect from its SRD description (LocaleText data).
    const summary: RawActionSummary = {
      uses: { current: qty, total: qty, stock: true },
    };
    if (potionFormula) {
      summary.healing = potionFormula;
    } else if (!isCustomItem && srdEn("magic-item", itemRef.srdId, "description")) {
      // The item's summary-or-description ref (never sliced) — every potion
      // without a heal formula carries an authored `summary` (guard-enforced).
      summary.effect = srdEffectText("magic-item", itemRef.srdId);
    }

    // The table may make drinking a potion an action (M16); RAW it is a Bonus Action.
    const type = consumableActionSlot(
      { isPotion, isConsumable },
      character.session.tableRules ?? RAW_TABLE_RULES
    );
    // Drinking applies what the potion grants on the spot (Heroism's 10 temp HP).
    const useEffects = isCustomItem
      ? []
      : resolveActionUseEffects(
          getMagicItem(itemRef.srdId)?.grants,
          type,
          character,
          itemRef.srdId
        );
    actions.push({
      id,
      name,
      // Economy slot from the SHARED helper (a potion is a Bonus Action) so the combat
      // card and the inventory badge derive the same economy + colour (golden rule 6).
      type,
      ...(useEffects.length > 0 ? { useEffects } : {}),
      source: "feature",
      spellLevel: null,
      concentration: false,
      summary,
      costsSlot: false,
      pinned: pinnedSet.has(id),
      defaultPinned: false,
      costEquipment: equipmentKey,
    });
  }

  return actions;
}

/**
 * Section 6 + 7 — the universal action tail: the always-available base combat
 * actions (Dash, Dodge, Help, …) followed by the resolved temporary-HP grants
 * (Dark One's Blessing, Adrenaline Rush, …). Kept together as the final resolver
 * so `resolveActions`' output order is byte-for-byte identical to the monolith.
 */
/**
 * The set of GRANT-SOURCE ids that already emit their OWN combat action card
 * from `mechanics.actions` — SRD class-features / feats (keyed by the feature
 * srdId) and race traits (keyed by the `race:<id>:<trait.id>` session id, the
 * SAME identity a `temp-hp` grant on that trait carries as its `sourceId`).
 *
 * `resolveTemporaryHpActions` consults this so a temp-HP grant whose owner ALSO
 * declares a bonus/action card (Orc Adrenaline Rush: a `temp-hp` grant beside a
 * `mechanics.actions` Dash → the action card already conveys the temp-HP gain)
 * does NOT mint a SECOND, semantically-duplicate "Gain N temporary HP" card
 * (the four-Adrenaline-Rush-cards report). The standalone temp-HP card stays the
 * SOLE surfacing for a source with no action of its own (Dark One's Blessing).
 * Keyed on stable SEMANTIC identity, never a per-path action id (golden rule 7).
 */
function featureActionSourceIds(character: CharacterDoc): Set<string> {
  const { character: charData } = character;
  const ids = new Set<string>();
  for (const featureRef of charData.features) {
    if ("custom" in featureRef) continue;
    const srdFeature = getSrdFeatureSource(featureRef.srdId);
    if (srdFeature?.mechanics?.actions?.length) ids.add(srdFeature.id);
  }
  const race = getRace(charData.race) ?? getRace(charData.race.toLowerCase());
  if (race) {
    for (const trait of race.traits) {
      if (trait.mechanics?.actions?.length) {
        ids.add(raceTraitSessionId(race.id, trait));
      }
    }
  }
  return ids;
}

function resolveTemporaryHpActions(
  character: CharacterDoc,
  ctx: ActionResolveCtx
): RawResolvedAction[] {
  const { charData, session, pinnedSet } = ctx;
  const actions: RawResolvedAction[] = [];

  // RA-04 — the 2024 Unarmed Strike Grapple/Shove DC (8 + STR mod + PB), wiring the
  // previously-dead `unarmedStrikeSaveDc`. The target rolls a Strength or Dexterity
  // save against it (the app never models the enemy — golden rule 21). Displayed as
  // the save-DC chip on the two base cards below (STR is the governing ability).
  const unarmedStrikeDc = unarmedStrikeSaveDc(
    ctx.abilityScores.STR,
    ctx.level,
    charData.proficiencyBonusOverride
  );
  const unarmedStrikeDcParts = featureSaveDcBreakdown(
    ctx.level,
    "STR",
    ctx.abilityScores.STR,
    charData.proficiencyBonusOverride
  );

  // 6. Universal base combat actions (every character; a condition-bound one,
  //    Escape while Grappled, only under its condition)
  const conditions = effectiveSessionConditions(session);
  for (const ba of BASE_ACTIONS) {
    if (ba.whileCondition && !conditions.includes(ba.whileCondition)) continue;
    // RA-04 — Grapple/Shove carry the live Unarmed Strike save DC (STR-governed);
    // every other base action forces no save.
    const isUnarmedStrikeOption = ba.id === "base-grapple" || ba.id === "base-shove";
    // A base action that puts its user in a state (Dodge) lights it on use; the
    // state ends by itself at its turn edge (`base-action-states.ts`).
    const state = baseActionState(ba.id)?.grant;
    // Search, Study and Influence take the d20 the player rolled for one SRD skill.
    const checkSkills = actionCheckSkills(ba.id);
    actions.push({
      id: ba.id,
      name: baseActionText(ba.id, "name"),
      type: ba.type,
      source: "feature",
      spellLevel: null,
      concentration: false,
      summary: {
        effect: baseActionText(ba.id, "effect"),
        ...(ba.hasTrigger ? { trigger: baseActionText(ba.id, "trigger") } : {}),
        ...(isUnarmedStrikeOption
          ? {
              saveDC: unarmedStrikeDc,
              saveDcParts: unarmedStrikeDcParts,
              saveAbility: "STR",
              // SRD 5.2.1 Unarmed Strike: the target picks STR or DEX.
              saveAbilities: ["STR", "DEX"] satisfies AbilityCode[],
            }
          : {}),
        ...(ba.id === "base-grapple"
          ? {
              conditionApplication: {
                options: ["grappled" as const],
                on: "failed-save" as const,
              },
            }
          : {}),
        ...(ba.id === "base-shove"
          ? {
              // Optional because the table may choose the 5-foot push instead.
              conditionApplication: {
                options: ["prone" as const],
                max: 1,
                on: "failed-save" as const,
              },
            }
          : {}),
        // RA-12 — the Hide action resolves through a flat DC 15 Dexterity
        // (Stealth) check (SRD 5.2.1 "Hide [Action]"); the card renders a
        // roll-entry whose success applies the Invisible condition.
        ...(ba.id === "base-hide" ? { skillCheck: { dc: 15, skill: "stealth" } } : {}),
        ...(ba.id === HELP_ACTION_ID
          ? {
              targeting: {
                affinity: "any" as const,
                maxTargets: 1,
                excludeSelf: true,
              },
            }
          : {}),
        ...(checkSkills ? { checkSkills } : {}),
      },
      // RA-18 — the Ready card teaches the readied-spell rule (SRD "Ready
      // [Action]"): a readied spell is cast NOW (the slot is spent) and held
      // with Concentration until you release it with your Reaction. The route
      // into the real cast is the spell's OWN card on this board (which already
      // spends the slot + engages Concentration on a concentration spell); this
      // note only bridges the two — no held-spell state is modeled.
      ...(ba.id === "base-ready" ? { description: uiText("combat.readySpellNote") } : {}),
      // Help names one creature, never the helper (SRD "Help [Action]"): an ally
      // (Assist an Ability Check) or an enemy within 5 feet (Assist an Attack Roll).
      ...(ba.id === HELP_ACTION_ID
        ? { description: uiText("combat.helpNote"), namesTarget: true as const }
        : {}),
      ...(state
        ? {
            activatesKey: state.activeKey,
            activeTurnBoundary: {
              phase: state.duration.phase,
              turns: state.duration.turns,
            },
          }
        : {}),
      ...(ba.repeatUseCosts ? { repeatUseCosts: ba.repeatUseCosts } : {}),
      ...(ba.ridesOnActionOrMove ? { ridesOnActionOrMove: true as const } : {}),
      costsSlot: false,
      pinned: pinnedSet.has(ba.id),
      defaultPinned: false,
    });
  }

  // 7. Temporary-HP grants (Dark One's Blessing, Adrenaline Rush, Defensive
  //    Field, Vitality Surge, …). Each resolves its formula to a concrete
  //    number and surfaces a deterministic "Gain N temporary HP" entry the
  //    player applies manually — override-first, the engine NEVER auto-applies
  //    temp HP (D&D temp HP don't stack; the player keeps the higher pool).
  //    Aggregated from the SAME feature+invocation grant sources the weapon and
  //    spell sections use, gated on the active-feature + bundle-choice context.
  const tempHpGrants = evaluateGrants(
    [
      ...resolveGrantSourcesForFeatures(charData.features),
      // Species traits live OUTSIDE features[] (Orc Adrenaline Rush, Shifter
      // Shifting grant temp HP) — resolve them from `character.race` exactly like
      // resolveActions/resolveTrackers do, so a race-trait temp-HP grant surfaces.
      ...resolveGrantSourcesForRace(charData.race),
      ...resolveGrantSourcesForInvocations(allEntryPicks(charData, "invocationChoices")),
    ],
    sessionActiveKeys(session),
    new Map(Object.entries(session.grantBundleChoices ?? {}))
  ).tempHpGrants;
  // A race trait's grant `sourceId` is the `race:<id>:<trait.id>` session id (NOT a
  // raceFeatureIndex key), so `getSrdFeatureSource` can't resolve it — match it
  // back to its trait to localize the name/description off the race catalogue.
  const race = getRace(charData.race) ?? getRace(charData.race.toLowerCase());
  const raceTraitBySessionId = new Map<string, SrdRaceTrait>();
  if (race) {
    for (const trait of race.traits) {
      raceTraitBySessionId.set(raceTraitSessionId(race.id, trait), trait);
    }
  }
  // A temp-HP grant whose owning feature/trait ALREADY emits its own action card
  // (Orc Adrenaline Rush: the `temp-hp` grant sits beside a `mechanics.actions`
  // Dash) must NOT mint a second, duplicate "Gain N temporary HP" card — that
  // card's source is the SAME single bonus action (the four-card report). One
  // semantic mechanic = one card. The standalone temp-HP card remains the SOLE
  // surfacing for a source with no action of its own (Dark One's Blessing).
  const actionBearingSources = featureActionSourceIds(character);
  for (const thp of tempHpGrants) {
    // USE-APPLIES (2026-06-12) — a SLOT-gated temp-HP grant (Orc Adrenaline Rush,
    // Shifter Shifting, Chef) AUTO-APPLIES through its real action card
    // (`useEffects`), so the standalone "Gain N temporary HP" manual card is a
    // DUPLICATE (golden rule 10 — supersede ⇒ remove the old). Independently, a
    // source that already emits its OWN action card must never mint a twin card
    // (the four-card report). Only slot-LESS, triggered/passive gains on a source
    // with no action of its own (Dark One's Blessing, "when you reduce an enemy
    // to 0 HP") still surface a manual entry. The override-first temp HP field
    // stays editable in the rail.
    if (thp.slot !== undefined || actionBearingSources.has(thp.sourceId)) continue;
    const amount = resolveTempHp(thp.formula, character);
    const raceTrait = race ? raceTraitBySessionId.get(thp.sourceId) : undefined;
    const srdFeature = raceTrait ? undefined : getSrdFeatureSource(thp.sourceId);
    // Feature name = its catalogue ref (race trait → race catalogue; class
    // feature/feat → its own; fallback: the source id). The dynamic "Gain N temp
    // HP" effect is an engine literal (the number is a computed fact).
    const featureName: LocText =
      race && raceTrait
        ? raceTraitLoc(race.id, raceTrait, "name")
        : srdFeature
          ? featLoc(srdFeature, "name")
          : customText(thp.sourceId);
    const effect: LocText = uiText("combat.gainTempHp", { amount });
    const id = `temphp-${thp.sourceId}`;
    actions.push({
      id,
      name: featureName,
      // Only slot-LESS (triggered/passive) gains reach here (the slot-gated ones
      // `continue` above — they auto-apply through their action). A triggered gain
      // surfaces as a FREE entry so it never consumes the action economy.
      type: "free",
      source: "feature",
      spellLevel: null,
      concentration: false,
      summary: {
        effect,
        ...(thp.trigger ? { trigger: thp.trigger } : {}),
      },
      // S8 ONE-TAP — carry the resolved amount as a STRUCTURED `useEffects` entry
      // (mirroring the slot-gated Adrenaline Rush path), so committing this card
      // AUTO-APPLIES the temp HP through the shared max-wins `gainTempHp` seam with
      // undo + the `useGainedTempHp` toast — no re-typing into the rail. The
      // amount is `resolveTempHp` (dice-free by construction, golden rule 21), so
      // every entry is a deterministic number safe to apply on tap. Override-first:
      // the temp-HP rail field stays editable.
      useEffects: [{ kind: "temp-hp", amount, sourceId: thp.sourceId }],
      costsSlot: false,
      pinned: pinnedSet.has(id),
      defaultPinned: false,
      ...(race && raceTrait
        ? { description: raceTraitLoc(race.id, raceTrait, "description") }
        : srdFeature
          ? { description: featLoc(srdFeature, "description") }
          : {}),
    });
  }

  return actions;
}

// ─── Rest Recovery ──────────────────────────────────────────────────────────

/** The catalogue item behind a stored charge ref whose charges come from its text. */
function catalogueChargedItem(
  ref: CharacterData["equipment"][number]
): ReturnType<typeof getMagicItem> {
  const item = "srdId" in ref ? getMagicItem(ref.srdId) : undefined;
  return item && legacyMagicItemCharges(item) !== undefined ? item : undefined;
}

function withCharges(
  ref: CharacterData["equipment"][number],
  current: number
): CharacterData["equipment"][number] {
  if (!ref.charges || ref.charges.current >= current) return ref;
  return { ...ref, charges: { ...ref.charges, current } };
}

/**
 * The equipment charge map a Long Rest applies: `recovery: "long-rest"` charges
 * restore to max. Dawn charges are a separate boundary (`equipmentAfterDawn`);
 * a rest that passes a dawn calls both. ONE law shared by the legacy store rest
 * and the canonical rest boundary (rest-world-boundary.ts), so the two paths can
 * never drift.
 *
 * An SRD item whose charges come from the catalogue recharges at dawn, whatever
 * its stored ref says (stored refs all carry `recovery: "long-rest"`).
 */
export function equipmentAfterLongRest(
  equipment: CharacterData["equipment"]
): CharacterData["equipment"] {
  return equipment.map((ref) => {
    if (!ref.charges || catalogueChargedItem(ref)) return ref;
    if (ref.charges.recovery !== undefined && ref.charges.recovery !== "long-rest") {
      return ref;
    }
    return withCharges(ref, ref.charges.max);
  });
}

/**
 * The equipment charge map a dawn applies: `recovery: "dawn"` charges restore to
 * max, and an SRD item whose charges come from the catalogue regains what its text
 * says: no dawn recharge (Scarab of Protection) → nothing; a fixed amount (Rod of
 * Resurrection, 1) → that much. A rolled amount still refills: the legacy field has
 * no way to enter the roll yet, and refilling lets the player spend down to the
 * table's result instead of stranding the item.
 */
export function equipmentAfterDawn(
  equipment: CharacterData["equipment"]
): CharacterData["equipment"] {
  return equipment.map((ref) => {
    if (!ref.charges) return ref;
    const item = catalogueChargedItem(ref);
    if (!item) {
      return ref.charges.recovery === "dawn" ? withCharges(ref, ref.charges.max) : ref;
    }
    const recharge = parseMagicItemDawnRecharge(item);
    if (!recharge) return ref;
    return withCharges(
      ref,
      recharge.kind === "fixed"
        ? Math.min(ref.charges.max, ref.charges.current + recharge.amount)
        : ref.charges.max
    );
  });
}

/**
 * Compute which trackers recover (and by how much) when a Short Rest is taken.
 *
 * Returns a Map of `{ trackerId → amount }` where:
 * - `"all"` means restore full uses (set used → 0)
 * - A number N means restore exactly N uses (reduce used by N, floor at 0)
 *
 * Only trackers whose effective recovery is "short-rest" or
 * "short-or-long-rest" are included.
 */
export function getShortRestRecoveries(
  character: CharacterDoc
): Map<string, number | "all"> {
  const result = new Map<string, number | "all">();

  // Add one tracker's short-rest recovery to the map when it recovers on a
  // short rest (or declares a partial short-rest recovery). Shared by the
  // primary tracker and any `extraTrackers` so multi-tracker features recover
  // every resource. `scalingLevel` is the feature's OWNING-class level (B2) so a
  // `shortRestRecovery` formula's `"level"` term scales correctly for a
  // multiclass character. Returns nothing — only sets the map when applicable.
  const addRecovery = (id: string, spec: TrackerSpec, scalingLevel: number): void => {
    if (spec.autoRecover === false) return;
    if (
      spec.recovery === "short-rest" ||
      spec.recovery === "short-or-long-rest" ||
      spec.shortRestRecovery !== undefined
    ) {
      // CQ5 — formula-accepting shortRestRecovery: if it's a string other than
      // "all", evaluate it through the tracker-total formula language
      // (e.g. "ceil(level/2)" for Sorcerous Restoration).
      const raw = spec.shortRestRecovery;
      let resolved: number | "all";
      if (typeof raw === "string") {
        resolved =
          raw === "all" ? "all" : resolveTrackerTotal(raw, character, scalingLevel);
      } else {
        resolved = raw ?? "all";
      }
      result.set(id, resolved);
    }
  };

  for (const featureRef of character.character.features) {
    if ("custom" in featureRef) continue;

    const srdFeature = getSrdFeatureSource(featureRef.srdId);
    if (!srdFeature?.mechanics?.tracker) continue;

    // B2 — the feature's OWNING-class level gates its `levels[]` (Bard 5's Font
    // of Inspiration flips Bardic Inspiration's recovery to short-rest): a Bard 4
    // / Cleric 2 (total 6) must read Bard level 4, not the total. The SAME
    // `featureScalingLevel` the rail + action card use; feats / race traits fall
    // back to the total level by construction.
    const scalingLevel = featureScalingLevel(featureRef.srdId, character);
    const baseSpec = resolveTrackerSpec(srdFeature.mechanics.tracker, scalingLevel);
    // CQ5 — honor per-character trackerOverrides for shortRestRecovery so users
    // (and the level-up engine) can change short-rest semantics without forking
    // the SRD data.
    const spec = applyTrackerOverrides(baseSpec, featureRef.trackerOverrides);
    // Include trackers that recover on a short rest, OR that define a partial
    // short-rest recovery even when full recovery is on a long rest (e.g. Psi
    // Warrior / Soulknife / Wild Shape: regain 1 on a short rest).
    addRecovery(srdFeature.id, spec, scalingLevel);

    // Multi-tracker features recover their extra trackers too (Psi Warrior's
    // Telekinetic Movement gate → full recovery on a Short or Long Rest).
    const extraTrackers =
      "extraTrackers" in srdFeature.mechanics
        ? (srdFeature.mechanics.extraTrackers ?? [])
        : [];
    for (const extraSpec of extraTrackers) {
      addRecovery(
        extraSpec.id,
        resolveTrackerSpec(extraSpec, scalingLevel),
        scalingLevel
      );
    }
  }

  // Derived per-spell free-cast trackers (the short-rest heritage feats and
  // similar free-cast feats) recover their slotless cast on a SHORT rest —
  // driven by the SAME iterator that builds the rail rows so the recovery key and
  // the row key can never drift. Long-rest free-casts are wiped wholesale by
  // `longRest` (characterStore) and need no entry here.
  forEachFeatFreeCast(character, (fc) => {
    if (fc.rest === "short") result.set(fc.id, "all");
  });

  return result;
}

// ─── Long Rest Heroic Inspiration ──────────────────────────────────────────

/**
 * Whether finishing a Long Rest auto-grants the character Heroic Inspiration
 * (Human's Resourceful trait, via the `heroic-inspiration-on-rest` grant).
 *
 * This is the canonical CONSUMER of the `heroicInspirationOnLongRest` aggregate:
 * the Long Rest action sets `session.inspiration = true` when this returns true,
 * mirroring how the action reads `exhaustionRecoveryBonus`. It is override-first
 * — the result only flips the default; the player can still toggle Inspiration
 * off afterward (state lives on the existing `SessionState.inspiration` boolean,
 * which this never reads). Returns `false` for any character without a granting
 * source, so non-Humans are unaffected.
 */
export function gainsHeroicInspirationOnLongRest(character: CharacterDoc): boolean {
  // Resourceful is a RACE trait (Human), which lives in the race's trait list —
  // NOT in `character.features` — so the aggregate must be over the FULL grant
  // sources (race + features + …), or a real Human's trait never reaches the
  // consumer. `resolveAllGrantSources` is the same fan-in the other CharacterDoc
  // consumers (`resolveActiveMaintainedEffects`) already use.
  return aggregateForCharacter(character).heroicInspirationOnLongRest;
}

/**
 * D2 — the EFFECTIVE ability scores the COMBAT/CAST engine resolves against:
 * `effectiveAbilityScores(stored, floors, itemBonus, itemCaps)`. Set-score items
 * (Gauntlets of Ogre Power → STR 19, Headband of Intellect → INT 19, Amulet of
 * Health → CON 19, Belt of Giant Strength → STR 21-29) aggregate a FLOOR; ADDITIVE
 * items (Belt of Dwarvenkind +2 CON, +2 Ioun stones) aggregate a per-ability bonus
 * (magic-item-sourced ONLY). This is the SAME derivation the DISPLAY surfaces
 * (LeftHud / CombatHeader / PDF) use, so attack/damage/save/DC and the cast score
 * reflect both the set score AND the additive bonus (rule 6 — one source). The
 * channels come from `resolveAllGrantSources` (it sees equipped + attuned items),
 * NOT `resolveGrantSourcesForFeatures` (features only). Feat ASIs are baked into the
 * stored scores at creation, so the additive channel — magic-item-filtered in the
 * evaluator — can NEVER double-count them. Behaviour-preserving with no ability-
 * score item equipped (floors/bonus empty → an equal-valued copy of stored scores).
 */
function combatAbilityScores(character: CharacterDoc): Record<AbilityCode, number> {
  const agg = aggregateForCharacter(character);
  return aggregateAbilityScores(
    character.character.abilityScores,
    agg,
    character.character.abilityScoreOverrides
  );
}

/**
 * Aggregate every grant the character holds (species, features, items, spells,
 * picks), honouring the session's active-feature toggles and choice bundles. Shared
 * by the CharacterDoc-level consumers below: a trigger on a spell (Hunter's Mark) or
 * an item fires like one on a feature.
 */
function aggregateForCharacter(character: CharacterDoc) {
  return evaluateGrants(
    resolveAllGrantSources(character.character, character.session.itemResources),
    sessionActiveKeys(character.session),
    new Map(Object.entries(character.session.grantBundleChoices ?? {}))
  );
}

// ════════════════════════════════════════════════════════════════════════════
// HP-band helper + start-of-turn regen consumer
// ════════════════════════════════════════════════════════════════════════════

/**
 * Whether the character is Bloodied — `0 < current HP ≤ ⌊max HP / 2⌋` (2024 RAW).
 * Looks at HP only (NOT temporary HP). A degenerate max of 0 is never Bloodied, and
 * a character at 0 HP is DYING/unconscious — NOT Bloodied (the dying surface owns the
 * ≤ 0 band). This is the ONE Bloodied predicate every reader shares (rule 6): the
 * Heroic Rally regen consumer, the HP-control Bloodied mark, and the Bloodied boon
 * toggle gate. (The regen consumer ALSO gates on `requiresMinHp`, so this guard is
 * belt-and-suspenders there — but it is the SINGLE source for the UI band too.)
 */
export function isBloodied(character: CharacterDoc): boolean {
  // D1 — Bloodied is half of the EFFECTIVE max (stored base + hp-flat boons + Aid),
  // so a Draconic / Boon-of-Fortitude / Aided character's Bloodied threshold tracks
  // their real max, not the understated stored base (rule 6 — one source for max).
  // The band arithmetic itself lives in ONE pure helper (`bloodiedFromHp`) the UI
  // hook shares, so the two derivations can never drift (rule 6). A degenerate
  // `max ≤ 0` is handled inside the helper (the `> 0` band test fails).
  const max = effectiveMaxHp(character.character, character.session);
  return bloodiedFromHp(character.session.hp.current, max);
}

/** A resolved start-of-turn HP-regain entry the (UI-owned) renderer surfaces. */
export interface StartOfTurnRegenEntry {
  sourceId: string;
  amount: number;
  condition: "bloodied" | "always";
  active: boolean;
  /** `true` when the amount is TEMPORARY HP (Heroism), applied through the
   *  max-wins `gainTempHp` seam; `false` = a normal heal (Heroic Rally). */
  asTempHp: boolean;
}

/**
 * Resolve every `regen-at-turn-start` rider (Champion Survivor "Heroic Rally":
 * regain 5 + CON mod while Bloodied with ≥ 1 HP). Each entry reports the
 * resolved `amount` (so the UI can preview it even when dormant) and whether its
 * guard is met against the CURRENT session HP. Override-first — never mutates
 * `session.hp`; the player applies the heal.
 */
export function resolveStartOfTurnRegen(
  character: CharacterDoc
): StartOfTurnRegenEntry[] {
  const bloodied = isBloodied(character);
  const hasMinHp = character.session.hp.current >= 1;
  // Aggregate over the FULL source set (features + items + standing spell buffs),
  // so a while-active BUFF SPELL's start-of-turn temp-HP grant reaches here
  // (Heroism) — the features-only aggregate would drop it. Heroic Rally (a feature)
  // is a subset, so its behaviour is unchanged.
  return aggregateCharacterGrants(
    character.character,
    character.session
  ).startOfTurnRegen.map((r) => {
    const conditionMet = r.condition === "always" || bloodied;
    // A heal never fires from unconscious (`requiresMinHp`); TEMPORARY HP (Heroism)
    // is unguarded — temp HP don't revive you, so the ≥1-HP gate doesn't apply.
    const guardMet = r.asTempHp ? true : r.requiresMinHp ? hasMinHp : true;
    return {
      sourceId: r.sourceId,
      amount: resolveTempHp(r.amount, character),
      condition: r.condition,
      active: conditionMet && guardMet,
      asTempHp: r.asTempHp,
    };
  });
}

/** A resolved round-1 save-gated damage-doubler note (Assassin Death Strike). */
export interface Round1DamageDoubleEntry {
  sourceId: string;
  /** The TARGET's save ability (Death Strike: CON). */
  saveAbility: AbilityCode;
  /**
   * The save DC: 8 + PB + the governing ability mod (via `featureSaveDc`), or the
   * hand-set `saveDcOverrides[sourceId]` when one is pinned.
   */
  saveDC: number;
  /** Lines that sum to `saveDC`: the computed ones, plus a manual adjustment when pinned. */
  saveDcParts: RawBreakdownPart[];
}

/**
 * Resolve every `round1-damage-double` note (Death Strike): the target's save
 * ability + the concrete DC (routed through the ONE `featureSaveDc` formula, PB
 * from total level, over the EFFECTIVE scores so a set-score item lifts the DEX
 * DC). DISPLAY-ONLY — the engine never doubles anything (golden rule 21); the UI
 * shows these ONLY while combat round === 1 (the same round-1 gate Assassinate's
 * attack advantage uses). Empty for a character without the feature.
 */
export function resolveRound1DamageDoubles(
  character: CharacterDoc
): Round1DamageDoubleEntry[] {
  const agg = aggregateCharacterGrants(character.character, character.session);
  if (agg.round1DamageDoubles.length === 0) return [];
  const level = totalLevel(character.character);
  const scores = combatAbilityScores(character);
  const { proficiencyBonusOverride, saveDcOverrides } = character.character;
  return agg.round1DamageDoubles.map((r) => {
    const parts = featureSaveDcBreakdown(
      level,
      r.saveDcAbility,
      scores[r.saveDcAbility],
      proficiencyBonusOverride
    );
    // A hand-set DC, keyed by the feature id, wins (manual adjustment).
    const pin = saveDcOverrides?.[r.sourceId];
    return {
      sourceId: r.sourceId,
      saveAbility: r.saveAbility,
      saveDC:
        pin ?? featureSaveDc(level, scores[r.saveDcAbility], proficiencyBonusOverride),
      saveDcParts: pin === undefined ? parts : withOverride(parts, pin),
    };
  });
}

// ════════════════════════════════════════════════════════════════════════════
// USE-APPLIES (Task 2) — active maintained-effect resolver
// ════════════════════════════════════════════════════════════════════════════

/**
 * An active `while-active` state that carries a `"maintained"` duration (Rage),
 * resolved for the turn loop. The combat End-Turn handler reads these to decide
 * which states need a keep/end prompt when their maintenance condition wasn't met
 * this round. `timed` states (Innate Sorcery) are NOT returned — they have no
 * per-turn maintenance, so the turn loop never prompts them.
 */
export interface ActiveMaintainedEffect {
  /** The session toggle key (`session.activeFeatures` entry) — e.g. "barbarian-rage". */
  activeKey: string;
  /** Source feature id (provenance — the prompt label resolves off it). */
  sourceId: string;
  /** In-combat events that EXTEND the state for another round. */
  maintainedBy: ReadonlyArray<"attack" | "bonus-extend">;
  /** The cap past which the state auto-ends (Rage = 10 minutes). */
  maxMinutes?: number;
  /** FRONTIER-S3 — the same cap in ROUNDS the turn/round engine counts down. */
  maxRounds?: number;
}

/** Why an action cannot establish its declared active state right now. The
 * vocabulary is data-owned (`WhileActiveDuration.endsEarlyOn`), not feature ids. */
export type ActiveStateBlocker = "heavy-armor" | "incapacitated";

/** Full mechanical sources plus hidden spell-lifecycle wrappers. The latter do
 * not surface in the feature rail, but their active keys still own timers and
 * deterministic expiry. Callers dedupe by active key. */
export function resolveLifecycleGrantSources(character: CharacterDoc): GrantSource[] {
  return [
    ...resolveAllGrantSources(character.character, character.session.itemResources),
    ...resolveGrantSourcesForSpellLifecycles(character.character.spells),
    ...resolvePotionStateSources(
      character.session.activeFeatures ?? [],
      character.character.equipment
    ),
  ];
}

/** Resolve the first currently-known fact that prevents an action's active
 * state. Unknown/homebrew trigger tokens stay override-first and never block. */
export function resolveActiveStateBlocker(
  character: CharacterDoc,
  action: Pick<ResolvedAction, "activationEndsEarlyOn">
): ActiveStateBlocker | null {
  for (const trigger of action.activationEndsEarlyOn ?? []) {
    if (
      trigger === "heavy-armor" &&
      isHeavyArmorEquipped(character.character.equipment, getEquipment)
    ) {
      return "heavy-armor";
    }
    if (
      trigger === "incapacitated" &&
      effectiveSessionConditions(character.session).some(conditionBreaksConcentration)
    ) {
      return "incapacitated";
    }
  }
  return null;
}

/** Active states that must end immediately when a known trigger becomes true.
 * Used by condition/equipment mutation seams; pure and generic. */
export function resolveActiveStatesEndingOn(
  character: CharacterDoc,
  trigger: ActiveStateBlocker
): string[] {
  const active = new Set(character.session.activeFeatures ?? []);
  const ended = new Set<string>();
  for (const source of resolveLifecycleGrantSources(character)) {
    for (const grant of source.grants ?? []) {
      if (grant.type !== "while-active") continue;
      const activeKey = resolveGrantActiveKey(source, grant.activeKey);
      if (
        active.has(activeKey) &&
        grant.duration !== undefined &&
        "endsEarlyOn" in grant.duration &&
        grant.duration.endsEarlyOn?.includes(trigger)
      ) {
        ended.add(activeKey);
      }
    }
  }
  return [...ended];
}

/** Active states whose declared lifetime cannot survive a completed rest.
 * Unknown/homebrew toggles and indefinite states are preserved: the engine only
 * ends what the data proves has elapsed. */
export function resolveActiveStatesEndingOnRest(
  character: CharacterDoc,
  rest: "short" | "long"
): string[] {
  const active = new Set(character.session.activeFeatures ?? []);
  const restMinutes = rest === "short" ? 60 : 8 * 60;
  const ended = new Set<string>();
  for (const source of resolveLifecycleGrantSources(character)) {
    for (const grant of source.grants ?? []) {
      if (grant.type !== "while-active") continue;
      const activeKey = resolveGrantActiveKey(source, grant.activeKey);
      if (!active.has(activeKey)) continue;
      const duration = whileActiveDurationAtCastLevel(
        grant.duration,
        character.session.activeSpellCastLevels?.[activeKey]
      );
      if (
        duration?.kind === "maintained" ||
        duration?.kind === "turn-boundary" ||
        (duration?.kind === "timed" && duration.minutes <= restMinutes)
      ) {
        ended.add(activeKey);
      }
    }
  }
  // Wish Stress lasts until the caster finishes a Long Rest (both rest paths).
  if (rest === "long" && active.has(WISH_STRESS_STATE.activeKey)) {
    ended.add(WISH_STRESS_STATE.activeKey);
  }
  // A held Concentration whose time left fits inside the rest lapses during it
  // (Detect Magic, up to 10 minutes, ends on a Short Rest; Hex from a level 3 slot,
  // 8 hours, outlasts it). Ending the key ends the Concentration (`endsConcentration`).
  for (const timer of heldConcentrationTimer(character)) {
    const left =
      character.session.effectTimers?.[timer.activeKey]?.roundsLeft ?? timer.maxRounds;
    if (left <= restMinutes * ROUNDS_PER_MINUTE) ended.add(timer.activeKey);
  }
  return [...ended];
}

/** One cast-law query shared by the Play and Spells surfaces: a state that blocks
 *  casting (Rage), or a form that blocks `spellId` (Wild Shape, with its
 *  exceptions; any spell when no id is given). */
export function isSpellcastingBlocked(
  character: CharacterDoc,
  spellId?: string
): boolean {
  return spellcastingBlocker(character, spellId) !== null;
}

/** The aggregate the cast law reads, once per character snapshot (a list of spell
 *  cards asks for each spell). */
const castLawAggregates = new WeakMap<
  CharacterDoc,
  ReturnType<typeof aggregateCharacterGrants>
>();

/** Why `spellId` can't be cast now: a state (Rage) or the assumed form (Wild Shape),
 *  or null when it can. */
export function spellcastingBlocker(
  character: CharacterDoc,
  spellId?: string
): "state" | "form" | null {
  let aggregate = castLawAggregates.get(character);
  if (!aggregate) {
    aggregate = aggregateCharacterGrants(character.character, character.session);
    castLawAggregates.set(character, aggregate);
  }
  if (aggregate.spellcastingBlocked) return "state";
  return formBlocksSpell(aggregate, spellId) ? "form" : null;
}

/**
 * Resolve every CURRENTLY-ACTIVE `while-active` state that declares a
 * `"maintained"` duration (Task 2). Walks the character's full grant sources
 * (features + items + invocations + …) for `while-active` grants whose
 * `activeKey` is lit in `session.activeFeatures` AND whose `duration.kind` is
 * `"maintained"`. PURE + generic — Rage is found here purely as data; Bladesong
 * / Innate Sorcery (`timed`) are correctly excluded, and any future maintained
 * state lights up with zero new code. Dedupes by `activeKey` (a state declared
 * across several features — Rage's L11 immunity block — yields ONE entry).
 */
export function resolveActiveMaintainedEffects(
  character: CharacterDoc
): ActiveMaintainedEffect[] {
  const active = new Set(character.session.activeFeatures ?? []);
  if (active.size === 0) return [];
  const seen = new Set<string>();
  const out: ActiveMaintainedEffect[] = [];
  const sources = resolveLifecycleGrantSources(character);
  // A state a source waives the upkeep of (Persistent Rage) asks for none.
  const waived = new Set(
    sources.flatMap((source) =>
      (source.grants ?? []).flatMap((g) =>
        g.type === "upkeep-waiver" ? [g.activeKey] : []
      )
    )
  );
  for (const source of sources) {
    for (const g of source.grants ?? []) {
      if (g.type !== "while-active" || g.duration?.kind !== "maintained") continue;
      if (waived.has(g.activeKey)) continue;
      const activeKey = resolveGrantActiveKey(source, g.activeKey);
      if (!active.has(activeKey) || seen.has(activeKey)) continue;
      seen.add(activeKey);
      out.push({
        activeKey,
        sourceId: source.id,
        maintainedBy: g.duration.maintainedBy,
        ...(g.duration.maxMinutes !== undefined
          ? { maxMinutes: g.duration.maxMinutes }
          : {}),
        ...(g.duration.maxRounds !== undefined
          ? { maxRounds: g.duration.maxRounds }
          : {}),
      });
    }
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// FRONTIER-S3 — the duration / turn-round recovery engine
// ════════════════════════════════════════════════════════════════════════════

/**
 * Every TRACKER whose recovery cadence is `"per-turn"` AND that currently has at
 * least one expended use — the resolver the turn/round engine reads at the
 * OWNER's turn start to reset them to full (Sneak Attack's single "once per
 * turn" use). PURE + generic: reuses `resolveTrackers` (the SAME emitter the rail
 * reads — one source of truth, golden rule 6), so a per-turn tracker is found
 * here purely from its declared `recovery`, no per-feature branch. Returns only
 * the ids that need resetting, so the store action no-ops when nothing is spent.
 */
export function resolvePerTurnRecoveryTrackerIds(character: CharacterDoc): string[] {
  return resolveTrackers(character)
    .filter(
      (tr) =>
        tr.recovery === "per-turn" && (character.session.trackers[tr.id]?.used ?? 0) > 0
    )
    .map((tr) => tr.id);
}

/**
 * A `while-active` state with a ROUND-based duration cap (`maxRounds`) that is
 * currently ACTIVE — what the turn/round engine arms a countdown for and counts
 * down at each End Turn. Generic over `maintained` AND `timed` durations: both
 * may carry `maxRounds` (Rage's 100 rounds; a 1-minute Bladesong = 10). PURE — no
 * feature special case; a future timed state lights up with zero new code.
 */
export interface ActiveTimedEffect {
  /** The session toggle key (`session.activeFeatures` entry). */
  activeKey: string;
  /** Source feature id (provenance — the expiry log line resolves off it). */
  sourceId: string;
  /** The round cap the countdown arms to when the state lights. */
  maxRounds: number;
}

export interface ActiveBoundaryEffect {
  activeKey: string;
  sourceId: string;
  phase: "turn-start" | "turn-end";
  turns: number;
}

/** Active states whose exact future owner-turn boundary is persisted at use time. */
export function resolveActiveBoundaryEffects(
  character: CharacterDoc
): ActiveBoundaryEffect[] {
  const active = new Set(character.session.activeFeatures ?? []);
  if (active.size === 0) return [];
  const seen = new Set<string>();
  const out: ActiveBoundaryEffect[] = [];
  for (const source of resolveLifecycleGrantSources(character)) {
    for (const grant of source.grants ?? []) {
      if (grant.type !== "while-active") continue;
      const activeKey = resolveGrantActiveKey(source, grant.activeKey);
      if (
        grant.duration?.kind !== "turn-boundary" ||
        !active.has(activeKey) ||
        seen.has(activeKey)
      )
        continue;
      seen.add(activeKey);
      out.push({
        activeKey,
        sourceId: source.id,
        phase: grant.duration.phase,
        turns: grant.duration.turns,
      });
    }
  }
  return out;
}

/**
 * Resolve every CURRENTLY-ACTIVE `while-active` state that declares a `maxRounds`
 * round-duration cap (FRONTIER-S3). Walks the full grant sources for `while-active`
 * grants whose `activeKey` is lit AND whose `duration.maxRounds` is set (either
 * `maintained` — Rage — or `timed`). Deduped by `activeKey` (a state spread across
 * features yields ONE entry). The turn/round engine reads these to arm + count down
 * each state's timer and AUTO-DROP it at 0. PURE + generic — Rage is found purely as
 * data.
 */
export function resolveActiveTimedEffects(character: CharacterDoc): ActiveTimedEffect[] {
  const active = new Set(character.session.activeFeatures ?? []);
  if (active.size === 0) return [];
  const seen = new Set<string>();
  const out: ActiveTimedEffect[] = [];
  for (const source of resolveLifecycleGrantSources(character)) {
    for (const g of source.grants ?? []) {
      if (g.type !== "while-active") continue;
      const activeKey = resolveGrantActiveKey(source, g.activeKey);
      if (!active.has(activeKey) || seen.has(activeKey)) continue;
      const duration = whileActiveDurationAtCastLevel(
        g.duration,
        character.session.activeSpellCastLevels?.[activeKey]
      );
      if (duration?.maxRounds === undefined) continue;
      seen.add(activeKey);
      out.push({
        activeKey,
        sourceId: source.id,
        maxRounds: duration.maxRounds,
      });
    }
  }
  return out;
}

/**
 * The held Concentration's own countdown, armed like a timed state: a spell held with
 * no state on you (Detect Magic, Bane on enemies) still lapses when its duration has
 * passed. None for a custom spell or a duration the clock never ends, and none while
 * a counting state the spell holds is lit (Bless on yourself): its countdown ends the
 * Concentration already, with one expiry line.
 */
function heldConcentrationTimer(
  character: CharacterDoc,
  activeTimed: ReadonlyArray<ActiveTimedEffect> = resolveActiveTimedEffects(character)
): ActiveTimedEffect[] {
  const { concentration, concentrationCastLevel } = character.session;
  const sheetSpells = character.character.spells;
  const maxRounds = concentrationBudgetRounds(
    concentration,
    concentrationCastLevel,
    sheetSpells
  );
  const heldKeys = new Set(
    (concentrationSpellData(concentration, sheetSpells)?.grants ?? []).flatMap((grant) =>
      grant.type === "while-active" ? [grant.activeKey] : []
    )
  );
  const counted = activeTimed.some((effect) => heldKeys.has(effect.activeKey));
  return maxRounds === null || counted
    ? []
    : [
        {
          activeKey: concentrationTimerKey(concentration),
          sourceId: concentration,
          maxRounds,
        },
      ];
}

/** One state whose round timer reached 0 this End Turn — to drop + log. */
export interface ExpiredTimedEffect {
  activeKey: string;
  sourceId: string;
}

/**
 * The turn/round-engine countdown step (FRONTIER-S3) — PURE, applied at the
 * End-Turn seam. Given the character it computes the NEXT `effectTimers` map and
 * the states that EXPIRED:
 *
 *  1. Every active `maxRounds` state that has NO timer yet is ARMED to its cap
 *     (the state was lit since last End Turn — e.g. Rage just activated).
 *  2. Every armed timer DECREMENTS by one round.
 *  3. A timer that reaches 0 marks its state EXPIRED (the engine drops the
 *     toggle + logs the expiry) and is removed from the map.
 *  4. Stale timers for states no longer active are pruned (the player ended the
 *     state by hand, or it dropped via the maintenance prompt).
 *
 * The `maintained` rule is unchanged and lives in the consumer (the keep/end
 * prompt): a hard `maxRounds` expiry is a SEPARATE, automatic drop — a Rage that
 * is being maintained every round STILL ends at 100 rounds (RAW: "you can maintain
 * a Rage for up to 10 minutes" = 100 rounds). Override-first holds: the player can re-activate.
 */
export function advanceEffectTimers(
  character: CharacterDoc,
  /** The round being counted; a timer already counted for it is left as is. */
  forRound?: number,
  /** How many rounds pass in this step: 1 at End Turn, 10 per minute out of combat. */
  rounds = 1
): {
  timers: Record<string, { roundsLeft: number; tickedRound?: number }>;
  expired: ExpiredTimedEffect[];
} {
  const prev = character.session.effectTimers ?? {};
  // A round is counted once; a catch-up for a round at or before the last counted
  // one (or before the state was lit) changes nothing.
  const counted = (key: string): boolean => {
    const ticked = prev[key]?.tickedRound;
    return forRound !== undefined && ticked !== undefined && ticked >= forRound;
  };
  const stamp = forRound === undefined ? {} : { tickedRound: forRound };
  const stateTimed = resolveActiveTimedEffects(character);
  const activeTimed = [...stateTimed, ...heldConcentrationTimer(character, stateTimed)];
  const next: Record<string, { roundsLeft: number; tickedRound?: number }> = {};
  const expired: ExpiredTimedEffect[] = [];
  for (const eff of activeTimed) {
    const already = prev[eff.activeKey];
    if (already && counted(eff.activeKey)) {
      next[eff.activeKey] = already;
      continue;
    }
    // Arm a fresh state to its cap; otherwise decrement its existing countdown.
    const current = prev[eff.activeKey]?.roundsLeft ?? eff.maxRounds;
    const roundsLeft = current - rounds;
    if (roundsLeft <= 0) {
      // Timer elapsed → drop the state + log the expiry (handled by the engine
      // consumer). No timer entry survives.
      expired.push({ activeKey: eff.activeKey, sourceId: eff.sourceId });
    } else {
      next[eff.activeKey] = { roundsLeft, ...stamp };
    }
  }
  // Self-sustaining timers have no `while-active` grant from which to recover
  // their duration: consumed potions live only in `effectTimers`; a source cast
  // (War God's Blessing) additionally stays valid while its active key is lit.
  for (const [key, timer] of Object.entries(prev)) {
    if (next[key] !== undefined || expired.some((effect) => effect.activeKey === key))
      continue;
    const summonId = key.startsWith(SUMMON_TIMER_PREFIX)
      ? key.slice(SUMMON_TIMER_PREFIX.length)
      : null;
    const sourceId = key.startsWith(POTION_TIMER_PREFIX)
      ? key.slice(POTION_TIMER_PREFIX.length)
      : summonId !== null
        ? character.session.summons?.[summonId]
          ? summonId
          : null
        : (character.session.activeFeatures ?? []).includes(key)
          ? castSourceIdFromActiveKey(key)
          : null;
    if (!sourceId) continue;
    if (counted(key)) {
      next[key] = timer;
      continue;
    }
    const roundsLeft = timer.roundsLeft - rounds;
    if (roundsLeft <= 0) {
      expired.push({ activeKey: key, sourceId });
    } else {
      next[key] = { roundsLeft, ...stamp };
    }
  }
  // Stale timers for states no longer active are simply not copied into `next`.
  return { timers: next, expired };
}

export { POTION_TIMER_PREFIX, potionTimerKey };

/**
 * S9 — the round-duration a CONSUMED buff potion arms, or `undefined` for an
 * instant/non-timed potion. Reads the magic-item's `durationRounds` (1 minute =
 * 10 rounds, 1 hour = 600) straight from the SRD catalogue — PURE, no clock,
 * no RNG. The store's `consumePotionBuff` uses this to arm a `potion:<id>`
 * countdown in `effectTimers` (reusing the A2 cadence map); the drink is still
 * the player's explicit act. A potion that declares its standing state
 * (`potion-states.ts`) lights it for the same countdown. A homebrew potion's is
 * read from its copy (`potion-states.ts`).
 */
export { potionDurationRounds };

// ════════════════════════════════════════════════════════════════════════════
// B6 — per-turn extra-action budget (Action Surge / Haste)
// ════════════════════════════════════════════════════════════════════════════

/** Extra economy slots granted THIS turn beyond the default 1 of each. */
export interface ExtraActionBudget {
  /** Additional ACTION slots (Action Surge → 1). */
  action: number;
  /** Additional BONUS slots (Haste's limited action is modeled here). */
  bonus: number;
}

/** One active extra-action grant with its data-declared legal-action limits. */
export type ExtraActionRule = AggregatedGrants["extraActions"][number];

/**
 * Full extra-action rules active this turn. Unlike the compact meter budget, this
 * preserves Haste's allowed action categories and one-attack ceiling for the
 * commit gate. Campaign-projected effects and caster-owned toggles share the same
 * aggregate, so a remote Haste is indistinguishable from any other active source.
 */
export function extraActionRulesThisTurn(
  character: CharacterDoc
): ReadonlyArray<ExtraActionRule> {
  return aggregateCharacterGrants(character.character, character.session).extraActions;
}

/**
 * The EXTRA action/bonus economy slots the character has THIS turn, summed from
 * every CURRENTLY-ACTIVE source that declares an `extra-action` grant (Fighter
 * Action Surge → +1 action; the Haste spell → +1 limited action). PURE + generic
 * — a source is found purely as data: an `extra-action` grant nested inside a
 * `while-active` block whose `activeKey` is lit in `session.activeFeatures`. The
 * budget is DERIVED on demand (never persisted — only round/initiative persist),
 * so it tracks the live active set and resets implicitly when the toggle drops.
 *
 * Override-first: the extra-action source is a player toggle (Action Surge lights
 * its `while-active` key when committed; the player drops it). The engine NEVER
 * auto-spends a slot — this resolver only RAISES the budget; the tap is the
 * explicit commit. Returns `{action:0, bonus:0}` when no source is active, so a
 * character without one keeps the default single-slot economy with zero new code.
 */
export function extraActionsThisTurn(character: CharacterDoc): ExtraActionBudget {
  let action = 0;
  let bonus = 0;
  for (const rule of extraActionRulesThisTurn(character)) {
    if (rule.slot === "action") action += rule.count;
    else bonus += rule.count;
  }
  return { action, bonus };
}

/** Whether an active projected effect blocks the character's ordinary action
 * and bonus-action economy this turn (Haste's one-turn end-state). Kept
 * condition-free: Haste does not impose Incapacitated and therefore must not
 * acquire that condition's extra concentration or reaction semantics. */
export function isTurnEconomyBlocked(character: CharacterDoc): boolean {
  return aggregateCharacterGrants(character.character, character.session)
    .turnEconomyBlocked;
}

// ════════════════════════════════════════════════════════════════════════════
// Effective walking Speed (ft) + on-crit movement consumer
// ════════════════════════════════════════════════════════════════════════════

/**
 * The character's effective walking Speed in FEET (S13), in RAW order:
 *
 *   1. base Speed (parsed from the unit-bearing string);
 *   2. + the grant `speedBonusFt` (Mobile, Barbarian Fast Movement, Monk
 *      Unarmored Movement) + the gated `no-heavy-armor` bonus (Ranger Roving)
 *      when no Heavy armor is worn;
 *   3. × the aggregate `speedMultiplier` (Boots of Speed → ×2 while active) —
 *      multiplies (base + additive), rounded to whole feet (multipliers never
 *      stack in RAW; the evaluator already took the MAX factor);
 *   4. − the flat heavy-armor Strength penalty (−10 ft when worn body armor's
 *      `strengthReq` exceeds the wearer's EFFECTIVE Strength) − the Exhaustion
 *      reduction (−5 ft/level). Both are separate flat penalties applied AFTER
 *      the multiplier — the boots double your *Speed*, not the penalties.
 *
 * Floored at 0. `resolveSrd` (optional) lets the consumer inspect equipped armor
 * for the `no-heavy-armor` gate AND the Strength penalty. Override-first: with no
 * resolver the engine can't see armor, so it reports the more generous Speed
 * (applies the gated bonus, withholds the penalty) — and the UI pins the value
 * via `character.speedOverride` regardless.
 *
 * `round` (optional) is the combat round: when `1`, the round-1-only bonus
 * (`round1SpeedBonusFt` — Gloom Stalker Ambusher's Leap, +10 ft on the first
 * turn) is added, then auto-clears from round 2+. The SPEED counterpart of the
 * `advantage-on { round1 }` gate (Assassinate). Omitted / any other round = the
 * out-of-combat / later-round Speed (no first-turn bonus) — the persistent
 * stat-block surfaces leave it off; a combat-aware surface passes `round`.
 */
/**
 * The walking Speed the sheet shows: a hand-set one, else an assumed form's (M2),
 * else the computed one.
 */
export function shownWalkingSpeedFt(
  doc: CharacterDoc,
  resolveSrd?: (id: string) => SrdEquipmentData | undefined,
  round?: number
): number {
  return (
    doc.character.speedOverride ??
    formFacts(doc.session, doc.character.abilityScores)?.walkFt ??
    effectiveWalkingSpeedFt(doc, resolveSrd, round)
  );
}

export function effectiveWalkingSpeedFt(
  character: CharacterDoc,
  resolveSrd?: (id: string) => SrdEquipmentData | undefined,
  round?: number
): number {
  const { character: charData } = character;
  const base = parseInt(charData.speed, 10);
  const baseFt = Number.isNaN(base) ? 0 : base;

  // Whole-character aggregate (sees EQUIPPED items) so item-sourced speed bonuses
  // AND the Boots-of-Speed `speed-multiplier` are honoured, not just feature ones.
  const agg = aggregateCharacterGrants(charData, character.session);
  // The walking-speed rules hold under the facts this character meets right now:
  //   • `no-heavy-armor` unless we can confirm Heavy armor is equipped (override-
  //     first — no resolver ⇒ the more generous Speed);
  //   • `round-1` on the first combat turn (Ambusher's Leap, +10 ft).
  const facts: RuleFact[] = [];
  if (
    ruleConditional(agg.values, "speed:walk", "no-heavy-armor") > 0 &&
    !(resolveSrd && isHeavyArmorEquipped(charData.equipment, resolveSrd))
  ) {
    facts.push("no-heavy-armor");
  }
  if (round === 1) facts.push("round-1");
  const bonus =
    ruleNumber(agg.values, "speed:walk", facts) +
    resolveActiveSpeedRiderBonus(character, resolveSrd);

  const multiplied = Math.round((baseFt + bonus) * agg.speedMultiplier);

  // Heavy-armor Strength penalty (only when a resolver can confirm worn armor) —
  // resolved against the wearer's EFFECTIVE Strength (post-Gauntlets/Belt), the
  // same chokepoint the combat/score family uses.
  // Mithral Armor has no Strength requirement.
  const armorPenaltyFt =
    resolveSrd && !ruleFlag(agg.values, "armor:waive:strength-requirement")
      ? resolveArmorEffects(
          charData.equipment,
          resolveSrd,
          combatAbilityScores(character).STR
        ).speedPenaltyFt
      : 0;

  const reduction = exhaustionSpeedReductionFt(exhaustionOf(character.session));
  const resolved = multiplied - armorPenaltyFt - reduction;

  // Walking-Speed FLOOR (Boots of Striding and Springing → 30): "Speed becomes
  // N unless it is already higher" — a MAX applied LAST, after the additive
  // bonuses, multiplier, and flat reductions, so an exhausted / armor-penalised
  // Speed still floors back up to `speedFloorFt`. Default 0 = no floor.
  const floored = Math.max(0, resolved, agg.speedFloorFt);
  return agg.speedCapFt === null ? floored : Math.min(floored, agg.speedCapFt);
}

/**
 * The per-source parts of {@link effectiveWalkingSpeedFt}, for the "where does this
 * number come from?" tip (re-foundation phase 2: every number explained). The same
 * steps in the same order: the base, every feature or item that adds Speed (named
 * by its catalogue entry), the multiplier, the heavy-armor penalty, Exhaustion, then
 * a floor or cap. `breakdownTotal(parts)` equals `effectiveWalkingSpeedFt` with the
 * same arguments; the guard test pins it across every dev scenario.
 */
export function effectiveWalkingSpeedBreakdown(
  character: CharacterDoc,
  resolveSrd?: (id: string) => SrdEquipmentData | undefined,
  round?: number
): RawBreakdownPart[] {
  const { character: charData } = character;
  const base = parseInt(charData.speed, 10);
  const baseFt = Number.isNaN(base) ? 0 : base;
  const agg = aggregateCharacterGrants(charData, character.session);
  const facts: RuleFact[] = [];
  if (
    ruleConditional(agg.values, "speed:walk", "no-heavy-armor") > 0 &&
    !(resolveSrd && isHeavyArmorEquipped(charData.equipment, resolveSrd))
  ) {
    facts.push("no-heavy-armor");
  }
  if (round === 1) facts.push("round-1");

  const named = (
    source: { kind: string; key: string } | undefined,
    fallbackTerm: string,
    value: number
  ): RawBreakdownPart =>
    source
      ? locPart(srdText(source.kind as SrdKind, source.key, "name"), value)
      : termPart(fallbackTerm, value);

  const parts: RawBreakdownPart[] = [termPart("breakdown.base", baseFt)];
  let running = baseFt;
  for (const { source, value } of ruleParts(agg.ruleOrigins, "speed:walk", facts)) {
    parts.push(named(source, "breakdown.featureBonus", value));
    running += value;
  }
  // A class feature's speed rider (Monk Unarmored Movement), named.
  for (const { featureId, value } of activeSpeedRiderParts(character, resolveSrd)) {
    parts.push(
      named({ kind: "class-feature", key: featureId }, "breakdown.featureBonus", value)
    );
    running += value;
  }

  const multiplied = Math.round(running * agg.speedMultiplier);
  if (multiplied !== running) {
    const source = (
      ruleParts(agg.ruleOrigins, "speed:multiplier")[0] ??
      ruleParts(agg.ruleOrigins, "speed:reduction")[0]
    )?.source;
    parts.push(named(source, "breakdown.speed.multiplier", multiplied - running));
  }

  // Mithral Armor has no Strength requirement.
  const armorPenaltyFt =
    resolveSrd && !ruleFlag(agg.values, "armor:waive:strength-requirement")
      ? resolveArmorEffects(
          charData.equipment,
          resolveSrd,
          combatAbilityScores(character).STR
        ).speedPenaltyFt
      : 0;
  if (armorPenaltyFt !== 0)
    parts.push(termPart("breakdown.speed.heavyArmor", -armorPenaltyFt));
  const reduction = exhaustionSpeedReductionFt(exhaustionOf(character.session));
  if (reduction !== 0) parts.push(termPart("character.exhaustion", -reduction));
  const resolved = multiplied - armorPenaltyFt - reduction;

  const floored = Math.max(0, resolved, agg.speedFloorFt);
  if (floored !== resolved) {
    const byFloor = agg.speedFloorFt > Math.max(0, resolved);
    parts.push(
      byFloor
        ? named(
            ruleParts(agg.ruleOrigins, "speed:floor")[0]?.source,
            "breakdown.speed.floor",
            floored - resolved
          )
        : termPart("breakdown.speed.minimum", floored - resolved)
    );
  }
  const final = agg.speedCapFt === null ? floored : Math.min(floored, agg.speedCapFt);
  if (final !== floored) {
    parts.push(
      named(
        ruleParts(agg.ruleOrigins, "speed:cap")[0]?.source,
        "breakdown.speed.cap",
        final - floored
      )
    );
  }
  return parts;
}

/**
 * S13 — the self-side DISADVANTAGE the character has RIGHT NOW from wearing armor
 * their class lacks proficiency with (2024 RAW: Disadvantage on every STR + DEX
 * ability check, saving throw, and attack roll). The ONE doc-level resolver the
 * combat advantage/disadvantage list reads (PlayTab attack gloss + the rail's
 * Advantages section) — merged like the active-conditions clauses
 * (`resolveConditionEffects`). Resolves the EFFECTIVE armor-proficiency set
 * through the shared `effectiveArmorProficiencies` (the multiclass-aware
 * `featGateCtx` armor training layered with `armorProficiencyOverrides`) — the
 * SAME helper the Inventory per-item "Untrained" gloss reads, so the two
 * surfaces share BOTH the input set AND the `isArmorProficient` predicate and
 * are identical by construction (rule 6). Empty when the worn armor is all
 * proficient.
 */
export function armorDisadvantageClauses(
  character: CharacterDoc
): ReadonlyArray<AdvantageClause> {
  const { character: charData } = character;
  return resolveArmorEffects(
    charData.equipment,
    getEquipment,
    combatAbilityScores(character).STR,
    effectiveArmorProficiencies(charData)
  ).disadvantages;
}

/** Every disadvantage imposed by armor currently worn. Keeps the narrower
 * unproficient-armor resolver stable while composing its clauses with an armor
 * row's intrinsic Stealth penalty for the shared check/save rail. */
export function wornArmorDisadvantageClauses(
  character: CharacterDoc
): ReadonlyArray<AdvantageClause> {
  const training = armorDisadvantageClauses(character);
  const { character: charData } = character;
  // Mithral Armor imposes no Disadvantage on Stealth.
  if (
    ruleFlag(
      aggregateCharacterGrants(charData, character.session).values,
      "armor:waive:stealth-disadvantage"
    )
  )
    return training;
  const stealth = charData.equipment.flatMap((ref) => {
    if ("custom" in ref || ref.equipped !== true) return [];
    const armor = getEquipment(ref.srdId);
    return armor?.category === "armor" && armor.stealthDisadvantage
      ? [
          {
            sourceId: `armor-stealth:${armor.id}`,
            rollType: "check" as const,
            vs: "stealth",
            description: srdText("equipment", armor.id, "name"),
          },
        ]
      : [];
  });
  return [...training, ...stealth];
}

/** A resolved on-crit movement option (Champion Remarkable Athlete). */
export interface OnCritMovementEntry {
  sourceId: string;
  distanceFt: number;
  ignoresOpportunityAttacks: boolean;
}

/**
 * Resolve every `on-crit-movement-rider` (Champion Remarkable Athlete: move up
 * to half your Speed without provoking Opportunity Attacks after a crit). The
 * distance is the rider's fraction of the effective walking Speed, rounded DOWN
 * (2024 RAW). Override-first — never moves the token.
 */
export function resolveOnCritMovement(character: CharacterDoc): OnCritMovementEntry[] {
  const speedFt = effectiveWalkingSpeedFt(character);
  return aggregateForCharacter(character).onCritMovement.map((r) => ({
    sourceId: r.sourceId,
    distanceFt: r.fraction === "full" ? speedFt : Math.floor(speedFt / 2),
    ignoresOpportunityAttacks: r.ignoresOpportunityAttacks,
  }));
}

// ════════════════════════════════════════════════════════════════════════════
// Replace-attack-with-cast consumer (Eldritch Knight War Magic)
// ════════════════════════════════════════════════════════════════════════════

/** A resolved replace-attack-with-cast option, capped at the character's attacks. */
export interface ReplaceAttackWithCastEntry {
  sourceId: string;
  attacks: number;
  classSpellList: string;
  minSpellLevel: number;
  maxSpellLevel: number;
  castTime: "action";
  totalAttacks: number;
}

/**
 * The number of weapon attacks a character makes with ONE Attack action — the
 * single derivation of `attacksPerAction` for a whole character (golden rule 6).
 * RAW multiclass: Extra Attack never stacks across classes, so take the MAX
 * class-table contribution (each class at its OWN level) OR the aggregate grant
 * source, whichever is larger. This is the value the attack-pips economy reads
 * (`attackBudget`) and the War-Magic affordance caps against.
 */
export function attacksPerActionForCharacter(character: CharacterDoc): number {
  const { character: charData } = character;
  const agg = aggregateForCharacter(character);
  return attacksPerAction(maxTableExtraAttacks(getClasses(charData), getClassTable), {
    extraAttacks: agg.extraAttacks,
  });
}

/**
 * Resolve every `replace-attack-with-cast` rider (Eldritch Knight War Magic /
 * Improved War Magic). Caps the rider's `attacks` at the character's actual
 * `attacksPerAction` — you can never replace more attacks than you make — and
 * reports the total for the (UI-owned) Attack-action affordance. Override-first
 * — never spends an attack or a slot.
 */
export function resolveReplaceAttackWithCast(
  character: CharacterDoc
): ReplaceAttackWithCastEntry[] {
  const agg = aggregateForCharacter(character);
  const totalAttacks = attacksPerActionForCharacter(character);
  return agg.replaceAttackWithCast.map((r) => ({
    sourceId: r.sourceId,
    attacks: Math.min(r.attacks, totalAttacks),
    classSpellList: r.classSpellList,
    minSpellLevel: r.minSpellLevel,
    maxSpellLevel: r.maxSpellLevel,
    castTime: r.castTime,
    totalAttacks,
  }));
}

// ════════════════════════════════════════════════════════════════════════════
// Spell-slot → tracker-use conversion (Bard Font of Inspiration)
// ════════════════════════════════════════════════════════════════════════════

/** A resolved spell-slot → tracker-use conversion option. */
export interface SpellSlotTrackerRecoveryOption {
  sourceId: string;
  usesPerSlot: number;
  total: number;
  currentUsed: number;
  newUsed: number;
  availableSlotLevels: number[];
}

/**
 * Resolve `spell-slot-tracker-recovery` conversions (Bard Font of Inspiration:
 * "expend a spell slot to regain a use of Bardic Inspiration"). Returns a map
 * keyed by tracker id — present ONLY when the conversion is currently useful (a
 * use is expended AND an unspent slot exists). Multiple sources targeting the
 * same tracker merge to the highest `usesPerSlot`. Override-first — never
 * mutates state; surfaces the post-recovery used count for the UI to apply.
 */
export function getSpellSlotTrackerRecovery(
  character: CharacterDoc
): Map<string, SpellSlotTrackerRecoveryOption> {
  const out = new Map<string, SpellSlotTrackerRecoveryOption>();
  const agg = aggregateForCharacter(character);
  if (agg.spellSlotTrackerRecoveries.length === 0) return out;

  // Slot levels that still have an unspent slot (sorted ascending).
  const availableSlotLevels = character.character.spellSlots
    .filter((s) => {
      const used = character.session.spellSlots[slotUsageKey(s)]?.used ?? 0;
      return s.total - used > 0;
    })
    .map((s) => s.level)
    .sort((a, b) => a - b);
  if (availableSlotLevels.length === 0) return out;

  const trackers = resolveTrackers(character);

  // Max-merge usesPerSlot per tracker (keep the first source id seen).
  const merged = new Map<string, { sourceId: string; usesPerSlot: number }>();
  for (const c of agg.spellSlotTrackerRecoveries) {
    const prev = merged.get(c.trackerId);
    if (!prev || c.usesPerSlot > prev.usesPerSlot) {
      merged.set(c.trackerId, { sourceId: c.sourceId, usesPerSlot: c.usesPerSlot });
    }
  }

  for (const [trackerId, { sourceId, usesPerSlot }] of merged) {
    const tracker = trackers.find((t) => t.id === trackerId);
    if (!tracker) continue;
    const currentUsed = tracker.used;
    if (currentUsed <= 0) continue; // nothing expended → no conversion offered
    out.set(trackerId, {
      sourceId,
      usesPerSlot,
      total: tracker.total,
      currentUsed,
      newUsed: Math.max(0, currentUsed - usesPerSlot),
      availableSlotLevels,
    });
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// Initiative-trigger tracker top-up (Bard Superior Inspiration)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Resolve `initiative-tracker-topup` grants (Bard Superior Inspiration: on
 * rolling Initiative, regain Bardic Inspiration up to two). Returns a map keyed
 * by tracker id → the NEW used count after the top-up — present ONLY when a
 * top-up is actually needed (remaining < the floor). The floor is capped at the
 * tracker's resolved total (never restores beyond full). Override-first — never
 * mutates state; honours a `trackerOverrides` total.
 */
export function getInitiativeTrackerTopUps(character: CharacterDoc): Map<string, number> {
  const out = new Map<string, number>();
  const agg = aggregateForCharacter(character);
  // Trigger rules on Initiative (M8: Persistent Rage), within their limits.
  for (const [trackerId, used] of firedTriggerRestores(character, "initiative").used) {
    out.set(trackerId, used);
  }
  if (agg.initiativeTrackerTopUps.length === 0) return out;

  const trackers = resolveTrackers(character);

  // Max-merge the floor per tracker (the most generous top-up wins).
  const merged = new Map<string, number>();
  for (const t of agg.initiativeTrackerTopUps) {
    merged.set(t.trackerId, Math.max(merged.get(t.trackerId) ?? 0, t.upTo));
  }

  for (const [trackerId, upTo] of merged) {
    const tracker = trackers.find((t) => t.id === trackerId);
    if (!tracker) continue;
    const floor = Math.min(upTo, tracker.total); // never beyond full
    const remaining = tracker.total - tracker.used;
    if (remaining >= floor) continue; // already at/above the floor → no-op
    const used = tracker.total - floor; // new used count to reach the floor
    out.set(trackerId, Math.min(used, out.get(trackerId) ?? used));
  }
  return out;
}

/** What the caller knows about an event, for a trigger's `if` (M8). */
export interface TriggerFacts {
  /** reduced-to-zero: the creature is the one your effect marks (Hunter's Mark, Hex). */
  targetMarked?: boolean;
  /** cast-spell: the spell's school, whether it was cast with a slot, and the
   *  slot's level (what a gain scaled by the slot multiplies). */
  school?: string;
  slot?: boolean;
  slotLevel?: number;
  /** cast-spell: the spell cast, whether it is a cantrip, and its damage type. */
  spellId?: string;
  cantrip?: boolean;
  damageType?: string;
  /** cast-spell: the feature that gave the character this spell (its free cast's
   *  source: a feat's chosen spell). */
  fromSource?: string;
}

/** The facts a spell's cast gives its `cast-spell` trigger rules. */
export function castTriggerFacts(
  spellId: string | undefined,
  slotLevel: number | null,
  /** The caster, to read which feature gave it the spell. */
  doc?: CharacterDoc
): TriggerFacts {
  const spell = spellId ? spellIndex.get(spellId) : undefined;
  const ref = doc?.character.spells.find(
    (s): s is SrdSpellRef => "srdId" in s && s.srdId === spellId
  );
  const fromSource = ref?.freeCastSource?.sourceId;
  return {
    school: spell?.school,
    slot: slotLevel !== null,
    ...(slotLevel !== null ? { slotLevel } : {}),
    ...(spellId ? { spellId } : {}),
    cantrip: spell?.level === 0,
    ...(spell?.damageType ? { damageType: spell.damageType } : {}),
    ...(fromSource ? { fromSource } : {}),
  };
}

/** Whether a rule has used up its limit: its counter is the session tracker keyed by
 *  its source; the most is `limit.max`, or, without one, that tracker's own total
 *  (a feat's Proficiency Bonus uses per Long Rest). No limit is never reached. */
function triggerLimitReached(
  rule: TriggerRule,
  character: CharacterDoc,
  trackers: ReadonlyArray<{ id: string; total: number }> = []
): boolean {
  if (!rule.limit) return false;
  const spent = character.session.trackers[rule.sourceId]?.used ?? 0;
  const max =
    rule.limit.max ??
    (trackers.length > 0 ? trackers : resolveTrackers(character)).find(
      (t) => t.id === rule.sourceId
    )?.total ??
    0;
  return spent >= max;
}

/** Whether a rule's `if` holds for these facts: every field it names must match a fact
 *  the caller gave; a field it names with no fact given does not hold. */
function triggerHolds(rule: TriggerRule, facts: TriggerFacts): boolean {
  const when = rule.if;
  if (!when) return true;
  if (when.target === "marked" && facts.targetMarked !== true) return false;
  if (when.school !== undefined && facts.school !== when.school) return false;
  if (when.slot === true && facts.slot !== true) return false;
  if (when.cantrip === true && facts.cantrip !== true) return false;
  if (when.spellId !== undefined && facts.spellId !== when.spellId) return false;
  if (when.damageType !== undefined && facts.damageType !== when.damageType) {
    return false;
  }
  if (when.fromSource !== undefined && facts.fromSource !== when.fromSource) return false;
  return true;
}

/**
 * What casting a spell fires (edge-case family M8): the trigger rules on `cast-spell`
 * whose school and slot hold (Divination Adept regains its use on a Divination spell
 * cast with a slot), as tracker restores, and the Hit Point Dice a rule lets the
 * caster spend (Necromancy Adept), offered to the player.
 */
export function firedCastTriggers(
  character: CharacterDoc,
  facts: TriggerFacts
): {
  used: Map<string, number>;
  limited: string[];
  /** `limited`: the rule counts its uses on its source's tracker (once per turn). */
  hitPointDice: Array<{
    sourceId: string;
    rule: HitPointDiceRule;
    limited: boolean;
    /** The caster's spellcasting modifier, when the rule rides a state they cast. */
    casterSpellcastingMod?: number;
  }>;
  /** What a rule gives scaled by the slot, applied at the cast: temporary Hit Points
   *  (Abjuration Adept), feet added to this turn's movement (Transmutation Adept). */
  gains: Array<{
    sourceId: string;
    kind: "temp-hp" | "speed-bonus";
    amount: number;
    limited: boolean;
  }>;
} {
  const restores = firedTriggerRestores(character, "cast-spell", facts);
  // The fight's states on you count too (Synostodweomer's imbued target casting).
  const triggers = aggregateCharacterGrants(
    character.character,
    character.session
  ).triggers;
  const hitPointDice = triggers.flatMap((rule) => {
    if (rule.on !== "cast-spell" || rule.do.kind !== "hit-point-dice") return [];
    if (!triggerHolds(rule, facts)) return [];
    if (triggerLimitReached(rule, character)) return [];
    const casterMod = rule.bindings?.spellcastingModifier;
    return [
      {
        sourceId: rule.sourceId,
        rule: rule.do,
        limited: rule.limit !== undefined,
        ...(casterMod !== undefined ? { casterSpellcastingMod: casterMod } : {}),
      },
    ];
  });
  const gains = triggers.flatMap((rule) => {
    if (rule.on !== "cast-spell") return [];
    if (rule.do.kind !== "temp-hp" && rule.do.kind !== "speed-bonus") return [];
    if (facts.slotLevel === undefined || !triggerHolds(rule, facts)) return [];
    if (triggerLimitReached(rule, character)) return [];
    const amount = rule.do.perSlotLevel * facts.slotLevel;
    if (amount <= 0) return [];
    return [
      {
        sourceId: rule.sourceId,
        kind: rule.do.kind,
        amount,
        limited: rule.limit !== undefined,
      },
    ];
  });
  return { ...restores, hitPointDice, gains };
}

/**
 * The actions trigger rules offer on an event (edge-case family M8): Hunter's Mark and
 * Hex move to a new creature when the marked one drops to 0 ("move-mark"). Only rules
 * that hold for the facts and are within their limit; the player takes the offer.
 */
export function firedTriggerOffers(
  character: CharacterDoc,
  on: TriggerRule["on"],
  facts: TriggerFacts = {}
): Array<{ sourceId: string; actionId: string }> {
  return aggregateForCharacter(character).triggers.flatMap((rule) => {
    if (rule.on !== on || rule.do.kind !== "offer") return [];
    if (triggerLimitReached(rule, character)) return [];
    if (!triggerHolds(rule, facts)) return [];
    return [{ sourceId: rule.sourceId, actionId: rule.do.actionId }];
  });
}

/**
 * The trigger rules (edge-case family M8) that fire on `on` and are within their
 * limit, applied to the trackers: `used` maps each restored tracker to its new used
 * count; `limited` lists the sources whose counter the firing spends (the session
 * tracker keyed by the source id, reset by the rest its `limit.per` names). A rule
 * that would restore nothing doesn't fire, so it spends nothing.
 */
export function firedTriggerRestores(
  character: CharacterDoc,
  on: "initiative" | "short-rest" | "cast-spell",
  facts: TriggerFacts = {}
): { used: Map<string, number>; limited: string[] } {
  const used = new Map<string, number>();
  const limited: string[] = [];
  const rules = aggregateForCharacter(character).triggers.filter(
    (r) => r.on === on && triggerHolds(r, facts)
  );
  if (rules.length === 0) return { used, limited };
  const trackers = resolveTrackers(character);
  for (const rule of rules) {
    const action = rule.do;
    if (action.kind !== "restore-tracker") continue;
    if (triggerLimitReached(rule, character, trackers)) continue;
    const tracker = trackers.find((t) => t.id === action.trackerId);
    if (!tracker) continue;
    const current = used.get(tracker.id) ?? tracker.used;
    const amount = action.full
      ? current
      : resolveTrackerTotal(
          action.amount ?? "0",
          character,
          featureScalingLevel(rule.sourceId, character)
        );
    const next = Math.max(0, current - amount);
    if (next === current) continue;
    used.set(tracker.id, next);
    if (rule.limit) limited.push(rule.sourceId);
  }
  return { used, limited };
}

// ════════════════════════════════════════════════════════════════════════════
// Short-Rest Exhaustion recovery (Ranger Tireless)
// ════════════════════════════════════════════════════════════════════════════

/**
 * How many Exhaustion levels the character removes on a SHORT Rest (Ranger
 * Tireless → 1). 0 for anyone without a `recovery: "short-rest"` grant. Reads
 * the dedicated short-rest channel — a Long-Rest-only source (Monk
 * Self-Restoration) never contributes here.
 */
export function getShortRestExhaustionRecovery(character: CharacterDoc): number {
  return aggregateForCharacter(character).exhaustionRecoveryShortRest;
}

/**
 * The character's Exhaustion level AFTER a Short Rest — current level minus the
 * short-rest recovery, floored at 0. Pure: never mutates the session (the
 * store/UI applies the returned level non-destructively — override-first).
 */
export function applyShortRestExhaustion(character: CharacterDoc): number {
  const current = character.session.exhaustion;
  return Math.max(0, current - getShortRestExhaustionRecovery(character));
}

// ════════════════════════════════════════════════════════════════════════════
// Action cost options (alternate-action-cost primitive)
// ════════════════════════════════════════════════════════════════════════════

/** A single way to pay for an action — the primary cost or a declared alternate. */
export interface ActionCostOption {
  kind: "primary" | "alternate";
  cost: CostSpec | ({ kind: "item-resource"; amount: number } & ItemResourceIdentity);
}

/**
 * Enumerate every way the player may pay for a resolved action — the primary
 * cost (a spell slot, an exact physical-item resource, a tracker spend, or an
 * equipment charge, in that priority)
 * plus any declared `alternateCost` (Wild Companion: slot OR Wild Shape). Each
 * is a cost-engine `CostSpec` ready for `planCommit`. An at-will action with no
 * cost yields no options (combat auto-commits). Override-first — the alternate
 * rides through verbatim; the consumer never re-derives it.
 */
export function getActionCostOptions(
  // Reads only the cost-bearing fields, which are identical on the raw (engine)
  // and localized (view) action shapes — so either may be passed.
  action: RawResolvedAction | ResolvedAction
): ActionCostOption[] {
  const options: ActionCostOption[] = [];

  // Primary cost: slot ▸ exact item resource ▸ tracker ▸ equipment.
  if (action.costsSlot) {
    options.push({
      kind: "primary",
      cost: { kind: "spell-slot", minLevel: action.slotLevel ?? 1 },
    });
  } else if (action.resourcePayment) {
    options.push({
      kind: "primary",
      cost: {
        kind: "item-resource",
        itemId: action.resourcePayment.itemId,
        instanceId: action.resourcePayment.instanceId,
        resourceId: action.resourcePayment.resourceId,
        key: action.resourcePayment.key,
        amount: action.resourceCost ?? 1,
      },
    });
  } else if (action.costTracker) {
    options.push({
      kind: "primary",
      cost: {
        kind: "tracker",
        trackerId: action.costTracker,
        amount: action.trackerCost ?? 1,
        pool: action.costTrackerIsPool ?? false,
      },
    });
  } else if (action.costEquipment) {
    options.push({
      kind: "primary",
      cost: { kind: "equipment", key: action.costEquipment },
    });
  }

  // Alternate cost (if declared) — verbatim, after the primary.
  if (action.alternateCost) {
    options.push({ kind: "alternate", cost: action.alternateCost });
  }
  return options;
}
