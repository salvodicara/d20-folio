/**
 * Roll-time rules (ADR-0010, M1, #1432): the passive Grant kinds that change a roll
 * when it happens. Each one compiles here; `compileGrant` only delegates.
 *
 * A roll clause is a Rule on a roll target, `roll:<roll>:<what>`: Advantage or
 * Disadvantage (`roll:save:advantage`, `roll:incoming-attack:disadvantage`), a reroll
 * (`roll:d20:reroll`), a floor (`roll:check:floor`), a die on the roll
 * (`roll:save:die`), damage that cannot break Concentration
 * (`roll:concentration:damage-proof`). A clause is never folded into a number:
 * Advantage does not stack, and every reader names the source that gives it. So
 * clauses are kept one per source, in grant order, and {@link rollRows} turns the
 * compiled clauses into the rows the roll readers take.
 *
 * Compiling is pure. What needs the evaluator's context stays with the evaluator:
 * a condition that suppresses the grant (it is not compiled at all), the source id,
 * the `while-active` state the grant came through, and the catalogue text.
 */
import type { Grant } from "@/lib/grant-schema";
import type { AbilityCode, LocaleText } from "@/data/types";
import type { DamageType } from "@/types/damage";

type GrantOf<K extends Grant["type"]> = Extract<Grant, { type: K }>;
type VerdictGrant = GrantOf<"advantage-on" | "disadvantage-on">;

/** The rolls an Advantage or Disadvantage clause can change. */
export type ClauseRoll = VerdictGrant["rollType"];
/** An attack clause narrower than "every attack roll" (`all` is never kept). */
export type ClauseScope = Exclude<
  Extract<VerdictGrant, { rollType: "attack" }>["scope"],
  "all"
>;
export type ClauseVerdict = "advantage" | "disadvantage";
type FloorRoll = GrantOf<"roll-floor">["rollType"];
type DieRoll = GrantOf<"roll-die-adjustment">["rollType"];
type Consume = "next" | "each";

/** One source's Advantage or Disadvantage on a kind of roll. */
export interface VerdictClauseRule {
  op: "clause";
  target:
    | `roll:${ClauseRoll}:${ClauseVerdict}`
    /** Attack rolls made against the character. */
    | `roll:incoming-attack:${ClauseVerdict}`;
  /** Which rolls of that kind it covers ("str", "poisoned", "initiative"). */
  vs?: string;
  scope?: ClauseScope;
  /** Only in the first round of a fight. */
  round1?: true;
  /** A one-shot clause the next matching roll (or each one) spends. */
  consume?: Consume;
  description?: LocaleText;
}

/** Reroll the d20 of a D20 Test on these faces; the new roll stands. */
export interface RerollClauseRule {
  op: "clause";
  target: "roll:d20:reroll";
  faces: GrantOf<"d20-reroll">["faces"];
}

/** A d20 below `floor` counts as `floor`. */
export interface FloorClauseRule {
  op: "clause";
  target: `roll:${FloorRoll}:floor`;
  floor: number;
  appliesTo: GrantOf<"roll-floor">["appliesTo"];
  ability?: AbilityCode;
  description?: LocaleText;
}

/** A die added to or taken from the roll (Bless, Bane, Guidance). */
export interface DieClauseRule {
  op: "clause";
  target: `roll:${DieRoll}:die`;
  operation: "add" | "subtract";
  dice: string;
  consume: Consume;
  /** One skill only (Guidance). */
  appliesTo?: string;
}

/** Damage does not break Concentration on these spells. */
export interface ConcentrationProofClauseRule {
  op: "clause";
  target: "roll:concentration:damage-proof";
  spellId?: string;
  spells?: GrantOf<"concentration-damage-proof">["spells"];
  alsoWhileIncapacitated?: true;
}

type DieModifierGrant = GrantOf<"damage-die-modifier">;

/** A change to the weapon's own damage dice when rolled (Great Weapon Fighting). */
export interface DieModifierClauseRule {
  op: "clause";
  target: "roll:damage:die-modifier";
  mode: DieModifierGrant["mode"];
  appliesTo: DieModifierGrant["appliesTo"];
  floorBelow?: number;
  floorTo?: number;
  oncePerTurn?: boolean;
  baseDie?: string;
  unburdenedDie?: string;
  grappleDie?: string;
  abilityMod?: AbilityCode;
  damageType?: DamageType;
}

/** Incoming damage of these types is reduced by a rolled die (Resistance). */
export interface DieReductionClauseRule {
  op: "clause";
  target: "roll:incoming-damage:die-reduction";
  dice: string;
  damageTypes: readonly DamageType[];
  oncePerTurn: boolean;
}

/** A flat amount (or the proficiency bonus) off the damage of a hit of these types. */
export interface FlatReductionClauseRule {
  op: "clause";
  target: "roll:incoming-damage:flat-reduction";
  damageTypes: readonly DamageType[];
  amount: number | "PB";
  trigger: "attack";
  condition?: "wearing-heavy-armor";
}

/** A round-1 save-gated damage doubler note (shown, never applied). */
export interface Round1DoubleClauseRule {
  op: "clause";
  target: "roll:damage:round1-double";
  saveAbility: AbilityCode;
  saveDcAbility: AbilityCode;
}

/** A bonus to the damage of the character's weapons, its amount resolved by the reader. */
export interface WeaponDamageBonusClauseRule {
  op: "clause";
  target: "weapon:damage-bonus";
  amount?: number | "PB";
  sourceKey?: string;
  scope: GrantOf<"weapon-damage-bonus">["scope"];
}

/** How a save's damage resolves (Evasion: none on a success, half on a failure). */
export interface SaveDamageClauseRule {
  op: "clause";
  target: "roll:save:damage-rule";
  ability: AbilityCode;
  requiresDamageOnSuccess: "half";
  onSuccess: "none";
  onFailure: "half";
}

/** A Hit Die rolled below `floorBelow` counts as `floorTo` (the highest floor wins). */
export interface HitDieFloorClauseRule {
  op: "clause";
  target: "roll:hit-die:floor";
  floorBelow: number;
  floorTo: number;
}

type SpellScope = NonNullable<GrantOf<"spell-damage-bonus">["scope"]>;

/** Extra damage on the character's spells of these damage types. */
export interface SpellDamageBonusClauseRule {
  op: "clause";
  target: "roll:spell-damage:bonus";
  damageTypes: readonly DamageType[];
  ability?: AbilityCode;
  value: "modifier" | number;
  min: number;
  scope: SpellScope;
  cantripOnly?: true;
  oncePerTurn?: true;
  schools?: readonly string[];
}

/** The character's spell damage changes to this type. */
export interface SpellDamageTypeClauseRule {
  op: "clause";
  target: "roll:spell-damage:type-override";
  toType: DamageType;
  scope: SpellScope;
}

/** The character's spells still deal half damage on a miss or a successful save. */
export interface SpellDamageOutcomeClauseRule {
  op: "clause";
  target: "roll:spell-damage:outcome";
  scope: SpellScope;
  cantripOnly: boolean;
  damageOnMiss?: "half";
  damageOnSave?: "half";
}

/** The character casts these spells without the waived components. */
export interface ComponentWaiverClauseRule {
  op: "clause";
  target: "spell-cast:component-waiver";
  schools: readonly string[];
  waive: GrantOf<"component-waiver">["waive"];
  scope: SpellScope;
}

/** The source lets the character cast in this form, within the grant's limits. */
export interface FormCastingClauseRule {
  op: "clause";
  target: "spell-cast:form-casting";
  form: string;
  exceptCostlyMaterial?: true;
  spells?: "subclass";
}

/** Damage that would drop the character to 0 HP leaves this many instead. */
export interface ZeroHpFloorClauseRule {
  op: "clause";
  target: "damage-taken:zero-hp-floor";
  hitPoints: number;
}

/** A candidate AC formula: the AC reader takes the highest one whose condition holds. */
export interface AcFormulaClauseRule {
  op: "clause";
  target: "ac:formula";
  base: number;
  bonuses: readonly AbilityCode[];
  condition: GrantOf<"ac-formula">["condition"];
  shieldBonus: number;
}

/** A line on the character's defenses: prose only, the engine computes nothing. */
export interface DefenseNoteClauseRule {
  op: "clause";
  target: "defense:note";
  description?: LocaleText;
}

/** The source lets an effect reach a second target (its text is the evaluator's). */
export interface CopyToTargetClauseRule {
  op: "clause";
  target: "spell-cast:copy-to-2nd-target";
  copyId: string;
  appliesToFeature?: string;
}

/** The character's Unarmed Strike deals this die (the reader picks the best). */
export interface UnarmedStrikeDieClauseRule {
  op: "clause";
  target: "unarmed-strike:die";
  die: string;
  attackAbility?: GrantOf<"unarmed-strike-die">["attackAbility"];
  damageAbility?: GrantOf<"unarmed-strike-die">["damageAbility"];
  damageType: DamageType;
}

/** Medium armor lets more DEX into AC: up to `cap`, at a DEX score of `minDex` or more. */
export interface MediumArmorDexCapClauseRule {
  op: "clause";
  target: "armor:medium-dex-cap";
  cap: number;
  minDex: number;
}

/** One spell's damage die grows (the largest `toDie` wins per spell). */
export interface SpellDieAugmentClauseRule {
  op: "clause";
  target: "roll:spell-damage:die-augment";
  spellId: string;
  fromDie: number;
  toDie: number;
}

/** The character's melee weapons reach farther; some also gain Weapon Masteries. */
export interface WeaponReachBonusClauseRule {
  op: "clause";
  target: "weapon:reach-bonus";
  bonusFt: number;
  appliesTo: GrantOf<"weapon-reach-bonus">["appliesTo"];
  extraMasteries: readonly string[];
}

/** Extra damage on one cantrip (the picked one, resolved before compiling). */
export interface CantripDamageClauseRule {
  op: "clause";
  target: "roll:cantrip-damage:bonus";
  spellId: string;
  ability?: AbilityCode;
  value: "modifier" | number;
  min: number;
}

/** An ability the character's weapons may use in place of STR or DEX. */
export interface WeaponAttackAbilityClauseRule {
  op: "clause";
  target: "weapon:attack-ability";
  ability: AbilityCode;
  magicOnly: boolean;
  weaponScope?: "monk-melee";
  dieUpgrade?: string;
}

/** One cantrip's range grows with a class level. */
export interface CantripRangeClauseRule {
  op: "clause";
  target: "roll:cantrip:range-bonus";
  spellId: string;
  bonusPerLevel: number;
  scalesWith: GrantOf<"cantrip-range-bonus">["scalesWith"];
}

/** One cantrip pushes or pulls what it hits (the picked one, resolved before compiling). */
export interface CantripEffectRiderClauseRule {
  op: "clause";
  target: "roll:cantrip:effect-rider";
  spellId: string;
  effect: GrantOf<"cantrip-effect-rider">["effect"];
  direction: GrantOf<"cantrip-effect-rider">["direction"];
  distanceFt: number;
  maxTargetSize: GrantOf<"cantrip-effect-rider">["maxTargetSize"];
}

/** Extra healing on the character's healing spells. */
export interface HealBonusClauseRule {
  op: "clause";
  target: "roll:spell-heal:bonus";
  amount: number;
  perSpellLevel: boolean;
  minSpellLevel: number;
  scope: SpellScope;
}

/** Healing another creature with a spell also heals the character. */
export interface SelfHealOnOtherClauseRule {
  op: "clause";
  target: "roll:spell-heal:self-on-other";
  amount: number;
  perSpellLevel: boolean;
  minSpellLevel: number;
  scope: SpellScope;
}

/** A to-hit bonus on the character's weapon attacks, its amount resolved by the reader. */
export interface WeaponAttackBonusClauseRule {
  op: "clause";
  target: "weapon:attack-bonus";
  amount: GrantOf<"weapon-attack-bonus">["amount"];
  scope: GrantOf<"weapon-attack-bonus">["scope"];
}

/** The character's healing spells heal their maximum. */
export interface MaximizeHealingClauseRule {
  op: "clause";
  target: "roll:spell-heal:maximize";
  minSpellLevel: number;
  scope: SpellScope;
}

export type RollClauseRule =
  | SpellDamageBonusClauseRule
  | SpellDamageTypeClauseRule
  | SpellDamageOutcomeClauseRule
  | ComponentWaiverClauseRule
  | FormCastingClauseRule
  | ZeroHpFloorClauseRule
  | AcFormulaClauseRule
  | DefenseNoteClauseRule
  | CopyToTargetClauseRule
  | UnarmedStrikeDieClauseRule
  | MediumArmorDexCapClauseRule
  | SpellDieAugmentClauseRule
  | WeaponReachBonusClauseRule
  | CantripDamageClauseRule
  | CantripEffectRiderClauseRule
  | CantripRangeClauseRule
  | WeaponAttackAbilityClauseRule
  | HealBonusClauseRule
  | SelfHealOnOtherClauseRule
  | MaximizeHealingClauseRule
  | WeaponAttackBonusClauseRule
  | VerdictClauseRule
  | RerollClauseRule
  | FloorClauseRule
  | DieClauseRule
  | ConcentrationProofClauseRule
  | DieModifierClauseRule
  | DieReductionClauseRule
  | FlatReductionClauseRule
  | Round1DoubleClauseRule
  | WeaponDamageBonusClauseRule
  | SaveDamageClauseRule
  | HitDieFloorClauseRule;

/** Damage of this type ignores Resistance: from spells only, or from any roll. */
export type IgnoreResistanceTarget =
  `damage:ignore-resistance:${"spell" | "any"}:${string}`;
type IgnoreResistanceRule = { op: "flag"; target: IgnoreResistanceTarget };

type RollGrant = GrantOf<
  | "advantage-on"
  | "disadvantage-on"
  | "incoming-attack-advantage"
  | "incoming-attack-disadvantage"
  | "d20-reroll"
  | "roll-floor"
  | "roll-die-adjustment"
  | "concentration-damage-proof"
  | "damage-die-modifier"
  | "damage-die-reduction"
  | "flat-damage-reduction"
  | "damage-penetration"
  | "round1-damage-double"
  | "weapon-damage-bonus"
  | "save-damage-rule"
  | "hit-die-floor"
  | "spell-damage-bonus"
  | "spell-damage-type-override"
  | "spell-damage-outcome"
  | "component-waiver"
  | "form-casting"
  | "zero-hp-floor"
  | "ac-formula"
  | "defense-note"
  | "copy-to-2nd-target"
  | "unarmed-strike-die"
  | "medium-armor-dex-cap"
  | "spell-die-augment"
  | "weapon-reach-bonus"
  | "cantrip-damage-bonus"
  | "cantrip-range-bonus"
  | "weapon-attack-ability"
  | "heal-bonus"
  | "self-heal-on-other"
  | "cantrip-effect-rider"
  | "maximize-spell-healing"
  | "weapon-attack-bonus"
>;

const textOf = (description: LocaleText | undefined) =>
  description ? { description } : {};

/** Compile one roll-time Grant. A bare stub (only `type`) compiles without throwing. */
export function compileRollGrant(
  grant: RollGrant
): Array<RollClauseRule | IgnoreResistanceRule> {
  switch (grant.type) {
    case "incoming-attack-advantage":
    case "incoming-attack-disadvantage": {
      const verdict = grant.type.slice("incoming-attack-".length) as ClauseVerdict;
      return [
        {
          op: "clause",
          target: `roll:incoming-attack:${verdict}`,
          ...textOf(grant.description),
        },
      ];
    }
    case "advantage-on":
    case "disadvantage-on": {
      const verdict = grant.type === "advantage-on" ? "advantage" : "disadvantage";
      const scope = grant.rollType === "attack" ? grant.scope : undefined;
      return [
        {
          op: "clause",
          target: `roll:${grant.rollType}:${verdict}`,
          vs: grant.vs,
          ...(scope && scope !== "all" ? { scope } : {}),
          ...("round1" in grant && grant.round1 ? { round1: true } : {}),
          ...(grant.consume ? { consume: grant.consume } : {}),
          ...textOf(grant.description),
        },
      ];
    }
    case "d20-reroll":
      return [{ op: "clause", target: "roll:d20:reroll", faces: grant.faces }];
    case "roll-floor":
      return [
        {
          op: "clause",
          target: `roll:${grant.rollType}:floor`,
          floor: grant.floor,
          appliesTo: grant.appliesTo,
          ...(grant.ability ? { ability: grant.ability } : {}),
          ...textOf(grant.description),
        },
      ];
    case "roll-die-adjustment":
      return [
        {
          op: "clause",
          target: `roll:${grant.rollType}:die`,
          operation: grant.operation,
          dice: grant.dice,
          consume: grant.consume,
          ...(grant.appliesTo ? { appliesTo: grant.appliesTo } : {}),
        },
      ];
    case "concentration-damage-proof":
      return [
        {
          op: "clause",
          target: "roll:concentration:damage-proof",
          ...(grant.spellId !== undefined ? { spellId: grant.spellId } : {}),
          ...(grant.spells !== undefined ? { spells: grant.spells } : {}),
          ...(grant.alsoWhileIncapacitated ? { alsoWhileIncapacitated: true } : {}),
        },
      ];
    case "damage-die-modifier": {
      // Every field travels unresolved (the weapon and the scores are the reader's).
      const optional = {
        floorBelow: grant.floorBelow,
        floorTo: grant.floorTo,
        oncePerTurn: grant.oncePerTurn,
        baseDie: grant.baseDie,
        unburdenedDie: grant.unburdenedDie,
        grappleDie: grant.grappleDie,
        abilityMod: grant.abilityMod,
        damageType: grant.damageType,
      };
      return [
        {
          op: "clause",
          target: "roll:damage:die-modifier",
          mode: grant.mode,
          appliesTo: grant.appliesTo,
          ...Object.fromEntries(
            Object.entries(optional).filter(([, value]) => value !== undefined)
          ),
        },
      ];
    }
    case "damage-die-reduction":
      return [
        {
          op: "clause",
          target: "roll:incoming-damage:die-reduction",
          dice: grant.dice,
          damageTypes: grant.damageTypes,
          oncePerTurn: grant.oncePerTurn ?? false,
        },
      ];
    case "flat-damage-reduction":
      return [
        {
          op: "clause",
          target: "roll:incoming-damage:flat-reduction",
          damageTypes: grant.damageTypes,
          amount: grant.amount,
          trigger: grant.trigger,
          ...(grant.condition ? { condition: grant.condition } : {}),
        },
      ];
    case "damage-penetration":
      // A roll of any kind includes spells. (A bare stub has no types: no flags.)
      return ((grant.damageTypes as readonly DamageType[] | undefined) ?? []).flatMap(
        (type): IgnoreResistanceRule[] => [
          { op: "flag", target: `damage:ignore-resistance:spell:${type}` },
          ...(grant.appliesTo === "any"
            ? [{ op: "flag", target: `damage:ignore-resistance:any:${type}` } as const]
            : []),
        ]
      );
    case "round1-damage-double":
      return [
        {
          op: "clause",
          target: "roll:damage:round1-double",
          saveAbility: grant.saveAbility,
          saveDcAbility: grant.saveDcAbility,
        },
      ];
    case "weapon-damage-bonus":
      return [
        {
          op: "clause",
          target: "weapon:damage-bonus",
          ...(grant.amount !== undefined ? { amount: grant.amount } : {}),
          ...(grant.sourceKey ? { sourceKey: grant.sourceKey } : {}),
          scope: grant.scope,
        },
      ];
    case "spell-damage-bonus":
      return [
        {
          op: "clause",
          target: "roll:spell-damage:bonus",
          damageTypes: grant.damageTypes,
          ...(grant.ability ? { ability: grant.ability } : {}),
          value: grant.value ?? "modifier",
          min: grant.min ?? 0,
          scope: grant.scope ?? "all",
          ...(grant.cantripOnly ? { cantripOnly: true } : {}),
          ...(grant.oncePerTurn ? { oncePerTurn: true } : {}),
          ...(grant.schools ? { schools: grant.schools } : {}),
        },
      ];
    case "spell-damage-type-override":
      return [
        {
          op: "clause",
          target: "roll:spell-damage:type-override",
          toType: grant.toType,
          scope: grant.scope ?? "all",
        },
      ];
    case "spell-damage-outcome":
      return [
        {
          op: "clause",
          target: "roll:spell-damage:outcome",
          scope: grant.scope ?? "all",
          cantripOnly: grant.cantripOnly ?? false,
          ...(grant.damageOnMiss ? { damageOnMiss: grant.damageOnMiss } : {}),
          ...(grant.damageOnSave ? { damageOnSave: grant.damageOnSave } : {}),
        },
      ];
    case "component-waiver":
      return [
        {
          op: "clause",
          target: "spell-cast:component-waiver",
          schools: grant.schools ?? [],
          waive: grant.waive,
          scope: grant.scope ?? "all",
        },
      ];
    case "form-casting":
      return [
        {
          op: "clause",
          target: "spell-cast:form-casting",
          form: grant.form,
          ...(grant.exceptCostlyMaterial ? { exceptCostlyMaterial: true as const } : {}),
          ...(grant.spells ? { spells: grant.spells } : {}),
        },
      ];
    case "defense-note":
      return [{ op: "clause", target: "defense:note", ...textOf(grant.description) }];
    case "copy-to-2nd-target":
      return [
        {
          op: "clause",
          target: "spell-cast:copy-to-2nd-target",
          copyId: grant.copyId,
          ...(grant.appliesToFeature ? { appliesToFeature: grant.appliesToFeature } : {}),
        },
      ];
    case "unarmed-strike-die":
      return [
        {
          op: "clause",
          target: "unarmed-strike:die",
          die: grant.die,
          ...(grant.attackAbility ? { attackAbility: grant.attackAbility } : {}),
          ...(grant.damageAbility ? { damageAbility: grant.damageAbility } : {}),
          damageType: grant.damageType,
        },
      ];
    case "ac-formula":
      return [
        {
          op: "clause",
          target: "ac:formula",
          base: grant.base,
          bonuses: grant.bonuses,
          condition: grant.condition,
          shieldBonus: grant.shieldBonus ?? 0,
        },
      ];
    case "zero-hp-floor":
      return [
        {
          op: "clause",
          target: "damage-taken:zero-hp-floor",
          hitPoints: grant.hitPoints,
        },
      ];
    case "medium-armor-dex-cap":
      // The minimum DEX score defaults to 16.
      return [
        {
          op: "clause",
          target: "armor:medium-dex-cap",
          cap: grant.cap,
          minDex: grant.minDex ?? 16,
        },
      ];
    case "spell-die-augment":
      return [
        {
          op: "clause",
          target: "roll:spell-damage:die-augment",
          spellId: grant.spellId,
          fromDie: grant.fromDie,
          toDie: grant.toDie,
        },
      ];
    case "weapon-reach-bonus":
      return [
        {
          op: "clause",
          target: "weapon:reach-bonus",
          bonusFt: grant.bonusFt,
          appliesTo: grant.appliesTo,
          extraMasteries: grant.extraMasteries ?? [],
        },
      ];
    case "cantrip-damage-bonus": {
      // The evaluator puts the player's pick in `spellId`; else the default.
      const spellId = grant.spellId ?? grant.defaultSpellId;
      if (!spellId) return [];
      return [
        {
          op: "clause",
          target: "roll:cantrip-damage:bonus",
          spellId,
          ...(grant.ability ? { ability: grant.ability } : {}),
          value: grant.value ?? "modifier",
          min: grant.min ?? 0,
        },
      ];
    }
    case "weapon-attack-ability":
      return [
        {
          op: "clause",
          target: "weapon:attack-ability",
          ability: grant.ability,
          magicOnly: grant.magicOnly ?? false,
          ...(grant.weaponScope ? { weaponScope: grant.weaponScope } : {}),
          ...(grant.dieUpgrade ? { dieUpgrade: grant.dieUpgrade } : {}),
        },
      ];
    case "cantrip-range-bonus": {
      const spellId = grant.spellId ?? grant.defaultSpellId;
      if (!spellId) return [];
      return [
        {
          op: "clause",
          target: "roll:cantrip:range-bonus",
          spellId,
          bonusPerLevel: grant.bonusPerLevel,
          scalesWith: grant.scalesWith,
        },
      ];
    }
    case "self-heal-on-other":
      return [
        {
          op: "clause",
          target: "roll:spell-heal:self-on-other",
          amount: grant.amount,
          perSpellLevel: grant.perSpellLevel ?? false,
          minSpellLevel: grant.minSpellLevel ?? 0,
          scope: grant.scope ?? "all",
        },
      ];
    case "cantrip-effect-rider": {
      const spellId = grant.spellId ?? grant.defaultSpellId;
      if (!spellId) return [];
      return [
        {
          op: "clause",
          target: "roll:cantrip:effect-rider",
          spellId,
          effect: grant.effect,
          direction: grant.direction,
          distanceFt: grant.distanceFt,
          maxTargetSize: grant.maxTargetSize,
        },
      ];
    }
    case "heal-bonus":
      return [
        {
          op: "clause",
          target: "roll:spell-heal:bonus",
          amount: grant.amount,
          perSpellLevel: grant.perSpellLevel ?? false,
          minSpellLevel: grant.minSpellLevel ?? 0,
          scope: grant.scope ?? "all",
        },
      ];
    case "maximize-spell-healing":
      return [
        {
          op: "clause",
          target: "roll:spell-heal:maximize",
          minSpellLevel: grant.minSpellLevel ?? 0,
          scope: grant.scope ?? "all",
        },
      ];
    case "weapon-attack-bonus":
      return [
        {
          op: "clause",
          target: "weapon:attack-bonus",
          amount: grant.amount,
          scope: grant.scope,
        },
      ];
    case "save-damage-rule":
      // `suppressedByConditions` is gating: the evaluator drops the grant first.
      return [
        {
          op: "clause",
          target: "roll:save:damage-rule",
          ability: grant.ability,
          requiresDamageOnSuccess: grant.requiresDamageOnSuccess,
          onSuccess: grant.onSuccess,
          onFailure: grant.onFailure,
        },
      ];
    case "hit-die-floor":
      return [
        {
          op: "clause",
          target: "roll:hit-die:floor",
          floorBelow: grant.floorBelow,
          floorTo: grant.floorTo,
        },
      ];
  }
}

/** Whether a rule is one of this module's roll-time rules (never a stacked number). */
export function isRollTimeRule(rule: { op: string; target?: string }): boolean {
  return (
    rule.op === "clause" ||
    (rule.op === "flag" && rule.target?.startsWith("damage:ignore-resistance:") === true)
  );
}

/** What the evaluator knows about one compiled clause. */
export interface ClauseContext<Text> {
  sourceId: string;
  /** The clause's text: the catalogue's, else the grant's own. */
  description: Text;
  /** The `while-active` state the grant came through, if any. */
  whileActiveKey?: string;
}

/** One source's Advantage or Disadvantage on a roll (the readers' row). */
export interface ClauseRow<Text> {
  sourceId: string;
  rollType: ClauseRoll;
  vs: string;
  description: Text;
  round1?: boolean;
  whileActiveKey?: string;
  scope?: ClauseScope;
  consume?: Consume;
}

/** One source's clause on attacks made against the character. */
export interface IncomingAttackRow<Text> {
  sourceId: string;
  description: Text;
  whileActiveKey?: string;
}

export interface FloorRow<Text> {
  sourceId: string;
  rollType: FloorRoll;
  floor: number;
  appliesTo: FloorClauseRule["appliesTo"];
  ability?: AbilityCode;
  description: Text;
  whileActiveKey?: string;
}

export type RerollRow = { sourceId: string } & Pick<RerollClauseRule, "faces">;
export type DieRow = { sourceId: string; rollType: DieRoll } & Omit<
  DieClauseRule,
  "op" | "target"
>;
export type ConcentrationProofRow = { sourceId: string } & Omit<
  ConcentrationProofClauseRule,
  "op" | "target"
>;

export type FormCastingRow = { sourceId: string } & Omit<
  FormCastingClauseRule,
  "op" | "target"
>;
export interface ZeroHpFloorRow {
  sourceId: string;
  activeKey: string;
  hitPoints: number;
}
export interface CopyToTargetRow<Text> {
  sourceId: string;
  copyId: string;
  appliesToFeature?: string;
  effect: Text;
}

export type UnarmedStrikeDieRow = Omit<UnarmedStrikeDieClauseRule, "op" | "target"> & {
  sourceId: string;
};

export type DieModifierRow = { sourceId: string } & Omit<
  DieModifierClauseRule,
  "op" | "target"
>;
export type DieReductionRow = { sourceId: string } & Omit<
  DieReductionClauseRule,
  "op" | "target"
>;
export type Round1DoubleRow = { sourceId: string } & Omit<
  Round1DoubleClauseRule,
  "op" | "target"
>;
export type SaveDamageRow = { sourceId: string } & Omit<
  SaveDamageClauseRule,
  "op" | "target"
>;

type Fields<R extends RollClauseRule> = Omit<R, "op" | "target">;

export interface RollRows<Text> {
  advantages: ClauseRow<Text>[];
  disadvantages: ClauseRow<Text>[];
  incomingAttackAdvantages: IncomingAttackRow<Text>[];
  incomingAttackDisadvantages: IncomingAttackRow<Text>[];
  rollFloors: FloorRow<Text>[];
  d20Rerolls: RerollRow[];
  rollDieAdjustments: DieRow[];
  concentrationDamageProof: ConcentrationProofRow[];
  damageDieModifiers: DieModifierRow[];
  damageDieReductions: DieReductionRow[];
  /** The flat reductions of attack damage, each with its source, in grant order. */
  flatDamageReductions: (Fields<FlatReductionClauseRule> & { sourceId: string })[];
  round1DamageDoubles: Round1DoubleRow[];
  /** The weapon damage bonuses in grant order, each with its source and its toggle. */
  weaponDamageBonuses: (Fields<WeaponDamageBonusClauseRule> & {
    sourceId: string;
    whileActiveKey?: string;
  })[];
  saveDamageRules: SaveDamageRow[];
  /** The highest Hit Die floor (the first one on a tie); absent without one. */
  hitDieFloor?: Fields<HitDieFloorClauseRule>;
  spellDamageBonuses: Fields<SpellDamageBonusClauseRule>[];
  spellDamageTypeOverrides: Fields<SpellDamageTypeClauseRule>[];
  spellDamageOutcomes: Fields<SpellDamageOutcomeClauseRule>[];
  componentWaivers: Fields<ComponentWaiverClauseRule>[];
  /** One row per source: the form it lets the character cast in. */
  formCasting: FormCastingRow[];
  /** One row per lit toggle: a floor outside a toggle gives no row. */
  zeroHpFloors: ZeroHpFloorRow[];
  /** The AC formula candidates in grant order, each with its source and its toggle. */
  acFormulas: (Fields<AcFormulaClauseRule> & { sourceId: string; activeKey?: string })[];
  /** The defense notes, with their source and state. */
  defenseNotes: IncomingAttackRow<Text>[];
  /** One row per source; `effect` is the clause's text. */
  copyToTargets: CopyToTargetRow<Text>[];
  /** One row per source, in grant order: the die and the source it came from. */
  unarmedStrikeDice: UnarmedStrikeDieRow[];
  /** The Medium armor DEX cap: the larger cap wins, then the lower DEX score. */
  mediumArmorDexCap: Fields<MediumArmorDexCapClauseRule> | null;
  /** One row per spell: the largest die wins, in the place the spell first appeared. */
  spellDieAugments: Fields<SpellDieAugmentClauseRule>[];
  /** The melee reach bonuses, in grant order. */
  weaponReachBonuses: Fields<WeaponReachBonusClauseRule>[];
  cantripDamageBonuses: Fields<CantripDamageClauseRule>[];
  cantripRangeBonuses: Fields<CantripRangeClauseRule>[];
  /** The weapon attack abilities, each with its source, in grant order. */
  weaponAttackAbilities: (Fields<WeaponAttackAbilityClauseRule> & { sourceId: string })[];
  healBonuses: Fields<HealBonusClauseRule>[];
  selfHealOnOther: Fields<SelfHealOnOtherClauseRule>[];
  cantripEffectRiders: Fields<CantripEffectRiderClauseRule>[];
  maximizeSpellHealing: Fields<MaximizeHealingClauseRule>[];
  /** The weapon to-hit bonuses in grant order, each with its source and its toggle. */
  weaponAttackBonuses: (Fields<WeaponAttackBonusClauseRule> & {
    sourceId: string;
    whileActiveKey?: string;
  })[];
}

/** Where each spell-target clause lands, by its `roll:<roll>:<what>` pair. */
const SPELL_ROWS = {
  "spell-damage:bonus": "spellDamageBonuses",
  "spell-damage:type-override": "spellDamageTypeOverrides",
  "spell-damage:outcome": "spellDamageOutcomes",
  "spell-cast:component-waiver": "componentWaivers",
  "cantrip-damage:bonus": "cantripDamageBonuses",
  "cantrip:range-bonus": "cantripRangeBonuses",
  "spell-heal:bonus": "healBonuses",
  "spell-heal:self-on-other": "selfHealOnOther",
  "cantrip:effect-rider": "cantripEffectRiders",
  "spell-heal:maximize": "maximizeSpellHealing",
} as const satisfies Record<string, keyof RollRows<unknown>>;

/** The clause's own fields, without the rule's `op` and `target`. */
function fieldsOf<R extends RollClauseRule>(rule: R): Omit<R, "op" | "target"> {
  const fields: Record<string, unknown> = { ...rule };
  delete fields.op;
  delete fields.target;
  return fields as Omit<R, "op" | "target">;
}

// A clause on a roll is `roll:<roll>:<what>`; a clause that is not about a roll (a
// spell being cast, damage being taken) drops the `roll:` prefix.
const ROLL_TARGET = /^(?:roll:)?([a-z0-9-]+):([a-z0-9-]+)$/;

/**
 * The readers' roll rows, from the compiled rules in grant order. `contextOf(i)` is
 * the evaluator's context of `rules[i]`; rules that are not clauses are skipped.
 */
export function rollRows<Text>(
  rules: ReadonlyArray<{ op: string }>,
  contextOf: (index: number) => ClauseContext<Text>
): RollRows<Text> {
  const rows: RollRows<Text> = {
    advantages: [],
    disadvantages: [],
    incomingAttackAdvantages: [],
    incomingAttackDisadvantages: [],
    rollFloors: [],
    d20Rerolls: [],
    rollDieAdjustments: [],
    concentrationDamageProof: [],
    damageDieModifiers: [],
    damageDieReductions: [],
    flatDamageReductions: [],
    round1DamageDoubles: [],
    weaponDamageBonuses: [],
    saveDamageRules: [],
    spellDamageBonuses: [],
    spellDamageTypeOverrides: [],
    spellDamageOutcomes: [],
    componentWaivers: [],
    formCasting: [],
    zeroHpFloors: [],
    acFormulas: [],
    defenseNotes: [],
    copyToTargets: [],
    unarmedStrikeDice: [],
    mediumArmorDexCap: null,
    spellDieAugments: [],
    weaponReachBonuses: [],
    cantripDamageBonuses: [],
    cantripRangeBonuses: [],
    weaponAttackAbilities: [],
    healBonuses: [],
    selfHealOnOther: [],
    cantripEffectRiders: [],
    maximizeSpellHealing: [],
    weaponAttackBonuses: [],
  };
  rules.forEach((rule, index) => {
    if (rule.op !== "clause") return;
    const clause = rule as RollClauseRule;
    const [, roll, what] = ROLL_TARGET.exec(clause.target) ?? [];
    if (!roll || !what) return;
    if (clause.target === "armor:medium-dex-cap") {
      const { cap, minDex } = clause;
      const best = rows.mediumArmorDexCap;
      if (!best || cap > best.cap || (cap === best.cap && minDex < best.minDex))
        rows.mediumArmorDexCap = { cap, minDex };
      return;
    }
    const { sourceId, description, whileActiveKey } = contextOf(index);
    const active = whileActiveKey ? { whileActiveKey } : {};
    const key = `${roll}:${what}`;
    if (key === "hit-die:floor") {
      const floor = fieldsOf(clause as HitDieFloorClauseRule);
      if (!rows.hitDieFloor || floor.floorTo > rows.hitDieFloor.floorTo)
        rows.hitDieFloor = floor;
      return;
    }
    if (key === "weapon:attack-bonus") {
      rows.weaponAttackBonuses.push({
        ...fieldsOf(clause as WeaponAttackBonusClauseRule),
        sourceId,
        ...active,
      });
      return;
    }
    if (key in SPELL_ROWS) {
      const spellRow = SPELL_ROWS[key as keyof typeof SPELL_ROWS];
      (rows[spellRow] as unknown[]).push(fieldsOf(clause));
      return;
    }
    if (key === "weapon:reach-bonus") {
      rows.weaponReachBonuses.push(fieldsOf(clause as WeaponReachBonusClauseRule));
      return;
    }
    if (what === "die-augment") {
      const augment = fieldsOf(clause as SpellDieAugmentClauseRule);
      const existing = rows.spellDieAugments.find((e) => e.spellId === augment.spellId);
      if (!existing) rows.spellDieAugments.push(augment);
      else if (augment.toDie > existing.toDie) Object.assign(existing, augment);
      return;
    }
    if (key === "weapon:attack-ability") {
      rows.weaponAttackAbilities.push({
        ...fieldsOf(clause as WeaponAttackAbilityClauseRule),
        sourceId,
      });
      return;
    }
    if (key === "ac:formula") {
      rows.acFormulas.push({
        sourceId,
        ...fieldsOf(clause as AcFormulaClauseRule),
        ...(whileActiveKey ? { activeKey: whileActiveKey } : {}),
      });
      return;
    }
    if (key === "defense:note") {
      rows.defenseNotes.push({ sourceId, description, ...active });
    } else if (what === "copy-to-2nd-target") {
      const copy = clause as CopyToTargetClauseRule;
      rows.copyToTargets.push({
        sourceId,
        copyId: copy.copyId,
        ...(copy.appliesToFeature ? { appliesToFeature: copy.appliesToFeature } : {}),
        effect: description,
      });
    } else if (key === "unarmed-strike:die") {
      rows.unarmedStrikeDice.push({
        ...fieldsOf(clause as UnarmedStrikeDieClauseRule),
        sourceId,
      });
    } else if (what === "zero-hp-floor") {
      if (whileActiveKey)
        rows.zeroHpFloors.push({
          sourceId,
          activeKey: whileActiveKey,
          hitPoints: (clause as ZeroHpFloorClauseRule).hitPoints,
        });
    } else if (what === "form-casting")
      rows.formCasting.push({ sourceId, ...fieldsOf(clause as FormCastingClauseRule) });
    else if (what === "die-modifier")
      rows.damageDieModifiers.push({
        sourceId,
        ...fieldsOf(clause as DieModifierClauseRule),
      });
    else if (what === "die-reduction")
      rows.damageDieReductions.push({
        sourceId,
        ...fieldsOf(clause as DieReductionClauseRule),
      });
    else if (what === "flat-reduction")
      rows.flatDamageReductions.push({
        ...fieldsOf(clause as FlatReductionClauseRule),
        sourceId,
      });
    else if (key === "weapon:damage-bonus")
      rows.weaponDamageBonuses.push({
        ...fieldsOf(clause as WeaponDamageBonusClauseRule),
        sourceId,
        ...active,
      });
    else if (what === "round1-double")
      rows.round1DamageDoubles.push({
        sourceId,
        ...fieldsOf(clause as Round1DoubleClauseRule),
      });
    else if (what === "damage-rule")
      rows.saveDamageRules.push({
        ...fieldsOf(clause as SaveDamageClauseRule),
        sourceId,
      });
    else if ("faces" in clause) {
      rows.d20Rerolls.push({ sourceId, faces: clause.faces });
    } else if ("floor" in clause) {
      rows.rollFloors.push({
        sourceId,
        rollType: roll as FloorRoll,
        floor: clause.floor,
        appliesTo: clause.appliesTo,
        ...(clause.ability ? { ability: clause.ability } : {}),
        description,
        ...active,
      });
    } else if (what === "die") {
      const die = clause as DieClauseRule;
      rows.rollDieAdjustments.push({
        sourceId,
        rollType: roll as DieRoll,
        operation: die.operation,
        dice: die.dice,
        consume: die.consume,
        ...(die.appliesTo ? { appliesTo: die.appliesTo } : {}),
      });
    } else if (what === "damage-proof") {
      const proof = clause as ConcentrationProofClauseRule;
      rows.concentrationDamageProof.push({
        sourceId,
        ...(proof.spellId !== undefined ? { spellId: proof.spellId } : {}),
        ...(proof.spells !== undefined ? { spells: proof.spells } : {}),
        ...(proof.alsoWhileIncapacitated ? { alsoWhileIncapacitated: true } : {}),
      });
    } else if (roll === "incoming-attack") {
      const row = { sourceId, description, ...active };
      if (what === "advantage") rows.incomingAttackAdvantages.push(row);
      else rows.incomingAttackDisadvantages.push(row);
    } else {
      const verdict = clause as VerdictClauseRule;
      const row: ClauseRow<Text> = {
        sourceId,
        rollType: roll as ClauseRoll,
        vs: verdict.vs ?? "",
        description,
        ...(verdict.round1 ? { round1: true } : {}),
        ...active,
        ...(verdict.scope ? { scope: verdict.scope } : {}),
      };
      if (what === "advantage") rows.advantages.push(row);
      // Only a Disadvantage row carries its consume policy: the Advantage rows never
      // have, and giving them one would change what the readers do (not an M1 step).
      else
        rows.disadvantages.push(
          verdict.consume ? { ...row, consume: verdict.consume } : row
        );
    }
  });
  return rows;
}
