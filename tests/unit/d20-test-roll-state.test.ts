/**
 * The Advantage or Disadvantage on one ability check or saving throw, as a pane reads
 * it (#1630 part 2): the conditions' and features' clauses that reach EVERY roll of
 * that kind net into one verdict (RAW: one of each cancels to a straight roll); a
 * clause that holds only in a situation (saves against being Frightened, Athletics to
 * climb) is listed, never netted; a condition that fails the save outright says so.
 */
import { describe, expect, it } from "vitest";
import { rollStateFor } from "@/domains/play/play-number-view";
import { buildScenario, type ScenarioSpec } from "@/lib/dev-scenarios";
import type { ActiveCombatEffect } from "@/types/combat-effect";
import { makeCharacterDoc } from "./_helpers";
import {
  clauseReach,
  d20TestRollState,
  type D20Test,
} from "@/lib/views/d20-test-roll-state";

const barbarian = (conditions: ScenarioSpec["conditions"] = []) =>
  buildScenario({
    name: "Barbarian 2",
    raceId: "human",
    classId: "barbarian",
    level: 2,
    background: "soldier",
    abilityScores: { STR: 16, DEX: 14, CON: 14, INT: 8, WIS: 12, CHA: 10 },
    conditions,
  });

describe("d20TestRollState (#1630)", () => {
  it("nothing on: a straight roll", () => {
    expect(
      d20TestRollState(barbarian(), { kind: "check", ability: "STR", skill: "athletics" })
    ).toEqual({
      state: "none",
      sources: [],
      situational: [],
    });
  });

  it("Poisoned: Disadvantage on every ability check, named by the condition", () => {
    const r = d20TestRollState(barbarian(["poisoned"]), {
      kind: "check",
      ability: "WIS",
      skill: "perception",
    });
    expect(r.state).toBe("disadvantage");
    expect(r.sources).toEqual([
      { sourceId: "poisoned", mode: "disadvantage", condition: true },
    ]);
  });

  it("Poisoned touches no saving throw", () => {
    expect(
      d20TestRollState(barbarian(["poisoned"]), { kind: "save", ability: "CON" }).state
    ).toBe("none");
  });

  it("a feature's save Advantage lands on its own ability only (Danger Sense: DEX)", () => {
    const pc = barbarian();
    expect(d20TestRollState(pc, { kind: "save", ability: "DEX" }).state).toBe(
      "advantage"
    );
    expect(d20TestRollState(pc, { kind: "save", ability: "WIS" }).state).toBe("none");
  });

  it("Restrained's DEX-save Disadvantage cancels Danger Sense to a straight roll", () => {
    const r = d20TestRollState(barbarian(["restrained"]), {
      kind: "save",
      ability: "DEX",
    });
    expect(r.state).toBe("none");
    expect(r.sources.map((s) => s.mode).sort()).toEqual(["advantage", "disadvantage"]);
  });

  it("Paralyzed fails the STR and DEX saves outright", () => {
    const pc = barbarian(["paralyzed"]);
    expect(d20TestRollState(pc, { kind: "save", ability: "STR" }).autoFail).toBe(
      "paralyzed"
    );
    expect(
      d20TestRollState(pc, { kind: "save", ability: "CON" }).autoFail
    ).toBeUndefined();
  });
});

describe("what a clause's vs slug reaches (#1630)", () => {
  const strSave: D20Test = { kind: "save", ability: "STR" };
  const stealth: D20Test = { kind: "check", ability: "DEX", skill: "stealth" };
  it.each([
    ["str", strSave, "reaches"],
    ["str-save", strSave, "reaches"],
    ["dex", strSave, "misses"],
    ["d20-tests", strSave, "reaches"],
    ["frightened", strSave, "situational"],
    ["stealth", stealth, "reaches"],
    ["perception", stealth, "misses"],
    ["dexterity-checks", stealth, "reaches"],
    ["charisma-checks", stealth, "misses"],
    ["athletics-climb", stealth, "situational"],
  ] as const)("%s on %o: %s", (vs, test, reach) => {
    expect(clauseReach({ vs }, test, false)).toBe(reach);
  });
});

describe("the pane reads the fight around the sheet (#1630)", () => {
  it("a Frightened source out of sight (Invisible) gives no Disadvantage on a check", () => {
    const doc = makeCharacterDoc();
    const frightened = {
      ...doc,
      session: {
        ...doc.session,
        encounterEffects: [
          {
            id: "e1",
            actor: { kind: "monster", combatantId: "monster-1" },
            target: {
              kind: "pc",
              combatantId: "pc-me",
              memberUid: "me",
              characterId: "c",
            },
            source: { kind: "spell", id: "fear", actionId: "fear" },
            payload: { kind: "condition", conditionId: "frightened" },
            duration: { kind: "encounter" },
          } satisfies ActiveCombatEffect,
        ],
      },
    };
    const athletics = { kind: "skill", id: "athletics" } as const;
    const seen = { rows: [{ id: "monster-1", conditions: [] }] };
    const unseen = { rows: [{ id: "monster-1", conditions: ["invisible"] }] };
    expect(rollStateFor(frightened, athletics, seen)?.state).toBe("disadvantage");
    expect(rollStateFor(frightened, athletics, unseen)?.state).toBe("none");
  });
});
