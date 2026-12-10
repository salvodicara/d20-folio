/**
 * The new sheet's movement steps (#1612) store what the classic sheet's movement
 * slider stores for the same 5-ft step: its commit (`commitMovementUsed` in
 * ThisTurnTracker) is `spendMovement(prev, next, cost, budget)`, copied here as the
 * oracle, with `next` one step forward or back.
 */
import { describe, expect, it } from "vitest";

import { canStepForward, stepMovement } from "@/domains/play/play-movement";
import {
  DIFFICULT_TERRAIN_COST_PER_FOOT,
  spendMovement,
} from "@/lib/play/difficult-terrain";

/** The classic slider's commit, verbatim from ThisTurnTracker. */
const classic = (usedFt: number, nextFt: number, budgetFt: number, difficult: boolean) =>
  spendMovement(
    usedFt,
    nextFt,
    difficult ? DIFFICULT_TERRAIN_COST_PER_FOOT : 1,
    budgetFt
  );

describe("stepMovement", () => {
  const cases: [string, number, number, boolean, 1 | -1, number][] = [
    ["a step on open ground", 0, 30, false, 1, 5],
    ["a step in difficult terrain costs 10 ft", 0, 30, true, 1, 10],
    ["the last 5 ft on open ground", 25, 30, false, 1, 30],
    ["5 ft left cannot pay a difficult step", 25, 30, true, 1, 25],
    ["10 ft left pays one difficult step", 20, 30, true, 1, 30],
    ["a step back returns 5 ft", 20, 30, false, -1, 15],
    ["a step back in difficult terrain returns 5 ft too", 20, 30, true, -1, 15],
    ["a Dash's doubled budget", 30, 60, false, 1, 35],
  ];
  it.each(cases)(
    "%s",
    (_name, usedFt, budgetFt, difficultTerrain, direction, expected) => {
      const next = stepMovement({ usedFt, budgetFt, difficultTerrain }, direction);
      expect(next).toBe(expected);
      expect(next).toBe(
        classic(usedFt, usedFt + 5 * direction, budgetFt, difficultTerrain)
      );
    }
  );

  it("never goes past the budget or under 0", () => {
    expect(stepMovement({ usedFt: 30, budgetFt: 30, difficultTerrain: false }, 1)).toBe(
      30
    );
    expect(stepMovement({ usedFt: 0, budgetFt: 30, difficultTerrain: false }, -1)).toBe(
      0
    );
  });
});

describe("canStepForward", () => {
  it("is false when what is left cannot pay the step", () => {
    expect(canStepForward({ usedFt: 30, budgetFt: 30, difficultTerrain: false })).toBe(
      false
    );
    expect(canStepForward({ usedFt: 25, budgetFt: 30, difficultTerrain: true })).toBe(
      false
    );
    expect(canStepForward({ usedFt: 25, budgetFt: 30, difficultTerrain: false })).toBe(
      true
    );
  });
});
