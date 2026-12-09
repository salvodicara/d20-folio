/**
 * RA-33 — the hand-set spell-slot maximum's write moves, shared by the classic
 * sheet's slot cells and the new Play screen's «Manage slots» window, so both UIs
 * store a slot count the same way.
 *
 * - A caster with a spellcasting config pins the count on
 *   `spellcasting.slotMaxOverrides` (keyed by `slotUsageKey`, so a Sorlock's normal
 *   and Pact rows at one level pin independently) and re-materializes
 *   `character.spellSlots` in the same write, so every reader updates at once.
 * - A reset drops the level's key, and drops the map ENTIRELY when it empties
 *   (never `{}`), so the block minimizes back to the inferred default.
 * - A character with no spellcasting config (homebrew slots) edits its stored
 *   `spellSlots` array in place; there is no computed count to reset to.
 */
import { slotUsageKey } from "@/lib/cast-options";
import { applySlotMaxOverrides, deriveSpellSlots } from "@/lib/multiclass-slots";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterData, SpellcastingConfig } from "@/types/character";

import { patchCharacter } from "./patch-character";

/** One slot level's hand edit: a new maximum, or `null` to use the computed one. */
export interface SlotMaxChange {
  level: number;
  pactMagic: boolean;
  total: number | null;
}

/** The fields a set of slot-maximum edits writes (`spellcasting`, `spellSlots`). */
export function slotMaxPatch(
  c: CharacterData,
  changes: readonly SlotMaxChange[]
): Partial<Pick<CharacterData, "spellcasting" | "spellSlots">> {
  const sc = c.spellcasting;
  if (sc) {
    const next = new Map(Object.entries(sc.slotMaxOverrides ?? {}));
    for (const ch of changes) {
      const key = slotUsageKey({ level: ch.level, pactMagic: ch.pactMagic });
      if (ch.total === null) next.delete(key);
      else next.set(key, ch.total);
    }
    const overrides = Object.fromEntries(next);
    const has = next.size > 0;
    // A reset writes the config the classic reset always wrote: its known fields,
    // with a null prepared override left out, so a stored document comes out of
    // either sheet exactly as it did before this write was shared.
    const spellcasting: SpellcastingConfig = changes.some((ch) => ch.total === null)
      ? {
          ability: sc.ability,
          preparedCaster: sc.preparedCaster,
          preparedMax: sc.preparedMax,
          saveDCOverride: sc.saveDCOverride,
          attackBonusOverride: sc.attackBonusOverride,
          ...(sc.preparedMaxOverride != null
            ? { preparedMaxOverride: sc.preparedMaxOverride }
            : {}),
        }
      : { ...sc };
    if (has) spellcasting.slotMaxOverrides = overrides;
    else delete spellcasting.slotMaxOverrides;
    return {
      spellcasting,
      spellSlots: applySlotMaxOverrides(
        deriveSpellSlots(c.classes),
        has ? overrides : undefined
      ),
    };
  }
  // No spellcasting config to pin an override on: the stored `spellSlots` array is
  // already durable (reconcile keeps stored manual slots), so edit it in place.
  const slots = [...c.spellSlots];
  for (const ch of changes) {
    if (ch.total === null) continue;
    const idx = slots.findIndex(
      (s) => s.level === ch.level && (s.pactMagic ?? false) === ch.pactMagic
    );
    const existing = idx >= 0 ? slots[idx] : undefined;
    if (existing) slots[idx] = { ...existing, total: ch.total };
    else if (ch.total > 0)
      slots.push({
        level: ch.level,
        total: ch.total,
        ...(ch.pactMagic ? { pactMagic: true } : {}),
      });
  }
  return { spellSlots: slots.filter((s) => s.total > 0) };
}

/**
 * Write a set of slot-maximum edits as one change, with the 5 s undo that puts back
 * exactly the fields it changed. Inert on a read-only sheet (`patchCharacter`).
 */
export function setSlotMaxes(changes: readonly SlotMaxChange[], message: string): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly || changes.length === 0) return;
  const patch = slotMaxPatch(doc.character, changes);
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
