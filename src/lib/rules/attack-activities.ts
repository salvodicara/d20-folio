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

export type AttackActivityPiece = WeaponBonusAttackPiece;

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

/** The attack readers' rows, each in grant order. */
export interface AttackRows {
  weaponBonusAttacks: WeaponBonusAttack[];
}

/**
 * Add a compiled piece's row. The same id from a second source adds nothing: the
 * first source wins and keeps the attribution.
 */
export function pushAttackRow(
  rows: AttackRows,
  piece: AttackActivityPiece,
  sourceId: string,
  name: LocText
): void {
  if (rows.weaponBonusAttacks.some((row) => row.id === piece.id)) return;
  rows.weaponBonusAttacks.push({
    sourceId,
    id: piece.id,
    name,
    weapons: piece.weapons,
    damageDie: piece.damageDie,
    damageType: piece.damageType,
  });
}
