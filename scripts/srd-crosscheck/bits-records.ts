/**
 * 5e-bits SRD 5.2 (2024 tree) collections → the cross-check record set, by kind.
 */
import { putRecord, type RecordSet } from "./model.ts";
import { bitsSpell, type BitsSpell } from "./bits-spells.ts";

/** Reads one collection file by its name ("Spells" → `5e-SRD-Spells.json`). */
export type BitsReader = (name: string) => unknown;

export function bitsRecords(read: BitsReader): RecordSet {
  const set: RecordSet = {};
  for (const spell of read("Spells") as BitsSpell[]) {
    putRecord(set, "spell", spell.index, bitsSpell(spell));
  }
  return set;
}
