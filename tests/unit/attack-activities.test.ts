/**
 * The Activity half of the Grant compiler (ADR-0010, M2): an attack-row Grant compiles
 * to a piece, and `pushAttackRow` turns the piece into the row the attack readers take.
 * The cases come from the two kinds it compiles today: a feature's Bonus Action
 * weapon attack and a manifested weapon with its second, Bonus Action attack.
 */
import { describe, expect, it } from "vitest";

import type { Grant } from "@/lib/grant-schema";
import { litText } from "@/lib/loc-text";
import {
  compileActivity,
  pushAttackRow,
  type AttackRows,
} from "@/lib/rules/attack-activities";

const BLADE: Grant = {
  type: "manifested-weapon",
  id: "homebrew-spirit-blade",
  name: { en: "Spirit Blade", it: "Lama spirituale" },
  category: "simple",
  weaponType: "melee",
  damageDie: "1d6",
  damageType: "force",
  properties: ["finesse", "thrown"],
  bonusAction: { slot: "bonus", damageDie: "1d4" },
};

const POMMEL: Grant = {
  type: "weapon-bonus-attack",
  id: "homebrew-pommel-strike",
  name: { en: "Pommel Strike", it: "Colpo di pomolo" },
  weapons: [{ ids: ["longsword"] }],
  damageDie: "1d4",
  damageType: "bludgeoning",
};

const empty = (): AttackRows => ({ weaponBonusAttacks: [], manifestedWeapons: [] });
const named = (en: string) => litText({ en, it: en });

function push(rows: AttackRows, grant: Grant, sourceId: string, name: string): void {
  const piece = compileActivity(grant);
  if (!piece) throw new Error(`${grant.type} does not compile to an Activity`);
  pushAttackRow(rows, piece, sourceId, {
    name: named(name),
    nameEn: name,
    bonusActionName: named(`${name}, again`),
  });
}

describe("attack-row activities", () => {
  it("a manifested weapon resolves its defaults and names its Bonus Action attack", () => {
    const rows = empty();
    push(rows, BLADE, "feature-a", "Spirit Blade");
    expect(rows.manifestedWeapons).toEqual([
      {
        sourceId: "feature-a",
        id: "homebrew-spirit-blade",
        name: named("Spirit Blade"),
        nameEn: "Spirit Blade",
        category: "simple",
        weaponType: "melee",
        damageDie: "1d6",
        damageType: "force",
        properties: ["finesse", "thrown"],
        masteryIsFree: false,
        proficient: true,
        bonusAction: {
          name: named("Spirit Blade, again"),
          slot: "bonus",
          damageDie: "1d4",
        },
      },
    ]);
  });

  it("keeps the first source when two grant the same id, for each kind", () => {
    const rows = empty();
    for (const grant of [BLADE, POMMEL]) push(rows, grant, "feature-a", "First");
    for (const grant of [BLADE, POMMEL]) push(rows, grant, "feature-b", "Second");
    expect(rows.manifestedWeapons.map((w) => [w.sourceId, w.nameEn])).toEqual([
      ["feature-a", "First"],
    ]);
    expect(rows.weaponBonusAttacks.map((w) => w.sourceId)).toEqual(["feature-a"]);
  });

  it("compiles no other kind", () => {
    expect(compileActivity({ type: "darkvision", range: 60 })).toBeNull();
  });
});
