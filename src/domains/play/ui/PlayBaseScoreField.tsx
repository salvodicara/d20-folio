/**
 * An ability's stored base score in the new sheet's ability pane, 1 to 30, which the
 * total follows (D&D Beyond's «Manage ability scores»: base, bonuses and override as
 * separate rows; #1607). Saved through the shared number-overrides write, with its
 * 5-second undo.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { AbilityCode } from "@/data/types";
import { setBaseScore } from "@/features/character/number-overrides";
import type { SheetNumberKey } from "@/domains/play/play-number-view";
import type { CharacterDoc } from "@/types/character";
import { Button, Field } from "@/ui";

/** The base-score row of a pane: an ability's pane only, and only for the owner. */
export function AbilityBaseScore({
  doc,
  numberKey,
  readonly,
  name,
}: {
  doc: CharacterDoc;
  numberKey: SheetNumberKey;
  readonly: boolean;
  name: string;
}) {
  if (readonly || numberKey.kind !== "ability") return null;
  const base = doc.character.abilityScores[numberKey.ability];
  // keyed by the stored score: an undo resets the typed draft to it
  return (
    <BaseScoreField key={base} ability={numberKey.ability} base={base} name={name} />
  );
}

/** An ability's base score, 1 to 30, set with the 5 s undo (#1607). */
function BaseScoreField({
  ability,
  base,
  name,
}: {
  ability: AbilityCode;
  base: number;
  name: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(String(base));
  const typed = /^\d+$/.test(draft.trim()) ? Number(draft.trim()) : null;
  const valid = typed !== null && typed >= 1 && typed <= 30;
  return (
    <div className="f-num-field">
      <Field
        label={t("play.number.baseScore")}
        help={t("play.number.baseScoreHelp")}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="f-num-acts">
        <Button
          kind="primary"
          disabled={!valid || typed === base}
          aria-label={`${t("common.save")}: ${t("play.number.baseScore")}`}
          onClick={() =>
            valid &&
            setBaseScore(
              ability,
              typed,
              t("play.number.baseScoreToast", { name, score: typed })
            )
          }
        >
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}
