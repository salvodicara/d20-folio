/**
 * Creation's «Livelli» step, shown when the character starts above level 1: how Hit
 * Points grow (fixed or rolled, for every level at once), then each level from 2 up
 * with the questions the level-up screen asks at that level (subclass, Ability Score
 * Improvement or feat, spells, …), the same rows and pickers. A level opens once the
 * one before it is answered (`startLevelBuild`). The optional swaps are left out: a
 * new character has nothing yet to trade.
 *
 * Pattern source: D&D Beyond's builder (the class step lists every level up to the
 * starting level with its choices; «Hit Points: fixed / rolled» in its settings).
 */
import { useTranslation } from "react-i18next";

import type { StartLevelBuild } from "@/domains/creation/start-level";
import type { LevelUpAnswers } from "@/domains/leveling/level-up-asks";
import { NO_ANSWERS, toggleAnswer, type AskRow } from "@/domains/leveling/level-up-asks";
import { levelUpSteps } from "@/domains/leveling/level-up-moment-view";
import { Question } from "@/domains/leveling/ui/LevelUpScreen";
import { HIT_DIE_AVG } from "@/lib/level-up-plan";
import type { Locale } from "@/lib/locale";
import { Choice, Stepper } from "@/ui";

export function LevelsStep({
  build,
  classId,
  rolled,
  answers,
  locale,
  onRolled,
  onAnswer,
  onRoll,
}: {
  build: StartLevelBuild;
  classId: string;
  /** Hit Points are rolled (else the fixed value). */
  rolled: boolean;
  answers: readonly LevelUpAnswers[];
  locale: Locale;
  onRolled: (rolled: boolean) => void;
  /** Level i + 2's answers changed by a pick. */
  onAnswer: (i: number, next: LevelUpAnswers) => void;
  /** Level i + 2's die face. */
  onRoll: (i: number, face: number) => void;
}) {
  const { t } = useTranslation();
  const hitDie = build.steps[0]?.asks.plan.hitDie ?? 8;
  return (
    <div className="f-ask">
      <p className="f-help f-create-lead">{t("create.screen.levels.intro")}</p>
      <div className="f-ask" role="group" aria-label={t("create.screen.levels.hp")}>
        <span className="f-lbl">{t("create.screen.levels.hp")}</span>
        <div className="f-slots">
          <Choice tile on={!rolled} onClick={() => onRolled(false)}>
            <b className="f-lvl-hp-n">{HIT_DIE_AVG[hitDie] ?? 5}</b>
            <span className="f-row-s">{t("create.screen.levels.hpFixed")}</span>
          </Choice>
          <Choice tile on={rolled} onClick={() => onRolled(true)}>
            <b className="f-lvl-hp-n">{`d${String(hitDie)}`}</b>
            <span className="f-row-s">{t("create.screen.levels.hpRolled")}</span>
          </Choice>
        </div>
      </div>
      {build.steps.map((s, i) => {
        const a = answers[i] ?? NO_ANSWERS;
        const rows = s.asks.rows.filter((r) => r.count > 0);
        const marks = levelUpSteps(s.asks);
        const die = s.asks.plan.hitDie;
        const toggle = (row: AskRow, id: string) => onAnswer(i, toggleAnswer(a, row, id));
        return (
          <section
            key={s.level}
            className="f-ask f-create-level"
            aria-label={t("spells.level", { level: s.level })}
            data-owed={!s.asks.complete || undefined}
          >
            <h3 className="f-lbl">
              {t("spells.level", { level: s.level })}
              {s.asks.complete && (
                <span className="f-create-level-done">
                  {t("create.screen.levels.done")}
                </span>
              )}
            </h3>
            {rolled && (
              <div className="f-lvl-roll">
                <span className="f-lbl">{t("levelUp.screen.hpRolled", { die })}</span>
                <Stepper
                  value={a.rolled ?? HIT_DIE_AVG[die] ?? 5}
                  min={1}
                  max={die}
                  label={`${t("spells.level", { level: s.level })}: ${t("levelUp.screen.hpRolled", { die })}`}
                  less={t("levelUp.screen.less")}
                  more={t("levelUp.screen.more")}
                  onChange={(face) => onRoll(i, face)}
                />
              </div>
            )}
            {rows.length === 0 && (
              <p className="f-help">{t("create.screen.levels.nothing")}</p>
            )}
            {rows.map((row) => (
              <Question
                key={row.key}
                anchor={`lvl-${String(s.level)}-${row.key}`}
                row={row}
                step={marks.find((m) => m.key === row.key)}
                classId={classId}
                locale={locale}
                onToggle={(id) => toggle(row, id)}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
