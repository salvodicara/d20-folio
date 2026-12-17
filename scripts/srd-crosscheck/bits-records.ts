/**
 * 5e-bits SRD 5.2 (2024 tree) collections → the cross-check record set, by kind.
 */
import { putRecord, type RecordSet } from "./model.ts";
import { bitsMonster, type BitsMonster } from "./bits-monsters.ts";
import { bitsClass, type BitsLevel } from "./classes.ts";
import { bitsFeat, type BitsFeat } from "./feats.ts";
import { bitsEquipment, type BitsEquipment } from "./equipment.ts";
import { bitsMagicItem, type BitsMagicItem } from "./magic-items.ts";
import { bitsSpell, type BitsSpell } from "./bits-spells.ts";

/** Reads one collection file by its name ("Spells" → `5e-SRD-Spells.json`). */
export type BitsReader = (name: string) => unknown;

export function bitsRecords(read: BitsReader): RecordSet {
  const set: RecordSet = {};
  for (const spell of read("Spells") as BitsSpell[]) {
    putRecord(set, "spell", spell.index, bitsSpell(spell));
  }
  for (const monster of read("Monsters") as BitsMonster[]) {
    putRecord(set, "monster", monster.index, bitsMonster(monster));
  }
  for (const item of read("Equipment") as BitsEquipment[]) {
    if (item.damage) putRecord(set, "weapon", item.index, bitsEquipment(item));
    if (item.armor_class) putRecord(set, "armor", item.index, bitsEquipment(item));
  }
  for (const item of read("Magic-Items") as BitsMagicItem[]) {
    putRecord(set, "magic-item", item.index, bitsMagicItem(item));
  }
  for (const feat of read("Feats") as BitsFeat[]) {
    putRecord(set, "feat", feat.index, bitsFeat(feat));
  }
  const levels = (read("Levels") as BitsLevel[]).filter((level) => !level.subclass);
  for (const klass of read("Classes") as Array<{ index: string; hit_die: number }>) {
    const own = levels.filter((level) => level.class.index === klass.index);
    putRecord(set, "class", klass.index, bitsClass(own, klass.hit_die));
  }
  return set;
}
