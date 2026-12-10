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
import type { ActionType, WeaponCategory, WeaponMastery, WeaponType } from "@/data/types";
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

export type AttackActivityPiece = WeaponBonusAttackPiece | ManifestedWeaponPiece;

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

/** The names the evaluator resolves through the grant's catalogue reference. */
export interface AttackRowNames {
  name: LocText;
  /** The English name, for a manifested weapon's proficiency match. */
  nameEn?: string;
  /** The name of a manifested weapon's Bonus Action attack. */
  bonusActionName?: LocText;
}

/** The attack readers' rows, each in grant order. */
export interface AttackRows {
  weaponBonusAttacks: WeaponBonusAttack[];
  manifestedWeapons: ManifestedWeapon[];
}

/**
 * Add a compiled piece's row. The same id from a second source adds nothing: the
 * first source wins and keeps the attribution.
 */
export function pushAttackRow(
  rows: AttackRows,
  piece: AttackActivityPiece,
  sourceId: string,
  names: AttackRowNames
): void {
  switch (piece.target) {
    case "attack-row:weapon-bonus":
      pushWeaponBonusAttack(rows.weaponBonusAttacks, piece, sourceId, names.name);
      return;
    case "attack-row:manifested-weapon":
      pushManifestedWeapon(rows.manifestedWeapons, piece, sourceId, names);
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
