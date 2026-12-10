/**
 * One action the player committed this turn, and the economy slot it occupies. It lives
 * in `src/types` so the pure play logic (`src/lib/play`) can read a turn without
 * importing the combat store: a character's derivations stay free of runtime state.
 */
import type { TrackerUnit, TurnTriggerEvent } from "@/data/types";
import type { EconomyActionCategory } from "@/lib/combat-economy";
import type { LocText } from "@/lib/loc-text";

export type EconomySlot = "action" | "bonus" | "free";

/** A selected combat action (spell, attack, feature use, etc.) */
export interface SelectedAction {
  id: string;
  /** Current-locale display name. */
  name: string;
  /** Stable persisted name; re-localized when a turn is hydrated on another surface. */
  nameLoc?: LocText;
  /** Which economy slot this occupies */
  slot: EconomySlot;
  /**
   * The "Attack" GROUP entry marker (attack-pips model). An Attack action holds
   * `attackBudget` weapon/cantrip swings; ONE group entry occupies the Action slot
   * per Attack action taken (a 2nd opens only under Action Surge). The individual
   * swings are NOT listed — they are counted in `attacksUsed`. Flagged so undo can
   * release the exact group entry when a swing crosses back over a budget multiple.
   */
  isAttackGroup?: boolean;
  /** Rules category used to allocate restricted extra actions (for example Haste).
   * Persisted with the turn so route changes cannot reopen an illegal action. */
  economyCategory?: EconomyActionCategory;
  /** Deterministic turn events this committed action produced. Active-state
   * duration rules consume these persisted facts after route changes. */
  triggerEvents?: ReadonlyArray<TurnTriggerEvent>;
  /** Exact reviewed occurrence owned by this economy occupant. */
  outcomeOccurrenceId?: string;
  /** What resource this action consumed when used (deducted immediately). */
  cost?: {
    type: "spell-slot" | "tracker" | "equipment" | "none";
    /** Spell slot level, tracker ID, or equipment key */
    key?: string | number;
    /**
     * How many tracker uses to consume (for multi-point abilities).
     * Defaults to 1 if omitted.
     */
    trackerAmount?: number;
    /** Whether the tracker is a pool resource (needs spend-amount prompt) */
    isPool?: boolean;
    /** Stable pool unit token (localized at the render boundary). */
    poolUnit?: TrackerUnit;
  };
}
