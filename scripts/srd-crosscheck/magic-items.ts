/**
 * Magic items on all three sides → cross-check records: rarity, attunement and the
 * flat bonuses an item gives (Armor Class, saving throws, a weapon's attack and
 * damage). Foundry encodes bonuses as data (`magicalBonus`, Active Effect changes);
 * 5e-bits only in its SRD prose, read by the narrow patterns below.
 */
import type { SrdMagicItemData } from "@/data/types";

import type { FoundryDoc } from "./foundry-spells.ts";
import { defined, slugify, type CrosscheckRecord, type FieldValue } from "./model.ts";
import { withTextFallback } from "./spell-text.ts";
import { plainText } from "./text-facts.ts";

/** "Very Rare" / "veryRare" → "very-rare". */
function rarityId(text: string | undefined): string | undefined {
  if (!text || /varies|,| or /i.test(text)) return undefined;
  const plain = text.replace(/\s*\(.*\)$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
  return slugify(plain) || undefined;
}

/** The flat bonuses a description states ("a +1 bonus to Armor Class and saving throws"). */
export function bonusesFromText(html: string): Record<string, FieldValue> {
  const text = plainText(html);
  const bonus = (pattern: RegExp): number | undefined => {
    const match = pattern.exec(text)?.[1];
    return match ? Number(match) : undefined;
  };
  return defined({
    acBonus: bonus(/\+(\d) bonus to (?:your )?Armor Class/i),
    saveBonus: bonus(/\+(\d) bonus to (?:Armor Class and )?saving throws/i),
    attackBonus: bonus(/\+(\d) bonus to attack (?:rolls )?and damage rolls/i),
  });
}

interface FoundryMagicItem {
  rarity?: string;
  attunement?: string;
  magicalBonus?: number | null;
  armor?: { magicalBonus?: number | null };
  description?: { value?: string };
}

interface FoundryEffect {
  system?: { changes?: ReadonlyArray<{ key: string; value: string }> };
  changes?: ReadonlyArray<{ key: string; value: string }>;
}

function changeValue(doc: FoundryDoc, key: string): number | undefined {
  const effects = (doc.effects ?? []) as ReadonlyArray<FoundryEffect>;
  const change = effects
    .flatMap((effect) => effect.system?.changes ?? effect.changes ?? [])
    .find((candidate) => candidate.key === key);
  const value = Number(change?.value);
  return change && Number.isFinite(value) && value ? value : undefined;
}

export function foundryMagicItem(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as FoundryMagicItem;
  const data = defined({
    rarity: rarityId(system.rarity),
    attunement: system.attunement === "required",
    acBonus: system.armor?.magicalBonus ?? changeValue(doc, "system.attributes.ac.bonus"),
    saveBonus: changeValue(doc, "system.bonuses.abilities.save"),
    attackBonus: system.magicalBonus ?? undefined,
  });
  return withTextFallback(data, bonusesFromText(system.description?.value ?? ""));
}

export interface BitsMagicItem {
  index: string;
  variants: ReadonlyArray<unknown>;
  attunement: boolean;
  rarity: { name: string };
  desc: string | ReadonlyArray<string>;
}

export function bitsMagicItem(item: BitsMagicItem): CrosscheckRecord {
  const text = typeof item.desc === "string" ? item.desc : item.desc.join("\n");
  const data = defined({
    rarity: rarityId(item.rarity.name),
    attunement: item.attunement,
  });
  return withTextFallback(data, bonusesFromText(text));
}

export function ourMagicItem(item: SrdMagicItemData): CrosscheckRecord {
  const grants = item.grants ?? [];
  const amount = (type: string, target?: string): number | undefined => {
    const grant = grants.find(
      (candidate) =>
        candidate.type === type &&
        !("ability" in candidate && candidate.ability) &&
        (target === undefined || ("target" in candidate && candidate.target === target))
    );
    return grant && "amount" in grant && typeof grant.amount === "number"
      ? grant.amount
      : undefined;
  };
  return {
    fields: defined({
      rarity: item.rarity,
      attunement: item.attunement,
      acBonus: amount("ac-bonus"),
      saveBonus: amount("save-bonus"),
      attackBonus: amount("item-bound-bonus", "weapon-attack-and-damage"),
    }),
  };
}
