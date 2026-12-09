import type { GlossaryTermId } from "@/components/shared/GlossaryTip";
import type { WeaponChipVM } from "@/lib/views/weapon-facts-view";

/**
 * Stable chip id → glossary term. Literal `term:` entries keep the catalogue's
 * no-dead-entry guard satisfied. Terms are judged per rule 19: every property,
 * category, and mastery token carries a real 2024 rule a beginner can't infer
 * from the name alone, so each gets a tip; "special" is absent because no 2024
 * SRD weapon carries it (and a custom property has no stable id → plain chip).
 */
const CHIP_TERM: Record<string, { term: GlossaryTermId }> = {
  "category:simple": { term: "weaponSimple" },
  "category:martial": { term: "weaponMartial" },
  "property:finesse": { term: "weaponFinesse" },
  "property:light": { term: "weaponLight" },
  "property:heavy": { term: "weaponHeavy" },
  "property:reach": { term: "weaponReach" },
  "property:two-handed": { term: "weaponTwoHanded" },
  "property:versatile": { term: "weaponVersatile" },
  "property:thrown": { term: "weaponThrown" },
  "property:ammunition": { term: "weaponAmmunition" },
  "property:loading": { term: "weaponLoading" },
  "mastery:cleave": { term: "masteryCleave" },
  "mastery:graze": { term: "masteryGraze" },
  "mastery:nick": { term: "masteryNick" },
  "mastery:push": { term: "masteryPush" },
  "mastery:sap": { term: "masterySap" },
  "mastery:slow": { term: "masterySlow" },
  "mastery:topple": { term: "masteryTopple" },
  "mastery:vex": { term: "masteryVex" },
};

/** The glossary term a weapon chip opens, when its stable id has one: the classic
 *  weapon card and the new UI's item pane gloss the same chips. */
export function weaponChipTerm(chip: WeaponChipVM): GlossaryTermId | undefined {
  return chip.id ? CHIP_TERM[`${chip.kind}:${chip.id}`]?.term : undefined;
}
