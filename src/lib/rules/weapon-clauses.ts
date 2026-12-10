/**
 * Weapon clauses (ADR-0010, M1b, #1534): the passive Grant kinds that change the
 * character's weapon attacks and Unarmed Strike. Each one compiles to a clause on a
 * `weapon:` or `unarmed-strike:` target; `pushWeaponRow` turns a compiled clause into
 * the row the weapon readers take, in grant order.
 *
 * They live apart from `roll-rules.ts` so each module stays one idea and a readable
 * size. `compileGrant` sends these kinds here before its own switch.
 */
import type { AbilityCode } from "@/data/types";
import type { Grant } from "@/lib/grant-schema";
import type { DamageType } from "@/types/damage";
import { fieldsOf, type Fields } from "./clause-fields";

type GrantOf<K extends Grant["type"]> = Extract<Grant, { type: K }>;

/** A bonus to the damage of the character's weapons, its amount resolved by the reader. */
export interface WeaponDamageBonusClauseRule {
  op: "clause";
  target: "weapon:damage-bonus";
  amount?: number | "PB";
  sourceKey?: string;
  scope: GrantOf<"weapon-damage-bonus">["scope"];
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

/** The character's melee weapons reach farther; some also gain Weapon Masteries. */
export interface WeaponReachBonusClauseRule {
  op: "clause";
  target: "weapon:reach-bonus";
  bonusFt: number;
  appliesTo: GrantOf<"weapon-reach-bonus">["appliesTo"];
  extraMasteries: readonly string[];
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

/** A to-hit bonus on the character's weapon attacks, its amount resolved by the reader. */
export interface WeaponAttackBonusClauseRule {
  op: "clause";
  target: "weapon:attack-bonus";
  amount: GrantOf<"weapon-attack-bonus">["amount"];
  scope: GrantOf<"weapon-attack-bonus">["scope"];
}

export type WeaponClauseRule =
  | WeaponDamageBonusClauseRule
  | UnarmedStrikeDieClauseRule
  | WeaponReachBonusClauseRule
  | WeaponAttackAbilityClauseRule
  | WeaponAttackBonusClauseRule;

const WEAPON_GRANT_KINDS = new Set<Grant["type"]>([
  "weapon-damage-bonus",
  "unarmed-strike-die",
  "weapon-reach-bonus",
  "weapon-attack-ability",
  "weapon-attack-bonus",
]);

type WeaponGrant = GrantOf<
  | "weapon-damage-bonus"
  | "unarmed-strike-die"
  | "weapon-reach-bonus"
  | "weapon-attack-ability"
  | "weapon-attack-bonus"
>;

/** Whether the grant is one of this module's weapon kinds. */
export function isWeaponGrant(grant: Grant): grant is WeaponGrant {
  return WEAPON_GRANT_KINDS.has(grant.type);
}

/** Compile one weapon Grant. A bare stub (only `type`) compiles without throwing. */
export function compileWeaponGrant(grant: WeaponGrant): WeaponClauseRule[] {
  switch (grant.type) {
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
    default:
      return compileWeaponAttackGrant(grant);
  }
}

/** The kinds that change how a weapon attacks: its reach, its ability, its to-hit. */
function compileWeaponAttackGrant(
  grant: GrantOf<"weapon-reach-bonus" | "weapon-attack-ability" | "weapon-attack-bonus">
): WeaponClauseRule[] {
  switch (grant.type) {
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
    case "weapon-attack-bonus":
      return [
        {
          op: "clause",
          target: "weapon:attack-bonus",
          amount: grant.amount,
          scope: grant.scope,
        },
      ];
  }
}

/** A weapon row's source, and under a toggle the state it is lit by. */
type Sourced<R extends WeaponClauseRule> = Fields<R> & { sourceId: string };
type Toggled<R extends WeaponClauseRule> = Sourced<R> & { whileActiveKey?: string };

type UnarmedStrikeDieRow = Sourced<UnarmedStrikeDieClauseRule>;

/** The weapon readers' rows, each in grant order. */
export interface WeaponRows {
  /** The weapon damage bonuses, each with its source and its toggle. */
  weaponDamageBonuses: Toggled<WeaponDamageBonusClauseRule>[];
  /** One row per source: the die and the source it came from. */
  unarmedStrikeDice: UnarmedStrikeDieRow[];
  /** The melee reach bonuses. */
  weaponReachBonuses: Fields<WeaponReachBonusClauseRule>[];
  /** The weapon attack abilities, each with its source. */
  weaponAttackAbilities: Sourced<WeaponAttackAbilityClauseRule>[];
  /** The weapon to-hit bonuses, each with its source and its toggle. */
  weaponAttackBonuses: Toggled<WeaponAttackBonusClauseRule>[];
}

export function emptyWeaponRows(): WeaponRows {
  return {
    weaponDamageBonuses: [],
    unarmedStrikeDice: [],
    weaponReachBonuses: [],
    weaponAttackAbilities: [],
    weaponAttackBonuses: [],
  };
}

const WEAPON_TARGETS = new Set<string>([
  "weapon:damage-bonus",
  "unarmed-strike:die",
  "weapon:reach-bonus",
  "weapon:attack-ability",
  "weapon:attack-bonus",
]);

/** Whether a compiled clause is one of this module's weapon clauses. */
export function isWeaponClause(clause: { target: string }): clause is WeaponClauseRule {
  return WEAPON_TARGETS.has(clause.target);
}

/** Adds one weapon clause to its row, with its source and, under a toggle, its state. */
export function pushWeaponRow(
  rows: WeaponRows,
  clause: WeaponClauseRule,
  sourceId: string,
  whileActiveKey: string | undefined
): void {
  const active = whileActiveKey ? { whileActiveKey } : {};
  switch (clause.target) {
    case "weapon:damage-bonus":
      rows.weaponDamageBonuses.push({ ...fieldsOf(clause), sourceId, ...active });
      return;
    case "unarmed-strike:die":
      rows.unarmedStrikeDice.push({ ...fieldsOf(clause), sourceId });
      return;
    case "weapon:reach-bonus":
      rows.weaponReachBonuses.push(fieldsOf(clause));
      return;
    case "weapon:attack-ability":
      rows.weaponAttackAbilities.push({ ...fieldsOf(clause), sourceId });
      return;
    case "weapon:attack-bonus":
      rows.weaponAttackBonuses.push({ ...fieldsOf(clause), sourceId, ...active });
  }
}
