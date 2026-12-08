/**
 * «Bio» on the Play screen (parity checklist gap 5): the classic sheet's own fields,
 * `name`, `playerName`, `alignment`, `quote` and `lore.*`, written one window at a
 * time as one undoable write. A character name is never empty (`nonEmptyString`, as
 * the classic header's inline edit). Pure writes; no React.
 */
import { patchCharacter } from "@/features/character/patch-character";
import { nonEmptyString } from "@/lib/non-empty-string";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterData, CharacterLore } from "@/types/character";
import type { AlignmentId } from "@/types/ids";

export interface BioIdentity {
  name: string;
  playerName: string;
  alignment: AlignmentId;
  quote: string;
}

/** The stored fields for an identity edit, or null when the name is empty. */
export function identityPatch(next: BioIdentity): Partial<CharacterData> | null {
  const name = nonEmptyString(next.name);
  if (!name) return null;
  return {
    name,
    playerName: next.playerName.trim(),
    alignment: next.alignment,
    quote: next.quote.trim(),
  };
}

/** The whole lore with some of its fields replaced, each trimmed. Only the fields
 *  given change: another part saved meanwhile is kept. */
export function lorePatch(
  lore: CharacterLore,
  next: Partial<CharacterLore>
): Partial<CharacterData> {
  const trimmed = Object.fromEntries(
    Object.entries(next).map(([k, v]) => [k, v.trim()])
  ) as Partial<CharacterLore>;
  return { lore: { ...lore, ...trimmed } };
}

/** One undoable write of `patch` on the open sheet; nothing when read-only or when
 *  nothing changes (no toast for a save that saved nothing). */
export function saveBio(patch: Partial<CharacterData>, message: string): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const same = (Object.keys(patch) as (keyof CharacterData)[]).every(
    (k) => JSON.stringify(patch[k]) === JSON.stringify(doc.character[k])
  );
  if (same) return;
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
