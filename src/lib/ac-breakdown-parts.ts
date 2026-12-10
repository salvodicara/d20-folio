/**
 * The Armor Class breakdown's base and shield rows (`computeACDetailed`), named as
 * D&D Beyond's breakdown names them (#1634): the armor worn («Leather Armor 11») and
 * the shield carried, else the plain «Base» / «Armor» / «Shield» terms. Their own
 * module so the AC computation stays one readable pass.
 */
import type { LocText } from "@/lib/loc-text";
import {
  type BreakdownWhy,
  type RawBreakdownPart,
  locPart,
  termPart,
} from "@/lib/value-breakdown";

/** The base row. A worn armor whose effective AC loses to 10 + high DEX leaves the 10
 *  default winning, so it reads «Base 10», not «Armor 10». An Unarmored-Defense-style
 *  formula that won says its base holds only while you wear no armor (the ability rows
 *  below it list which modifiers ride it). */
export function acBasePart(base: {
  value: number;
  /** The armor worn won the base, and its name when known. */
  fromArmor: boolean;
  armorName: LocText | undefined;
  /** The winning formula's abilities, rule and whether it also forbids a shield. */
  formulaAbilities: readonly string[];
  formulaRule: LocText | undefined;
  formulaNoShield: boolean;
}): RawBreakdownPart {
  const why: BreakdownWhy | undefined =
    base.formulaAbilities.length > 0
      ? {
          term: base.formulaNoShield
            ? "breakdown.why.unarmoredDefenseNoShield"
            : "breakdown.why.unarmoredDefense",
          params: { base: base.value },
          ...(base.formulaRule ? { rule: { loc: base.formulaRule } } : {}),
        }
      : undefined;
  if (base.fromArmor && base.armorName)
    return locPart(base.armorName, base.value, undefined, why);
  const term = base.fromArmor ? "equipment.armor" : "breakdown.base";
  return termPart(term, base.value, undefined, why);
}

/** The shield row: the shield's own name when known, else «Shield». */
export function acShieldPart(bonus: number, name: LocText | undefined): RawBreakdownPart {
  return name ? locPart(name, bonus) : termPart("equipment.shield", bonus);
}
