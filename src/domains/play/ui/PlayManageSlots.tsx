/**
 * «Gestisci slot»: each spell slot level's maximum, set by hand when the DM allows a
 * different number. Pattern source: D&D Beyond's spell-slot «Manage» (a number per
 * slot level, with a reset) and the classic sheet's slot-total cell. A level set by
 * hand reads «Valore fisso · Calcolato: 4» with «Usa il calcolo»; «Salva» writes every
 * change as one undoable edit through the classic sheet's write (`setSlotMaxes`).
 * A count runs 1–9, as the classic cell's: a 0 would hide the row it resets from.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { slotMaxRows, type SlotMaxRow } from "@/domains/play/play-left-view";
import {
  setSlotMaxes,
  type SlotMaxChange,
} from "@/features/character/slot-max-overrides";
import type { CharacterDoc } from "@/types/character";
import { Button, Dialog, Stepper } from "@/ui";

const rowKey = (r: { level: number; pact: boolean }) =>
  `${r.pact ? "pact-" : ""}${String(r.level)}`;

export function PlayManageSlots({
  doc,
  onClose,
}: {
  doc: CharacterDoc;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const rows = slotMaxRows(doc);
  // what each level will be: a number set by hand, or null for the computed count
  const [draft, setDraft] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(rows.map((r) => [rowKey(r), r.overridden ? r.total : null]))
  );
  const shown = (r: SlotMaxRow) => draft[rowKey(r)] ?? r.computed ?? r.total;
  const changes: SlotMaxChange[] = rows.flatMap((r) => {
    const next = draft[rowKey(r)] ?? null;
    const before = r.overridden ? r.total : null;
    // homebrew slots (nothing computed) always carry their number
    if (r.computed === null)
      return next !== null && next !== r.total
        ? [{ level: r.level, pactMagic: r.pact, total: next }]
        : [];
    return next !== before ? [{ level: r.level, pactMagic: r.pact, total: next }] : [];
  });
  return (
    <Dialog
      open
      onClose={onClose}
      color="res"
      title={t("play.res.manageSlots")}
      closeLabel={t("common.close")}
      actions={
        <Button
          kind="primary"
          disabled={changes.length === 0}
          onClick={() => {
            setSlotMaxes(changes, t("play.res.slotsSaved"));
            onClose();
          }}
        >
          {t("common.save")}
        </Button>
      }
    >
      <p className="f-help f-ask">{t("play.res.manageSlotsHelp")}</p>
      <div className="f-stack f-ask">
        {rows.map((r) => {
          const own = draft[rowKey(r)] ?? null;
          const byHand = own !== null && r.computed !== null;
          return (
            <div key={rowKey(r)} className="f-slot-max">
              <span className="f-res-t">
                {t(r.pact ? "play.pactSlot" : "play.slot", { level: r.level })}
              </span>
              <Stepper
                value={shown(r)}
                min={1}
                max={9}
                label={t("spells.editSlotTotal", { level: r.level })}
                less={t("common.decrease")}
                more={t("common.increase")}
                // the computed count itself is no hand-set value
                onChange={(n) =>
                  setDraft((d) => ({ ...d, [rowKey(r)]: n === r.computed ? null : n }))
                }
              />
              {byHand && (
                <p className="f-help">
                  <span className="f-num-tag">{t("play.number.override")}</span>
                  {` · ${t("play.res.computedSlots", { value: r.computed ?? 0 })} `}
                  <Button
                    kind="ghost"
                    onClick={() => setDraft((d) => ({ ...d, [rowKey(r)]: null }))}
                  >
                    {t("play.number.useComputed")}
                  </Button>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
