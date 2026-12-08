/**
 * The creation «Scelte» step: every pick the class, background and species ask for,
 * as one question each, grouped (class features, skills, spells, languages). Each
 * question carries the count the rules give, the options they allow, the picks
 * the draft holds (the ready-made ones until the player changes them), and a plain
 * explanation of what it is, as D&D Beyond's builder explains each choice.
 *
 * Every pick lands in the draft field the ready-made fill writes (`classSkills`,
 * `cantrips`, `spells`, `languagePicks`, `choicePicks`, `classPicks`,
 * `lineageChoices`): the stored character keeps its shape.
 *
 * Pure: no React; names resolve in the reader's language.
 */
import i18n from "i18next";

import { spells as allSpells } from "@/data/spells";
import { hasSrd, localizeSrd } from "@/i18n/resolver";
import type { InfoKind } from "@/domains/spells/option-info";
import {
  choiceSlotRows,
  classChoiceSections,
  toggleChoicePick,
  toggleCount,
  type ChoiceSlotRow,
} from "@/domains/creation/creation-view";
import type { ClassChoicePicks } from "@/lib/creation/class-choices";
import {
  SPECIES_SLOT_PREFIX,
  ORIGIN_LANGUAGE_SLOT_ID,
  ORIGIN_LANGUAGE_SLOTS,
} from "@/lib/creation-choices";
import {
  slotsWithPrefix,
  type CreationDraft,
  type CreationDraftAction,
  type CreationFacts,
} from "@/lib/creation/draft";
import { draftGrantedSpellIds } from "@/lib/creation/granted-spells";
import type { FeatureChoiceSlots } from "@/lib/feature-choices";
import type { Locale } from "@/lib/locale";
import { togglePick } from "@/lib/creation/picks";
import { classSkillPool } from "@/lib/quickbuild";
import { byLevelThenName, spellPickVM } from "@/lib/views/spell-pick-view";
import type { ArtKind } from "@/ui";

export type ChoicesGroup = "class" | "skills" | "spells" | "languages";

/** Where a section's pick is stored. */
type Target =
  | { to: "bundle"; bundleKey: string }
  | { to: "classPick"; kind: keyof ClassChoicePicks }
  | { to: "classSkills" }
  | { to: "cantrips" }
  | { to: "spells" }
  | { to: "languages" }
  | { to: "slot"; row: ChoiceSlotRow };

/** One question of the step. */
export interface ChoicesSection {
  /** Stable: `bundle:<key>`, `classPick:<kind>`, `classSkills`, `cantrips`,
   *  `spells`, `languages`, `slot:<kind>:<slotId>`. */
  key: string;
  group: ChoicesGroup;
  title: string;
  /** What the choice is, in plain words. */
  help: string;
  count: number;
  picked: readonly string[];
  options: ReadonlyArray<{ id: string; label: string }>;
  /** How the options draw: spells (art, filters), named tiles, or chips. */
  look: "spells" | "tiles" | "chips";
  art?: ArtKind;
  info?: InfoKind;
  target: Target;
}

const CLASS_PICK_ORDER = [
  "fightingStyles",
  "weaponMasteries",
  "invocations",
  "metamagic",
  "expertise",
] as const;

/** The class feature behind each class pick (`<class>-<suffix>`), for its gist. */
const CLASS_PICK_FEATURE: Record<keyof ClassChoicePicks, string> = {
  fightingStyles: "fighting-style",
  weaponMasteries: "weapon-mastery",
  invocations: "eldritch-invocations",
  metamagic: "metamagic",
  expertise: "expertise",
};

const CLASS_PICK_LOOK: Record<
  keyof ClassChoicePicks,
  Pick<ChoicesSection, "look" | "art" | "info">
> = {
  fightingStyles: { look: "tiles", art: "feat", info: "feat" },
  weaponMasteries: { look: "tiles", art: "equipment", info: "weapon" },
  invocations: { look: "tiles", info: "invocation" },
  metamagic: { look: "tiles", info: "metamagic" },
  expertise: { look: "chips", info: "skill" },
};

/** A class pick named as a noun («Stile di Combattimento», «Padronanza d'Armi»). */
export function classPickNoun(kind: keyof ClassChoicePicks, locale: Locale): string {
  const t = i18n.getFixedT(locale);
  return {
    fightingStyles: t("feats.category_fighting-style"),
    weaponMasteries: t("character.weaponMastery"),
    invocations: t("invocations.section"),
    metamagic: t("metamagic.section"),
    expertise: t("abilities.legendExpertise"),
  }[kind];
}

/** A class feature's gist (or its text when it has none); "" when unknown. */
function featureText(id: string, locale: Locale, prefer: "gist" | "description") {
  for (const field of [prefer, prefer === "gist" ? "description" : "gist"])
    if (hasSrd("class-feature", id, field, locale))
      return localizeSrd("class-feature", id, field, locale);
  return "";
}

/** The name of what confers a choice slot: a feat, a background, a class, a feature. */
export function slotSourceName(slotId: string, locale: Locale): string {
  const source = slotId.split("::")[0] ?? "";
  if (source.startsWith("class:"))
    return localizeSrd("class", source.slice("class:".length), "name", locale);
  for (const kind of ["feat", "background", "class-feature"] as const)
    if (hasSrd(kind, source, "name", locale))
      return localizeSrd(kind, source, "name", locale);
  return "";
}

/** The class-side slots the step asks: not the species' (the Specie step asks those),
 *  not a class bundle's (asked under its bundle). */
function stepSlots(facts: CreationFacts): FeatureChoiceSlots {
  const bundles = facts.classNeeds.bundleKeys.map((k) => `${k}:`);
  const keep = <T extends { slotId: string }>(list: T[]) =>
    list.filter(
      (s) =>
        !s.slotId.startsWith(SPECIES_SLOT_PREFIX) &&
        !bundles.some((b) => s.slotId.startsWith(b))
    );
  const o = facts.otherChoiceSlots;
  return {
    skill: keep(o.skill),
    tool: keep(o.tool),
    skillOrTool: keep(o.skillOrTool),
    language: keep(o.language),
    spell: keep(o.spell),
    expertise: keep(o.expertise),
    feat: [],
  };
}

const SLOT_GROUP: Record<ChoiceSlotRow["kind"], ChoicesGroup> = {
  skill: "skills",
  tool: "skills",
  skillOrTool: "skills",
  expertise: "skills",
  spell: "spells",
  language: "languages",
};

/** What a slot asks for, as a noun («Trucchetti», «Strumento»). */
function slotNoun(row: ChoiceSlotRow, locale: Locale): string {
  const t = i18n.getFixedT(locale);
  switch (row.kind) {
    case "spell":
      return row.options.every((o) => SPELL_LEVEL.get(o.id) === 0)
        ? t("spells.cantrips")
        : t("create.stepSpells");
    case "tool":
      return t("items.kind_tool");
    case "language":
      return t("create.stepLanguages");
    case "expertise":
      return t("abilities.legendExpertise");
    default:
      return t("character.skills");
  }
}

const SPELL_LEVEL = new Map(allSpells.map((sp) => [sp.id, sp.level]));

/**
 * A slot row as a section, titled by what confers it and what it asks
 * («Iniziato alla Magia (Chierico) · Trucchetti»); its rubric («Scegli 2 trucchetti
 * da Chierico») and the feat's gist explain it.
 */
function slotSection(
  row: ChoiceSlotRow,
  group: ChoicesGroup,
  locale: Locale,
  source = slotSourceName(row.slotId, locale)
): ChoicesSection {
  const sourceId = row.slotId.split("::")[0] ?? "";
  const gist = hasSrd("feat", sourceId, "gist", locale)
    ? localizeSrd("feat", sourceId, "gist", locale)
    : "";
  const noun = slotNoun(row, locale);
  return {
    key: `slot:${row.kind}:${row.slotId}`,
    group,
    title: source ? `${source} · ${noun}` : noun,
    help: [row.title, gist].filter(Boolean).join(". "),
    count: row.amount,
    picked: row.picked,
    options: row.options,
    look: row.kind === "spell" ? "spells" : "chips",
    info:
      row.kind === "skill" || row.kind === "expertise"
        ? "skill"
        : row.kind === "language"
          ? "language"
          : row.kind === "tool"
            ? "tool"
            : undefined,
    target: { to: "slot", row },
  };
}

/** The class's own spells the build doesn't already get, `pick` levels only. */
function classSpellOptions(
  draft: CreationDraft,
  facts: CreationFacts,
  pick: (level: number) => boolean,
  locale: Locale
) {
  const granted = draftGrantedSpellIds(draft, facts.raceData?.id ?? draft.raceId);
  return allSpells
    .filter((s) => s.classes.includes(draft.classId) && pick(s.level))
    .filter((s) => !granted.has(s.id))
    .map((s) => spellPickVM(s, locale))
    .sort(byLevelThenName(locale))
    .map((vm) => ({ id: vm.id, label: vm.name }));
}

export function choicesSections(
  draft: CreationDraft,
  facts: CreationFacts,
  locale: Locale
): ChoicesSection[] {
  const t = i18n.getFixedT(locale);
  const className = localizeSrd("class", draft.classId, "name", locale);
  const and = new Intl.ListFormat(locale, { type: "conjunction" });
  const out: ChoicesSection[] = [];
  const owned = {
    skills: new Set([...facts.backgroundSkillIds, ...draft.classSkills]),
    spells: new Set([...draft.cantrips, ...draft.spells]),
  };

  // ── Class features: its bundles (with their own picks), then its picks ─────
  const classSections = classChoiceSections(draft, facts, locale);
  for (const s of classSections) {
    if (s.kind !== "bundle") continue;
    out.push({
      key: `bundle:${s.bundleKey}`,
      group: "class",
      title: s.title,
      help: featureText(s.sourceId, locale, "description"),
      count: 1,
      picked: s.picked ? [s.picked] : [],
      options: s.options,
      look: "chips",
      target: { to: "bundle", bundleKey: s.bundleKey },
    });
    for (const row of choiceSlotRows(
      slotsWithPrefix(facts.otherChoiceSlots, `${s.bundleKey}:`),
      draft.choicePicks,
      { skills: owned.skills, spells: new Set(draft.cantrips) },
      locale
    ))
      out.push(
        slotSection(
          row,
          "class",
          locale,
          s.options.find((o) => o.id === s.picked)?.label ?? s.title
        )
      );
  }
  for (const kind of CLASS_PICK_ORDER) {
    const s = classSections.find((c) => c.kind === kind);
    if (!s || s.kind === "bundle") continue;
    out.push({
      key: `classPick:${kind}`,
      group: kind === "expertise" ? "skills" : "class",
      title: classPickNoun(kind, locale),
      help: featureText(`${draft.classId}-${CLASS_PICK_FEATURE[kind]}`, locale, "gist"),
      count: s.count,
      picked: s.picked,
      options: [...s.options].sort((a, b) => a.label.localeCompare(b.label, locale)),
      ...CLASS_PICK_LOOK[kind],
      target: { to: "classPick", kind },
    });
  }

  // ── Skills: the class's, Expertise, then tools and the rest ───────────────
  if (facts.classSkillCount > 0) {
    const bgSkills = facts.backgroundSkillIds.map((id) => t(`skills.${id}`));
    out.push({
      key: "classSkills",
      group: "skills",
      title: t("create.screen.choices.classSkills"),
      help: t("create.screen.choices.classSkillsHelp", {
        count: facts.classSkillCount,
        skills: and.format(bgSkills),
        class: className,
      }),
      count: facts.classSkillCount,
      picked: draft.classSkills,
      options: classSkillPool(draft.classId, draft.backgroundId).map((id) => ({
        id,
        label: t(`skills.${id}`),
      })),
      look: "chips",
      info: "skill",
      target: { to: "classSkills" },
    });
  }
  const rows = choiceSlotRows(stepSlots(facts), draft.choicePicks, owned, locale);
  for (const row of rows.filter((r) => SLOT_GROUP[r.kind] === "skills"))
    out.push(slotSection(row, "skills", locale));

  // ── Spells: the class's cantrips and spells, then a feat's ─────────────────
  if (facts.hasClassSpellPicks && facts.cantripsNeeded > 0) {
    out.push({
      key: "cantrips",
      group: "spells",
      title: t("spells.cantrips"),
      help: t("create.screen.choices.cantripsHelp"),
      count: facts.cantripsNeeded,
      picked: draft.cantrips,
      options: classSpellOptions(draft, facts, (lv) => lv === 0, locale),
      look: "spells",
      target: { to: "cantrips" },
    });
  }
  if (facts.hasClassSpellPicks && facts.spellsNeeded > 0) {
    const book = facts.spellsNeeded > facts.preparedNeeded;
    out.push({
      key: "spells",
      group: "spells",
      title: t(book ? "create.screen.choices.spellbook" : "create.screen.preparedSpells"),
      help: book
        ? t("create.spellbookLabel", {
            count: facts.spellsNeeded,
            prepared: facts.preparedNeeded,
          })
        : t("create.screen.choices.preparedHelp"),
      count: facts.spellsNeeded,
      picked: draft.spells,
      options: classSpellOptions(
        draft,
        facts,
        (lv) => lv > 0 && lv <= facts.maxSpellLevel,
        locale
      ),
      look: "spells",
      target: { to: "spells" },
    });
  }
  for (const row of rows.filter((r) => r.kind === "spell"))
    out.push(slotSection(row, "spells", locale));

  // ── Languages: Common and two more, then any a class feature gives ─────────
  out.push({
    key: "languages",
    group: "languages",
    title: t("create.stepLanguages"),
    help: t("create.screen.choices.languagesHelp"),
    count: ORIGIN_LANGUAGE_SLOTS[0]?.amount ?? 2,
    picked: draft.languagePicks[ORIGIN_LANGUAGE_SLOT_ID] ?? [],
    options: (ORIGIN_LANGUAGE_SLOTS[0]?.options ?? []).map((id) => ({
      id,
      label: localizeSrd("language", id, "name", locale),
    })),
    look: "chips",
    info: "language",
    target: { to: "languages" },
  });
  for (const row of rows.filter((r) => r.kind === "language"))
    out.push(slotSection(row, "languages", locale));
  // Group by group; the class's own skills open theirs, Expertise right after.
  const rank = (s: ChoicesSection) =>
    GROUP_ORDER.indexOf(s.group) * 10 +
    (s.key === "classSkills" ? 0 : s.key === "classPick:expertise" ? 1 : 2);
  // A feat's gist explains its first question only (Magic Initiate asks two).
  const explained = new Set<string>();
  return out
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map(({ s }) => {
      if (s.target.to !== "slot") return s;
      const source = s.target.row.slotId.split("::")[0] ?? "";
      if (!explained.has(source)) {
        explained.add(source);
        return s;
      }
      return { ...s, help: s.target.row.title };
    });
}

export const GROUP_ORDER: readonly ChoicesGroup[] = [
  "class",
  "skills",
  "spells",
  "languages",
];

/** The draft change one tap on `id` makes in `section`. */
export function choicesSectionAction(
  draft: CreationDraft,
  section: ChoicesSection,
  id: string
): CreationDraftAction {
  const target = section.target;
  switch (target.to) {
    case "bundle":
      return { type: "setLineageChoice", bundleKey: target.bundleKey, optionId: id };
    case "classPick":
      return {
        type: "setClassPick",
        kind: target.kind,
        ids: toggleCount(section.picked, id, section.count),
      };
    case "classSkills":
      return { type: "toggleClassSkill", skillId: id };
    case "cantrips":
    case "spells":
      return {
        type: "toggleClassSpell",
        list: target.to,
        spellId: id,
        limit: section.count,
      };
    case "languages":
      return {
        type: "setLanguagePicks",
        picks: {
          ...draft.languagePicks,
          [ORIGIN_LANGUAGE_SLOT_ID]: togglePick(section.picked, id, section.count),
        },
      };
    case "slot":
      return {
        type: "setChoicePicks",
        picks: toggleChoicePick(draft.choicePicks, target.row, id),
      };
  }
}

/** Every question of the step is answered: «Avanti» may go on. */
export function choicesComplete(facts: CreationFacts): boolean {
  return (
    facts.classChoicesComplete &&
    facts.skillsComplete &&
    (!facts.hasClassSpellPicks || (facts.cantripsComplete && facts.spellsComplete)) &&
    facts.languagesComplete &&
    facts.otherChoicesComplete
  );
}

/** One group of the Riepilogo: its name and what was picked in it. */
export interface ChoicesReviewRow {
  group: ChoicesGroup;
  title: string;
  /** One line per question: «Trucchetti: Guida, Luce», then the next. */
  lines: string[];
}

export const GROUP_TITLE: Record<ChoicesGroup, string> = {
  class: "create.screen.choices.groupClass",
  skills: "create.screen.choices.groupSkills",
  spells: "create.stepSpells",
  languages: "create.stepLanguages",
};

/**
 * The Riepilogo's picks, grouped as the step asks them: each group one row, each
 * question a «Name: picks» part («Ordine Divino: Protettore · Stile di
 * Combattimento: Difesa»). The skills row opens on every skill the character is
 * proficient in, the languages row on Common.
 */
export function choicesReview(
  draft: CreationDraft,
  facts: CreationFacts,
  locale: Locale,
  /** Every skill proficiency, named (the Riepilogo's own list). */
  skills: readonly string[]
): ChoicesReviewRow[] {
  const t = i18n.getFixedT(locale);
  const and = new Intl.ListFormat(locale, { type: "conjunction" });
  const name = (s: ChoicesSection) =>
    s.target.to === "slot"
      ? slotSourceName(s.target.row.slotId, locale) || s.title
      : s.title;
  const sections = choicesSections(draft, facts, locale);
  return GROUP_ORDER.flatMap((group): ChoicesReviewRow[] => {
    // «Name: picks», the picks of two questions with one name together.
    const parts = new Map<string | null, string[]>();
    if (group === "skills") parts.set(null, [...skills]);
    if (group === "languages")
      parts.set(null, [localizeSrd("language", "common", "name", locale)]);
    for (const s of sections.filter((x) => x.group === group)) {
      // A skill already in the proficiency list is not named twice.
      const names = s.picked
        .map((id) => s.options.find((o) => o.id === id)?.label ?? id)
        .filter(
          (n) => group !== "skills" || s.key.includes("expertise") || !skills.includes(n)
        );
      const key = group === "languages" ? null : name(s);
      parts.set(key, [...(parts.get(key) ?? []), ...names]);
    }
    const lines = [...parts]
      .filter(([, names]) => names.length > 0)
      .map(([key, names]) =>
        key === null ? and.format(names) : `${key}: ${and.format(names)}`
      );
    return lines.length > 0 ? [{ group, title: t(GROUP_TITLE[group]), lines }] : [];
  });
}
