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
import type { TFunction } from "i18next";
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
        {Array.from({ length: left }, (_, index) => (
          <RollSlot
            key={index}
            {...{ trackerId, name, index, min, max }}
            roll={rolls[index] ?? null}
          />
        ))}
      </ul>
    </Dialog>
  );
}

interface Roller {
  trackerId: string;
  name: string;
  index: number;
  t: TFunction;
}

const store = () => useCharacterStore.getState();

/** Write a typed roll into its use, with one undo toast. */
function recordRoll(r: Roller, value: number | null, prior: number | null): void {
  registerUndoableToast(
    {
      message: r.t("play.res.rollRecorded", {
        name: r.name,
        slot: r.index + 1,
        value: value ?? "—",
      }),
    },
    () => {
      store().setTrackerRoll(r.trackerId, r.index, value);
      return () => store().setTrackerRoll(r.trackerId, r.index, prior);
    },
    { turnScoped: false }
  );
}

/** Spend that exact roll, with its undo. */
function spendRoll(r: Roller, value: number): void {
  registerUndoableToast(
    { message: r.t("combat.spendRecordedRoll", { name: r.name, roll: value }) },
    () => store().spendTrackerRoll(r.trackerId, r.index),
    { turnScoped: false }
  );
}

/** One use's field and its «Use». What the player types stays a draft until the
 *  field is left or Enter is pressed. */
function RollSlot({
  trackerId,
  name,
  index,
  roll,
  min,
  max,
}: {
  trackerId: string;
  name: string;
  index: number;
  roll: number | null;
  min: number;
  max: number;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const roller = { trackerId, name, index, t };
  const record = () => {
    if (draft === undefined) return;
    setDraft(undefined);
    const value = draft.trim() === "" ? null : Number(draft);
    if (value !== null && !Number.isFinite(value)) return;
    if (value !== roll) recordRoll(roller, value, roll);
  };
  return (
    <li>
      <Field
        label={t("combat.recordedRollSlot", { name, slot: index + 1 })}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        placeholder="—"
        value={draft ?? (roll === null ? "" : String(roll))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={record}
        onKeyDown={(e) => {
          if (e.key === "Enter") record();
        }}
      />
      <Button
        disabled={roll === null || draft !== undefined}
        aria-label={t("combat.spendRecordedRoll", { name, roll: roll ?? "" })}
        onClick={() => roll !== null && spendRoll(roller, roll)}
      >
        {t("common.use")}
      </Button>
    </li>
  );
}
