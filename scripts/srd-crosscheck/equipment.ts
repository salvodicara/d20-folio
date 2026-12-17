/**
 * Weapons and armor on all three sides → cross-check records. The fields are the
 * equipment table columns: category, damage, properties, mastery, range, AC, the
 * Dexterity cap, the Strength requirement, Stealth, cost and weight.
 */
import type { SrdEquipmentData } from "@/data/types";

import type { FoundryDoc } from "./foundry-spells.ts";
import { defined, idList, type CrosscheckRecord } from "./model.ts";

const FOUNDRY_PROPERTIES: Record<string, string> = {
  amm: "ammunition",
  fin: "finesse",
  hvy: "heavy",
  lgt: "light",
  lod: "loading",
  rch: "reach",
  thr: "thrown",
  two: "two-handed",
  ver: "versatile",
};

const FOUNDRY_WEAPON_TYPES: Record<string, string> = {
  simpleM: "simple-melee",
  simpleR: "simple-ranged",
  martialM: "martial-melee",
  martialR: "martial-ranged",
};

/** A Dexterity cap as text: "full", "max 2" or "none". */
function dexText(maxDex: number | null | undefined, adds: boolean): string {
  if (!adds) return "none";
  return maxDex === null || maxDex === undefined ? "full" : `max ${maxDex}`;
}

interface FoundryEquipment {
  type: { value: string };
  properties?: ReadonlyArray<string>;
  price?: { value: number; denomination: string };
  weight?: { value: number };
  damage?: {
    base?: { number?: number; denomination?: number; types?: ReadonlyArray<string> };
    versatile?: { number?: number | null; denomination?: number | null };
  };
  range?: { value?: number | null; long?: number | null };
  mastery?: string;
  armor?: { value?: number | null; dex?: number | null };
  strength?: number | null;
}

function foundryCommon(system: FoundryEquipment) {
  return {
    cost: system.price ? `${system.price.value}${system.price.denomination}` : undefined,
    weight: system.weight?.value,
  };
}

export function foundryWeapon(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as FoundryEquipment;
  const base = system.damage?.base;
  const versatile = system.damage?.versatile;
  const range = system.range;
  return {
    fields: defined({
      category: FOUNDRY_WEAPON_TYPES[system.type.value],
      damage: base?.number ? `${base.number}d${base.denomination}` : undefined,
      damageType: base?.types?.[0],
      versatile: versatile?.number
        ? `${versatile.number}d${versatile.denomination}`
        : undefined,
      properties: idList(
        (system.properties ?? []).flatMap((id) => FOUNDRY_PROPERTIES[id] ?? [])
      ),
      mastery: system.mastery || undefined,
      range: range?.long ? `${range.value}/${range.long}` : undefined,
      ...foundryCommon(system),
    }),
  };
}

export function foundryArmor(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as FoundryEquipment;
  const category = system.type.value;
  return {
    fields: defined({
      category,
      ac: system.armor?.value ?? undefined,
      dex:
        category === "shield"
          ? undefined
          : dexText(system.armor?.dex, system.armor?.dex !== 0),
      strength: system.strength ?? 0,
      stealthDisadvantage: (system.properties ?? []).includes("stealthDisadvantage"),
      ...foundryCommon(system),
    }),
  };
}

export interface BitsEquipment {
  index: string;
  equipment_categories: ReadonlyArray<{ index: string }>;
  cost: { quantity: number; unit: string };
  weight?: number;
  damage?: { damage_dice: string; damage_type: { index: string } };
  two_handed_damage?: { damage_dice: string };
  properties?: ReadonlyArray<{ index: string }>;
  mastery?: { index: string };
  range?: { normal: number; long?: number };
  throw_range?: { normal: number; long: number };
  armor_class?: { base: number; dex_bonus: boolean; max_bonus?: number };
  str_minimum?: number;
  stealth_disadvantage?: boolean;
}

const BITS_CATEGORIES = [
  "simple-melee",
  "simple-ranged",
  "martial-melee",
  "martial-ranged",
  "light",
  "medium",
  "heavy",
];

function bitsCategory(item: BitsEquipment): string | undefined {
  const ids = item.equipment_categories.map((category) => category.index);
  if (ids.includes("shields")) return "shield";
  return BITS_CATEGORIES.find(
    (category) => ids.includes(`${category}-weapons`) || ids.includes(`${category}-armor`)
  );
}

function bitsWeapon(item: BitsEquipment) {
  const damage = item.damage;
  if (!damage) return {};
  const range = item.throw_range ?? (item.range?.long ? item.range : undefined);
  return {
    damage: damage.damage_dice,
    damageType: damage.damage_type.index,
    versatile: item.two_handed_damage?.damage_dice,
    properties: idList(item.properties?.map((property) => property.index)),
    mastery: item.mastery?.index,
    range: range ? `${range.normal}/${range.long}` : undefined,
  };
}

function bitsArmor(item: BitsEquipment, category: string | undefined) {
  const armor = item.armor_class;
  if (!armor) return {};
  return {
    ac: armor.base,
    dex:
      category === "shield"
        ? undefined
        : dexText(armor.max_bonus || undefined, armor.dex_bonus),
    strength: item.str_minimum ?? 0,
    stealthDisadvantage: item.stealth_disadvantage,
  };
}

export function bitsEquipment(item: BitsEquipment): CrosscheckRecord {
  const category = bitsCategory(item);
  return {
    fields: defined({
      category,
      ...bitsWeapon(item),
      ...bitsArmor(item, category),
      cost: `${item.cost.quantity}${item.cost.unit}`,
      weight: item.weight,
    }),
  };
}

/** "Thrown (Range 20/60)" → "thrown"; "Versatile (1d10)" → "versatile". */
function propertyId(text: string): string {
  return text.split("(")[0]?.trim().toLowerCase().replace(/\s+/g, "-") ?? "";
}

function ourWeapon(item: SrdEquipmentData) {
  if (!item.damage) return {};
  const properties = item.properties ?? [];
  const text = properties.join(" ");
  return {
    category: `${item.weaponCategory ?? ""}-${item.weaponType ?? ""}`,
    damage: item.damage.die,
    damageType: item.damage.type,
    versatile: /Versatile \((\d+d\d+)\)/.exec(text)?.[1],
    properties: idList(properties.map(propertyId)),
    mastery: item.mastery?.toLowerCase(),
    range: /Range (\d+\/\d+)/.exec(text)?.[1],
  };
}

function ourArmor(item: SrdEquipmentData) {
  const ac = item.ac;
  if (!ac) return {};
  return {
    category: item.armorCategory,
    ac: ac.base,
    dex: item.armorCategory === "shield" ? undefined : dexText(ac.maxDex, ac.dexBonus),
    strength: item.strengthReq ?? 0,
    stealthDisadvantage: item.stealthDisadvantage,
  };
}

export function ourEquipment(item: SrdEquipmentData): CrosscheckRecord {
  return {
    fields: defined({
      ...ourWeapon(item),
      ...ourArmor(item),
      cost: `${item.cost.amount}${item.cost.unit}`,
      weight: item.weight,
    }),
  };
}
