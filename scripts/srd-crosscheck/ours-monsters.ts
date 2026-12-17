/**
 * Our SRD monsters → cross-check records: stat-block numbers plus every attack and
 * save entry of the actions and bonus actions.
 */
import type { MonsterDamage, MonsterEntry, MonsterStatBlock } from "@/data/types";

import type { CrosscheckRecord } from "./model.ts";
import { ABILITIES, monsterRecord, type MonsterAction } from "./monster-shape.ts";

/** The first damage clause that rolls dice (a flat "1 Piercing" rider is skipped:
 *  the references store only rolled clauses). */
function rolled(damage: ReadonlyArray<MonsterDamage> | undefined) {
  return damage?.find((clause) => /\d+d\d+/.test(clause.dice));
}

function action(entry: MonsterEntry): MonsterAction | undefined {
  if (entry.kind === "attack") {
    const first = rolled(entry.damage);
    return {
      name: entry.id,
      toHit: entry.toHit,
      damage: first?.dice,
      damageType: first?.damageType,
    };
  }
  if (entry.kind === "save") {
    const first = rolled(entry.damage);
    return {
      name: entry.id,
      damage: first?.dice,
      damageType: first?.damageType,
      save: `${entry.save.toLowerCase()}:${entry.dc}`,
    };
  }
  return undefined;
}

export function ourMonster(monster: MonsterStatBlock): CrosscheckRecord {
  const entries = [...monster.actions, ...(monster.bonusActions ?? [])];
  return monsterRecord({
    ac: monster.ac,
    hp: monster.hp.average,
    hpFormula: monster.hp.formula,
    cr: monster.cr,
    size: monster.sizes.join("|"),
    type: monster.type,
    speeds: monster.speeds,
    abilities: Object.fromEntries(
      ABILITIES.map((ability) => [
        ability,
        monster.abilityScores[ability.toUpperCase() as "STR"],
      ])
    ),
    actions: entries.map(action).filter((entry) => entry !== undefined),
  });
}
