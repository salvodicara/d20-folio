/**
 * «Gestisci difese»: the four defense kinds of the Defenses panel, each with what the
 * character has permanently (D&D Beyond's «Defenses» customize). The window of
 * «Gestisci competenze»: one a grant gives is locked and names its source; one added
 * by hand carries a «×». The lists are short and closed (13 damage types, 15
 * conditions), so «+ Aggiungi» opens the missing types as «+» chips, one kind at a
 * time: three taps and no keyboard, as the panel's temporary defense. A temporary
 * defense (a potion, a spell) stays on the panel.
 */
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  defenseEditView,
  setDefense,
  type DefenseEditView,
  type DefenseItem,
} from "@/domains/play/play-defense-edit";
import type { Locale } from "@/lib/locale";
import type { CharacterDoc, SessionDefenseKind } from "@/types/character";
import { Button, Chip, Dialog, Icon } from "@/ui";

const KINDS: { kind: SessionDefenseKind; label: string }[] = [
  { kind: "resistance", label: "abilities.resistancesLabel" },
  { kind: "immunity", label: "abilities.immunitiesLabel" },
  { kind: "vulnerability", label: "abilities.vulnerabilitiesLabel" },
  { kind: "conditionImmunity", label: "abilities.conditionImmunitiesLabel" },
];

export function PlayManageDefenses({
  doc,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const view = defenseEditView(doc, locale, t);
  // one kind's missing types open at a time: the window stays short
  const [open, setOpen] = useState<SessionDefenseKind | null>(null);
  const anyLocked = Object.values(view).some((items) => items.some((i) => i.locked));
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={t("play.defense.manage")}
      closeLabel={t("common.close")}
      actions={
        <Button kind="primary" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      {/* one list after another, 24 px apart (`.f-ask + .f-ask`) */}
      {anyLocked && <p className="f-help f-ask">{t("play.defense.lockedHint")}</p>}
      {KINDS.map(({ kind, label }) => (
        <DefenseSection
          key={kind}
          kind={kind}
          title={t(label)}
          view={view}
          open={open === kind}
          onToggle={() => setOpen(open === kind ? null : kind)}
        />
      ))}
    </Dialog>
  );
}

function DefenseSection({
  kind,
  title,
  view,
  open,
  onToggle,
}: {
  kind: SessionDefenseKind;
  title: string;
  view: DefenseEditView;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const ref = useRef<HTMLElement>(null);
  const items = view[kind];
  const kindLabel = t(`play.defense.kind.${kind}`);
  const addLabel = t("play.defense.addKind", { kind: kindLabel });
  // the chip just tapped goes away: focus stays in the list, on its «+ Aggiungi» (or
  // on the heading, once nothing is left to add)
  const refocus = () =>
    requestAnimationFrame(() => {
      (
        ref.current?.querySelector<HTMLElement>("button[aria-expanded]") ??
        ref.current?.querySelector<HTMLElement>("h3")
      )?.focus();
    });
  const toggle = (item: DefenseItem, on: boolean) => {
    setDefense(
      kind,
      item.id,
      on,
      t(on ? "play.defense.toastAdd" : "play.defense.toastRemove", {
        kind: kindLabel,
        name: item.label,
      })
    );
    refocus();
  };
  // the other lists that already hold a type (a resistance and a vulnerability both)
  const heldElsewhere = (id: string) =>
    KINDS.filter(
      (k) => k.kind !== kind && view[k.kind].some((i) => i.id === id && i.on)
    ).map((k) => t(`play.defense.kind.${k.kind}`));
  // what a grant gives first (a fact naming its source), then the ones added by hand
  const had = [
    ...items.filter((i) => i.on && i.locked),
    ...items.filter((i) => i.on && !i.locked),
  ];
  const missing = items.filter((i) => !i.on);
  return (
    <section ref={ref} className="f-ask" aria-labelledby={headingId}>
      {/* the list's own «+ Aggiungi» on its heading row: tags and pills never share
          a row with it, and an empty kind costs one line */}
      <div className="f-ask-row">
        <h3 id={headingId} className="f-lbl" tabIndex={-1}>
          {title}
        </h3>
        {missing.length > 0 && (
          <Chip
            expanded={open}
            ariaLabel={open ? `${t("common.close")}: ${kindLabel}` : addLabel}
            onClick={onToggle}
          >
            <Icon name={open ? "u-close" : "u-add"} size={16} />
            {t(open ? "common.close" : "common.add")}
          </Chip>
        )}
      </div>
      {had.length > 0 && (
        <div className="f-chips">
          {had.map((item) =>
            item.locked ? (
              <Chip key={item.id}>
                {item.source
                  ? `${item.label} · ${t("play.defense.from", { source: item.source })}`
                  : item.label}
              </Chip>
            ) : (
              <Chip
                key={item.id}
                ariaLabel={`${t("common.remove")}: ${item.label}`}
                onClick={() => toggle(item, false)}
              >
                {item.label}
                <Icon name="u-close" size={16} />
              </Chip>
            )
          )}
        </div>
      )}
      {open && missing.length > 0 && (
        <div className="f-ask" role="group" aria-label={addLabel}>
          <p className="f-help">{t("play.defense.pickHint")}</p>
          <div className="f-chips">
            {missing.map((item) => {
              const elsewhere = heldElsewhere(item.id);
              // one another list holds says so, visibly: a phone has no hover
              const name = elsewhere.length
                ? `${item.label} · ${t("play.defense.alsoHeld", { kinds: elsewhere.join(", ") })}`
                : item.label;
              return (
                <Chip
                  key={item.id}
                  ariaLabel={`${t("common.add")}: ${name}`}
                  onClick={() => toggle(item, true)}
                >
                  <Icon name="u-add" size={16} />
                  {name}
                </Chip>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
