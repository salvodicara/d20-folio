/**
 * The player's note on one feature: the same `SrdFeatureRef.notes` the classic
 * Features tab edits, saved on the stored row (an empty note clears the field).
 */
import { useCharacterStore } from "@/stores/characterStore";

export function saveFeatureNote(
  docId: string,
  idx: number,
  srdId: string,
  value: string
): void {
  const store = useCharacterStore.getState();
  // `setCharacter` does not check the read-only flag, so the write does.
  if (store.readonly) return;
  const doc = store.character;
  // The sheet on screen, and the row it showed: never another sheet or a moved row.
  if (!doc || doc.id !== docId) return;
  const ref = doc.character.features[idx];
  if (!ref || "custom" in ref || ref.srdId !== srdId) return;
  const notes = value.trim() ? value : undefined;
  if ((ref.notes || undefined) === notes) return;
  const features = [...doc.character.features];
  features[idx] = { ...ref, notes };
  store.setCharacter({ ...doc, character: { ...doc.character, features } });
}
