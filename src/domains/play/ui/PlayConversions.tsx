/**
 * Font of Magic's trades (and any other resource conversion) under the Play screen's
 * pools. Pattern source: the classic rail's `ResourceConversions`: one button per
 * conversion, the trades legal right now listed in full, one tap commits with an
 * undo toast. No legal trade: the button stays, disabled, and says why.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  commitConversion,
  conversionLabel,
  conversionOptionLabel,
} from "@/features/character/molecules/resource-conversion-commit";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import type { ResourceConversionEntry } from "@/lib/grants";
import type { Locale } from "@/lib/locale";
import { buildConversionCtx, conversionOptionVMs } from "@/lib/mechanics-command";
import { localizeTrackers, localizeTrackerUnit } from "@/lib/views/tracker-view";
import type { CharacterDoc } from "@/types/character";
import { Button, Dialog } from "@/ui";

function Conversion({
  entry,
  doc,
  unit,
}: {
  entry: ResourceConversionEntry;
  doc: CharacterDoc;
  unit: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const options = useMemo(
    () => conversionOptionVMs(entry, buildConversionCtx(doc, entry)),
    [entry, doc]
  );
  const label = conversionLabel(entry, t);
  const none = options.length === 0;
  return (
    <>
      <Button
        kind="quiet"
        disabled={none}
        title={none ? t("character.convertNone") : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <Dialog
        open={open && !none}
        onClose={() => setOpen(false)}
        title={label}
        color="res"
        closeLabel={t("common.close")}
      >
        <div className="f-choices">
          {options.map((opt) => (
            <Button
              key={`${opt.kind}-${String(opt.producedSlotLevel ?? opt.slotLevelSpent ?? opt.pactRestored)}`}
              kind="quiet"
              onClick={() => {
                setOpen(false);
                commitConversion(doc.id, entry, opt, t, unit);
              }}
            >
              {conversionOptionLabel(opt, t, unit)}
            </Button>
          ))}
        </div>
      </Dialog>
    </>
  );
}

export function PlayConversions({ doc, locale }: { doc: CharacterDoc; locale: Locale }) {
  const { t } = useTranslation();
  const entries = aggregateCharacterGrants(
    doc.character,
    doc.session
  ).resourceConversions;
  if (entries.length === 0) return null;
  const trackers = localizeTrackers(doc, locale);
  const unitFor = (id: string | undefined) => {
    const u = trackers.find((tr) => tr.id === id)?.unit;
    return u ? localizeTrackerUnit(u, t) : t("character.usesWord");
  };
  return entries.map((entry) => (
    <Conversion
      key={`${entry.sourceId}-${entry.conversionId}`}
      entry={entry}
      doc={doc}
      unit={unitFor(entry.fromTracker ?? entry.toTracker)}
    />
  ));
}
