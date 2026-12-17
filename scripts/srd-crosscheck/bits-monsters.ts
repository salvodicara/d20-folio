/**
 * 5e-bits `5e-SRD-Monsters.json` (2024 tree) → cross-check monster records.
 */
import type { CrosscheckRecord } from "./model.ts";
import { monsterRecord, type MonsterAction } from "./monster-shape.ts";

interface BitsAction {
  name: string;
  attack_bonus?: number;
  damage?: ReadonlyArray<{ damage_dice?: string; damage_type?: { index: string } }>;
  dc?: { dc_type: { index: string }; dc_value: number };
}

export interface BitsMonster {
  index: string;
  size: string;
  type: string;
  armor_class: ReadonlyArray<{ value: number }>;
  hit_points: number;
  hit_points_roll: string;
  challenge_rating: number;
  speed: Record<string, string | boolean>;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  actions?: ReadonlyArray<BitsAction>;
  bonus_actions?: ReadonlyArray<BitsAction>;
}

function action(entry: BitsAction): MonsterAction | undefined {
  const first = entry.damage?.find((clause) => /\d+d\d+/.test(clause.damage_dice ?? ""));
  const dc = entry.dc;
  if (entry.attack_bonus === undefined && !dc) return undefined;
  return {
    name: entry.name,
    toHit: entry.attack_bonus,
    damage: first?.damage_dice,
    damageType: first?.damage_type?.index,
    // An attack's DC is its escape DC (a grapple), not a saving throw.
    save:
      entry.attack_bonus === undefined && dc
        ? `${dc.dc_type.index}:${dc.dc_value}`
        : undefined,
  };
}

function speeds(speed: BitsMonster["speed"]): Partial<Record<string, number>> {
  return Object.fromEntries(
    Object.entries(speed)
      .filter(([, value]) => typeof value === "string")
      .map(([mode, value]) => [mode, Number.parseInt(String(value), 10)])
  );
}

export function bitsMonster(monster: BitsMonster): CrosscheckRecord {
  return monsterRecord({
    ac: monster.armor_class[0]?.value,
    hp: monster.hit_points,
    hpFormula: monster.hit_points_roll,
    cr: monster.challenge_rating,
    size: monster.size,
    type: monster.type,
    speeds: speeds(monster.speed),
    abilities: {
      str: monster.strength,
      dex: monster.dexterity,
      con: monster.constitution,
      int: monster.intelligence,
      wis: monster.wisdom,
      cha: monster.charisma,
    },
    actions: [...(monster.actions ?? []), ...(monster.bonus_actions ?? [])]
      .map(action)
      .filter((entry) => entry !== undefined),
  });
}
