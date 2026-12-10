/**
 * The line under a check's or save's number in the new sheet's pane (#1630 part 2):
 * «Disadvantage · Poisoned», «Advantage · Danger Sense», or «Fails automatically ·
 * Paralyzed». Nothing when the roll is straight. D&D Beyond marks the same rolls with
 * an Advantage or Disadvantage badge beside the save or skill; the classic sheet's
 * attack cards say it in words, as this does.
 */
import { useTranslation } from "react-i18next";
import { localizeSrd } from "@/i18n/resolver";
import type { Locale } from "@/lib/locale";
import type { D20TestRollState } from "@/lib/views/d20-test-roll-state";
import { rollStateFor, type SheetNumberKey } from "@/domains/play/play-number-view";
import { useConditionEncounter } from "@/features/character/condition-encounter";
import type { CharacterDoc } from "@/types/character";
import { localizeText } from "@/lib/views/srd-i18n";

export function PlayRollState({
  doc,
  numberKey,
  locale,
}: {
  doc: CharacterDoc;
  numberKey: SheetNumberKey;
  locale: Locale;
}) {
  const { t } = useTranslation();
  // The fight around the sheet: a Frightened source out of sight no longer counts.
  const encounter = useConditionEncounter(doc.id);
  const roll = rollStateFor(doc, numberKey, encounter);
  if (!roll) return null;
  const name = (s: D20TestRollState["sources"][number]) =>
    s.condition
      ? localizeSrd("condition", s.sourceId, "name", locale)
      : s.label
        ? localizeText(s.label, locale)
        : "";
  if (roll.autoFail) {
    return (
      <p className="f-num-mod" data-roll="fail">
        {t("play.number.autoFail", {
          cause: localizeSrd("condition", roll.autoFail, "name", locale),
        })}
      </p>
    );
  }
  if (roll.state === "none" && roll.sources.length === 0) return null;
  // A straight roll that two sources cancelled still says why it is straight.
  const word =
    roll.state === "none" ? t("play.number.straightRoll") : t(`common.${roll.state}`);
  const names = [...new Set(roll.sources.map(name).filter(Boolean))].join(", ");
  return (
    <p className="f-num-mod" data-roll={roll.state}>
      {names ? `${word} · ${names}` : word}
    </p>
  );
}
