/**
 * Our SRD catalogue as the cross-check record set, and the schema that says which
 * fields our data can carry at all. SRD records only (`source: "SRD"`): private-pack
 * content never enters the comparison or the report.
 */
import { spells } from "@/data/spells";

import type { OurSchema } from "./compare.ts";
import { putRecord, type RecordSet } from "./model.ts";
import { OUR_SPELL_FIELDS, ourSpell } from "./ours-spells.ts";

export const OUR_SCHEMA: OurSchema = {
  fields: { spell: OUR_SPELL_FIELDS },
  mechanics: {
    spell: ["attack", "save", "damage", "heal", "conditionsApplied", "conditionsEnded"],
  },
};

/** Every SRD record of ours, by kind and id. */
export function ourRecords(): RecordSet {
  const set: RecordSet = {};
  for (const spell of spells) {
    if (spell.source === "SRD") putRecord(set, "spell", spell.id, ourSpell(spell));
  }
  return set;
}
