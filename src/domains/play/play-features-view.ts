/**
 * The Play screen's «Privilegi e tratti» and «Competenze e addestramento» (D&D Beyond's
 * Features & Traits and Proficiencies & Training).
 *
 * Features: the classic Features tab's own list (`characterFeatureList`), grouped by
 * origin (class, subclass, species, feats, homebrew), each with its source, rules text
 * and — for a limited feature — the uses left and the rest that brings them back.
 * Proficiencies: the classic rail's lists — the class table's armor and weapons with
 * the player's overrides, Weapon Mastery, the merged tools and languages.
 */
import { getClassTable } from "@/data/classes";
import { hasSrd, localizeSrd } from "@/i18n/resolver";
import type { SrdKind } from "@/i18n/srd-en";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import { primaryClassEntry, primaryClassId } from "@/lib/classes";
import { hasWeaponMastery } from "@/lib/compute";
import { incompleteFreeCastChoiceFeatIds } from "@/lib/feature-choice-repair";
import { isInvocationPlaceholder } from "@/lib/invocation-pick";
import type { Locale } from "@/lib/locale";
import { isManeuverPlaceholder } from "@/lib/maneuver-pick";
import { matchesSearch } from "@/lib/search";
import { isMetamagicPlaceholder } from "@/lib/metamagic-pick";
import { isWeaponMasteryPlaceholder } from "@/lib/weapon-mastery-pick";
import {
  ARMOR_PROFICIENCY_POOL,
  WEAPON_PROFICIENCY_CATEGORIES,
  inPoolOrder,
} from "@/lib/proficiency-tokens";
import { characterFeatureList, type FeatureGroup } from "@/lib/views/feature-list";
import {
  applySetOverride,
  displayLanguages,
  displayToolProficiencies,
} from "@/lib/views/sheet-view";
import {
  localizeTrackers,
  trackerRecoveryBadgeBucket,
  type RecoveryBadgeBucket,
} from "@/lib/views/tracker-view";
import type { CharacterData, CharacterDoc } from "@/types/character";

export interface PlayFeatureRow {
  id: string;
  name: string;
  /** The English name, so a search finds the feature in either language. */
  nameEn: string;
  /** "Bard 3", "College of Lore 3", a homebrew's own source; null for species traits
   *  and feats (their group says it). */
  source: string | null;
  /** A feat's category id, labelled by the screen. */
  featCategory?: string;
  /** What the feature has picked (invocations, mastered weapons…), by name. */
  choices?: string[];
  /** Rules text; empty when the catalogue has none (the row does not open). */
  description: string;
  uses: { left: number; max: number; recovery: RecoveryBadgeBucket | null } | null;
  /** The player's own note on the feature (the classic sheet's), "" when none. */
  notes: string;
  /** Where the note is stored (`features[idx]`), or null when the feature has no
   *  stored row to hold one: a homebrew feature, or one only the build computes. */
  noteIdx: number | null;
  /** A feat whose spell choice never reached the sheet: the classic's repair ask. */
  spellChoiceMissing?: true;
  /** A homebrew feature's stored row (`features[idx]`): the owner edits and removes
   *  it, as the classic Features tab's pencil and bin do. Rules features never. */
  customIdx?: number;
}

export interface PlayFeaturesView {
  groups: { group: FeatureGroup; rows: PlayFeatureRow[] }[];
}

/**
 * What a "pick N" feature has picked, by name: the classic Features tab's re-pick
 * groups (invocations, metamagic, maneuvers, mastered weapons), read from the class
 * entry the classic tab writes them to.
 */
function picksOf(featureId: string, cd: CharacterData, locale: Locale): string[] {
  const entry = primaryClassEntry(cd);
  const [kind, ids]: [SrdKind, string[] | undefined] = isInvocationPlaceholder(featureId)
    ? ["invocation", entry.invocationChoices]
    : isMetamagicPlaceholder(featureId)
      ? ["metamagic", entry.metamagicChoices]
      : isManeuverPlaceholder(featureId)
        ? ["maneuver", entry.maneuverChoices]
        : isWeaponMasteryPlaceholder(featureId)
          ? ["equipment", entry.weaponMasteries]
          : ["equipment", undefined];
  return (ids ?? []).map((id) =>
    hasSrd(kind, id, "name", locale) ? localizeSrd(kind, id, "name", locale) : id
  );
}

export function playFeaturesView(doc: CharacterDoc, locale: Locale): PlayFeaturesView {
  const trackers = new Map(localizeTrackers(doc, locale).map((t) => [t.id, t]));
  const groups: PlayFeaturesView["groups"] = [];
  const missing = new Set(incompleteFreeCastChoiceFeatIds(doc.character));
  for (const f of characterFeatureList(doc.character, locale)) {
    const tracker = trackers.get(f.id);
    const picks = f.isCustom ? [] : picksOf(f.id, doc.character, locale);
    const row: PlayFeatureRow = {
      id: f.id,
      name: f.name,
      nameEn: f.nameEn,
      source: f.sourceLabel,
      ...(f.featCategory ? { featCategory: f.featCategory } : {}),
      ...(picks.length > 0 ? { choices: picks } : {}),
      description: f.description,
      uses: tracker
        ? {
            left: Math.max(0, tracker.total - tracker.used),
            max: tracker.total,
            recovery: trackerRecoveryBadgeBucket(tracker.recovery),
          }
        : null,
      notes: f.notes,
      noteIdx: !f.isCustom && f.idx >= 0 ? f.idx : null,
      ...(!f.isCustom && missing.has(f.id) ? { spellChoiceMissing: true as const } : {}),
      ...(f.isCustom && f.idx >= 0 ? { customIdx: f.idx } : {}),
    };
    const last = groups.at(-1);
    if (last?.group === f.group) last.rows.push(row);
    else groups.push({ group: f.group, rows: [row] });
  }
  return { groups };
}

/**
 * The list under the tab's search box (D&D Beyond's Features & Traits filter): the
 * rows whose name, in either language, or rules text match, in their groups; a group
 * with no match is left out. A blank query keeps the whole list.
 */
export function filterFeatureGroups(
  view: PlayFeaturesView,
  query: string
): PlayFeaturesView["groups"] {
  const q = query.trim();
  if (!q) return view.groups;
  return view.groups.flatMap(({ group, rows }) => {
    const kept = rows.filter((r) => matchesSearch(q, r.name, r.nameEn, r.description));
    return kept.length > 0 ? [{ group, rows: kept }] : [];
  });
}

export interface PlayProficienciesView {
  armor: string;
  weapons: string;
  weaponMastery: boolean;
  tools: string;
  languages: string;
}

export function playProficienciesView(
  doc: CharacterDoc,
  locale: Locale
): PlayProficienciesView {
  const cd = doc.character;
  const classId = primaryClassId(cd);
  const table = getClassTable(classId);
  const label = (p: string) => localizeSrd("proficiency", p, "name", locale);
  const aggregate = aggregateCharacterGrants(cd, doc.session);
  return {
    // the rules' order, as «Gestisci competenze» lists them (Light · Medium · Heavy ·
    // Shields; Simple · Martial)
    armor: inPoolOrder(
      applySetOverride(table?.armorProficiencies ?? [], cd.armorProficiencyOverrides),
      ARMOR_PROFICIENCY_POOL
    )
      .map(label)
      .join(", "),
    weapons: inPoolOrder(
      applySetOverride(table?.weaponProficiencies ?? [], cd.weaponProficiencyOverrides),
      WEAPON_PROFICIENCY_CATEGORIES
    )
      .map(label)
      .join(", "),
    weaponMastery: hasWeaponMastery(classId),
    tools: displayToolProficiencies(
      cd.toolProficiencyIds,
      cd.customToolProficiencies,
      aggregate,
      locale
    ),
    languages: displayLanguages(cd.languageIds, cd.customLanguages, aggregate, locale),
  };
}
