/**
 * Attack-row activities (ADR-0010, M2, #1534): the Grant kinds that give the
 * character an attack row of its own. `compileActivity` is the one compiler's
 * Activity half, beside `compileGrant`'s Rules: a kind compiles to one or the
 * other, never both (the compiler-coverage guard checks it).
 *
 * A compiled piece keeps the grant's raw fields. The evaluator resolves its name
 * (through the grant's catalogue reference) and calls `pushAttackRow`, which builds
 * the row the attack readers take today. The readers move onto the `Activity` type
 * in a later step, once every attack-row kind compiles here.
 */
import type {
  AbilityCode,
  ActionType,
  WeaponCategory,
  WeaponMastery,
  WeaponType,
} from "@/data/types";
import type { Grant } from "@/lib/grant-schema";
import type { LocText } from "@/lib/loc-text";
import type { DamageType } from "@/types/damage";

type GrantOf<K extends Grant["type"]> = Extract<Grant, { type: K }>;

/** A Bonus Action attack with a qualifying weapon after the Attack action. */
export interface WeaponBonusAttackPiece {
  piece: "activity";
  target: "attack-row:weapon-bonus";
  id: string;
  weapons: GrantOf<"weapon-bonus-attack">["weapons"];
  damageDie: string;
  damageType: DamageType;
}

/** A weapon a feature conjures, with its optional second attack (a Bonus Action). */
export interface ManifestedWeaponPiece {
  piece: "activity";
  target: "attack-row:manifested-weapon";
  id: string;
  category: WeaponCategory;
  weaponType: WeaponType;
  damageDie: string;
  damageType: DamageType;
  properties: ReadonlyArray<string>;
  mastery?: WeaponMastery;
  masteryIsFree: boolean;
  proficient: boolean;
  bonusAction?: { slot: ActionType; damageDie: string };
}

/** A natural weapon a form grants while its toggle is lit (a beast's bite). */
export interface FormAttackPiece {
  piece: "activity";
  target: "attack-row:form";
  id: string;
  category: WeaponCategory;
  weaponType: WeaponType;
  damageDie: string;
  damageDieByLevel?: Readonly<Record<number, string>>;
  damageType: DamageType;
  properties: ReadonlyArray<string>;
  attackAbility?: AbilityCode;
  proficient: boolean;
  oncePerTurnExtra?: { dice: string; damageType: DamageType };
}

export type AttackActivityPiece =
  | WeaponBonusAttackPiece
  | ManifestedWeaponPiece
  | FormAttackPiece;

/** The Activity a Grant compiles to, or `null` when the kind is not an Activity here. */
export function compileActivity(grant: Grant): AttackActivityPiece | null {
  switch (grant.type) {
    case "weapon-bonus-attack":
      return {
        piece: "activity",
        target: "attack-row:weapon-bonus",
        id: grant.id,
        weapons: grant.weapons,
        damageDie: grant.damageDie,
        damageType: grant.damageType,
      };
    case "manifested-weapon":
      return {
        piece: "activity",
        target: "attack-row:manifested-weapon",
        id: grant.id,
        category: grant.category,
        weaponType: grant.weaponType,
        damageDie: grant.damageDie,
        damageType: grant.damageType,
        properties: grant.properties,
        ...(grant.mastery ? { mastery: grant.mastery } : {}),
        masteryIsFree: grant.masteryIsFree ?? false,
        proficient: grant.proficient ?? true,
        ...(grant.bonusAction
          ? {
              bonusAction: {
                slot: grant.bonusAction.slot,
                damageDie: grant.bonusAction.damageDie,
              },
            }
          : {}),
      };
    case "form-attack":
      return {
        piece: "activity",
        target: "attack-row:form",
        id: grant.id,
        category: grant.category,
        weaponType: grant.weaponType,
        damageDie: grant.damageDie,
        ...(grant.damageDieByLevel ? { damageDieByLevel: grant.damageDieByLevel } : {}),
        damageType: grant.damageType,
        properties: grant.properties,
        ...(grant.attackAbility ? { attackAbility: grant.attackAbility } : {}),
        proficient: grant.proficient ?? true,
        ...(grant.oncePerTurnExtra ? { oncePerTurnExtra: grant.oncePerTurnExtra } : {}),
      };
    default:
      return null;
  }
}

/** A feature's Bonus Action attack with a qualifying weapon, as the attack readers take it. */
export interface WeaponBonusAttack {
  sourceId: string;
  id: string;
  name: LocText;
  weapons: ReadonlyArray<{
    ids?: ReadonlyArray<string>;
    properties?: ReadonlyArray<string>;
  }>;
  damageDie: string;
  damageType: DamageType;
}

/**
 * A weapon a feature manifests, as the attack readers take it. `sourceId` names the
 * feature for attribution; the defaults are resolved (`masteryIsFree`, `proficient`).
 */
export interface ManifestedWeapon {
  sourceId: string;
  id: string;
  name: LocText;
  /** Canonical English name: a fact the weapon-proficiency match reads. */
  nameEn: string;
  category: WeaponCategory;
  weaponType: WeaponType;
  damageDie: string;
  damageType: DamageType;
  properties: ReadonlyArray<string>;
  mastery?: WeaponMastery;
  /** True when the mastery use does not count against Weapon Mastery picks. */
  masteryIsFree: boolean;
  /** Whether the manifested weapon is wielded with proficiency (default true). */
  proficient: boolean;
  bonusAction?: { name: LocText; slot: ActionType; damageDie: string };
}

/**
 * A natural-weapon attack row a form grants while active (a beast's bite, a
 * starlit bow). Only in the aggregate while its toggle is lit: `activeKey` names
 * the form, `sourceId` the feature. Unlike a manifested weapon, it retracts the
 * moment the form ends.
 */
export interface FormAttack {
  sourceId: string;
  /** The wrapping `while-active` toggle id (the lit form). */
  activeKey: string;
  id: string;
  name: LocText;
  category: WeaponCategory;
  weaponType: WeaponType;
  damageDie: string;
  /** The die keyed by threshold level (`{ 3: "1d8", 10: "2d8" }`); the reader
   *  resolves it at the character's level, falling back to `damageDie`. */
  damageDieByLevel?: Readonly<Record<number, string>>;
  damageType: DamageType;
  properties: ReadonlyArray<string>;
  /** A fixed attack and damage ability; omitted, the reader derives STR or DEX. */
  attackAbility?: AbilityCode;
  /** Whether the form attack is wielded with proficiency (default true). */
  proficient: boolean;
  /** A once-per-turn extra damage on a hit, folded into the row's extra damage. */
  oncePerTurnExtra?: { dice: string; damageType: DamageType };
  /** An on-hit reminder from the grant's `<ref>.note` catalogue key, when it has one. */
  note?: LocText;
}

/** The names the evaluator resolves through the grant's catalogue reference. */
export interface AttackRowNames {
  name: LocText;
  /** The English name, for a manifested weapon's proficiency match. */
  nameEn?: string;
  /** The name of a manifested weapon's Bonus Action attack. */
  bonusActionName?: LocText;
  /** A form attack's on-hit reminder. */
  note?: LocText;
}

/** The attack readers' rows, each in grant order. */
export interface AttackRows {
  weaponBonusAttacks: WeaponBonusAttack[];
  manifestedWeapons: ManifestedWeapon[];
  formAttacks: FormAttack[];
}

/**
 * Add a compiled piece's row. The same id from a second source adds nothing: the
 * first source wins and keeps the attribution. `activeKey` is the `while-active`
 * toggle the grant sits in, if any: a form attack outside one is a data error and
 * adds no row, so a natural weapon never leaks onto the sheet for good.
 */
export function pushAttackRow(
  rows: AttackRows,
  piece: AttackActivityPiece,
  sourceId: string,
  names: AttackRowNames,
  activeKey?: string
): void {
  switch (piece.target) {
    case "attack-row:weapon-bonus":
      pushWeaponBonusAttack(rows.weaponBonusAttacks, piece, sourceId, names.name);
      return;
    case "attack-row:manifested-weapon":
      pushManifestedWeapon(rows.manifestedWeapons, piece, sourceId, names);
      return;
    case "attack-row:form":
      if (activeKey !== undefined)
        pushFormAttack(rows.formAttacks, piece, sourceId, names, activeKey);
  }
}

function pushWeaponBonusAttack(
  rows: WeaponBonusAttack[],
  piece: WeaponBonusAttackPiece,
  sourceId: string,
  name: LocText
): void {
  if (rows.some((row) => row.id === piece.id)) return;
  rows.push({
    sourceId,
    id: piece.id,
    name,
    weapons: piece.weapons,
    damageDie: piece.damageDie,
    damageType: piece.damageType,
  });
}

function pushManifestedWeapon(
  rows: ManifestedWeapon[],
  piece: ManifestedWeaponPiece,
  sourceId: string,
  names: AttackRowNames
): void {
  if (rows.some((row) => row.id === piece.id)) return;
  rows.push({
    sourceId,
    id: piece.id,
    name: names.name,
    nameEn: names.nameEn ?? "",
    category: piece.category,
    weaponType: piece.weaponType,
    damageDie: piece.damageDie,
    damageType: piece.damageType,
    properties: piece.properties,
    ...(piece.mastery ? { mastery: piece.mastery } : {}),
    masteryIsFree: piece.masteryIsFree,
    proficient: piece.proficient,
    ...(piece.bonusAction && names.bonusActionName
      ? { bonusAction: { name: names.bonusActionName, ...piece.bonusAction } }
      : {}),
  });
}

function pushFormAttack(
  rows: FormAttack[],
  piece: FormAttackPiece,
  sourceId: string,
  names: AttackRowNames,
  activeKey: string
): void {
  if (rows.some((row) => row.id === piece.id)) return;
  rows.push({
    sourceId,
    activeKey,
    id: piece.id,
    name: names.name,
    category: piece.category,
    weaponType: piece.weaponType,
    damageDie: piece.damageDie,
    ...(piece.damageDieByLevel ? { damageDieByLevel: piece.damageDieByLevel } : {}),
    damageType: piece.damageType,
    properties: piece.properties,
    ...(piece.attackAbility ? { attackAbility: piece.attackAbility } : {}),
    proficient: piece.proficient,
    ...(piece.oncePerTurnExtra ? { oncePerTurnExtra: piece.oncePerTurnExtra } : {}),
    ...(names.note ? { note: names.note } : {}),
  });
}
