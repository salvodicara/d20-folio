/**
 * Editing a spell on the sheet (#1610): the classic sheet's inline writes (one field,
 * one component) as pure functions, shared by the classic Spells tab and the Play
 * screen's «Incantesimo personalizzato» in edit mode, so both store an edit the same
 * way. The Play form edits every field at once; {@link editedCustomSpell} applies only
 * the fields the player changed, each through the classic write.
 *
 * Pure module — no React, no store.
 */
import type { Locale } from "@/lib/locale";
import type { HomebrewText } from "@/lib/homebrew-text";
import { castingTimeI18nKey } from "@/lib/utils";
import { editHomebrewText, homebrewText } from "@/lib/views/homebrew-text-view";
import type { CustomSpell } from "@/types/character";

import type { CustomSpellDraft } from "./custom-spell";

export type SpellFieldValue = HomebrewText | boolean | number | null;
export type SpellComponentKey = "v" | "s" | "m" | "material";

/** One field of a spell on the sheet, as the classic card stores it: an emptied text
 *  is dropped, everything else is kept as given. */
export function withSpellField<T extends object>(
  ref: T,
  field: string,
  value: SpellFieldValue
): T {
  const stored = typeof value === "string" ? value || undefined : (value ?? undefined);
  return { ...ref, [field]: stored };
}

/** One component of a homebrew spell (V, S, M or the material), as the classic card
 *  stores it: the other components, and the material, stay. */
export function withSpellComponent(
  spell: CustomSpell,
  key: SpellComponentKey,
  value: boolean | string
): CustomSpell {
  return { ...spell, components: { ...spell.components, [key]: value } };
}

/** A stored casting time as its option token ("bonus action" → "bonus"). */
function castingTimeOption(raw: string): string {
  const key = castingTimeI18nKey(raw);
  return key === "bonus action" ? "bonus" : key;
}

/** The form's draft for a stored homebrew spell, in the viewer's language. */
export function customSpellDraftFrom(
  spell: CustomSpell,
  locale: Locale
): CustomSpellDraft {
  return {
    name: homebrewText(spell.name, locale),
    level: spell.level,
    school: spell.school,
    castingTime: castingTimeOption(spell.castingTime),
    range: spell.range,
    duration: spell.duration,
    v: spell.components.v,
    s: spell.components.s,
    m: spell.components.m,
    material: spell.components.material ?? "",
    concentration: spell.concentration,
    ritual: spell.mechanics?.ritual === true,
    description: homebrewText(spell.description, locale),
  };
}

/**
 * The stored spell after the form went from `before` to `after`: each changed field
 * through the classic write, so an edit stores what the classic card stores for the
 * same change, and an unchanged form stores nothing new. The ritual tag, which only
 * the Play form shows, lives in `mechanics` as the create keeps it.
 */
export function editedCustomSpell(
  seed: CustomSpell,
  before: CustomSpellDraft,
  after: CustomSpellDraft,
  locale: Locale
): CustomSpell {
  let spell = seed;
  const name = after.name.trim();
  if (name && name !== before.name)
    spell = withSpellField(spell, "name", editHomebrewText(seed.name, locale, name));
  for (const field of [
    "level",
    "school",
    "castingTime",
    "range",
    "duration",
    "concentration",
  ] as const)
    if (after[field] !== before[field])
      spell = withSpellField(spell, field, after[field]);
  for (const key of ["v", "s", "m", "material"] as const)
    if (after[key] !== before[key]) spell = withSpellComponent(spell, key, after[key]);
  if (after.description !== before.description)
    spell = withSpellField(
      spell,
      "description",
      editHomebrewText(seed.description, locale, after.description)
    );
  const ritual = after.ritual && after.level > 0;
  if (ritual !== (seed.mechanics?.ritual === true)) {
    const { ritual: _ritual, ...kept } = seed.mechanics ?? {};
    void _ritual;
    const mechanics = { ...kept, ...(ritual ? { ritual: true } : {}) };
    spell = {
      ...spell,
      mechanics: Object.keys(mechanics).length > 0 ? mechanics : undefined,
    };
  }
  return spell;
}
