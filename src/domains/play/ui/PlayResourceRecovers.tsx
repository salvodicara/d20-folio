/**
 * The classic rail's other ways back for a spent-out use, under its row on the new
 * sheet's left column: another pool pays (Sorcery Incarnate), or a spell slot of a
 * minimum level does. Each writes through the store with its undo toast.
 */
import type { ReactElement } from "react";
import type { useTranslation } from "react-i18next";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast, type UndoApplier } from "@/stores/undoStore";
import { Button } from "@/ui";
import type { PlayResource } from "../play-left-view";

export function resourceRecovers(
  r: PlayResource,
  name: string,
  t: ReturnType<typeof useTranslation>["t"]
): ReactElement[] {
  const store = () => useCharacterStore.getState();
  const recover = (message: string, apply: () => UndoApplier | null) =>
    registerUndoableToast({ message }, apply, { turnScoped: false });
  const out: ReactElement[] = [];
  const alt = r.altRecover;
  if (alt) {
    out.push(
      <Button
        key={`${r.id}-alt`}
        kind="quiet"
        onClick={() =>
          recover(t("combat.altRecoverToast", { name }), () =>
            store().recoverTrackerByAltCost(r.id, alt.fromTracker, alt.amount)
          )
        }
      >
        {t("combat.altRecover", { name, count: alt.amount })}
      </Button>
    );
  }
  const level = r.minSlotRecover;
  if (level !== undefined) {
    out.push(
      <Button
        key={`${r.id}-minslot`}
        kind="quiet"
        onClick={() =>
          recover(t("combat.slotToTrackerRecoverToast", { name }), () =>
            store().recoverTrackerByMinSlot(r.id, level)
          )
        }
      >
        {t("combat.slotMinToTrackerRecover", { name, level })}
      </Button>
    );
  }
  return out;
}
