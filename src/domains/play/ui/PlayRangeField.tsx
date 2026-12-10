/**
 * A sense's or another speed's hand-set range (#1608). Pattern source: D&D Beyond's
 * Speed and Senses manage panes (an override per kind beside the computed value), and
 * our classic sheet's inline range fields. Typed in the player's units (metres in
 * Italian), stored in feet; «Usa il calcolo» clears it. Both undoable.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  setRangeOverride,
  storedRange,
  type RangeField,
} from "@/features/character/range-overrides";
import { usesMetric, type Locale } from "@/lib/locale";
import { localeDistance, speedFromLocaleValue, speedToLocaleValue } from "@/lib/utils";
import type { CharacterDoc } from "@/types/character";
import { Button, Field } from "@/ui";

/** The typed range in feet, 0 to 600, or null when it is not a number in range. */
function typedFeet(draft: string, locale: Locale): number | null {
  const text = draft.trim();
  if (!/^\d+([.,]\d+)?$/.test(text)) return null;
  const feet = parseInt(speedFromLocaleValue(text, locale), 10);
  return Number.isFinite(feet) && feet >= 0 && feet <= 600 ? feet : null;
}

export function PlayRangeField({
  doc,
  field,
  kind,
  name,
  computedFt,
  locale,
  onDone,
}: {
  doc: CharacterDoc;
  field: RangeField;
  kind: string;
  /** The sense's or the speed's name («Scurovisione»). */
  name: string;
  computedFt: number;
  locale: Locale;
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const stored = storedRange(doc.character, field, kind);
  const [draft, setDraft] = useState(
    stored === null ? "" : speedToLocaleValue(stored, locale)
  );
  const feet = typedFeet(draft, locale);
  const valid = feet !== null;
  const apply = (value: number | null) => {
    const toast = value === null ? "play.number.resetToast" : "play.number.setToast";
    setRangeOverride(field, kind, value, t(toast, { name }));
    onDone?.();
  };
  return (
    <div className="f-num-field">
      <Field
        // named: the Speed pane also holds the walking speed's own «Fixed value»
        label={`${t("play.number.override")} · ${name} (${usesMetric(locale) ? "m" : "ft"})`}
        help={`${t("play.number.computed")}: ${localeDistance(computedFt, locale)}`}
        type="text"
        inputMode={usesMetric(locale) ? "decimal" : "numeric"}
        autoComplete="off"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="f-num-acts">
        <Button
          kind="primary"
          disabled={!valid || feet === stored}
          aria-label={`${t("common.save")}: ${name}`}
          onClick={() => valid && apply(feet)}
        >
          {t("common.save")}
        </Button>
        {stored !== null && (
          <Button kind="ghost" onClick={() => apply(null)}>
            {t("play.number.useComputed")}
          </Button>
        )}
      </div>
    </div>
  );
}
