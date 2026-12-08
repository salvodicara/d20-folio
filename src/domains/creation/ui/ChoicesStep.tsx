/**
 * Creation step 5, «Scelte»: everything the class, background and species let the
 * player pick, the ready-made picks already made (so «Avanti» works in one tap):
 * the class's features (Divine Order, Fighting Style, Weapon Mastery…), the
 * skills, the spells, the languages. Each question is the level-up's own (its
 * explanation, the «Scelte: 1 di 2» counter, the tiles or chips with the inspect
 * card), so creating a character and levelling it up look the same.
 *
 * Pattern source: D&D Beyond's builder, which asks each class choice under its
 * feature's text with a counter, and BG3's character creation, whose spell and
 * skill pickers show what each option does.
 */
import { createElement } from "react";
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
      <p className="f-help">{t("create.screen.choices.intro")}</p>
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

/** One question, drawn as the level-up draws its own. */
function Question({
  section,
  locale,
  onToggle,
}: {
  section: ChoicesSection;
  locale: Locale;
  onToggle: (id: string) => void;
}) {
  return (
    <section className="f-lvl-sec">
      <h4>
        {createElement(section.look === "spells" ? FolioBookIcon : FolioFeatIcon, {
          "aria-hidden": true,
        })}
        {section.title}
      </h4>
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
    </section>
  );
}
