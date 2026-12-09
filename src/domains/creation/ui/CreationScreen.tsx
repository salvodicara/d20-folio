/**
 * «Nuovo personaggio» on the new frame (approved prototypes create-1…6): the armoury
 * above the page, seven guided steps, and the «Personaggio» summary beside the step
 * (below it on a phone). Entering «Scelte» fills whatever class-side pick is still
 * missing the class preset's way (`fillReadyMade`), and the step shows every one of
 * them for the player to keep or change; «Crea» saves it and opens the sheet. The form state is the core
 * draft (`useCreationDraft`), its facts `creationFacts`: the screen keeps only
 * which step is open and what the player has picked so far.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";

import {
  abilityTiles,
  backgroundDetail,
  backgroundRows,
  classCards,
  creationSummary,
  previewArmorClass,
  rapidPicksLine,
  speciesRows,
  suggestedBonus,
  suggestedScores,
  type ClassCard,
} from "@/domains/creation/creation-view";
import {
  AbilitiesStep,
  OptionPitch,
  EquipmentStep,
  ReviewStep,
  SpeciesStep,
  type AbilityMethod,
} from "@/domains/creation/ui/CreationSteps";
import { ChoicesStep } from "@/domains/creation/ui/ChoicesStep";
import { LevelsStep } from "@/domains/creation/ui/LevelsStep";
import {
  answersAfterChange,
  MAX_START_LEVEL,
  startLevelBuild,
} from "@/domains/creation/start-level";
import { NO_ANSWERS, type LevelUpAnswers } from "@/domains/leveling/level-up-asks";
import { getClasses } from "@/lib/classes";
import { subclassName } from "@/lib/views/level-up-view";
import { choicesComplete, choicesSections } from "@/domains/creation/choices-view";
import { ClassCrest } from "@/domains/leveling/ui/ClassCrest";
import { useCreationDraft } from "@/features/creation/use-creation-draft";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useLeaveConfirm } from "@/hooks/useLeaveConfirm";
import { useLocale } from "@/hooks/useLocale";
import { buildNewCharacter } from "@/lib/creation/build";
import { rapidDraft } from "@/lib/creation/rapid";
import type { Locale } from "@/lib/locale";
import {
  creationFacts,
  missingCreationRequirements,
  speciesStepComplete,
  type CreationDraft,
} from "@/lib/creation/draft";
import { createCharacterOffline } from "@/features/creation/create-offline";
import { clearCreationDraft } from "@/lib/local-draft";
import { BUILD_ERROR_KEYS, lineageBundleVMs } from "@/lib/views/creation-view";
import { useAuthStore } from "@/stores/authStore";
import { Button, Choice, Field, Panel, Room, Stepper } from "@/ui";

const STEPS = [
  "create.stepClass",
  "create.stepBackground",
  "create.stepRace",
  "create.stepAbilities",
  "levelUp.stepChoices",
  "create.stepEquipment",
  "levelUp.stepReview",
] as const;
/** Above level 1, «Livelli» follows «Scelte». */
const STEPS_LEVELLED = [
  ...STEPS.slice(0, 5),
  "create.stepLevels",
  ...STEPS.slice(5),
] as const;
const ABILITIES = 3;
const CHOICES = 4;

export function CreationScreen() {
  const { t } = useTranslation();
  const { language: locale } = useLocale();
  useDocumentTitle(t("create.screen.title"));
  const [draft, dispatch] = useCreationDraft();
  const facts = creationFacts(draft);
  const summary = creationSummary(draft, facts, locale);
  const [step, setStep] = useState(0);
  // The starting level (D&D Beyond's «Starting level»): the draft stays at level 1,
  // the levels above it are the level-up's own questions (`startLevelBuild`).
  const [target, setTarget] = useState(1);
  const steps = target > 1 ? STEPS_LEVELLED : STEPS;
  const LEVELS = target > 1 ? CHOICES + 1 : -1;
  const EQUIPMENT = target > 1 ? CHOICES + 2 : CHOICES + 1;
  // A draft the classic wizard left above level 1 starts over at 1 here.
  useEffect(() => {
    if (draft.level !== 1) dispatch({ type: "setLevel", level: 1 });
  }, [draft.level, dispatch]);
  // Each level's answers hold for one level-1 build: when an earlier step changes it
  // (the class, a score, a spell) the levels ask again. The name, the alignment and
  // the equipment never change what a level asks.
  const baseKey = JSON.stringify({
    ...draft,
    name: "",
    alignment: "",
    classEquipLabel: "",
    bgEquipLabel: "",
  });
  const [levelState, setLevelState] = useState<{
    key: string;
    answers: LevelUpAnswers[];
  }>({ key: "", answers: [] });
  const levelAnswers = useMemo(
    () => (levelState.key === baseKey ? levelState.answers : []),
    [levelState, baseKey]
  );
  const setLevelAnswers = (answers: LevelUpAnswers[]) =>
    setLevelState({ key: baseKey, answers });
  const [hpRolled, setHpRolled] = useState(false);
  const levelled = useMemo(
    () => (target > 1 ? startLevelBuild(draft, target, levelAnswers, locale) : null),
    [draft, target, levelAnswers, locale]
  );
  // «Creazione rapida»: class, species and name; Folio picks the rest (`rapidDraft`).
  const [params, setParams] = useSearchParams();
  const rapid = params.get("rapid") === "1";
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const cards = useMemo(() => classCards(locale), [locale]);
  const backgrounds = useMemo(() => backgroundRows(locale), [locale]);
  const card = cards.find((c) => c.id === draft.classId);
  // The draft opens on a ready build, but a background is the player's to pick: until
  // they do, it shows as «—» and the step waits (never a silent default).
  const [bgPicked, setBgPicked] = useState(false);
  const background = bgPicked ? summary.background : null;
  // The pack brings dozens of backgrounds: a search narrows them (name, skill, feat).
  const [bgQuery, setBgQuery] = useState("");
  const shownBackgrounds = useMemo(() => {
    const q = fold(bgQuery.trim());
    return q
      ? backgrounds.filter((bg) =>
          fold([bg.name, ...bg.skills, bg.feat].join(" ")).includes(q)
        )
      : backgrounds;
  }, [backgrounds, bgQuery]);
  // A species is the player's pick too (never a silent default), with its own choices.
  const [speciesPicked, setSpeciesPicked] = useState(false);
  const speciesReady = speciesPicked && speciesStepComplete(draft, facts);
  // How the scores are set; «Valori consigliati» seeds the class's ready-made scores
  // the first time the step opens for that class.
  const [method, setMethod] = useState<AbilityMethod>("suggested");
  const [suggestedFor, setSuggestedFor] = useState<string | null>(null);
  const applySuggested = () => {
    dispatch({ type: "setUsePointBuy", usePointBuy: false });
    const scores = suggestedScores(draft.classId);
    dispatch({ type: "setAbilityScores", abilityScores: scores });
    // An unplaced bonus goes where the suggested build wants it; one placed stays.
    if (Object.keys(draft.bgAsiChoices).length === 0 && facts.backgroundData) {
      dispatch({ type: "switchAbilityBonusMode", mode: "+2/+1" });
      for (const code of suggestedBonus(scores, facts.backgroundData.abilityOptions))
        dispatch({ type: "toggleAbilityBonus", code });
    }
    setSuggestedFor(draft.classId);
  };
  const abilitiesReady =
    facts.abilityBonusValid && (method !== "pointBuy" || facts.pointsRemaining >= 0);
  const go = (to: number) => {
    if (to === ABILITIES && method === "suggested" && suggestedFor !== draft.classId)
      applySuggested();
    if (to >= CHOICES) dispatch({ type: "fillReadyMade" });
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  const blocked =
    (step === CHOICES && !choicesComplete(facts)) ||
    (step === LEVELS && levelled !== null && !levelled.complete) ||
    (step === 1 && !bgPicked) ||
    (step === 2 && !speciesReady) ||
    (step === ABILITIES && !abilitiesReady);
  // A waiting «Avanti» names the open choice by its own label, never another name for
  // it (audit #1489: «lignaggio» for a choice titled otherwise).
  const openLineage = speciesPicked
    ? lineageBundleVMs(draft.raceId, locale).find(
        (b) => !draft.lineageChoices[b.bundleKey]
      )
    : undefined;
  // On «Scelte» the waiting «Avanti» names the first question still owed, as the species
  // step names its choice (D&D Beyond names every unmade choice where it sits)
  const owedLevel = step === LEVELS ? levelled?.steps.at(-1) : undefined;
  const owedQuestion =
    step === CHOICES
      ? choicesSections(draft, facts, locale).find((s) => s.picked.length < s.count)
      : owedLevel
        ? owedLevel.asks.rows.find((r) => r.count > 0 && r.picked.length < r.count)
        : undefined;
  const blockedHint =
    step === CHOICES || step === LEVELS
      ? owedQuestion
        ? t("create.screen.chooseNamed", {
            label: owedLevel
              ? `${t("spells.level", { level: owedLevel.level })} · ${owedQuestion.title}`
              : owedQuestion.title,
          })
        : t(
            step === LEVELS
              ? "create.screen.levels.pending"
              : "create.screen.choices.pending"
          )
      : step === 1
        ? t("create.screen.pickBackground")
        : step === 2
          ? !speciesPicked
            ? t("create.screen.pickSpecies")
            : !facts.lineageComplete
              ? openLineage
                ? t("create.screen.chooseNamed", { label: openLineage.label })
                : t("create.lineageRequired")
              : facts.needsSpeciesSpellAbility && !draft.speciesSpellAbility
                ? t("create.screen.speciesAbilityRequired")
                : facts.isHuman && !draft.humanFeat
                  ? t("create.needHumanFeat")
                  : t("create.screen.speciesPending")
          : !facts.abilityBonusValid
            ? t("create.screen.pickAbilities")
            : t("create.screen.overBudget");
  // Leaving a half-made character asks first (a name typed, a step taken, a pick made).
  const { finishing } = useLeaveConfirm(
    draft.name.trim().length > 0 || step > 0 || bgPicked || speciesPicked,
    { title: t("create.leaveTitle"), message: t("create.leaveMessage") }
  );
  const last = step === steps.length - 1;
  const ready =
    missingCreationRequirements(draft, facts).length === 0 &&
    (levelled === null || levelled.complete);
  const create = async (from = draft, levels = 1) => {
    if (!user || saving) return;
    const ctx = { displayName: user.displayName };
    const built = buildNewCharacter(from, ctx);
    if (!built.ok) {
      setCreateError(t(BUILD_ERROR_KEYS[built.error]));
      return;
    }
    // Above level 1: the same level-1 build, levelled through the level-up's engine.
    const payload =
      levels > 1
        ? startLevelBuild(from, levels, levelAnswers, locale, ctx).payload
        : built.payload;
    if (!payload) return;
    setSaving(true);
    setCreateError(null);
    try {
      // Opens the new sheet at once, online or offline; the draft stays on this device
      // until the server confirms it (#1283).
      const open = (id: string): void => {
        finishing();
        void navigate(`/characters/${id}`);
        window.scrollTo({ top: 0 });
      };
      const id = await createCharacterOffline({
        uid: user.uid,
        payload,
        open,
        t,
      });
      // The kept copy above guards the build; the in-progress form can go.
      clearCreationDraft(user.uid);
      open(id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : t("character.failedCreate"));
      setSaving(false);
    }
  };
  // The open choice in sight and in hand: scrolled to, its first option focused.
  const goToOpen = () => {
    // on «Livelli», the very question the hint names (its anchor in `LevelsStep`)
    const open =
      step === LEVELS && owedLevel && owedQuestion
        ? document.getElementById(`lvl-${String(owedLevel.level)}-${owedQuestion.key}`)
        : step === CHOICES
          ? document.querySelector<HTMLElement>(".f-create-step [data-owed]")
          : document.getElementById("create-open");
    if (!open) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    open.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    open.querySelector<HTMLElement>("button[aria-pressed=false]")?.focus({
      preventScroll: true,
    });
  };
  const nav = (
    <>
      {/* the hint leads to the choice it names, when that choice is on the page */}
      {blocked &&
        ((step === 2 && speciesPicked) || owedQuestion ? (
          <Button kind="quiet" id="create-owed-hint" onClick={goToOpen}>
            {blockedHint}
          </Button>
        ) : (
          <span className="f-help" id="create-owed-hint">
            {blockedHint}
          </span>
        ))}
      {step > 0 && <Button onClick={() => go(step - 1)}>{t("common.back")}</Button>}
      {createError && last && (
        <span className="f-err" role="alert">
          {createError}
        </span>
      )}
      {last ? (
        <Button
          kind="primary"
          disabled={!ready || saving}
          onClick={() => void create(draft, target)}
        >
          {saving
            ? t("create.screen.creating")
            : draft.name.trim()
              ? t("create.screen.createNamed", { name: draft.name.trim() })
              : t("roster.create")}
        </Button>
      ) : (
        <Button
          kind="primary"
          disabled={blocked}
          // dimmed but reachable: a screen reader hears what is still owed (BG3's locked
          // Accept names the missing pick)
          {...(blocked ? { "aria-describedby": "create-owed-hint" } : {})}
          onClick={() => go(step + 1)}
        >
          {t("common.next")}
        </Button>
      )}
    </>
  );
  return (
    <>
      <Room room="armoury" band />
      <main id="main" className="f-page f-create">
        {/* past the first step the phone keeps the header short: the list comes first */}
        <header className="f-ph" data-compact={(!rapid && step > 0) || undefined}>
          <div>
            <h1>{t(rapid ? "create.screen.rapid" : "create.screen.title")}</h1>
            <p>
              {t(
                rapid
                  ? "create.screen.rapidSub"
                  : target > 1
                    ? "create.screen.subtitleLevels"
                    : "create.screen.subtitle"
              )}
            </p>
          </div>
          <div className="f-ph-acts">
            <Button
              kind="ghost"
              icon={rapid ? "g-create" : "g-roll"}
              onClick={() => setParams(rapid ? {} : { rapid: "1" })}
            >
              {t(rapid ? "create.screen.guided" : "create.screen.rapid")}
            </Button>
          </div>
        </header>
        {rapid ? (
          <RapidPanel
            draft={draft}
            cards={cards}
            current={card}
            locale={locale}
            speciesPicked={speciesPicked}
            saving={saving}
            error={createError}
            onClass={(classId) => dispatch({ type: "selectClass", classId })}
            onSpecies={(raceId) => {
              setSpeciesPicked(true);
              dispatch({ type: "selectRace", raceId });
            }}
            onName={(name) => dispatch({ type: "setName", name })}
            onCreate={() => void create(rapidDraft(draft, draft.classId, draft.raceId))}
          />
        ) : (
          <>
            <ol className="f-steps stp" aria-label={t("create.screen.steps")}>
              {steps.map((key, i) => (
                <li key={key} aria-current={i === step ? "step" : undefined}>
                  <button
                    type="button"
                    disabled={i > step}
                    onClick={() => go(i)}
                    aria-label={`${String(i + 1)}. ${t(key)}`}
                  >
                    <span className="f-step-n">{i + 1}</span>
                    <span className="f-step-l">{t(key)}</span>
                  </button>
                </li>
              ))}
              <li className="f-step-of" aria-hidden="true">
                {t("create.screen.of", { total: steps.length })}
              </li>
            </ol>
            <div className="f-create-grid">
              <Panel
                color="res"
                title={t(steps[step] ?? STEPS[0])}
                foot={nav}
                className="f-create-step"
              >
                {step === 0 ? (
                  <>
                    <ClassStep
                      cards={cards}
                      current={card}
                      onPick={(classId) => dispatch({ type: "selectClass", classId })}
                    />
                    {/* D&D Beyond's «Starting level», under the class it applies to */}
                    <div className="f-ask f-create-start">
                      <span className="f-lbl">{t("create.screen.startLevel")}</span>
                      <Stepper
                        value={target}
                        min={1}
                        max={MAX_START_LEVEL}
                        label={t("create.screen.startLevel")}
                        less={t("levelUp.screen.less")}
                        more={t("levelUp.screen.more")}
                        onChange={setTarget}
                      />
                      <p className="f-help">{t("create.screen.startLevelHelp")}</p>
                    </div>
                  </>
                ) : step === 1 ? (
                  <div className="f-ask">
                    <Field
                      label={t("create.screen.searchBackground")}
                      type="search"
                      autoComplete="off"
                      value={bgQuery}
                      onChange={(e) => setBgQuery(e.target.value)}
                    />
                    <div className="f-choices f-create-list">
                      {shownBackgrounds.map((bg) => (
                        <Fragment key={bg.id}>
                          <Choice
                            on={bgPicked && draft.backgroundId === bg.id}
                            onClick={() => {
                              setBgPicked(true);
                              dispatch({ type: "selectBackground", backgroundId: bg.id });
                            }}
                          >
                            <span className="f-row-main">
                              <span className="f-row-t">{bg.name}</span>
                              <span className="f-row-s">
                                {[
                                  new Intl.ListFormat(locale, {
                                    type: "conjunction",
                                  }).format(bg.skills),
                                  t("create.screen.featLine", { feat: bg.feat }),
                                ].join(" · ")}
                              </span>
                            </span>
                          </Choice>
                          {/* the pick explained in place, under its row (D&D Beyond):
                              its own text and what it gives (#1490, #1491) */}
                          {background && draft.backgroundId === bg.id && (
                            <OptionPitch
                              detail={backgroundDetail(draft.backgroundId, locale)}
                              hint={t("create.screen.backgroundHint")}
                            />
                          )}
                        </Fragment>
                      ))}
                    </div>
                  </div>
                ) : step === 2 ? (
                  <SpeciesStep
                    draft={draft}
                    facts={facts}
                    picked={speciesPicked}
                    locale={locale}
                    onPick={(raceId) => {
                      setSpeciesPicked(true);
                      dispatch({ type: "selectRace", raceId });
                    }}
                    dispatch={dispatch}
                  />
                ) : step === 3 ? (
                  <AbilitiesStep
                    draft={draft}
                    facts={facts}
                    method={method}
                    className={summary.className}
                    backgroundName={summary.background ?? ""}
                    onMethod={(m) => {
                      setMethod(m);
                      if (m === "suggested") applySuggested();
                      else
                        dispatch({
                          type: "setUsePointBuy",
                          usePointBuy: m === "pointBuy",
                        });
                    }}
                    dispatch={dispatch}
                  />
                ) : step === CHOICES ? (
                  <ChoicesStep
                    draft={draft}
                    facts={facts}
                    locale={locale}
                    dispatch={dispatch}
                  />
                ) : step === LEVELS && levelled ? (
                  <LevelsStep
                    build={levelled}
                    classId={draft.classId}
                    rolled={hpRolled}
                    answers={levelAnswers}
                    locale={locale}
                    onRolled={(rolled) => {
                      setHpRolled(rolled);
                      // fixed takes the average at every level; rolled starts from it
                      if (!rolled)
                        setLevelAnswers(
                          levelAnswers.map((a) => ({ ...a, rolled: null }))
                        );
                    }}
                    onAnswer={(i, next) =>
                      setLevelAnswers(answersAfterChange(levelAnswers, i, next))
                    }
                    onRoll={(i, face) => {
                      const next = Array.from(
                        { length: Math.max(levelAnswers.length, i + 1) },
                        (_, k) => levelAnswers[k] ?? NO_ANSWERS
                      );
                      next[i] = { ...(next[i] ?? NO_ANSWERS), rolled: face };
                      setLevelAnswers(next);
                    }}
                  />
                ) : step === EQUIPMENT ? (
                  <EquipmentStep
                    draft={draft}
                    facts={facts}
                    locale={locale}
                    backgroundName={summary.background ?? ""}
                    dispatch={dispatch}
                  />
                ) : (
                  <ReviewStep
                    draft={draft}
                    facts={facts}
                    locale={locale}
                    levelled={levelled?.payload ?? null}
                    identity={[
                      `${summary.className} ${String(target)}`,
                      summary.species,
                      summary.background ?? "",
                    ].join(" · ")}
                    dispatch={dispatch}
                    onEdit={() => go(CHOICES)}
                  />
                )}
              </Panel>
              <Panel
                color="grp"
                title={t("create.screen.character")}
                className="f-create-sum"
              >
                <div className="f-create-who">
                  {card && <ClassCrest classId={card.id} size="md" />}
                  <b>
                    {t("create.screen.classLevel", {
                      name: summary.className,
                      level: target,
                    })}
                  </b>
                </div>
                <dl className="f-create-facts">
                  <div>
                    <dt className="f-lbl">{t("stats.hitDie")}</dt>
                    <dd>{summary.hitDie}</dd>
                  </div>
                  <div>
                    <dt className="f-lbl">{t("create.screen.primaryAbility")}</dt>
                    <dd>{summary.primaryAbility}</dd>
                  </div>
                  {summary.armor && (
                    <div>
                      <dt className="f-lbl">{t("equipment.armor")}</dt>
                      <dd>{summary.armor}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="f-lbl">{t("create.backgroundLabel")}</dt>
                    <dd>{background ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="f-lbl">{t("create.speciesLabel")}</dt>
                    <dd>{speciesPicked ? summary.species : "—"}</dd>
                  </div>
                  {step >= CHOICES && (
                    <div>
                      <dt className="f-lbl">{t("character.armorClass")}</dt>
                      <dd>{previewArmorClass(draft, facts)}</dd>
                    </div>
                  )}
                  {/* above level 1, what the levels answered so far have made */}
                  {step >= LEVELS && LEVELS > 0 && levelled?.reached && (
                    <>
                      <div>
                        <dt className="f-lbl">{t("create.screen.hpTitle")}</dt>
                        <dd>{levelled.reached.character.hp.max}</dd>
                      </div>
                      {getClasses(levelled.reached.character)[0]?.subclassId && (
                        <div>
                          <dt className="f-lbl">{t("create.screen.subclassTitle")}</dt>
                          <dd>
                            {subclassName(
                              getClasses(levelled.reached.character)[0]?.subclassId ?? "",
                              locale
                            )}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>
                {/* all six scores from the abilities step on, as the level-up's summary
                    shows them (never one score alone; audit #1492) */}
                {step >= ABILITIES && (
                  <dl className="f-lvl-abil">
                    {abilityTiles(draft, facts).map((a) => (
                      <div key={a.code}>
                        <dt>{t(`abilities.${a.code}_short`)}</dt>
                        {/* past «Livelli», with the increases its levels gave */}
                        <dd>
                          {step >= LEVELS && LEVELS > 0 && levelled?.reached
                            ? levelled.reached.character.abilityScores[a.code]
                            : a.score}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </Panel>
            </div>
          </>
        )}
      </main>
    </>
  );
}

/** «Creazione rapida»: a class card, a species, a name, then «Crea». */
function RapidPanel({
  draft,
  cards,
  current,
  locale,
  speciesPicked,
  saving,
  error,
  onClass,
  onSpecies,
  onName,
  onCreate,
}: {
  draft: CreationDraft;
  cards: ClassCard[];
  current: ClassCard | undefined;
  locale: string;
  speciesPicked: boolean;
  saving: boolean;
  error: string | null;
  onClass: (classId: string) => void;
  onSpecies: (raceId: string) => void;
  onName: (name: string) => void;
  onCreate: () => void;
}) {
  const { t } = useTranslation();
  const species = useMemo(() => speciesRows(locale as Locale), [locale]);
  const name = draft.name.trim();
  const ready = speciesPicked && name !== "";
  return (
    <Panel
      color="res"
      title={t("create.screen.rapid")}
      className="f-create-rapid"
      foot={
        <>
          {!ready && (
            <span className="f-help">
              {t(speciesPicked ? "create.needName" : "create.screen.pickSpecies")}
            </span>
          )}
          {error && (
            <span className="f-err" role="alert">
              {error}
            </span>
          )}
          <Button kind="primary" disabled={!ready || saving} onClick={onCreate}>
            {saving
              ? t("create.screen.creating")
              : name
                ? t("create.screen.createNamed", { name })
                : t("roster.create")}
          </Button>
        </>
      }
    >
      <div className="f-ask">
        <ClassStep cards={cards} current={current} onPick={onClass} />
        <div className="f-ask">
          <span className="f-lbl">{t("create.speciesLabel")}</span>
          <div className="f-choices f-create-list f-create-two">
            {species.map((r) => (
              <Choice
                key={r.id}
                on={speciesPicked && draft.raceId === r.id}
                onClick={() => onSpecies(r.id)}
              >
                <span className="f-row-main">
                  <span className="f-row-t">{r.name}</span>
                  <span className="f-row-s">{r.traits.join("\u00a0· ")}</span>
                </span>
              </Choice>
            ))}
          </div>
        </div>
        <Field
          label={t("create.nameLabel")}
          placeholder={t("create.namePlaceholder")}
          autoComplete="off"
          value={draft.name}
          onChange={(e) => onName(e.target.value)}
        />
        {speciesPicked && (
          <p className="f-help f-rapid-picks">
            {rapidPicksLine(draft, locale as Locale)}
          </p>
        )}
        <p className="f-help">{t("create.screen.rapidNote")}</p>
      </div>
    </Panel>
  );
}

function ClassStep({
  cards,
  current,
  onPick,
}: {
  cards: ClassCard[];
  current: ClassCard | undefined;
  onPick: (classId: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="f-ask f-class-step">
      <div className="f-class-grid">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className={current?.id === c.id ? "f-class-card cc on" : "f-class-card cc"}
            aria-pressed={current?.id === c.id}
            onClick={() => onPick(c.id)}
          >
            <ClassCrest classId={c.id} size="md" />
            <span className="f-class-name">{c.name}</span>
          </button>
        ))}
      </div>
      {current && (
        <blockquote className="f-create-pitch">
          <b>{current.name}</b>
          <p>
            {t(`create.tip_${current.id}`)}{" "}
            <strong>{t(`create.screen.goodIf.${current.id}`)}</strong>
          </p>
        </blockquote>
      )}
    </div>
  );
}

/** Lower case without accents, for a forgiving search. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
