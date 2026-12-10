/**
 * A pool whose uses hold numbers rolled at the table (a homebrew feature that
 * rolls its dice after a Long Rest and spends them later, as Portent does). One
 * field per use left, then «Use» spends that exact roll. Pattern source: our
 * classic resource rail's recorded rolls, and D&D Beyond's limited-use rows.
 *
 * A typed roll is written when the field is left or Enter is pressed (one undo
 * toast, not one per keystroke); spending a roll has its own undo.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import { Button, Dialog, Field } from "@/ui";

export function PlayTrackerRolls({
  trackerId,
  name,
  left,
  min,
  max,
  rolls,
  onClose,
}: {
  trackerId: string;
  name: string;
  left: number;
  min: number;
  max: number;
  rolls: readonly (number | null)[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  // what the player is typing, per slot, until the field is left
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const store = () => useCharacterStore.getState();

  const record = (index: number) => {
    const text = drafts[index];
    if (text === undefined) return;
    setDrafts((d) =>
      Object.fromEntries(Object.entries(d).filter(([k]) => k !== String(index)))
    );
    const prior = rolls[index] ?? null;
    const value = text.trim() === "" ? null : Number(text);
    if (value !== null && !Number.isFinite(value)) return;
    if (value === prior) return;
    registerUndoableToast(
      {
        message: t("play.res.rollRecorded", {
          name,
          slot: index + 1,
          value: value ?? "—",
        }),
      },
      () => {
        store().setTrackerRoll(trackerId, index, value);
        return () => store().setTrackerRoll(trackerId, index, prior);
      },
      { turnScoped: false }
    );
  };

  const spend = (index: number, roll: number) =>
    registerUndoableToast(
      { message: t("combat.spendRecordedRoll", { name, roll }) },
      () => store().spendTrackerRoll(trackerId, index),
      { turnScoped: false }
    );

  return (
    <Dialog
      open
      onClose={onClose}
      color="res"
      title={name}
      closeLabel={t("common.close")}
    >
      <p className="f-help">{t("play.res.rollsHelp")}</p>
      <ul className="f-ab-parts" aria-label={t("combat.recordedRolls", { name })}>
        {Array.from({ length: left }, (_, index) => {
          const roll = rolls[index] ?? null;
          return (
            <li key={index}>
              <Field
                label={t("combat.recordedRollSlot", { name, slot: index + 1 })}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                placeholder="—"
                value={drafts[index] ?? (roll === null ? "" : String(roll))}
                onChange={(e) => {
                  const text = e.target.value;
                  setDrafts((d) => ({ ...d, [index]: text }));
                }}
                onBlur={() => record(index)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") record(index);
                }}
              />
              <Button
                disabled={roll === null || drafts[index] !== undefined}
                aria-label={t("combat.spendRecordedRoll", { name, roll: roll ?? "" })}
                onClick={() => roll !== null && spend(index, roll)}
              >
                {t("common.use")}
              </Button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
