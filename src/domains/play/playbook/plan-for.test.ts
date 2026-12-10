/**
 * `planFor`: the playbook as the "My plan" surface calls it (#1644). The player taps the
 * situations they see; each tap holds for the round it was made in. The answer is at
 * most three moves, each with its name, two reasons, its cost, its to-hit or DC, and
 * the tapped situation that brought it in.
 */
import { describe, expect, it } from "vitest";
import { buildScenario } from "@/lib/dev-scenarios";
import { planFor, type Declared } from "./plan-for";

const cleric = buildScenario({
  name: "Cleric 3",
  raceId: "human",
  classId: "cleric",
  subclassId: "life-domain",
  level: 3,
  background: "acolyte",
  abilityScores: { STR: 12, DEX: 10, CON: 14, INT: 10, WIS: 18, CHA: 12 },
  weapons: [{ srdId: "mace", quantity: 1 }],
  spells: [
    { srdId: "sacred-flame" },
    { srdId: "healing-word", prepared: true },
    { srdId: "bless", prepared: true },
  ],
});

const fighter = buildScenario({
  name: "Fighter 1",
  raceId: "human",
  classId: "fighter",
  level: 1,
  background: "soldier",
  abilityScores: { STR: 16, DEX: 14, CON: 14, INT: 10, WIS: 12, CHA: 8 },
  weapons: [{ srdId: "longsword", quantity: 1 }],
  weaponMasteries: ["longsword"],
});

const allyDown: Declared = { situation: "ally-down", round: 2 };

describe("planFor (#1644)", () => {
  it("an ally down, tapped this round, brings the heal in first, saying why it came", () => {
    const [first] = planFor(cleric, [allyDown], { round: 2, locale: "en" });
    expect(first).toMatchObject({
      stepId: "bonus:heal-ally-down",
      actionId: "spell-healing-word",
      name: "Healing Word",
      cost: { economy: "bonus", spend: { kind: "slot", level: 1 } },
      because: "ally-down",
    });
  });

  it("a tap holds for its round only: next round the heal is gone", () => {
    const moves = planFor(cleric, [allyDown], { round: 3, locale: "en" });
    expect(moves.map((m) => m.stepId)).not.toContain("bonus:heal-ally-down");
    expect(moves.every((m) => m.because === null)).toBe(true);
  });

  it("round 1 opens with the Concentration spell, not a tapped situation", () => {
    const [first] = planFor(cleric, [], { round: 1, locale: "en" });
    expect(first).toMatchObject({ actionId: "spell-bless", because: null });
  });

  it("with nothing tapped, the usual attack comes with its DC, and no move is a walk", () => {
    const moves = planFor(cleric, [], { round: 2, locale: "en" });
    const attack = moves.find((m) => m.stepId === "action:default-attack");
    expect(attack).toMatchObject({
      actionId: "spell-sacred-flame",
      check: { kind: "dc", dc: 14, ability: "DEX" },
      because: null,
    });
    expect(moves.some((m) => m.cost.economy === "movement")).toBe(false);
  });

  it("a weapon move carries its to-hit", () => {
    const attack = planFor(fighter, [], { round: 2, locale: "en" }).find(
      (m) => m.stepId === "action:default-attack"
    );
    expect(attack).toMatchObject({
      actionId: "weapon-longsword",
      check: { kind: "to-hit", bonus: 5 },
    });
  });

  it.each(["en", "it"] as const)(
    "at most three moves, each with a name and one or two reasons (%s)",
    (locale) => {
      const moves = planFor(cleric, [allyDown], { round: 2, locale });
      expect(moves.length).toBeGreaterThan(0);
      expect(moves.length).toBeLessThanOrEqual(3);
      for (const move of moves) {
        expect(move.name).not.toBe("");
        expect(move.reasons.length).toBeGreaterThan(0);
        expect(move.reasons.length).toBeLessThanOrEqual(2);
        for (const reason of move.reasons) expect(reason).toMatch(/^\p{Lu}.*\.$/u);
      }
    }
  );
});
