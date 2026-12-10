/**
 * The new sheet's turn and fight as the action rows read them: this turn's budget and
 * spends from the combat store, and the fight around the sheet (the round, the
 * next-attack Advantage, who is in sight for a Frightened source).
 */
import { useMemo } from "react";

import type { PlayContext } from "@/domains/play/play-actions-view";
import { useTurnState } from "@/features/character/center/turn-state";
import { useConditionEncounter } from "@/features/character/condition-encounter";
import { resolveReplaceAttackWithCast } from "@/lib/smart-tracker";
import type { ActionTurnState } from "@/lib/views/action-cta-view";
import { maxReplaceAttackSpellLevel } from "@/lib/views/combat-action-view";
import { useCombatStore } from "@/stores/combatStore";
import type { CharacterDoc } from "@/types/character";

/** This turn as the combat store holds it, in the shape the button view reads. */
export function usePlayTurn(doc: CharacterDoc): ActionTurnState {
  const selected = useCombatStore((s) => s.selected);
  const budget = useCombatStore((s) => s.budget);
  const attackBudget = useCombatStore((s) => s.attackBudget);
  const attacksUsed = useCombatStore((s) => s.attacksUsed);
  const attackSwings = useCombatStore((s) => s.attackSwings);
  const reactionUsed = useCombatStore((s) => s.reactionUsed);
  const reactionUsedId = useCombatStore((s) => s.reactionUsedId);
  const movementUsedFt = useCombatStore((s) => s.movementUsedFt);
  const warMagicMax = useMemo(
    () => maxReplaceAttackSpellLevel(resolveReplaceAttackWithCast(doc)),
    [doc]
  );
  return useMemo(
    () => ({
      selected,
      budget,
      attackBudget,
      attacksUsed,
      attackSwingIds: attackSwings.map((s) => s.actionId),
      reactionUsed,
      reactionUsedId,
      movementUsedFt,
      warMagicMax,
    }),
    [
      selected,
      budget,
      attackBudget,
      attacksUsed,
      attackSwings,
      reactionUsed,
      reactionUsedId,
      movementUsedFt,
      warMagicMax,
    ]
  );
}

/** The fight around the sheet, as the action rows' roll states read it: the round,
 *  the next-attack Advantage, and who is in sight (a Frightened source). */
export function usePlayContext(doc: CharacterDoc): PlayContext {
  const { round } = useTurnState();
  const nextAttackAdvantage = useCombatStore((s) => s.nextAttackAdvantage);
  const encounter = useConditionEncounter(doc.id);
  return useMemo(
    () => ({ round, nextAttackAdvantage, ...(encounter ? { encounter } : {}) }),
    [round, nextAttackAdvantage, encounter]
  );
}
