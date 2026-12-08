/**
 * «Gestisci competenze»: the four lists of the Proficiencies panel, each with what
 * the character has and a way to add one (D&D Beyond's «Proficiencies & Training»
 * customize). Armour shows its four kinds as choices. Weapons, tools and languages
 * show what the character has; a search finds one to add, and a tool or a language
 * the catalogue lacks is added by its own name. One a grant gives is locked.
 */
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  profEditView,
  setProf,
  type ProfItem,
  type ProfList,
} from "@/domains/play/play-proficiency-edit";
import type { Locale } from "@/lib/locale";
import type { CharacterDoc } from "@/types/character";
import { Button, Chip, Dialog, Field, Icon } from "@/ui";

const LISTS: { list: ProfList; label: string }[] = [
  { list: "armor", label: "abilities.armorProfs" },
  { list: "weapons", label: "abilities.weaponProfs" },
  { list: "tools", label: "abilities.toolProfs" },
  { list: "languages", label: "abilities.languages" },
];

/** The most matches a search shows: the search narrows the rest. */
const SHOWN = 8;

export function PlayManageProficiencies({
  doc,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const view = profEditView(doc, locale);
  const anyLocked = Object.values(view).some((items) => items.some((i) => i.locked));
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={t("play.prof.manage")}
      closeLabel={t("common.close")}
      actions={
        <Button kind="primary" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      <div className="f-stack">
        {anyLocked && <p className="f-help">{t("play.prof.lockedHint")}</p>}
        {LISTS.map(({ list, label }) => (
          <ProfSection key={list} list={list} title={t(label)} items={view[list]} />
        ))}
      </div>
    </Dialog>
  );
}

function ProfSection({
  list,
  title,
  items,
}: {
  list: ProfList;
  title: string;
  items: ProfItem[];
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const ref = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  // the chip just tapped goes away: focus stays in the list. A found one added goes
  // back to the search (the keyboard is already open); a removal goes to the
  // heading, as in «Gestisci difese», so a phone's keyboard does not pop up.
  const toggle = (item: ProfItem, on: boolean) => {
    setProf(list, item, on, t("play.prof.toast", { name: item.label }));
    if (list !== "armor")
      requestAnimationFrame(() => {
        ref.current?.querySelector<HTMLElement>(on ? "input" : "h3")?.focus();
      });
  };
  // armour: a switch (on or off); the long lists: what is had carries a «×» and
  // goes on a tap, what a search finds carries a «+»; what a grant gives is a fact
  const chip = (item: ProfItem) => {
    const key = item.id ?? `custom:${item.label}`;
    if (item.locked) return <Chip key={key}>{item.label}</Chip>;
    if (list === "armor")
      return (
        <Chip key={key} pressed={item.on} onClick={() => toggle(item, !item.on)}>
          {item.label}
        </Chip>
      );
    return (
      <Chip
        key={key}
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
  // armour is four kinds: each a choice; the long lists show what is had, then a search
  if (list === "armor")
    return (
      <section className="f-prof-set" aria-labelledby={headingId}>
        <h3 id={headingId} className="f-lbl">
          {title}
        </h3>
        <div className="f-chips">{items.map(chip)}</div>
      </section>
    );
  // what a grant gives first (a fact), then the ones that can be taken away
  const had = [
    ...items.filter((i) => i.on && i.locked),
    ...items.filter((i) => i.on && !i.locked),
  ];
  const q = query.trim().toLocaleLowerCase();
  const found = q
    ? items
        .filter((i) => !i.on && i.label.toLocaleLowerCase().includes(q))
        .slice(0, SHOWN)
    : [];
  // a homebrew one by its name, only when the catalogue has nothing like it
  const custom =
    q &&
    found.length === 0 &&
    (list === "tools" || list === "languages") &&
    !items.some((i) => i.label.toLocaleLowerCase() === q)
      ? query.trim()
      : null;
  return (
    <section ref={ref} className="f-prof-set" aria-labelledby={headingId}>
      <h3 id={headingId} className="f-lbl" tabIndex={-1}>
        {title}
      </h3>
      {had.length > 0 && <div className="f-chips">{had.map(chip)}</div>}
      <Field
        label={t(`play.prof.add.${list}`)}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {/* always there, so a screen reader hears each new count, not every chip */}
      <span className="f-sr" aria-live="polite">
        {q ? t("play.prof.found", { count: found.length }) : ""}
      </span>
      {(found.length > 0 || custom) && (
        <div className="f-chips">
          {found.map((item) => chip(item))}
          {custom && (
            <Chip
              onClick={() => {
                toggle({ id: null, label: custom, on: false, locked: false }, true);
                setQuery("");
              }}
            >
              <Icon name="u-add" size={16} />
              {t("play.prof.addCustom", { name: custom })}
            </Chip>
          )}
        </div>
      )}
    </section>
  );
}
