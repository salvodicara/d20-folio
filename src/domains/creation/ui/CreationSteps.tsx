/**
 * Creation steps 3 (Specie) and 4 (Caratteristiche), approved prototypes create-3/4.
 * Species: every species with three of its traits, searchable, then every choice it
 * owes, read from the engine: its lineage, legacy or ancestry, the spellcasting
 * ability its spells use, its traits' picks (Keen Senses, Skillful), and for a
 * Human the Versatile origin feat with that feat's own picks. Abilities: how they're set (suggested, point
 * buy, rolled at the table), six tiles with the score's breakdown, and the
 * background's +2/+1 (or +1/+1/+1) placed on its three abilities.
 */
import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  abilityTiles,
  choiceSlotRows,
  creationReview,
  previewArmorClass,
  signed,
  speciesDetail,
  speciesRows,
  toggleChoicePick,
  type ChoiceSlotRow,
  type OptionDetail,
} from "@/domains/creation/creation-view";
import {
  missingCreationRequirements,
  type CreationDraft,
  type CreationDraftAction,
  type CreationFacts,
} from "@/lib/creation/draft";
import { BlockMarkdown } from "@/components/shared/BlockMarkdown";
import { choicesReview } from "@/domains/creation/choices-view";
import { ChoiceRowChips } from "@/domains/creation/ui/ChoiceRowChips";
import { PickGrid } from "@/domains/spells/ui/PickGrid";
import {
  classStartingEquipment,
  lineageBundleVMs,
  REQUIREMENT_LABEL_KEYS,
  startingEquipmentOptions,
  type StartingOptionVM,
} from "@/lib/views/creation-view";
import { originFeatVMs } from "@/lib/views/feat-pick-view";
import { subclassName } from "@/lib/views/level-up-view";
import { alignmentChoices } from "@/domains/creation/start-level";
import type { NewCharacterPayload } from "@/lib/creation/build";
import { getClasses } from "@/lib/classes";
import type { Locale } from "@/lib/locale";
import type { AbilityCode } from "@/types/ability";
import { Button, Chip, Choice, Field, Stepper } from "@/ui";

export type AbilityMethod = "suggested" | "pointBuy" | "rolled";

/** The three abilities a species' spells may use. */
const SPECIES_SPELL_ABILITIES = ["INT", "WIS", "CHA"] as const;

/** The draft's slots as chip rows; a tap toggles the pick in the draft. */
function SlotChips({
  rows,
  draft,
  dispatch,
}: {
  rows: readonly ChoiceSlotRow[];
  draft: CreationDraft;
  dispatch: (action: CreationDraftAction) => void;
}) {
  return (
    <ChoiceRowChips
      rows={rows}
      onToggle={(row, id) =>
        dispatch({
          type: "setChoicePicks",
          picks: toggleChoicePick(draft.choicePicks, row, id),
        })
      }
    />
  );
}

/**
 * The option picked, explained as D&D Beyond opens it in place under its row (#1491):
 * its own text, what it gives (skills, tool, feat with its gist, abilities; or size,
 * speed, traits), then the step's general rule in one line. The row above already
 * names it, so the name is not repeated here.
 */
export function OptionPitch({ detail, hint }: { detail: OptionDetail; hint: string }) {
  const { t } = useTranslation();
  return (
    <div className="f-create-pitch" aria-live="polite">
      {detail.description && <p>{detail.description}</p>}
      <dl className="f-create-facts f-create-pitch-facts">
        {detail.facts.map((f) => (
          <div key={f.label}>
            <dt className="f-lbl">{f.label}</dt>
            <dd>
              {f.value}
              {f.note && <span className="f-row-s">{f.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {/* every trait by name, its text one tap away (D&D Beyond's trait list) */}
      {detail.traits && detail.traits.length > 0 && (
        <div className="f-lvl-reveal">
          <span className="f-lbl">{t("pdf.sheet.speciesTraits")}</span>
          {detail.traits.map((tr) => (
            <details key={tr.name}>
              <summary>{tr.name}</summary>
              {tr.text && <BlockMarkdown className="f-prose" text={tr.text} />}
            </details>
          ))}
        </div>
      )}
      <p className="f-help">{hint}</p>
    </div>
  );
}

/** Lower case without accents, for a forgiving search. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function SpeciesStep({
  draft,
  facts,
  picked,
  locale,
  onPick,
  dispatch,
}: {
  draft: CreationDraft;
  facts: CreationFacts;
  picked: boolean;
  locale: Locale;
  onPick: (raceId: string) => void;
  dispatch: (action: CreationDraftAction) => void;
}) {
  const { t } = useTranslation();
  const rows = useMemo(() => speciesRows(locale), [locale]);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q
      ? rows.filter((r) => fold([r.name, ...r.traits].join(" ")).includes(q))
      : rows;
  }, [rows, query]);
  const current = picked ? rows.find((r) => r.id === draft.raceId) : undefined;
  const bundles = picked ? lineageBundleVMs(draft.raceId, locale) : [];
  const feats = useMemo(
    () =>
      facts.isHuman
        ? originFeatVMs(
            locale,
            new Set(facts.backgroundFeat ? [facts.backgroundFeat] : [])
          )
        : [],
    [facts.isHuman, facts.backgroundFeat, locale]
  );
  const owned = {
    skills: new Set([...facts.backgroundSkillIds, ...draft.classSkills]),
    spells: new Set([...draft.cantrips, ...draft.spells]),
  };
  const speciesSlots = picked
    ? choiceSlotRows(facts.speciesChoiceSlots, draft.choicePicks, owned, locale)
    : [];
  const featSlots = picked
    ? choiceSlotRows(facts.humanFeatSlots, draft.choicePicks, owned, locale)
    : [];
  // The pick opens in place (D&D Beyond's builder): every choice it owes, then its own
  // text and what it gives, right under its row, never under a list (#1489-#1491).
  const open = current && (
    <div id="create-open" className="f-create-open">
      {bundles.map((b) => (
        <div key={b.bundleKey} className="f-ask">
          <span className="f-lbl">{b.label}</span>
          <div className="f-chips">
            {b.options.map((o) => (
              <Chip
                key={o.id}
                pressed={draft.lineageChoices[b.bundleKey] === o.id}
                onClick={() =>
                  dispatch({
                    type: "setLineageChoice",
                    bundleKey: b.bundleKey,
                    optionId: o.id,
                  })
                }
              >
                {o.label}
              </Chip>
            ))}
          </div>
        </div>
      ))}
      {picked && facts.needsSpeciesSpellAbility && (
        <div className="f-ask">
          <span className="f-lbl">{t("create.screen.speciesAbility")}</span>
          <p className="f-help">{t("create.screen.speciesAbilityHint")}</p>
          <div className="f-chips">
            {SPECIES_SPELL_ABILITIES.map((code) => (
              <Chip
                key={code}
                pressed={draft.speciesSpellAbility === code}
                onClick={() =>
                  dispatch({ type: "setSpeciesSpellAbility", ability: code })
                }
              >
                {t(`abilities.${code}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <SlotChips rows={speciesSlots} draft={draft} dispatch={dispatch} />
      {picked && facts.isHuman && (
        <div className="f-ask">
          <span className="f-lbl">{t("create.humanVersatileLabel")}</span>
          <p className="f-help">{t("create.humanVersatileHint")}</p>
          <PickGrid
            label={t("create.humanVersatileLabel")}
            options={feats.map((f) => ({ id: f.id, label: f.name }))}
            picked={draft.humanFeat ? [draft.humanFeat] : []}
            art="feat"
            info="feat"
            count={1}
            locale={locale}
            onToggle={(featId) => dispatch({ type: "setHumanFeat", featId })}
          />
          <SlotChips rows={featSlots} draft={draft} dispatch={dispatch} />
        </div>
      )}
      {/* what it is and gives, after what it still owes: the reason «Avanti» waits
          stays in sight (#1489) */}
      <OptionPitch
        detail={speciesDetail(current.id, locale)}
        hint={t("create.screen.speciesNote")}
      />
    </div>
  );
  return (
    <div className="f-ask">
      <Field
        label={t("create.screen.searchSpecies")}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="f-choices f-create-list f-create-two">
        {shown.map((r) => (
          <Fragment key={r.id}>
            <Choice on={picked && draft.raceId === r.id} onClick={() => onPick(r.id)}>
              <span className="f-row-main">
                <span className="f-row-t">{r.name}</span>
                <span className="f-row-s">{r.traits.join("\u00a0· ")}</span>
              </span>
            </Choice>
            {current?.id === r.id && open}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export function AbilitiesStep({
  draft,
  facts,
  method,
  className,
  backgroundName,
  onMethod,
  dispatch,
}: {
  draft: CreationDraft;
  facts: CreationFacts;
  method: AbilityMethod;
  className: string;
  backgroundName: string;
  onMethod: (method: AbilityMethod) => void;
  dispatch: (action: CreationDraftAction) => void;
}) {
  const { t } = useTranslation();
  const tiles = abilityTiles(draft, facts);
  const eligible: ReadonlyArray<AbilityCode> = facts.backgroundData?.abilityOptions ?? [];
  const setScore = (code: AbilityCode, value: number) =>
    dispatch({
      type: "setAbilityScores",
      abilityScores: { ...draft.abilityScores, [code]: value },
    });
  const bonusHint =
    draft.bgAsiMode === "+1/+1/+1"
      ? t("create.bgAsiSelect3")
      : Object.values(draft.bgAsiChoices).includes(2)
        ? t("create.bgAsiSelectSecond")
        : t("create.bgAsiSelectFirst");
  return (
    <div className="f-ask">
      <span className="f-lbl">{t("create.screen.howTitle")}</span>
      <div className="f-chips">
        {(["suggested", "pointBuy", "rolled"] as const).map((m) => (
          <Chip key={m} pressed={method === m} onClick={() => onMethod(m)}>
            {t(
              m === "suggested"
                ? "create.screen.methodSuggested"
                : m === "pointBuy"
                  ? "create.pointBuy"
                  : "create.screen.methodRolled"
            )}
          </Chip>
        ))}
      </div>
      <div className="f-abil-grid" data-edit={method !== "suggested" || undefined}>
        {tiles.map((tile) => (
          <div
            key={tile.code}
            className="f-abil-tile"
            data-primary={
              facts.classTable?.primaryAbility.includes(tile.code) || undefined
            }
          >
            <span className="f-lbl">{t(`abilities.${tile.code}`)}</span>
            <b className="f-abil-mod">{signed(tile.mod)}</b>
            <span className="f-abil-sum">
              {tile.bonus > 0
                ? `${String(tile.base)} + ${String(tile.bonus)} = ${String(tile.score)}`
                : String(tile.score)}
            </span>
            {method !== "suggested" && (
              <Stepper
                value={tile.base}
                min={method === "pointBuy" ? 8 : 3}
                max={method === "pointBuy" ? 15 : 18}
                label={t("create.abilityScoreInput", {
                  ability: t(`abilities.${tile.code}`),
                })}
                less={t("common.decrease")}
                more={t("common.increase")}
                onChange={(v) => setScore(tile.code, v)}
              />
            )}
          </div>
        ))}
      </div>
      {method === "pointBuy" && (
        <p className="f-help" role="status">
          {`${t("create.screen.pointsLeft", { count: facts.pointsRemaining })} · ${t("create.screen.pointBuyHint")}`}
        </p>
      )}
      {method === "rolled" && <p className="f-help">{t("create.screen.rolledHint")}</p>}
      {method === "suggested" && (
        <blockquote className="f-create-pitch">
          <b>
            {t("create.screen.suggestedTitle", {
              values: Object.values(draft.abilityScores)
                .sort((a, b) => b - a)
                .join(", "),
            })}
          </b>
          <p>{t("create.screen.suggestedHint", { class: className })}</p>
        </blockquote>
      )}
      {facts.backgroundData && (
        <div className="f-ask">
          <span className="f-lbl">{t("create.titleBgAsi")}</span>
          <p className="f-help">
            {t("create.bgAsiEligible", {
              background: backgroundName,
              a: t(`abilities.${eligible[0] ?? "STR"}`),
              b: t(`abilities.${eligible[1] ?? "DEX"}`),
              c: t(`abilities.${eligible[2] ?? "CON"}`),
            })}
          </p>
          <div className="f-chips" role="group" aria-label={t("create.bgAsiModeLabel")}>
            {(["+2/+1", "+1/+1/+1"] as const).map((mode) => (
              <Chip
                key={mode}
                pressed={draft.bgAsiMode === mode}
                onClick={() => dispatch({ type: "switchAbilityBonusMode", mode })}
              >
                {t(mode === "+2/+1" ? "create.bgAsiMode21" : "create.bgAsiMode111")}
              </Chip>
            ))}
          </div>
          <div className="f-chips">
            {eligible.map((code) => {
              const bonus = draft.bgAsiChoices[code] ?? 0;
              return (
                <Chip
                  key={code}
                  pressed={bonus > 0}
                  onClick={() => dispatch({ type: "toggleAbilityBonus", code })}
                >
                  {bonus > 0
                    ? `${t(`abilities.${code}`)} ${signed(bonus)}`
                    : t(`abilities.${code}`)}
                </Chip>
              );
            })}
          </div>
          {!facts.abilityBonusValid && <p className="f-help">{bonusHint}</p>}
        </div>
      )}
    </div>
  );
}

/** One package per row; the gold-only one says its purse. */
function packageRows(
  options: readonly StartingOptionVM[],
  t: (key: string, args?: Record<string, string | number>) => string
) {
  const gp = t("equipment.currencyAbbr.gp");
  // Each package named by what it is (D&D Beyond's «Starting Equipment»), never
  // «Opzione A/B»: the kit, or the coins alone (audit #1492).
  const kits = options.filter((o) => o.items.length > 0).length;
  return options.map((opt) => {
    const items = opt.items.map((item) =>
      item.placeholder
        ? t(`create.equipToolChoice_${item.placeholder}`)
        : item.quantity > 1
          ? `${item.label} ×${String(item.quantity)}`
          : item.label
    );
    return {
      label: opt.label,
      title:
        opt.items.length === 0
          ? t("create.equipCoinsOnly", { gold: opt.gold, gp })
          : kits > 1
            ? t("create.equipKitWith", { item: items[0] ?? opt.label })
            : t("create.equipKit"),
      line: [
        ...items,
        ...(opt.gold > 0 && items.length > 0 ? [`${String(opt.gold)} ${gp}`] : []),
      ].join(", "),
    };
  });
}

/** Step 6: the class's package and the background's, then what the Armor Class comes to. */
export function EquipmentStep({
  draft,
  facts,
  locale,
  backgroundName,
  dispatch,
}: {
  draft: CreationDraft;
  facts: CreationFacts;
  locale: Locale;
  backgroundName: string;
  dispatch: (action: CreationDraftAction) => void;
}) {
  const { t } = useTranslation();
  const classRows = packageRows(
    classStartingEquipment(draft.classId, locale, facts.classToolChoice),
    t
  );
  const bgRows = packageRows(
    startingEquipmentOptions(
      facts.backgroundEquipmentOptions,
      locale,
      facts.bgToolChoice
    ),
    t
  );
  const group = (
    heading: string,
    rows: ReturnType<typeof packageRows>,
    chosen: string,
    choose: (label: string) => void
  ) =>
    rows.length > 0 && (
      <div className="f-ask">
        <span className="f-lbl">{heading}</span>
        <div className="f-choices">
          {rows.map((row) => (
            <Choice
              key={row.label}
              on={chosen === row.label}
              onClick={() => choose(row.label)}
            >
              <span className="f-row-main">
                <span className="f-row-t">{row.title}</span>
                {row.line && <span className="f-row-s">{row.line}</span>}
              </span>
            </Choice>
          ))}
        </div>
      </div>
    );
  return (
    <div className="f-ask">
      {group(t("create.equipFromClass"), classRows, facts.classEquipLabel, (label) =>
        dispatch({ type: "setClassEquipment", label })
      )}
      {group(
        `${t("create.equipFromBackground")} (${backgroundName})`,
        bgRows,
        facts.bgEquipLabel,
        (label) => dispatch({ type: "setBackgroundEquipment", label })
      )}
      <blockquote className="f-create-pitch">
        <b>{t("create.screen.acTitle", { ac: previewArmorClass(draft, facts) })}</b>
        <p>{t("create.screen.acHint")}</p>
      </blockquote>
    </div>
  );
}

/** Step 7: the name, then what the character is made of, and anything still owed. */
export function ReviewStep({
  draft,
  facts,
  locale,
  identity,
  levelled = null,
  dispatch,
  onEdit,
}: {
  draft: CreationDraft;
  facts: CreationFacts;
  locale: Locale;
  /** «Chierico 1 · Nano · Accolito». */
  identity: string;
  /** Above level 1: the character the «Livelli» step made (its Hit Points, Armor
   *  Class and subclass are the ones saved). */
  levelled?: NewCharacterPayload | null;
  dispatch: (action: CreationDraftAction) => void;
  /** Back to the «Scelte» step. */
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const own = creationReview(draft, facts, locale);
  const review = levelled
    ? {
        ...own,
        hp: levelled.character.hp.max,
        ac: levelled.character.ac,
        subclassLevel: null,
      }
    : own;
  const subclassId = levelled ? getClasses(levelled.character)[0]?.subclassId : undefined;
  const missing = missingCreationRequirements(draft, facts);
  const row = (title: string, detail?: string) => (
    <div className="f-row">
      <span className="f-row-main">
        <span className="f-row-t">{title}</span>
        {detail && <span className="f-row-s">{detail}</span>}
      </span>
    </div>
  );
  return (
    <div className="f-ask">
      <Field
        label={t("create.nameLabel")}
        placeholder={t("create.namePlaceholder")}
        autoComplete="off"
        value={draft.name}
        onChange={(e) => dispatch({ type: "setName", name: e.target.value })}
        data-autofocus
      />
      {/* the alignment grid the Bio tab uses: law across, good to evil down, then
          «Nessuno» (BG3 never asks it; the sheet can set it later) */}
      <div className="f-field" role="group" aria-label={t("lore.alignment")}>
        <span className="f-lbl">{t("lore.alignment")}</span>
        <div className="f-align">
          {alignmentChoices(locale).map((a) => (
            <Choice
              key={a.id || "none"}
              color="abi"
              on={draft.alignment === a.id}
              onClick={() => dispatch({ type: "setAlignment", alignment: a.id })}
            >
              {a.label}
            </Choice>
          ))}
        </div>
      </div>
      <div className="f-create-review">
        {row(
          identity,
          subclassId
            ? subclassName(subclassId, locale)
            : review.subclassLevel === null
              ? undefined
              : t("create.screen.subclassAt", { level: review.subclassLevel })
        )}
        {row(
          [
            `${t("play.hpTitle")} ${String(review.hp)}`,
            t("create.screen.acTitle", { ac: review.ac }),
            `${t("character.speed")} ${review.speed}`,
          ].join(" · ")
        )}
        {/* The picks of the «Scelte» step, grouped as it asks them, one line per
            question, each group one tap from the step to change it (D&D Beyond's
            summary links back to each choice). */}
        {choicesReview(draft, facts, locale, review.skills).map((r) => (
          <div key={r.group} className="f-row">
            <span className="f-row-main">
              <span className="f-row-t">{r.title}</span>
              {r.lines.map((line) => (
                <span key={line} className="f-row-s f-create-review-line">
                  {line}
                </span>
              ))}
            </span>
            <Button
              kind="ghost"
              aria-label={`${t("common.edit")} ${r.title}`}
              onClick={onEdit}
            >
              {t("common.edit")}
            </Button>
          </div>
        ))}
      </div>
      {missing.length > 0 ? (
        <div className="f-note" role="status">
          <b>{t("create.missingTitle")}</b>{" "}
          {missing.map((m) => t(REQUIREMENT_LABEL_KEYS[m.key])).join(" · ")}
        </div>
      ) : (
        <p className="f-help">{t("create.screen.rulesNote")}</p>
      )}
    </div>
  );
}
