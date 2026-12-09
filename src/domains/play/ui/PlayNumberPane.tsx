/**
 * A sheet number's pane (#1230, gap map E2). Pattern source: D&D Beyond's sheet, where
 * a tap on any number (Armor Class, Initiative, Speed, an ability, a save, a skill)
 * opens its pane: the number, where it comes from, and «Customize» with an override.
 *
 * - The number large, tagged «Valore fisso» when a fixed value replaces the computed
 *   one, or «Con correzione» for max HP, stored as a correction (#1315).
 * - The rule the number follows, in one plain sentence from the glossary (DDB's pane
 *   opens with it); rule words inside it open their own explanation.
 * - Where it comes from, a line each (the same lines the classic sheet's tips show).
 *   A fixed value lists the computed lines and «Valore calcolato», what «Usa il
 *   calcolo» brings back; max HP lists its «Correzione manuale», which it stores.
 * - A skill or a save sets its proficiency above «Personalizza», always in view for
 *   the owner (D&D Beyond's top-level toggle): Nessuna · Competente (· Maestria), never
 *   below what a class, feat or species grants, which the pane says.
 * - Speed lists the character's other movement below its lines (gap #15; D&D Beyond's
 *   Speed pane lists Walking, Fly, Swim, Climb, Burrow): each other speed it has, then
 *   the Long and High Jump, running and from a standstill, and a grant's leap.
 * - «Personalizza»: a fixed value replaces the computed one, «Usa il calcolo» puts
 *   the computed one back. Both undoable. Speed is typed in the player's units (metres
 *   in Italian) and stored in feet. A read-only sheet shows the number alone.
 */
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  PASSIVE_LABEL,
  playMovementView,
  playNumberView,
  playProficiencyView,
  type ProficiencyLevel,
  type SheetNumberKey,
} from "@/domains/play/play-number-view";
import { renderBreakdownLineLabel } from "@/components/shared/breakdown-line";
import type { GlossaryTermId } from "@/components/shared/GlossaryTip";
import { highlightRulesText } from "@/components/shared/highlightRulesText";
import {
  setBaseScore,
  setNumberOverride,
  setProficiency,
} from "@/features/character/number-overrides";
import type { AbilityCode } from "@/data/types";
import { maxHpWithoutBonus } from "@/lib/aggregate-character";
import type { Locale } from "@/lib/locale";
import { localeDistance, speedFromLocaleValue, speedToLocaleValue } from "@/lib/utils";
import { usesMetric } from "@/lib/locale";
import type { CharacterDoc } from "@/types/character";
import { Button, Chip, Dialog, Field, Icon } from "@/ui";

const PROF_RANK: Record<ProficiencyLevel, number> = {
  none: 0,
  proficient: 1,
  expertise: 2,
};
const PROF_LABEL: Record<ProficiencyLevel, string> = {
  none: "abilities.none",
  proficient: "abilities.legendProficient",
  expertise: "abilities.legendExpertise",
};

const signed = (n: number) => (n >= 0 ? `+${String(n)}` : `−${String(Math.abs(n))}`);

export function PlayNumberPane({
  numberKey,
  doc,
  locale,
  readonly,
  onClose,
}: {
  numberKey: SheetNumberKey;
  doc: CharacterDoc;
  locale: Locale;
  readonly: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const view = playNumberView(doc, locale, numberKey);
  // a skill's or a save's proficiency; an ability's pane sets its save's (the header
  // shows a save only when it counts, so the ability is where a new one is added)
  const profKey =
    numberKey.kind === "ability"
      ? ({ kind: "save", ability: numberKey.ability } as const)
      : numberKey.kind === "skill" || numberKey.kind === "save"
        ? numberKey
        : null;
  const prof = profKey ? playProficiencyView(doc, profKey) : null;
  const profId = useId();
  const profLevels =
    profKey?.kind === "skill"
      ? (["none", "proficient", "expertise"] as const)
      : (["none", "proficient"] as const);
  const profLabel =
    numberKey.kind === "ability"
      ? `${t("play.proficiency")} · ${t("abilities.savingThrowHead")}`
      : t("play.proficiency");
  const speed = numberKey.kind === "speed";
  const toInput = (v: number) => (speed ? speedToLocaleValue(v, locale) : String(v));
  const [draft, setDraft] = useState(view.stored === null ? "" : toInput(view.stored));
  const name = numberName(numberKey, t);
  const format = (n: number) =>
    numberKey.kind === "ac" ||
    numberKey.kind === "ability" ||
    numberKey.kind === "maxHp" ||
    numberKey.kind === "passive"
      ? String(n)
      : speed
        ? localeDistance(n, locale)
        : signed(n);
  const shown = format(view.total);
  const parsed = parseDraft(draft, speed, locale);
  // Max HP is stored as a correction over the derived max (#1315), not a fixed value:
  // the pane says so, with the correction the typed max would save.
  const maxHp = numberKey.kind === "maxHp";
  const correction =
    maxHp && parsed !== null ? parsed - maxHpWithoutBonus(doc.character) : null;
  const apply = (value: number | null) => {
    setNumberOverride(
      numberKey,
      value,
      value === null
        ? t("play.number.resetToast", { name })
        : maxHp
          ? t("play.number.maxHpSetToast", { name })
          : t("play.number.setToast", { name })
    );
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="abi"
      title={name}
      closeLabel={t("common.close")}
    >
      <div className="f-stack f-num-pane">
        <p className="f-num-total">
          <b>{shown}</b>
          {view.stored !== null && (
            <span className="f-num-tag">
              {t(maxHp ? "play.number.maxHpTag" : "play.number.override")}
            </span>
          )}
        </p>
        {/* #1476: an ability's score and its modifier together (D&D Beyond's ability
            box), the modifier worked out as the rules give it */}
        {numberKey.kind === "ability" && (
          <p className="f-num-mod">
            {t("play.number.abilityMod", {
              mod: signed(Math.floor((view.total - 10) / 2)),
              score: String(view.total),
            })}
          </p>
        )}
        <p className="f-num-rule">
          {highlightRulesText(locale, { tappable: true })(
            t(`glossary.term.${numberTerm(numberKey)}`)
          )}
        </p>
        {view.parts && view.parts.length > 0 && (
          <ul className="f-ab-parts" aria-label={t("breakdown.rubric")}>
            {view.parts.map((line, i) => (
              <li key={i}>
                <span>{renderBreakdownLineLabel(line, t)}</span>
                <b>
                  {speed
                    ? speedLine(line.value, locale)
                    : // an ability's first line is its base score (or a form's), not a bonus
                      numberKey.kind === "ability" && i === 0
                      ? line.value.replace(/^\+/, "")
                      : line.value}
                </b>
              </li>
            ))}
            {view.computed !== null && (
              <li className="f-num-computed">
                <span>{t("play.number.computed")}</span>
                <b>{format(view.computed)}</b>
              </li>
            )}
          </ul>
        )}
        {speed && <MovementList doc={doc} locale={locale} />}
        {/* the stored base score, which the total follows (D&D Beyond's «Manage ability
            scores»: base, bonuses and override as separate rows; #1607) */}
        {!readonly && numberKey.kind === "ability" && (
          <BaseScoreField
            key={doc.character.abilityScores[numberKey.ability]}
            ability={numberKey.ability}
            base={doc.character.abilityScores[numberKey.ability]}
            name={name}
          />
        )}
        {/* proficiency is a top-level choice for the owner (D&D Beyond's skill and save
            panes): set without opening «Personalizza», which keeps the fixed value */}
        {!readonly && prof && profKey && (
          <div className="f-num-field">
            <span className="f-lbl" id={profId}>
              {profLabel}
            </span>
            <div className="f-chips" role="group" aria-labelledby={profId}>
              {profLevels.map((level) => (
                <Chip
                  key={level}
                  pressed={prof.level === level}
                  disabled={PROF_RANK[level] < PROF_RANK[prof.floor]}
                  onClick={() =>
                    prof.level !== level &&
                    setProficiency(
                      profKey,
                      level,
                      t("play.number.proficiencyToast", { name })
                    )
                  }
                >
                  {t(PROF_LABEL[level])}
                </Chip>
              ))}
            </div>
            {prof.floor !== "none" && (
              <p className="f-help">
                {t(
                  prof.floor === profLevels.at(-1)
                    ? "play.number.grantedLocked"
                    : "play.number.grantedFloor"
                )}
              </p>
            )}
          </div>
        )}
        {!readonly && (
          // closed until the player opens it (D&D Beyond's «Customize»); open when a
          // fixed value is set, so «Use the computed value» is at hand (#1476)
          <details className="f-stack f-num-custom" open={view.stored !== null}>
            <summary className="f-lbl">
              {t("common.customize")}
              <Icon name="u-expand" />
            </summary>
            <div className="f-num-field">
              <Field
                label={
                  speed
                    ? `${t("play.number.override")} (${usesMetric(locale) ? "m" : "ft"})`
                    : maxHp
                      ? t("play.number.maxHpField")
                      : t("play.number.override")
                }
                help={
                  !maxHp
                    ? view.computed !== null
                      ? t("play.number.fixedHelp", {
                          value: shown,
                          computed: format(view.computed),
                        })
                      : t("play.number.overrideHelp")
                    : correction !== null && correction !== 0
                      ? t("play.number.maxHpHelp", { bonus: signed(correction) })
                      : t("play.number.maxHpHelpPlain")
                }
                type="text"
                inputMode={speed && usesMetric(locale) ? "decimal" : "numeric"}
                autoComplete="off"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <div className="f-num-acts">
                <Button
                  kind="primary"
                  disabled={parsed === null || parsed === view.stored}
                  onClick={() => parsed !== null && apply(parsed)}
                >
                  {t("common.save")}
                </Button>
                {view.stored !== null && (
                  <Button kind="ghost" onClick={() => apply(null)}>
                    {t("play.number.useComputed")}
                  </Button>
                )}
              </div>
            </div>
          </details>
        )}
      </div>
    </Dialog>
  );
}

/** An ability's base score, 1 to 30, set with the 5 s undo (#1607). */
function BaseScoreField({
  ability,
  base,
  name,
}: {
  ability: AbilityCode;
  base: number;
  name: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(String(base));
  const typed = /^\d+$/.test(draft.trim()) ? Number(draft.trim()) : null;
  const valid = typed !== null && typed >= 1 && typed <= 30;
  return (
    <div className="f-num-field">
      <Field
        label={t("play.number.baseScore")}
        help={t("play.number.baseScoreHelp")}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="f-num-acts">
        <Button
          kind="primary"
          disabled={!valid || typed === base}
          aria-label={`${t("common.save")}: ${t("play.number.baseScore")}`}
          onClick={() =>
            valid &&
            setBaseScore(
              ability,
              typed,
              t("play.number.baseScoreToast", { name, score: typed })
            )
          }
        >
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}

/** The other speeds the character has and its jumps, read-only (gap #15). */
function MovementList({ doc, locale }: { doc: CharacterDoc; locale: Locale }) {
  const { t } = useTranslation();
  const id = useId();
  const { speeds, jump } = playMovementView(doc);
  const ft = (n: number) => localeDistance(n, locale);
  const jumpValue = (running: number, standing: number) =>
    t("play.number.jumpValue", { running: ft(running), standing: ft(standing) });
  return (
    <div className="f-stack f-num-move">
      <span className="f-lbl" id={id}>
        {t("combat.movement")}
      </span>
      <ul className="f-ab-parts" aria-labelledby={id}>
        {speeds.map((s) => (
          <li key={s.kind}>
            <span>{t(`character.speed_${s.kind}`)}</span>
            <b>{ft(s.ft)}</b>
          </li>
        ))}
        <li>
          <span>{t("abilities.longJump")}</span>
          <b>{jumpValue(jump.long, jump.standingLong)}</b>
        </li>
        <li>
          <span>{t("abilities.highJump")}</span>
          <b>{jumpValue(jump.high, jump.standingHigh)}</b>
        </li>
        {jump.leap && (
          <li>
            <span>{t("abilities.leap")}</span>
            <b>
              {t("abilities.leapValue", {
                distance: ft(jump.leap.distanceFt),
                cost: ft(jump.leap.movementCostFt),
              })}
            </b>
          </li>
        )}
      </ul>
    </div>
  );
}

/** A speed part («+30», feet) in the player's units, as the total is («+9 m»). */
function speedLine(value: string, locale: Locale): string {
  const feet = Number(value.replace("−", "-"));
  if (!Number.isFinite(feet)) return value;
  return `${feet < 0 ? "−" : "+"}${localeDistance(Math.abs(feet), locale)}`;
}

/** The typed value as stored (feet for speed), or null when it is not a number. */
function parseDraft(draft: string, speed: boolean, locale: Locale): number | null {
  const text = draft.trim().replace("−", "-");
  if (!/^[-+]?\d+([.,]\d+)?$/.test(text)) return null;
  const value = speed
    ? parseInt(speedFromLocaleValue(text, locale), 10)
    : Math.round(Number(text.replace(",", ".")));
  return Number.isFinite(value) ? value : null;
}

/** The glossary term that explains the rule behind a number. */
function numberTerm(key: SheetNumberKey): GlossaryTermId {
  switch (key.kind) {
    case "ac":
      return "armorClass";
    case "initiative":
      return "initiative";
    case "speed":
      return "speed";
    case "proficiency":
      return "proficiencyBonus";
    case "maxHp":
      return "hitPoints";
    case "ability":
      return "abilityScores";
    case "save":
      return "savingThrow";
    case "skill":
      return "skillCheck";
    case "passive":
      return "passiveScore";
  }
}

function numberName(
  key: SheetNumberKey,
  t: ReturnType<typeof useTranslation>["t"]
): string {
  switch (key.kind) {
    case "ac":
      return t("character.armorClass");
    case "initiative":
      return t("character.vitals.initAria");
    case "speed":
      return t("character.speed");
    case "proficiency":
      return t("play.proficiency");
    case "maxHp":
      return t("character.health.maxHp");
    case "ability":
      return t(`abilities.${key.ability}`);
    case "save":
      return `${t("abilities.savingThrowHead")} · ${t(`abilities.${key.ability}`)}`;
    case "skill":
      return t(`skills.${key.id}`);
    case "passive":
      return t(PASSIVE_LABEL[key.id]);
  }
}
