/**
 * Spending movement by hand on the Play screen (#1612), as the classic sheet's
 * movement slider does: one 5-ft step at a time, forward or back. In Difficult
 * Terrain each step forward costs double (`spendMovement`, the slider's own rule); a
 * step back returns 5 ft, as the slider returns what was marked. The turn's movement
 * never goes past its budget or under 0.
 *
 * Pure numbers — the caller reads and writes the combat store.
 */
import {
  DIFFICULT_TERRAIN_COST_PER_FOOT,
  spendMovement,
} from "@/lib/play/difficult-terrain";

/** Movement goes in 5-ft steps (one square). */
export const MOVE_STEP_FT = 5;

export interface MovementState {
  usedFt: number;
  /** The turn's movement: Speed, once more per Dash, plus what a use added. */
  budgetFt: number;
  difficultTerrain: boolean;
}

/** The movement used after one step forward (`+1`) or back (`-1`). */
export function stepMovement(state: MovementState, direction: 1 | -1): number {
  if (direction < 0) return Math.max(0, state.usedFt - MOVE_STEP_FT);
  const next = Math.min(state.budgetFt, state.usedFt + MOVE_STEP_FT);
  return spendMovement(
    state.usedFt,
    next,
    state.difficultTerrain ? DIFFICULT_TERRAIN_COST_PER_FOOT : 1,
    state.budgetFt
  );
}

/** Whether a step forward moves at all (enough movement left for its cost). */
export function canStepForward(state: MovementState): boolean {
  return stepMovement(state, 1) > state.usedFt;
}
