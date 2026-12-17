/**
 * Foundry dnd5e `actors24` NPCs → cross-check monster records. Foundry derives a
 * weapon attack's to-hit and damage bonus from the ability scores and the Proficiency
 * Bonus at roll time; this file does the same arithmetic, so the record holds the
 * printed stat-block numbers.
 */
import type { FoundryDoc } from "./foundry-spells.ts";
import type { CrosscheckRecord } from "./model.ts";
import {
  ABILITIES,
  abilityMod,
  monsterRecord,
  proficiencyForCr,
  type MonsterAction,
} from "./monster-shape.ts";

const SIZES: Record<string, string> = {
  tiny: "tiny",
  sm: "small",
  med: "medium",
  lg: "large",
  huge: "huge",
  grg: "gargantuan",
};

interface Part {
  number?: number | null;
  denomination?: number | string | null;
  bonus?: string;
  types?: ReadonlyArray<string>;
}

interface NpcActivity {
  type: string;
  activation?: { type?: string };
  attack?: {
    flat?: boolean;
    bonus?: string;
    ability?: string;
    type?: { value?: string; classification?: string };
  };
  damage?: { includeBase?: boolean; parts?: ReadonlyArray<Part> };
  save?: {
    ability?: ReadonlyArray<string>;
    dc?: { calculation?: string; formula?: string };
  };
}

interface NpcItemSystem {
  activities?: Record<string, NpcActivity>;
  damage?: { base?: Part };
  properties?: ReadonlyArray<string>;
  magicalBonus?: number | null;
}

interface Npc {
  mods: Record<string, number>;
  pb: number;
  spellAbility: string;
}

function attackAbility(activity: NpcActivity, system: NpcItemSystem, npc: Npc): string {
  const chosen = activity.attack?.ability;
  if (chosen === "spellcasting") return npc.spellAbility;
  if (chosen) return chosen;
  if (activity.attack?.type?.classification === "spell") return npc.spellAbility;
  if (system.properties?.includes("fin")) {
    return (npc.mods.dex ?? 0) > (npc.mods.str ?? 0) ? "dex" : "str";
  }
  return activity.attack?.type?.value === "ranged" ? "dex" : "str";
}

function diceText(part: Part, mod: number): string | undefined {
  if (!part.number || !part.denomination) return undefined;
  const flat = (part.bonus ?? "").includes("@mod") ? mod : Number(part.bonus || 0);
  return `${part.number}d${part.denomination}${flat ? `${flat > 0 ? "+" : ""}${flat}` : ""}`;
}

/** The first damage part that rolls dice (flat riders are skipped on every side). */
function rolledPart(activity: NpcActivity): Part | undefined {
  return activity.damage?.parts?.find((part) => part.number && part.denomination);
}

function attackAction(
  name: string,
  activity: NpcActivity,
  system: NpcItemSystem,
  npc: Npc
) {
  const mod = npc.mods[attackAbility(activity, system, npc)] ?? 0;
  const magic = system.magicalBonus ?? 0;
  const toHit = activity.attack?.flat
    ? Number(activity.attack.bonus || 0)
    : mod + npc.pb + Number(activity.attack?.bonus || 0) + magic;
  const base = activity.damage?.includeBase ? system.damage?.base : undefined;
  const part = base ? { ...base, bonus: "@mod" } : rolledPart(activity);
  return {
    name,
    toHit,
    damage: part ? diceText(part, mod + magic) : undefined,
    damageType: part?.types?.[0],
  };
}

/** A DC "calculated" from an ability is 8 + its modifier + PB; otherwise the formula. */
function saveDc(activity: NpcActivity, npc: Npc): number {
  const calculation = activity.save?.dc?.calculation ?? "";
  const mod = npc.mods[calculation === "spellcasting" ? npc.spellAbility : calculation];
  if (mod !== undefined) return 8 + mod + npc.pb;
  return Number(activity.save?.dc?.formula);
}

function saveAction(
  name: string,
  activity: NpcActivity,
  npc: Npc
): MonsterAction | undefined {
  const ability = activity.save?.ability?.[0];
  const dc = saveDc(activity, npc);
  if (!ability || !Number.isFinite(dc) || !dc) return undefined;
  const part = rolledPart(activity);
  return {
    name,
    save: `${ability}:${dc}`,
    damage: part ? diceText(part, npc.mods.str ?? 0) : undefined,
    damageType: part?.types?.[0],
  };
}

function itemAction(item: FoundryDoc, npc: Npc): MonsterAction | undefined {
  // A monster's spells are spell items; its stat block lists them only by name.
  if (item.type === "spell") return undefined;
  const system = item.system as NpcItemSystem;
  const activities = Object.values(system.activities ?? {}).filter((activity) =>
    ["action", "bonus"].includes(activity.activation?.type ?? "")
  );
  const attack = activities.find((activity) => activity.type === "attack");
  if (attack) return attackAction(item.name, attack, system, npc);
  const save = activities.find((activity) => activity.type === "save");
  return save ? saveAction(item.name, save, npc) : undefined;
}

interface NpcSystem {
  abilities: Record<string, { value: number }>;
  attributes: {
    ac: { flat?: number | null };
    hp: { max: number; formula?: string };
    movement: Record<string, unknown>;
    spellcasting?: string;
  };
  details: { cr: number; type: { value: string } };
  traits: { size: string };
}

export function foundryMonster(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as NpcSystem;
  const scores = Object.fromEntries(
    ABILITIES.map((ability) => [ability, system.abilities[ability]?.value])
  );
  const npc: Npc = {
    mods: Object.fromEntries(
      ABILITIES.map((ability) => [ability, abilityMod(scores[ability] ?? 10)])
    ),
    pb: proficiencyForCr(system.details.cr),
    spellAbility: system.attributes.spellcasting || "int",
  };
  const speeds = Object.fromEntries(
    ["walk", "fly", "swim", "climb", "burrow"].map((mode) => [
      mode,
      Number(system.attributes.movement[mode]) || undefined,
    ])
  );
  return monsterRecord({
    ac: system.attributes.ac.flat ?? undefined,
    hp: system.attributes.hp.max,
    hpFormula: system.attributes.hp.formula,
    cr: system.details.cr,
    size: SIZES[system.traits.size],
    type: system.details.type.value,
    speeds,
    abilities: scores,
    actions: (doc.items ?? [])
      .map((item) => itemAction(item, npc))
      .filter((a) => a !== undefined),
  });
}
