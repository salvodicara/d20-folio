/**
 * «Sensi» on the new sheet (#1230, gap map item 6). Pattern source: D&D Beyond's
 * Senses box under the skills: the three passive scores (Perception, Insight,
 * Investigation), each a tap away from its number pane (where it comes from,
 * «Personalizza»), then the senses the character has, with their range in the
 * player's units. On a phone it sits in «Risorse e abilità», under the skills.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { PassiveId } from "@/features/character/number-overrides";
import { PASSIVE_LABEL, playNumberView } from "@/domains/play/play-number-view";
import type { Locale } from "@/lib/locale";
import { localeDistance } from "@/lib/utils";
import { deriveCharacter } from "@/lib/views/derive-character";
import type { CharacterDoc } from "@/types/character";
import { computedRanges } from "@/features/character/range-overrides";
import { Dialog, Panel } from "@/ui";

import { PlayNumberPane } from "./PlayNumberPane";
import { PlayRangeField } from "./PlayRangeField";
import { RangeLink } from "./PlayRangeLink";

const PASSIVES: readonly PassiveId[] = ["perception", "insight", "investigation"];

export function PlaySenses({
  doc,
  locale,
  readonly,
}: {
  doc: CharacterDoc;
  locale: Locale;
  readonly: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<PassiveId | null>(null);
  const senses = deriveCharacter(doc).senses;
  const [sense, setSense] = useState<Sense | null>(null);
  return (
    <Panel color="abi" className="f-senses" title={t("character.hud.senses")}>
      {PASSIVES.map((id) => {
        const label = t(PASSIVE_LABEL[id]);
        const total = playNumberView(doc, locale, { kind: "passive", id }).total;
        return (
          <button
            key={id}
            type="button"
            className="f-skill"
            aria-haspopup="dialog"
            aria-label={`${label} ${String(total)}`}
            onClick={() => setOpen(id)}
          >
            <span className="f-skill-t">{label}</span>
            <b>{total}</b>
          </button>
        );
      })}
      <SenseList {...{ senses, locale, readonly }} onPick={setSense} />
      {sense && (
        <SenseRangeDialog {...{ doc, sense, locale }} onClose={() => setSense(null)} />
      )}
      {open && (
        <PlayNumberPane
          key={open}
          numberKey={{ kind: "passive", id: open }}
          doc={doc}
          locale={locale}
          readonly={readonly}
          onClose={() => setOpen(null)}
        />
      )}
    </Panel>
  );
}

type Sense = ReturnType<typeof deriveCharacter>["senses"][number];

/** The senses the character has, each with its range in the player's units; the
 *  owner taps a range to set it by hand. */
function SenseList({
  senses,
  locale,
  readonly,
  onPick,
}: {
  senses: readonly Sense[];
  locale: Locale;
  readonly: boolean;
  onPick: (sense: Sense) => void;
}) {
  const { t } = useTranslation();
  if (senses.length === 0) return null;
  return (
    <dl className="f-prof-l">
      {senses.map((s) => {
        const name = t(`character.sense_${s.kind}`);
        return (
          <div key={s.kind}>
            <dt className="f-lbl">{name}</dt>
            <dd>
              {/* `deriveCharacter` already shows a hand-set range first */}
              <RangeLink
                {...{ name, readonly }}
                shown={localeDistance(s.rangeFt, locale)}
                onClick={() => onPick(s)}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A sense's hand-set range (#1608; D&D Beyond's Senses manage pane). */
function SenseRangeDialog({
  doc,
  sense,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  sense: Sense;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const name = t(`character.sense_${sense.kind}`);
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={name}
      closeLabel={t("common.close")}
    >
      <PlayRangeField
        doc={doc}
        field="senseRangeOverrides"
        kind={sense.kind}
        name={name}
        computedFt={computedRanges(doc).senses[sense.kind] ?? sense.rangeFt}
        locale={locale}
        onDone={onClose}
      />
    </Dialog>
  );
}
