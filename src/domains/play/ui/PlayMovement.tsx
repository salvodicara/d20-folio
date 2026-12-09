/**
 * The turn strip's movement, spent by hand (#1612). Pattern source: Foundry's and
 * Roll20's movement counters and Baldur's Gate 3's movement bar (what is left, spent a
 * square at a time), and our classic sheet's movement slider with its Difficult
 * Terrain ×2. The slot shows the feet left; a tap opens «Movimento»: what is left of
 * the turn's movement, a 5-ft step forward and back, and Difficult Terrain (each step
 * costs double, until the turn ends). It writes the combat store the classic tracker
 * writes, so both sheets share one turn.
 */
import { useTranslation } from "react-i18next";

import { canStepForward, MOVE_STEP_FT, stepMovement } from "@/domains/play/play-movement";
import { isCharacterAlive } from "@/lib/character-status";
import type { Locale } from "@/lib/locale";
import { localeDistance } from "@/lib/utils";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { Button, Chip, Dialog } from "@/ui";

/** The strip's movement slot: the feet left, a tap opens {@link PlayMovementDialog}. */
export function PlayMovementSlot({
  budgetFt,
  locale,
  onOpen,
}: {
  budgetFt: number;
  locale: Locale;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const usedFt = useCombatStore((s) => s.movementUsedFt);
  const leftFt = Math.max(0, budgetFt - usedFt);
  return (
    <button
      type="button"
      className="f-turn-move"
      aria-haspopup="dialog"
      aria-label={`${t("combat.movement")}: ${t("combat.movementRemaining", {
        remaining: localeDistance(leftFt, locale),
        total: localeDistance(budgetFt, locale),
      })}`}
      onClick={onOpen}
    >
      <i aria-hidden="true" />
      {localeDistance(leftFt, locale)}
    </button>
  );
}

/** «Movimento»: what is left, a 5-ft step forward and back, and Difficult Terrain. */
export function PlayMovementDialog({
  budgetFt,
  speedZero,
  locale,
  onClose,
}: {
  /** The turn's movement: Speed, once more per Dash, plus what a use added. */
  budgetFt: number;
  /** A condition holds the character in place. */
  speedZero: boolean;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const usedFt = useCombatStore((s) => s.movementUsedFt);
  const difficultTerrain = useCombatStore((s) => s.difficultTerrain);
  const locked = useCombatStore((s) => s.movementLocked);
  const held = speedZero || locked;
  const leftFt = Math.max(0, budgetFt - usedFt);
  const state = { usedFt, budgetFt, difficultTerrain };
  const step = localeDistance(MOVE_STEP_FT, locale);
  // the classic slider's guard: only a living character moves
  const move = (direction: 1 | -1) => {
    const live = useCharacterStore.getState().character;
    if (!live || !isCharacterAlive(live.status, live.session)) return;
    const combat = useCombatStore.getState();
    combat.setMovementUsed(
      stepMovement(
        {
          usedFt: combat.movementUsedFt,
          budgetFt,
          difficultTerrain: combat.difficultTerrain,
        },
        direction
      )
    );
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={t("combat.movement")}
      closeLabel={t("common.close")}
      actions={
        <Button kind="primary" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      <div className="f-move-left" role="status">
        {held
          ? t("combat.speedZeroShort")
          : t("combat.movementRemaining", {
              remaining: localeDistance(leftFt, locale),
              total: localeDistance(budgetFt, locale),
            })}
      </div>
      <div className="f-acts">
        <Button
          disabled={held || usedFt === 0}
          onClick={() => move(-1)}
          aria-label={t("play.move.back", { step })}
        >
          − {step}
        </Button>
        <Button
          kind="primary"
          disabled={held || !canStepForward(state)}
          onClick={() => move(1)}
          aria-label={t("play.move.spend", { step })}
        >
          + {step}
        </Button>
      </div>
      <Chip
        pressed={difficultTerrain}
        onClick={() => useCombatStore.getState().setDifficultTerrain(!difficultTerrain)}
      >
        {t("combat.difficultTerrain")}
      </Chip>
      <p className="f-quiet">{t("combat.difficultTerrainHint")}</p>
    </Dialog>
  );
}
