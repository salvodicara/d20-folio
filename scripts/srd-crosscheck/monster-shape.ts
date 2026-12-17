/**
 * The monster record every side produces: stat-block numbers plus one group of fields
 * per attack or save action, keyed by the action's slug ("tentacle.toHit").
 */
import { canonicalDice, defined, slugify, type CrosscheckRecord } from "./model.ts";

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;

export interface MonsterAction {
  name: string;
  toHit?: number;
  /** The first damage clause: dice and type. */
  damage?: string;
  damageType?: string;
  /** "con:14" for a save action. */
  save?: string;
}

export interface MonsterFacts {
  ac?: number;
  hp?: number;
  hpFormula?: string;
  cr?: number;
  size?: string;
  type?: string;
  speeds: Partial<Record<string, number>>;
  abilities: Partial<Record<(typeof ABILITIES)[number], number>>;
  actions: ReadonlyArray<MonsterAction>;
}

/** "Medium or Small" / "medium|small" → "medium|small". */
function sizeText(size: string | undefined): string | undefined {
  if (!size) return undefined;
  return size
    .toLowerCase()
    .split(/\s+or\s+|\|/)
    .sort()
    .join("|");
}

/** "swarm of Tiny beasts" → "beast": a swarm's type is its creatures' type. */
function typeText(type: string | undefined): string | undefined {
  const lower = type?.toLowerCase();
  const swarm = /^swarm of \w+ (\w+?)s?$/.exec(lower ?? "");
  return swarm?.[1] ?? lower;
}

/** Speeds as one sorted string: "fly 60, walk 30". */
function speedText(speeds: MonsterFacts["speeds"]): string | undefined {
  const parts = Object.entries(speeds)
    .filter(([, feet]) => feet !== undefined && feet > 0)
    .map(([mode, feet]) => `${mode} ${feet}`)
    .sort();
  return parts.length ? parts.join(", ") : undefined;
}

export function monsterRecord(facts: MonsterFacts): CrosscheckRecord {
  const fields = defined({
    ac: facts.ac,
    hp: facts.hp,
    hpFormula: canonicalDice(facts.hpFormula),
    cr: facts.cr,
    size: sizeText(facts.size),
    type: typeText(facts.type),
    speed: speedText(facts.speeds),
    ...Object.fromEntries(
      ABILITIES.map((ability) => [ability, facts.abilities[ability]])
    ),
  });
  for (const action of facts.actions) {
    const slug = slugify(action.name);
    Object.assign(
      fields,
      defined({
        [`${slug}.toHit`]: action.toHit,
        [`${slug}.damage`]: canonicalDice(action.damage),
        [`${slug}.damageType`]: action.damageType?.toLowerCase(),
        [`${slug}.save`]: action.save,
      })
    );
  }
  return { fields };
}

/** Proficiency Bonus by Challenge Rating. */
export function proficiencyForCr(cr: number): number {
  return Math.max(2, Math.floor((Math.max(cr, 1) - 1) / 4) + 2);
}

export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}
