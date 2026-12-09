/**
 * «Gestisci competenze» on the Play screen (parity checklist gap 8): armour, weapons,
 * tools and languages, the same four lists the Proficiencies panel shows. Pattern
 * source: D&D Beyond's «Proficiencies & Training» customize, where each list is the
 * proficiencies you have plus a way to add one.
 *
 * - Armour and weapons are the class's lists with the sheet's set overrides on top
 *   (`armorProficiencyOverrides` / `weaponProficiencyOverrides`: add or take away),
 *   kept minimal as the classic rail keeps them.
 * - Tools and languages are the hand-picked ids (`toolProficiencyIds` /
 *   `languageIds`) and homebrew labels (`custom*`) beside what grants give, which is
 *   locked: no field takes a grant away.
 *
 * Every change is one undoable write. Pure view + store writes; no React.
 */
import { getClassTable } from "@/data/classes";
import { localizeSrd } from "@/i18n/resolver";
import { localizeText } from "@/lib/views/srd-i18n";
import { toolOptions } from "@/components/shared/srd-option";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import { primaryClassId } from "@/lib/classes";
import type { Locale } from "@/lib/locale";
import {
  ARMOR_PROFICIENCY_POOL,
  WEAPON_PROFICIENCY_CATEGORIES,
  WEAPON_PROFICIENCY_GROUPS,
} from "@/lib/proficiency-tokens";
import {
  applySetOverride,
  effectiveLanguageTokens,
  effectiveToolTokens,
  languageOptions,
} from "@/lib/views/sheet-view";
import { patchCharacter } from "@/features/character/patch-character";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterData, CharacterDoc } from "@/types/character";

export type ProfList = "armor" | "weapons" | "tools" | "languages";

export interface ProfItem {
  /** The catalogue id, or null for a homebrew label. */
  id: string | null;
  label: string;
  /** The character has it. */
  on: boolean;
  /** A grant gives it: it cannot be taken away here. */
  locked: boolean;
}

export type ProfEditView = Record<ProfList, ProfItem[]>;

export function profEditView(doc: CharacterDoc, locale: Locale): ProfEditView {
  const cd = doc.character;
  const table = getClassTable(primaryClassId(cd));
  const aggregate = aggregateCharacterGrants(cd, doc.session);
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  const label = (p: string) => localizeSrd("proficiency", p, "name", locale);
  const set = (pool: readonly string[], have: string[]): ProfItem[] =>
    pool.map((id) => ({ id, label: label(id), on: have.includes(id), locked: false }));
  const armor = applySetOverride(
    table?.armorProficiencies ?? [],
    cd.armorProficiencyOverrides
  );
  const weapons = applySetOverride(
    table?.weaponProficiencies ?? [],
    cd.weaponProficiencyOverrides
  );
  // the catalogue's options, each on when the character has it (granted = locked),
  // then the homebrew labels the player typed
  const tokens = (
    options: ReadonlyArray<{ id: string; name: { en: string; it: string } }>,
    effective: ReturnType<typeof effectiveLanguageTokens>
  ): ProfItem[] => [
    ...options
      .map((o) => {
        const token = effective.find((e) => e.id === o.id && !e.umbrellaId);
        return {
          id: o.id,
          label: localizeText({ lit: o.name }, locale),
          on: token !== undefined,
          locked: token?.granted === true && !token.manual,
        };
      })
      .sort((a, b) => collator.compare(a.label, b.label)),
    ...effective
      .filter((e) => e.id === null)
      .map((e) => ({ id: null, label: e.label, on: true, locked: false })),
  ];
  // a class's own wording outside the pools (a Rogue's «Martial weapons (Finesse or
  // Light)») is listed too, after the main kinds
  const extra = (have: string[], ...pools: ReadonlyArray<string>[]) =>
    have.filter((id) => !pools.some((p) => p.includes(id)));
  return {
    armor: [
      ...set(ARMOR_PROFICIENCY_POOL, armor),
      ...set(extra(armor, ARMOR_PROFICIENCY_POOL), armor),
    ],
    weapons: [
      ...set(WEAPON_PROFICIENCY_CATEGORIES, weapons),
      ...set(
        extra(weapons, WEAPON_PROFICIENCY_CATEGORIES, WEAPON_PROFICIENCY_GROUPS),
        weapons
      ),
      ...set(WEAPON_PROFICIENCY_GROUPS, weapons).sort((a, b) =>
        collator.compare(a.label, b.label)
      ),
    ],
    tools: tokens(
      toolOptions().filter((o) => o.pickable !== false),
      effectiveToolTokens(
        cd.toolProficiencyIds,
        cd.customToolProficiencies,
        aggregate,
        locale
      )
    ),
    languages: tokens(
      languageOptions(),
      effectiveLanguageTokens(cd.languageIds, cd.customLanguages, aggregate, locale)
    ),
  };
}

/** The stored fields after turning one item on or off. */
export function profPatch(
  cd: CharacterData,
  list: ProfList,
  item: { id: string | null; label: string },
  on: boolean
): Partial<CharacterData> {
  if (list === "armor" || list === "weapons") {
    const field =
      list === "armor" ? "armorProficiencyOverrides" : "weaponProficiencyOverrides";
    const table = getClassTable(primaryClassId(cd));
    const base = new Set<string>(
      (list === "armor" ? table?.armorProficiencies : table?.weaponProficiencies) ?? []
    );
    const id = item.id ?? item.label;
    // a pin only where the wish differs from the class (the classic rail's rule)
    const next: Record<string, boolean> = Object.fromEntries(
      Object.entries(cd[field] ?? {}).filter(([k]) => k !== id)
    );
    if (on !== base.has(id)) next[id] = on;
    return { [field]: Object.keys(next).length ? next : undefined };
  }
  const idsField = list === "tools" ? "toolProficiencyIds" : "languageIds";
  const customField = list === "tools" ? "customToolProficiencies" : "customLanguages";
  if (item.id === null) {
    const rest = cd[customField].filter((l) => l !== item.label);
    return { [customField]: on ? [...rest, item.label] : rest };
  }
  const rest = cd[idsField].filter((x) => x !== item.id);
  return { [idsField]: on ? [...rest, item.id] : rest };
}

export function setProf(
  list: ProfList,
  item: { id: string | null; label: string },
  on: boolean,
  message: string
): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const patch = profPatch(doc.character, list, item, on);
  const before = Object.fromEntries(
    Object.keys(patch).map((k) => [k, doc.character[k as keyof CharacterData]])
  ) as Partial<CharacterData>;
  registerUndoableToast(
    { message },
    () => {
      patchCharacter(patch);
      return () => patchCharacter(before);
    },
    { turnScoped: false }
  );
}
