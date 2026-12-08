/**
 * «Gestisci difese»: the four defense kinds of the Defenses panel, each with what the
 * character has permanently and a search to add one (D&D Beyond's «Defenses»
 * customize). The same window as «Gestisci competenze»: one a grant gives is locked
 * and names its source; one added by hand carries a «×». A temporary defense (a
 * potion, a spell) stays on the panel's own «Aggiungi».
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  defenseEditView,
  setDefense,
  type DefenseItem,
} from "@/domains/play/play-defense-edit";
import type { Locale } from "@/lib/locale";
import type { CharacterDoc, SessionDefenseKind } from "@/types/character";
import { Button, Chip, Dialog, Field, Icon } from "@/ui";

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
  return (
    <Dialog
      open
      onClose={onClose}
      color="ini"
      title={t("play.defense.manage")}
      closeLabel={t("common.close")}
      actions={
        <Button kind="primary" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      <div className="f-stack">
        <p className="f-help">{t("play.defense.manageHelp")}</p>
        {KINDS.map(({ kind, label }) => (
          <DefenseSection key={kind} kind={kind} title={t(label)} items={view[kind]} />
        ))}
      </div>
    </Dialog>
  );
}

function DefenseSection({
  kind,
  title,
  items,
}: {
  kind: SessionDefenseKind;
  title: string;
  items: DefenseItem[];
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const toggle = (item: DefenseItem, on: boolean) =>
    setDefense(kind, item.id, on, t("play.defense.toast", { name: item.label }));
  // what a grant gives is a fact naming its source; one added by hand carries a «×»;
  // what a search finds carries a «+»
  const chip = (item: DefenseItem) => {
    if (item.locked)
      return (
        <Chip key={item.id}>
          {item.source
            ? `${item.label} · ${t("play.defense.from", { source: item.source })}`
            : item.label}
        </Chip>
      );
    return (
      <Chip
        key={item.id}
        ariaLabel={`${t(item.on ? "common.remove" : "common.add")}: ${item.label}`}
        onClick={() => {
          toggle(item, !item.on);
          // a found one joins the list above: the search is done
          if (!item.on) setQuery("");
        }}
      >
        {!item.on && <Icon name="u-add" size={16} />}
        {item.label}
        {item.on && <Icon name="u-close" size={16} />}
      </Chip>
    );
  };
  const had = items.filter((i) => i.on);
  const q = query.trim().toLocaleLowerCase();
  const found = q
    ? items.filter((i) => !i.on && i.label.toLocaleLowerCase().includes(q))
    : [];
  return (
    <section className="f-ask" aria-label={title}>
      <h3 className="f-lbl">{title}</h3>
      {had.length > 0 && <div className="f-chips">{had.map(chip)}</div>}
      <Field
        label={t("common.add")}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {found.length > 0 && <div className="f-chips">{found.map(chip)}</div>}
    </section>
  );
}
