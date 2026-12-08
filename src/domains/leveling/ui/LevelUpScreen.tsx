/**
 * «Sali di livello» as a moment, not a form (owner's pick 2026-11-05, mockup A
 * «Momento BG3»; references: BG3's level-up and subclass screens). One full-height
 * page over the Play route:
 *
 *   - the step rail (left): Hit Points, then each question, with ✓ when answered,
 *     a red «!» while owed, «–» when optional; a tap scrolls to the question;
 *   - the hero: the class crest and «9 → Livello 10»;
 *   - what the level gives, as tiles with an icon and a before → after number;
 *   - the questions: Hit Points (average or the player's roll), then each pick as a
 *     grid of icons (painted art, else the school's glyph) with a gold frame and a
 *     tick when chosen, and an inspect card for the last spell touched;
 *   - the live summary (right; a sticky bar on phone): the character the commit
 *     would save, the choices still owed, and «Conferma».
 *
 * Confirming saves a snapshot first, then the level; the toast's «Annulla» puts the
 * snapshot back. Levels this screen cannot draw yet open the classic wizard. A new
 * class (multiclassing) is picked here too, among those the scores allow.
 */
import { createElement, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import {
  FolioBookIcon,
  FolioFeatIcon,
  FolioFocusIcon,
  FolioSupportIcon,
} from "@/components/shared/folio-icons";
import {
  levelUpAsks,
  NO_ANSWERS,
  toggleAnswer,
  type AskRow,
  type LevelUpAnswers,
} from "@/domains/leveling/level-up-asks";
import {
  levelUpSteps,
  levelUpSummary,
  type LevelUpStep,
} from "@/domains/leveling/level-up-moment-view";
import {
  levelUpReview,
  type ReviewNumber,
} from "@/domains/leveling/level-up-review-view";
import { SpellArt } from "@/domains/spells/ui/SpellArt";
import { useLeaveConfirm } from "@/hooks/useLeaveConfirm";
import { getClasses, primaryClassId, totalLevel } from "@/lib/classes";
import { clearLevelUpDraft, loadLevelUpDraft, saveLevelUpDraft } from "@/lib/local-draft";
import { abilityModifier } from "@/lib/compute";
import { applyLevelUp, undoLevelUp } from "@/features/leveling/level-up-save";
import { recordLevelUp } from "@/domains/leveling/level-up-line";
import { commitLevelUp } from "@/lib/level-up-commit";
import { HIT_DIE_AVG } from "@/lib/level-up-plan";
import type { Locale } from "@/lib/locale";
import { eligibleNewClasses } from "@/lib/multiclass";
import { className } from "@/lib/views/level-up-view";
import { useAuthStore } from "@/stores/authStore";
import { useToastStore } from "@/stores/toastStore";
import type { CharacterDoc } from "@/types/character";
import { Button, Chip, Choice, Dialog, Icon, Room, Stepper, type ArtKind } from "@/ui";

import type { InfoKind } from "@/domains/spells/option-info";
import { PickGrid } from "@/domains/spells/ui/PickGrid";
import { tieLast } from "@/lib/text-ties";

import { ClassArt, ClassCrest } from "./ClassCrest";
import { SubclassReveal } from "./SubclassReveal";

/** The questions whose options are catalogue entries with painted art. */
/** What the inspect card reads each question's options as. */
const ROW_INFO: Partial<Record<string, InfoKind>> = {
  feat: "feat",
  fightingStyle: "feat",
  fightingStyleRemove: "feat",
  fightingStyleReplace: "feat",
  invocations: "invocation",
  invocationRemove: "invocation",
  invocationReplace: "invocation",
  metamagic: "metamagic",
  metamagicRemove: "metamagic",
  metamagicReplace: "metamagic",
  maneuvers: "maneuver",
  weaponMasteries: "weapon",
  expertise: "skill",
  mcSkills: "skill",
  wildShapeForms: "beast",
};
/** Questions whose options are skills: chips, like the sheet's skill list. */
// Picks with no painting of their own read as chips (D&D Beyond's skill and ability
// picks), each with the number it changes.
const CHIP_ROWS = new Set([
  "expertise",
  "mcSkills",
  "asiMode",
  "asiPlusTwo",
  "asiPlusOne",
  "featAbility",
]);
const ROW_ART: Partial<Record<string, ArtKind>> = {
  subclass: "subclass",
  feat: "feat",
  fightingStyle: "feat",
  fightingStyleRemove: "feat",
  fightingStyleReplace: "feat",
  weaponMasteries: "equipment",
  wildShapeForms: "monster",
};

export function LevelUpScreen({
  doc,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const uid = useAuthStore((s) => s.user?.uid);
  const c = doc.character;
  const owned = getClasses(c);
  // The answers survive a reload, for the level they were given at (`lib/local-draft`).
  const fromLevel = totalLevel(c);
  const [saved] = useState(() =>
    uid ? loadLevelUpDraft<LevelUpAnswers>(uid, doc.id, fromLevel) : null
  );
  const [classId, setClassId] = useState(() => saved?.classId ?? primaryClassId(c));
  // The classes the scores allow starting now (13+ in each primary ability), and
  // whether the level goes to one of them.
  const newClasses = eligibleNewClasses(c);
  const starting = !owned.some((e) => e.classId === classId);
  const [adding, setAdding] = useState(false);
  const [answers, setAnswers] = useState<LevelUpAnswers>(() =>
    saved ? { ...NO_ANSWERS, ...saved.answers } : NO_ANSWERS
  );
  useEffect(() => {
    if (uid) saveLevelUpDraft(uid, doc.id, { fromLevel, classId, answers });
  }, [uid, doc.id, fromLevel, classId, answers]);
  // A new class asks its own questions: the answers start over.
  const pickClass = (id: string) => {
    setClassId(id);
    setAnswers(NO_ANSWERS);
  };
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Leaving with choices made asks first; the confirmed level never does.
  const { finishing } = useLeaveConfirm(
    answers !== NO_ANSWERS || classId !== primaryClassId(c),
    { title: t("levelUp.leaveTitle"), message: t("levelUp.leaveMessage") }
  );
  const asks = levelUpAsks(doc, classId, answers, locale);
  const { plan } = asks;
  const steps = levelUpSteps(asks);
  const owed = steps.filter((s) => s.state === "owed").length;
  // The character the commit would save, and what changes against today's.
  const after = (() => {
    try {
      return commitLevelUp(doc, asks.picks);
    } catch {
      return null;
    }
  })();
  const review = after ? levelUpReview(doc, after, locale) : null;
  const summary = levelUpSummary(after ?? doc, locale);

  const classic = `/characters/${doc.id}/level-up/classic`;
  if (!asks.supported) return <Navigate to={classic} replace />;
  const conMod = abilityModifier(c.abilityScores.CON);
  // «5 + 2», «d8 − 1»: the die, then the CON modifier every level adds.
  const plusCon = conMod >= 0 ? `+ ${String(conMod)}` : `− ${String(-conMod)}`;
  // Every class with its level after this one (\u00abMago 6 \u00b7 Chierico 3\u00bb), as D&D Beyond's
  // builder lists them: a multiclass hero is never shown as one class (audit #1486).
  // The \u00ab\u00b7\u00bb stays with the class before it when the line wraps.
  const classLine = [
    ...owned.map((e) => ({
      id: e.classId,
      level: e.classId === classId ? plan.newClassLevel : e.level,
    })),
    ...(starting ? [{ id: classId, level: plan.newClassLevel }] : []),
  ]
    .map((e) => `${className(e.id, locale)}\u00a0${String(e.level)}`)
    .join("\u00a0\u00b7 ");
  // The spells known today: the summary shows this level's new ones by name.
  const knownBefore = new Set(c.spells.flatMap((r) => ("srdId" in r ? [r.srdId] : [])));
  // \u00abMancano 2 scelte\u00bb leads to the first of them (D&D Beyond's builder jumps to an
  // unfinished step); the step rail hides below 1,100 px, so this is the way there.
  // The focus goes with the eyes, so a keyboard or a screen reader lands there too.
  const firstOwed = steps.find((s) => s.state === "owed");
  const goToOwed = () => {
    const sec = firstOwed && document.getElementById(`lvl-${firstOwed.key}`);
    if (!sec) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sec.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    sec.setAttribute("tabindex", "-1");
    sec.focus({ preventScroll: true });
  };

  async function confirm() {
    if (!after || !uid || !asks.complete) return;
    setSaving(true);
    setError(null);
    const before = doc;
    const failed = (e: unknown): string =>
      t("levelUp.saveFailed", {
        error: e instanceof Error ? e.message : t("common.unknownError"),
      });
    let written: Promise<void>;
    try {
      // Applies the level at once and queues its writes: offline it never waits (#1276).
      ({ written } = await applyLevelUp({ uid, before, after }));
    } catch (e) {
      setError(failed(e));
      setSaving(false);
      return;
    }
    // The level-up's line in the log, and through it the campaign's session.
    const takeLineBack = recordLevelUp({
      from: plan.newLevel - 1,
      to: plan.newLevel,
      classId,
    });
    finishing();
    clearLevelUpDraft(uid, doc.id);
    onClose();
    // The server refused it (a conflict, a rule): the old sheet comes back and says why.
    written.catch((e: unknown) => {
      takeLineBack();
      useToastStore.getState().showToast({ message: failed(e), duration: 8000 });
    });
    useToastStore.getState().showToast({
      message: t("levelUp.screen.done", { name: c.name, level: plan.newLevel }),
      duration: 8000,
      onUndo: () => {
        takeLineBack();
        undoLevelUp(before).catch((e: unknown) => {
          // The sheet stays levelled when the old one cannot be put back.
          useToastStore.getState().showToast({ message: failed(e), duration: 6000 });
        });
      },
    });
  }

  const toggle = (row: AskRow, id: string) => setAnswers(toggleAnswer(answers, row, id));
  const confirmLabel = t("levelUp.screen.confirm", { level: plan.newLevel });
  const owedLabel = t("levelUp.screen.owed", { count: owed });
  const canConfirm = asks.complete && !saving && after !== null;

  return (
    <>
      <Room room="study" band />
      <main id="main" className="f-page f-lvl">
        <div
          className="f-lvl-rail"
          role="navigation"
          aria-label={t("levelUp.screen.steps")}
        >
          {steps.map((s) => (
            <a
              key={s.key}
              href={`#lvl-${s.key}`}
              className="f-lvl-step"
              data-state={s.state}
            >
              <StepMark state={s.state} />
              <span>
                {tieLast(s.key === "hp" ? t("roster.hp") : s.title)}
                <small>
                  {s.key === "hp"
                    ? answers.rolled === null
                      ? t("levelUp.screen.hpAverage")
                      : t("levelUp.screen.hpRoll")
                    : s.state === "optional"
                      ? t("levelUp.screen.optional")
                      : s.picked.join(", ")}
                </small>
              </span>
            </a>
          ))}
        </div>

        <div className="f-lvl-main">
          <header className="f-lvl-hero" data-identity>
            <ClassCrest classId={classId} />
            <div>
              <h1>
                <span className="f-lvl-from">{plan.newLevel - 1}</span>
                <span className="f-lvl-arrow" aria-hidden="true">
                  →
                </span>
                {tieLast(t("spells.level", { level: plan.newLevel }))}
              </h1>
              <p>
                {c.name}
                {"\u00a0· "}
                {classLine}
              </p>
            </div>
            <Button kind="quiet" icon="u-close" onClick={onClose}>
              {t("common.close")}
            </Button>
          </header>

          {/* Which class takes the level (D&D Beyond's level-up): the owned ones, and
              «Un'altra classe» to start a new one the scores allow (multiclassing). */}
          {(owned.length > 1 || newClasses.length > 0) && (
            <div className="f-ask">
              <span className="f-lbl">{t("levelUp.screen.whichClass")}</span>
              <div className="f-chips">
                {owned.map((e) => (
                  <Chip
                    key={e.classId}
                    pressed={e.classId === classId}
                    onClick={() => pickClass(e.classId)}
                  >
                    {`${className(e.classId, locale)} ${String(e.level)}`}
                  </Chip>
                ))}
                {starting ? (
                  <Chip pressed onClick={() => setAdding(true)}>
                    {`${className(classId, locale)} 1 · ${t("levelUp.screen.newClassTag")}`}
                  </Chip>
                ) : (
                  newClasses.length > 0 && (
                    <Chip onClick={() => setAdding(true)}>
                      {t("levelUp.screen.otherClass")}
                    </Chip>
                  )
                )}
              </div>
            </div>
          )}
          {adding && (
            <Dialog
              open
              onClose={() => setAdding(false)}
              color="res"
              title={t("levelUp.screen.otherClass")}
              closeLabel={t("common.close")}
            >
              <p className="f-help">{t("levelUp.screen.newClassHelp")}</p>
              <div className="f-slots">
                {newClasses.map((id) => (
                  <Choice
                    key={id}
                    tile
                    on={id === classId}
                    onClick={() => {
                      pickClass(id);
                      setAdding(false);
                    }}
                  >
                    <ClassCrest classId={id} size="sm" />
                    <b>{className(id, locale)}</b>
                  </Choice>
                ))}
              </div>
            </Dialog>
          )}

          {review && <Gains numbers={review.numbers} gained={review.gained} />}

          <section id="lvl-hp" className="f-lvl-sec">
            <h2>
              {createElement(FolioSupportIcon, { "aria-hidden": true })}
              {t("levelUp.screen.hpQuestion")}
            </h2>
            <div className="f-slots">
              <Choice
                tile
                on={answers.rolled === null}
                onClick={() => setAnswers({ ...answers, rolled: null })}
              >
                <b className="f-lvl-hp-n">{`${String(HIT_DIE_AVG[plan.hitDie] ?? 5)} ${plusCon}`}</b>
                <span className="f-row-s">{t("levelUp.screen.hpAverage")}</span>
              </Choice>
              <Choice
                tile
                on={answers.rolled !== null}
                onClick={() =>
                  setAnswers({
                    ...answers,
                    rolled: answers.rolled ?? HIT_DIE_AVG[plan.hitDie] ?? 5,
                  })
                }
              >
                <b className="f-lvl-hp-n">{`d${String(plan.hitDie)} ${plusCon}`}</b>
                <span className="f-row-s">{t("levelUp.screen.hpRoll")}</span>
              </Choice>
            </div>
            {answers.rolled !== null && (
              <div className="f-lvl-roll">
                <span className="f-lbl">
                  {t("levelUp.screen.hpRolled", { die: plan.hitDie })}
                </span>
                <Stepper
                  value={answers.rolled}
                  min={1}
                  max={plan.hitDie}
                  label={t("levelUp.screen.hpRolled", { die: plan.hitDie })}
                  less={t("levelUp.screen.less")}
                  more={t("levelUp.screen.more")}
                  onChange={(rolled) => setAnswers({ ...answers, rolled })}
                />
              </div>
            )}
          </section>

          {asks.rows.map((row) => (
            <Question
              key={row.key}
              row={row}
              step={steps.find((s) => s.key === row.key)}
              classId={classId}
              locale={locale}
              onToggle={(id) => toggle(row, id)}
            />
          ))}
          <p className="f-help">{t("levelUp.screen.rest")}</p>
        </div>

        <aside className="f-lvl-sum" aria-label={t("levelUp.screen.summary")}>
          <div className="f-lvl-sum-h">
            <ClassCrest classId={classId} size="sm" />
            <div>
              <b>{c.name}</b>
              <span>{classLine}</span>
            </div>
          </div>
          <dl className="f-lvl-abil">
            {summary.abilities.map((a) => (
              <div key={a.id}>
                <dt>{t(`abilities.${a.id}_short`)}</dt>
                <dd>{a.score}</dd>
              </div>
            ))}
          </dl>
          <div className="f-lvl-badges">
            <span>
              {createElement(FolioSupportIcon, { "aria-hidden": true })}
              <b>{summary.hp}</b>
              {t("units.hp")}
            </span>
            <span>
              <b>{summary.ac}</b>
              {t("character.armorClassShort")}
            </span>
          </div>
          <KnownRow
            label={t("levelUp.screen.cantripsKnown", { count: summary.cantrips.length })}
            known={summary.cantrips}
            before={knownBefore}
            owed={steps.some((s) => s.key === "newCantrips" && s.state === "owed")}
          />
          <KnownRow
            label={t("levelUp.screen.spellsKnown", { count: summary.spells.length })}
            known={summary.spells}
            before={knownBefore}
            owed={steps.some((s) => s.key === "newSpells" && s.state === "owed")}
          />
          {/* pinned at the summary's foot: what is missing and «Conferma» never scroll
              away, however long the summary grows (BG3's level-up footer) */}
          <div className="f-lvl-sum-foot">
            {error && (
              <p className="f-err" role="alert">
                {error}
              </p>
            )}
            {owed > 0 && (
              <p className="f-lvl-owed">
                <Button kind="quiet" onClick={goToOwed}>
                  {owedLabel}
                </Button>
              </p>
            )}
            <Button kind="primary" disabled={!canConfirm} onClick={() => void confirm()}>
              {confirmLabel}
            </Button>
          </div>
        </aside>

        <div className="f-lvl-bar">
          <ClassCrest classId={classId} size="sm" />
          <span>
            <b>
              {createElement(FolioSupportIcon, { "aria-hidden": true })}
              {summary.hp}
            </b>
            {owed > 0 && (
              <Button kind="quiet" onClick={goToOwed}>
                {owedLabel}
              </Button>
            )}
          </span>
          <Button kind="primary" disabled={!canConfirm} onClick={() => void confirm()}>
            {t("common.confirm")}
          </Button>
        </div>
      </main>
    </>
  );
}

function StepMark({ state }: { state: LevelUpStep["state"] }) {
  return (
    <span className="f-lvl-mark" data-state={state} aria-hidden="true">
      {state === "done" ? <Icon name="u-check" /> : state === "owed" ? "!" : "–"}
    </span>
  );
}

/** What the level gives: before → after numbers, then each new feature, as tiles. */
function Gains({
  numbers,
  gained,
}: {
  numbers: readonly ReviewNumber[];
  gained: ReturnType<typeof levelUpReview>["gained"];
}) {
  const { t } = useTranslation();
  const label = (r: ReviewNumber) =>
    r.kind === "hp"
      ? t("roster.hp")
      : r.kind === "pb"
        ? t("levelUp.screen.pb")
        : r.kind === "slot"
          ? t(r.pact ? "levelUp.screen.pactSlot" : "play.slot", { level: r.level })
          : r.kind === "table"
            ? t(`levelUp.screen.table.${r.key}`)
            : r.name;
  const icon = (r: ReviewNumber): ReactNode =>
    r.kind === "hp" ? (
      <span className="f-lvl-ic" data-tone="hp">
        {createElement(FolioSupportIcon)}
      </span>
    ) : r.kind === "slot" ? (
      <span className="f-lvl-ic" data-tone="slot">
        <span className="f-lvl-pip" />
      </span>
    ) : r.kind === "table" ? (
      <span className="f-lvl-ic f-lvl-ic-v">{r.after}</span>
    ) : (
      <span className="f-lvl-ic">{createElement(FolioFocusIcon)}</span>
    );
  const features = gained.filter((g) => g.kind === "feature" || g.kind === "subclass");
  return (
    <ul className="f-lvl-gains">
      {numbers.map((r) => (
        <li key={r.id}>
          {icon(r)}
          <span className="f-lvl-gain-l">{tieLast(label(r))}</span>
          <span className="f-lvl-gain-v">
            {r.before !== null && r.before !== r.after && (
              <>
                <s>{r.before}</s>
                <span className="f-lvl-arrow" aria-hidden="true">
                  →
                </span>
              </>
            )}
            <b>{r.after}</b>
          </span>
        </li>
      ))}
      {features.map((g) => (
        <li key={`${g.kind}:${g.id}`}>
          <span className="f-lvl-ic">{createElement(FolioBookIcon)}</span>
          <span className="f-lvl-gain-l">{tieLast(g.name)}</span>
          <span className="f-lvl-new">{t("levelUp.screen.new")}</span>
        </li>
      ))}
    </ul>
  );
}

/** One question: its options as an icon grid; spells carry an inspect card. */
function Question({
  row,
  step,
  classId,
  locale,
  onToggle,
}: {
  row: AskRow;
  classId: string;
  step: LevelUpStep | undefined;
  locale: Locale;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <section id={`lvl-${row.key}`} className="f-lvl-sec">
      <h2>
        {createElement(row.spell ? FolioBookIcon : FolioFeatIcon, {
          "aria-hidden": true,
        })}
        {row.title}
        {row.owedFrom && (
          // an earlier level's pick, not this one's: D&D Beyond lists it under its class
          <span className="f-lvl-owedfrom">
            {t("levelUp.screen.owedFrom", {
              class: className(row.owedFrom.classId, locale),
              level: row.owedFrom.level,
            })}
          </span>
        )}
        {row.count > 0 && (
          <span className="f-lvl-count" data-state={step?.state}>
            {`${String(row.picked.length)}/${String(row.count)}`}
          </span>
        )}
      </h2>
      {row.help && <p className="f-help">{row.help}</p>}
      <PickGrid
        label={row.title}
        options={row.options}
        picked={row.picked}
        spells={row.spell}
        art={ROW_ART[row.key]}
        info={ROW_INFO[row.key]}
        chips={CHIP_ROWS.has(row.key)}
        // a subclass or a class feature's option without its own painting wears the
        // class's, never the feat ribbon
        {...(row.key === "subclass" || row.ownerClass
          ? { fallback: <ClassArt classId={row.ownerClass ?? classId} /> }
          : {})}
        count={row.count}
        locale={locale}
        startAll={row.key.endsWith("Remove")}
        onToggle={onToggle}
      />
      {row.reveal && <SubclassReveal reveal={row.reveal} locale={locale} />}
      {row.count === 0 && <p className="f-help">{t("levelUp.screen.optionalHint")}</p>}
    </section>
  );
}

/** From this many spells a summary row shows only this level's picks by name. */
const KNOWN_OPEN_UP_TO = 8;

function KnownRow({
  label,
  known,
  before,
  owed,
}: {
  label: string;
  known: ReturnType<typeof levelUpSummary>["spells"];
  /** The spells known before this level: the new ones stay in sight. */
  before: ReadonlySet<string>;
  owed: boolean;
}) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  if (known.length === 0 && !owed) return null;
  // A long list (a Wizard 18's 49 spells) would push «Confirm» far below the fold
  // (audit #1485): the count, this level's picks, the rest one tap away.
  const long = known.length > KNOWN_OPEN_UP_TO;
  const shown = long && !all ? known.filter((s) => !before.has(s.id)) : known;
  const hidden = known.length - shown.length;
  return (
    <div className="f-lvl-known">
      <span className="f-lbl">{label}</span>
      <div>
        {/* every icon carries its name at every width (critique D7): no hover to read it */}
        {shown.map((s) => (
          <span key={s.id} className="f-known">
            <SpellArt id={s.id} school={s.school} size="sm" />
            <span>{s.name}</span>
          </span>
        ))}
        {owed && (
          <span className="f-lvl-missing" aria-hidden="true">
            ?
          </span>
        )}
      </div>
      {/* the rest is named, never an empty row: «Mostra i 49 già noti» */}
      {long && (all || hidden > 0) && (
        <Button kind="quiet" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("common.showLess") : t("levelUp.screen.showKnown", { count: hidden })}
        </Button>
      )}
    </div>
  );
}
