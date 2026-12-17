/**
 * Our SRD catalogue as the cross-check record set, and the schema that says which
 * fields our data can carry at all. SRD records only (`source: "SRD"`): private-pack
 * content never enters the comparison or the report.
 */
import { SRD_ARMOR } from "@/data/armor";
import { classTables } from "@/data/classes";
import { SRD_FEATS } from "@/data/feats";
import { SRD_MAGIC_ITEMS } from "@/data/magic-items";
import { MONSTERS } from "@/data/monsters";
import { SRD_WEAPONS } from "@/data/weapons";
import { spells } from "@/data/spells";

import type { OurSchema } from "./compare.ts";
import { OUR_CLASS_FIELDS, SRD_CLASSES, ourClass } from "./classes.ts";
import { ourEquipment } from "./equipment.ts";
import { ourFeat } from "./feats.ts";
import { ourMagicItem } from "./magic-items.ts";
import { putRecord, type RecordSet } from "./model.ts";
import { ourMonster } from "./ours-monsters.ts";
import { OUR_SPELL_FIELDS, ourSpell } from "./ours-spells.ts";

export const OUR_SCHEMA: OurSchema = {
  fields: {
    spell: OUR_SPELL_FIELDS,
    monster: [
      ...["ac", "hp", "hpFormula", "cr", "size", "type", "speed"],
      ...["str", "dex", "con", "int", "wis", "cha"],
      ...["*.toHit", "*.damage", "*.damageType", "*.save"],
    ],
    weapon: [
      ...["category", "damage", "damageType", "versatile", "properties"],
      ...["mastery", "range", "cost", "weight"],
    ],
    feat: ["category", "repeatable", "abilityPrereq"],
    class: OUR_CLASS_FIELDS,
    "magic-item": ["rarity", "attunement", "acBonus", "saveBonus", "attackBonus"],
    armor: ["category", "ac", "dex", "strength", "stealthDisadvantage", "cost", "weight"],
  },
  mechanics: {
    spell: [
      ...["attack", "save", "damage", "damageMod", "damageTypes", "damageUpcast"],
      ...["heal", "healMod", "healUpcast", "conditionsApplied", "conditionsEnded"],
    ],
  },
};

/** Every SRD record of ours, by kind and id. */
export function ourRecords(): RecordSet {
  const set: RecordSet = {};
  for (const spell of spells) {
    if (spell.source === "SRD") putRecord(set, "spell", spell.id, ourSpell(spell));
  }
  for (const monster of MONSTERS) {
    if (monster.source === "SRD")
      putRecord(set, "monster", monster.id, ourMonster(monster));
  }
  for (const [kind, items] of [
    ["weapon", SRD_WEAPONS],
    ["armor", SRD_ARMOR],
  ] as const) {
    for (const item of items) {
      if (item.source === "SRD") putRecord(set, kind, item.id, ourEquipment(item));
    }
  }
  for (const item of SRD_MAGIC_ITEMS) {
    if (item.source === "SRD") putRecord(set, "magic-item", item.id, ourMagicItem(item));
  }
  for (const feat of SRD_FEATS) {
    if (feat.source === "SRD") putRecord(set, "feat", feat.id, ourFeat(feat));
  }
  // Class tables carry no source field: the twelve SRD classes are named explicitly.
  for (const table of classTables) {
    if (SRD_CLASSES.includes(table.id))
      putRecord(set, "class", table.id, ourClass(table));
  }
  return set;
}
