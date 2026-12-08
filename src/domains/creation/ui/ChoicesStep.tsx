/**
 * Creation step 5, «Scelte»: everything the class, background and species let the
 * player pick, the ready-made picks already made (so «Avanti» works in one tap):
 * the class's features (Divine Order, Fighting Style, Weapon Mastery…), the
 * skills, the spells, the languages. Each question is the level-up's own (its
 * explanation, the «Scelte: 1 di 2» counter, the tiles or chips with the inspect
 * card), so creating a character and levelling it up look the same.
 *
 * A question already answered shows as one line (its picks and «Modifica»); one
 * still owed opens on its picker.
 *
 * Pattern source: D&D Beyond's builder, whose class choices sit closed with the
 * choice made and open on a tap, each under its feature's text with a counter;
 * BG3's character creation for the spell and skill pickers that show what each
 * option does.
 */
import { createElement, useState } from "react";
import { useTranslation } from "react-i18next";

import { FolioBookIcon, FolioFeatIcon } from "@/components/shared/folio-icons";
import {
  choicesSectionAction,
  choicesSections,
  GROUP_ORDER,
  GROUP_TITLE,
  type ChoicesSection,
} from "@/domains/creation/choices-view";
import { PickGrid } from "@/domains/spells/ui/PickGrid";
import type {
  CreationDraft,
  CreationDraftAction,
  CreationFacts,
} from "@/lib/creation/draft";
import type { Locale } from "@/lib/locale";
import { Button } from "@/ui";

export function ChoicesStep({
  draft,
  facts,
  locale,
  dispatch,
}: {
  draft: CreationDraft;
  facts: CreationFacts;
  locale: Locale;
  dispatch: (action: CreationDraftAction) => void;
}) {
  const { t } = useTranslation();
  const sections = choicesSections(draft, facts, locale);
  return (
    <div className="f-ask">
      <p className="f-help f-create-lead">{t("create.screen.choices.intro")}</p>
      {GROUP_ORDER.map((group) => {
        const mine = sections.filter((s) => s.group === group);
        if (mine.length === 0) return null;
        const title = t(GROUP_TITLE[group]);
        return (
          <section key={group} className="f-ask" aria-label={title}>
            <h3 className="f-lbl">{title}</h3>
            {mine.map((s) => (
              <Question
                key={s.key}
                section={s}
                locale={locale}
                onToggle={(id) => dispatch(choicesSectionAction(draft, s, id))}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}

/** One question, drawn as the level-up draws its own; closed once answered. */
function Question({
  section,
  locale,
  onToggle,
}: {
  section: ChoicesSection;
  locale: Locale;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  const done = section.picked.length >= section.count;
  // A question owed when the step opens stays open once answered (its options
  // don't vanish under the tap); one still owed is always open.
  const [opened, setOpened] = useState(!done);
  const open = opened || !done;
  const and = new Intl.ListFormat(locale, { type: "conjunction" });
  const names = section.picked.map(
    (id) => section.options.find((o) => o.id === id)?.label ?? id
  );
  return (
    <section className="f-lvl-sec" data-owed={!done || undefined}>
      <h4>
        {createElement(section.look === "spells" ? FolioBookIcon : FolioFeatIcon, {
          "aria-hidden": true,
        })}
        {section.title}
        {done && (
          <Button
            kind="ghost"
            aria-expanded={open}
            aria-label={`${t(open ? "common.close" : "common.edit")} ${section.title}`}
            onClick={() => setOpened(!open)}
          >
            {t(open ? "common.close" : "common.edit")}
          </Button>
        )}
      </h4>
      {open ? (
        <>
          {section.help && <p className="f-help">{section.help}</p>}
          <PickGrid
            label={section.title}
            options={section.options}
            picked={section.picked}
            spells={section.look === "spells"}
            chips={section.look === "chips"}
            art={section.art}
            info={section.info}
            count={section.count}
            locale={locale}
            onToggle={onToggle}
          />
        </>
      ) : (
        <>
          <p className="f-create-picked">{and.format(names)}</p>
          <p className="f-help f-slots-cap" data-state="done">
            {t("spells.pick.slots", {
              picked: String(section.picked.length),
              count: String(section.count),
            })}
          </p>
        </>
      )}
    </section>
  );
}
