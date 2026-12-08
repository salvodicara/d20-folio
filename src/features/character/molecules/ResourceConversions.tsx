/**
 * ResourceConversions — the PRIM-resource-conversion action affordance (closes
 * `needs-UI:resource-conversion-action`). One compact control per
 * `resource-conversion` grant the character has (Sorcerer Font of Magic
 * Creating + Converting Spell Slots, Druid Archdruid Nature Magician), living
 * in the rail's Resources section right under the pool it converts.
 *
 * Interaction = the combat commit model: the button opens an inline picker
 * (the SAME `.co-add` + `.co-picker` recipes the condition strip uses) listing
 * ONLY the conversions that are legal right now (`conversionOptionVMs` — every
 * constraint pre-validated, golden rule 20); clicking an option IMMEDIATELY
 * captures that stable choice, then re-resolves the live grant and every owner
 * through `prepareMechanicsCommand` immediately before one atomic CAS commit.
 * No eligible option → the affordance is disabled with an honest hint.
 *
 * Undo is the receipt's exact causal inverse; redo prepares the same choice
 * again against current facts instead of replaying stale mutation deltas.
 */

import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight } from "lucide-react";
import { useDismissOnOutside } from "@/hooks/useDismissOnOutside";
import { buildConversionCtx, conversionOptionVMs } from "@/lib/mechanics-command";
import type { ResourceConversionEntry } from "@/lib/grants";
import { Icon } from "@/components/ui/icon";
import type { CharacterDoc } from "@/types/character";
import {
  commitConversion,
  conversionLabel,
  conversionOptionLabel,
} from "./resource-conversion-commit";

/** One conversion entry → its button + inline option picker. */
function ConversionControl({
  entry,
  doc,
  unitLabel,
}: {
  entry: ResourceConversionEntry;
  doc: CharacterDoc;
  unitLabel: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useDismissOnOutside(open, wrapRef, () => setOpen(false));

  const options = useMemo(
    () => conversionOptionVMs(entry, buildConversionCtx(doc, entry)),
    [entry, doc]
  );

  const label = conversionLabel(entry, t);

  return (
    <div className="co-add-wrap" style={{ position: "relative" }} ref={wrapRef}>
      <button
        type="button"
        className="co-add"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={options.length === 0}
        title={options.length === 0 ? t("character.convertNone") : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon as={ArrowLeftRight} size="xs" decorative />
        {label}
      </button>
      {open && options.length > 0 && (
        <div className="co-picker" role="listbox" aria-label={label}>
          {options.map((opt) => (
            <button
              key={`${opt.kind}-${opt.producedSlotLevel ?? opt.slotLevelSpent ?? opt.pactRestored}`}
              type="button"
              role="option"
              aria-selected={false}
              className="co-pick-item"
              onClick={() => {
                commitConversion(doc.id, entry, opt, t, unitLabel);
                setOpen(false);
              }}
            >
              {conversionOptionLabel(opt, t, unitLabel)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Every resource-conversion affordance for the character — rendered by the
 * rail's Resources section under the trackers. Empty (renders nothing) for the
 * vast majority of characters with no conversion grant.
 */
export function ResourceConversions({
  entries,
  doc,
  unitFor,
}: {
  entries: ReadonlyArray<ResourceConversionEntry>;
  doc: CharacterDoc;
  /** Localized unit word for a tracker id ("pts", "uses") — from the rail's
   *  already-localized tracker rows so the strings stay single-sourced. */
  unitFor: (trackerId: string | undefined) => string;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      {entries.map((entry) => (
        <ConversionControl
          key={`${entry.sourceId}-${entry.conversionId}`}
          entry={entry}
          doc={doc}
          unitLabel={unitFor(entry.fromTracker ?? entry.toTracker)}
        />
      ))}
    </div>
  );
}
