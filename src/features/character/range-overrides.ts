/**
 * Hand-set ranges of the senses (darkvision, blindsight…) and of the other speeds
 * (fly, swim, climb, burrow), shared by the classic sheet's inline fields and the new
 * sheet's Senses and Speed panes (#1608), so both write and read them the same way.
 *
 * Each kind has its own entry in a keyed map on the character (`senseRangeOverrides`,
 * `speedOverrides`), in feet. Setting one adds or replaces its key; clearing one drops
 * the key. `deriveCharacter` shows the hand-set range when present, else the
 * computed one (an assumed form's speed is already in the computed one).
 */
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import { deriveCharacter } from "@/lib/views/derive-character";
import type { CharacterData, CharacterDoc } from "@/types/character";

import { patchCharacter } from "./patch-character";

export type RangeField = "senseRangeOverrides" | "speedOverrides";

/** The stored map after setting `kind` to `value` feet, or clearing it with `null`. */
export function rangeOverridePatch(
  c: CharacterData,
  field: RangeField,
  kind: string,
  value: number | null
): Partial<CharacterData> {
  const map = c[field] ?? {};
  return {
    [field]:
      value === null
        ? Object.fromEntries(Object.entries(map).filter(([k]) => k !== kind))
        : { ...map, [kind]: value },
  };
}

/** The hand-set range of `kind`, or null when it is computed. */
export function storedRange(
  c: CharacterData,
  field: RangeField,
  kind: string
): number | null {
  return c[field]?.[kind] ?? null;
}

/**
 * The computed ranges, before any hand-set one: what «Valore calcolato» names and
 * «Usa il calcolo» brings back. The same derivation the sheet shows
 * (`deriveCharacter`, which puts a hand-set range first), with the hand-set ranges
 * left out, so the two can never disagree.
 */
export function computedRanges(doc: CharacterDoc): {
  senses: Record<string, number>;
  speeds: Record<string, number>;
} {
  const plain = deriveCharacter({
    ...doc,
    character: { ...doc.character, senseRangeOverrides: {}, speedOverrides: {} },
  });
  return {
    senses: Object.fromEntries(plain.senses.map((s) => [s.kind, s.rangeFt])),
    speeds: Object.fromEntries(plain.speeds.map((s) => [s.kind, s.rangeFt])),
  };
}

/** Set (or clear) one range by hand, with the 5 s undo. Inert on a read-only sheet. */
export function setRangeOverride(
  field: RangeField,
  kind: string,
  value: number | null,
  message: string
): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const before = { [field]: doc.character[field] };
  registerUndoableToast(
    { message },
    () => {
      patchCharacter(rangeOverridePatch(doc.character, field, kind, value));
      return () => patchCharacter(before);
    },
    { turnScoped: false }
  );
}
