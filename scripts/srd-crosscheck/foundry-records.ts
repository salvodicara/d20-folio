/**
 * Foundry dnd5e SRD 5.2 documents → the cross-check record set, by kind.
 */
import { putRecord, slugify, type RecordSet } from "./model.ts";
import { foundrySpell, type FoundryDoc } from "./foundry-spells.ts";

function slugOf(doc: FoundryDoc): string {
  return doc.system.identifier || slugify(doc.name);
}

export function foundryRecords(docs: ReadonlyArray<FoundryDoc>): RecordSet {
  const set: RecordSet = {};
  for (const doc of docs) {
    if (doc.type === "spell") putRecord(set, "spell", slugOf(doc), foundrySpell(doc));
  }
  return set;
}
