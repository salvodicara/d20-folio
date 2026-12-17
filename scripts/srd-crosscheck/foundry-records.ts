/**
 * Foundry dnd5e SRD 5.2 documents → the cross-check record set, by kind.
 */
import { putRecord, slugify, type RecordSet } from "./model.ts";
import { foundryClass } from "./classes.ts";
import { foundryArmor, foundryWeapon } from "./equipment.ts";
import { foundryFeat } from "./feats.ts";
import { foundryMagicItem } from "./magic-items.ts";
import { foundryMonster } from "./foundry-monsters.ts";
import { foundrySpell, type FoundryDoc } from "./foundry-spells.ts";

function slugOf(doc: FoundryDoc): string {
  return doc.system.identifier || slugify(doc.name);
}

const ARMOR_TYPES = ["light", "medium", "heavy", "shield"];

/** A mundane weapon or armor: not magical, and of a table category. */
function equipmentKind(doc: FoundryDoc): "weapon" | "armor" | undefined {
  const system = doc.system as { properties?: string[]; type?: { value?: string } };
  if (system.properties?.includes("mgc")) return undefined;
  const category = system.type?.value ?? "";
  if (doc.type === "weapon" && /^(simple|martial)[MR]$/.test(category)) return "weapon";
  if (doc.type === "equipment" && ARMOR_TYPES.includes(category)) return "armor";
  return undefined;
}

const ITEM_TYPES = ["weapon", "equipment", "consumable", "loot", "tool", "container"];

/** An item of the magic-item chapter: a rarity, or the magical property. */
function isMagicItem(doc: FoundryDoc): boolean {
  const system = doc.system as { rarity?: string; properties?: string[] };
  return (
    ITEM_TYPES.includes(doc.type) &&
    (!!system.rarity || !!system.properties?.includes("mgc"))
  );
}

export function foundryRecords(docs: ReadonlyArray<FoundryDoc>): RecordSet {
  const set: RecordSet = {};
  for (const doc of docs) {
    if (doc.type === "spell") putRecord(set, "spell", slugOf(doc), foundrySpell(doc));
    if (doc.type === "npc") putRecord(set, "monster", slugOf(doc), foundryMonster(doc));
    const equipment = equipmentKind(doc);
    if (equipment === "weapon") putRecord(set, "weapon", slugOf(doc), foundryWeapon(doc));
    if (equipment === "armor") putRecord(set, "armor", slugOf(doc), foundryArmor(doc));
    if (doc.type === "class") putRecord(set, "class", slugOf(doc), foundryClass(doc));
    const featType = (doc.system as { type?: { value?: string } }).type?.value;
    if (doc.type === "feat" && featType === "feat") {
      putRecord(set, "feat", slugOf(doc), foundryFeat(doc));
    }
    if (isMagicItem(doc))
      putRecord(set, "magic-item", slugOf(doc), foundryMagicItem(doc));
  }
  return set;
}
