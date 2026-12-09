/**
 * The RAW-swappable "pick N from a set" choices a character can review and change
 * outside level-up: Fighter maneuvers, Sorcerer Metamagic, Warlock invocations and
 * Weapon Mastery. Each group shows only for a character who has that track (its
 * placeholder feature), with the level's known total and the eligible options.
 * Shared by the classic Features tab and the new Play screen's «Privilegi», so both
 * offer the same options and write the same field.
 */
import { SRD_INVOCATIONS, type SrdEldritchInvocation } from "@/data/invocations";
import { hasSrd, localizeSrd } from "@/i18n/resolver";
import type { SrdKind } from "@/i18n/srd-en";
import { classEntryLevel, primaryClassEntry, primaryClassId } from "@/lib/classes";
import {
  eligibleInvocations,
  invocationsKnownAt,
  isInvocationPlaceholder,
} from "@/lib/invocation-pick";
import type { Locale } from "@/lib/locale";
import {
  isManeuverPlaceholder,
  listManeuvers,
  maneuversKnownAt,
} from "@/lib/maneuver-pick";
import {
  isMetamagicPlaceholder,
  listMetamagicOptions,
  metamagicKnownAt,
} from "@/lib/metamagic-pick";
import {
  isWeaponMasteryPlaceholder,
  listMasterableWeapons,
  weaponMasteryCount,
} from "@/lib/weapon-mastery-pick";
import { localizeWeaponMastery } from "@/lib/views/srd-i18n";
import type { CharacterData, CharacterDoc } from "@/types/character";

export type RePickKey = "maneuvers" | "metamagic" | "invocations" | "weapon-mastery";

export type RePickField =
  | "maneuverChoices"
  | "metamagicChoices"
  | "invocationChoices"
  | "weaponMasteries";

export interface RePickOption {
  id: string;
  label: string;
  /** Bilingual search text (localized + EN name). */
  searchText: string;
  /** A caveat under the name: an invocation's prerequisite, a weapon's mastery. */
  note?: string;
}

export interface RePickGroup {
  key: RePickKey;
  field: RePickField;
  /** The catalogue the option ids belong to. */
  kind: SrdKind;
  /** The level's known total: the most the player keeps. */
  max: number;
  current: string[];
  options: RePickOption[];
}

function option(kind: SrdKind, id: string, locale: Locale, note?: string): RePickOption {
  const label = localizeSrd(kind, id, "name", locale);
  return {
    id,
    label,
    searchText: `${label} ${localizeSrd(kind, id, "name", "en")}`,
    ...(note ? { note } : {}),
  };
}

const hasTrack = (cd: CharacterData, is: (id: string) => boolean) =>
  cd.features.some((f) => "srdId" in f && is(f.srdId));

export function rePickGroups(doc: CharacterDoc, locale: Locale): RePickGroup[] {
  const cd = doc.character;
  const entry = primaryClassEntry(cd);
  const groups: RePickGroup[] = [];
  // each class-scoped group reads the level IN its own class, so a multiclass count
  // is correct
  if (hasTrack(cd, isManeuverPlaceholder)) {
    const max = maneuversKnownAt(classEntryLevel(cd, "fighter"));
    if (max > 0)
      groups.push({
        key: "maneuvers",
        field: "maneuverChoices",
        kind: "maneuver",
        max,
        current: entry.maneuverChoices ?? [],
        options: listManeuvers().map((m) => option("maneuver", m.id, locale)),
      });
  }
  if (hasTrack(cd, isMetamagicPlaceholder)) {
    const max = metamagicKnownAt(classEntryLevel(cd, "sorcerer"));
    if (max > 0)
      groups.push({
        key: "metamagic",
        field: "metamagicChoices",
        kind: "metamagic",
        max,
        current: entry.metamagicChoices ?? [],
        options: listMetamagicOptions().map((m) => option("metamagic", m.id, locale)),
      });
  }
  // The invocations offered are the known ones (shown selected, swappable) and the
  // still-eligible ones (prerequisite and level gated).
  if (hasTrack(cd, isInvocationPlaceholder)) {
    const lvl = classEntryLevel(cd, "warlock");
    const max = invocationsKnownAt(lvl);
    if (max > 0) {
      const known = entry.invocationChoices ?? [];
      const knownInvs = known
        .map((id) => SRD_INVOCATIONS.find((i) => i.id === id))
        .filter((i): i is SrdEldritchInvocation => !!i);
      groups.push({
        key: "invocations",
        field: "invocationChoices",
        kind: "invocation",
        max,
        current: known,
        options: [...knownInvs, ...eligibleInvocations(lvl, known)].map((inv) =>
          option(
            "invocation",
            inv.id,
            locale,
            hasSrd("invocation", inv.id, "prerequisite", locale)
              ? localizeSrd("invocation", inv.id, "prerequisite", locale)
              : undefined
          )
        ),
      });
    }
  }
  // Weapon Mastery: the 2024 rule changes one mastered weapon on a Long Rest; the
  // Weapon Master feat's extra slot is folded onto the primary entry.
  if (hasTrack(cd, isWeaponMasteryPlaceholder)) {
    const cls = primaryClassId(cd);
    const max = weaponMasteryCount(cd, cls, classEntryLevel(cd, cls));
    if (max > 0)
      groups.push({
        key: "weapon-mastery",
        field: "weaponMasteries",
        kind: "equipment",
        max,
        current: entry.weaponMasteries ?? [],
        options: listMasterableWeapons(cls).map((w) =>
          option(
            "equipment",
            w.id,
            locale,
            w.mastery ? localizeWeaponMastery(w.mastery, locale) : undefined
          )
        ),
      });
  }
  return groups;
}

/** The group whose picks a feature row lists, by the row's placeholder feature id. */
export function rePickKeyOf(featureId: string): RePickKey | null {
  if (isManeuverPlaceholder(featureId)) return "maneuvers";
  if (isMetamagicPlaceholder(featureId)) return "metamagic";
  if (isInvocationPlaceholder(featureId)) return "invocations";
  if (isWeaponMasteryPlaceholder(featureId)) return "weapon-mastery";
  return null;
}

/**
 * The character with a group's new picks. Class-scoped picks live on the class entry:
 * each group is gated by one class, so they go on the PRIMARY entry of `classes[]`
 * (the headline class they belong to). An empty pick clears the field.
 */
export function applyRePick(
  doc: CharacterDoc,
  field: RePickField,
  ids: readonly string[]
): CharacterDoc {
  const classes = doc.character.classes.map((e) => ({ ...e }));
  const primary = primaryClassEntry(doc.character);
  const idx = classes.findIndex(
    (e) => e.classId === primary.classId && e.level === primary.level
  );
  const target = idx >= 0 ? idx : 0;
  classes[target] = {
    ...(classes[target] ?? primary),
    [field]: ids.length ? [...ids] : undefined,
  };
  return { ...doc, character: { ...doc.character, classes } };
}
