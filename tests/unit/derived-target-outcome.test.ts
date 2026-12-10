/**
 * #1681: when the DM runs the fight in the app, the target's AC and save bonuses are
 * known, so the typed d20 decides Hit/Miss and Saved/Failed without a hand pick.
 * The cases sit on the rule's edges: a total equal to the AC or DC, a natural 1 or 20
 * on an attack (special) and on a save (not special), and each source of a monster's
 * save bonus (proficient, not proficient, a printed override).
 */
import { describe, expect, it } from "vitest";

import { getMonster } from "@/data/monsters";
import type { MonsterStatBlock } from "@/data/types";
import {
  deriveAttackOutcome,
  deriveSaveOutcome,
  type DerivedTarget,
} from "@/lib/derived-target-outcome";
import { monsterSaveBonus } from "@/lib/monster";

const lich = (): MonsterStatBlock => {
  const monster = getMonster("lich");
  if (!monster) throw new Error("fixture monster lich missing");
  return monster;
};

const target = (armorClass: number | null, monster: MonsterStatBlock | null = null) =>
  ({ combatantId: "m1", armorClass, monster }) satisfies DerivedTarget;

const attack = (face: number, bonus: number, armorClass: number | null, extra = {}) =>
  deriveAttackOutcome({
    attackerId: "pc",
    target: target(armorClass),
    faces: [face],
    attackBonus: bonus,
    ...extra,
  });

describe("an attack against a target whose AC the app knows", () => {
  it("hits when the total equals the AC, misses one below", () => {
    expect(attack(10, 5, 15)).toEqual({
      kind: "derived",
      attack: "hit",
      critical: false,
    });
    expect(attack(9, 5, 15)).toEqual({
      kind: "derived",
      attack: "miss",
      critical: false,
    });
  });

  it("a natural 1 misses whatever the total", () => {
    expect(attack(1, 30, 10)).toEqual({
      kind: "derived",
      attack: "miss",
      critical: false,
    });
  });

  it("a natural 20 hits critically whatever the AC", () => {
    expect(attack(20, -5, 40)).toEqual({
      kind: "derived",
      attack: "hit",
      critical: true,
    });
  });

  it("a lower critical threshold (Improved Critical) crits on 19", () => {
    expect(attack(19, 0, 30, { criticalThreshold: 19 })).toEqual({
      kind: "derived",
      attack: "hit",
      critical: true,
    });
  });

  it("with Advantage the higher die counts, with Disadvantage the lower", () => {
    const roll = (faces: number[], mode: "advantage" | "disadvantage") =>
      deriveAttackOutcome({
        attackerId: "pc",
        target: target(15),
        faces,
        attackBonus: 5,
        [mode]: ["a-source"],
      });
    expect(roll([4, 12], "advantage")).toMatchObject({ attack: "hit" });
    expect(roll([4, 12], "disadvantage")).toMatchObject({ attack: "miss" });
  });

  it("the DM's ruling wins over the roll", () => {
    expect(attack(2, 0, 30, { dmRuling: "hit" })).toMatchObject({
      kind: "derived",
      attack: "hit",
    });
    expect(attack(20, 0, 10, { dmRuling: "miss" })).toMatchObject({ attack: "miss" });
  });

  it("the player's result never carries the AC: two ACs, same outcome, same result", () => {
    expect(attack(15, 3, 12)).toStrictEqual(attack(15, 3, 18));
  });

  it("an unknown AC, or a target outside the app, leaves the hand pick", () => {
    expect(attack(15, 3, null)).toEqual({ kind: "pick" });
    expect(attack(15, 3, 0)).toEqual({ kind: "pick" });
  });

  it("a face that is not a d20 face leaves the hand pick", () => {
    expect(attack(21, 3, 12)).toEqual({ kind: "pick" });
    expect(attack(0, 3, 12)).toEqual({ kind: "pick" });
  });
});

const save = (
  monster: MonsterStatBlock | null,
  face: number,
  ability: "DEX" | "CHA",
  dc: number,
  extra = {}
) =>
  deriveSaveOutcome({
    casterId: "pc",
    target: target(null, monster),
    ability,
    difficultyClass: dc,
    faces: [face],
    ...extra,
  });

describe("a monster's save against the caster's DC", () => {
  it("a proficient save adds the monster's proficiency: total equal to the DC saves", () => {
    const bonus = monsterSaveBonus(lich(), "DEX");
    expect(bonus).toBe(10);
    expect(save(lich(), 15 - bonus + 5, "DEX", 20)).toEqual({
      kind: "derived",
      save: "saved",
    });
    expect(save(lich(), 15 - bonus + 4, "DEX", 20)).toEqual({
      kind: "derived",
      save: "failed-save",
    });
  });

  it("a save without proficiency adds the modifier only", () => {
    expect(monsterSaveBonus(lich(), "CHA")).toBe(3);
    expect(save(lich(), 17, "CHA", 20)).toMatchObject({ save: "saved" });
    expect(save(lich(), 16, "CHA", 20)).toMatchObject({ save: "failed-save" });
  });

  it("a printed override is the bonus the save uses", () => {
    const printed = { ...lich(), saveOverrides: { CHA: 9 } };
    expect(save(printed, 11, "CHA", 20)).toMatchObject({ save: "saved" });
  });

  it("a natural 20 or 1 is not special on a save", () => {
    expect(save(lich(), 20, "CHA", 30)).toMatchObject({ save: "failed-save" });
    expect(save(lich(), 1, "DEX", 5)).toMatchObject({ save: "saved" });
  });

  it("a condition that fails the save outright fails it, whatever the die", () => {
    expect(save(lich(), 20, "DEX", 5, { autoFailSourceId: "paralyzed" })).toEqual({
      kind: "derived",
      save: "failed-save",
    });
  });

  it("with Advantage the higher die counts", () => {
    expect(
      save(lich(), 0, "CHA", 20, { faces: [3, 17], advantage: ["a-source"] })
    ).toMatchObject({
      save: "saved",
    });
  });

  it("the DM's ruling wins over the roll", () => {
    expect(save(lich(), 1, "CHA", 30, { dmRuling: "saved" })).toMatchObject({
      save: "saved",
    });
  });

  it("a creature without a stat block leaves the hand pick", () => {
    expect(save(null, 15, "DEX", 12)).toEqual({ kind: "pick" });
  });
});
