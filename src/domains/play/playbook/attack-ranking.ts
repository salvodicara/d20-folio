/**
 * Which attack the playbook offers first (`defaultAttack`). A weapon the character is
 * proficient with comes before one they are not: it hits more often, and a beginner is
 * never steered to the weapon they are bad with (#1650). Then the higher value, then
 * ranged on a tie, then the order the actions resolve in (a stable sort).
 */
import type { RawResolvedAction } from "@/lib/smart-tracker";

export function isRanged(a: RawResolvedAction): boolean {
  if (a.source === "spell") return a.summary.attackMode !== "melee";
  return a.summary.weaponRange?.kind === "ranged";
}

/** A carried weapon the character lacks proficiency with (no Proficiency Bonus to hit). */
function notProficient(a: RawResolvedAction): boolean {
  return a.source === "weapon" && a.summary.weaponParts?.proficient === false;
}

export function rankAttacks(
  pool: ReadonlyArray<RawResolvedAction>,
  value: (a: RawResolvedAction) => number
): RawResolvedAction[] {
  return pool
    .map((a, index) => ({ a, index, v: value(a), off: notProficient(a) }))
    .sort(
      (x, y) =>
        Number(x.off) - Number(y.off) ||
        y.v - x.v ||
        Number(isRanged(y.a)) - Number(isRanged(x.a)) ||
        x.index - y.index
    )
    .map((x) => x.a);
}
