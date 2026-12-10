/**
 * The Activity half of the Grant compiler (ADR-0010, M2): an attack-row Grant compiles
 * to a piece, and `pushAttackRow` turns the piece into the row the attack readers take.
 * The cases come from the kinds it compiles today: a feature's Bonus Action weapon
 * attack, a manifested weapon with its second, Bonus Action attack, and a form's
 * natural weapon, which exists only while its toggle is lit.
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

const CLAW: Grant = {
  type: "form-attack",
  id: "homebrew-claw",
  name: { en: "Claw", it: "Artiglio" },
  category: "simple",
  weaponType: "melee",
  damageDie: "1d8",
  damageType: "slashing",
  properties: ["finesse"],
};

const empty = (): AttackRows => ({
  weaponBonusAttacks: [],
  manifestedWeapons: [],
  formAttacks: [],
});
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

  it("a form attack needs its lit toggle, and carries its on-hit reminder", () => {
    const piece = compileActivity(CLAW);
    if (!piece) throw new Error("form-attack does not compile to an Activity");
    const rows = empty();
    pushAttackRow(rows, piece, "feature-a", { name: named("Claw") });
    expect(rows.formAttacks).toEqual([]);
    pushAttackRow(
      rows,
      piece,
      "feature-a",
      { name: named("Claw"), note: named("Pushes 5 ft") },
      "homebrew-beast-shape"
    );
    expect(rows.formAttacks).toEqual([
      {
        sourceId: "feature-a",
        activeKey: "homebrew-beast-shape",
        id: "homebrew-claw",
        name: named("Claw"),
        category: "simple",
        weaponType: "melee",
        damageDie: "1d8",
        damageType: "slashing",
        properties: ["finesse"],
        proficient: true,
        note: named("Pushes 5 ft"),
      },
    ]);
    pushAttackRow(rows, piece, "feature-b", { name: named("Second") }, "other-shape");
    expect(rows.formAttacks.map((f) => f.sourceId)).toEqual(["feature-a"]);
  });

  it("compiles no other kind", () => {
    expect(compileActivity({ type: "darkvision", range: 60 })).toBeNull();
  });
});
