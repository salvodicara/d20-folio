/**
 * The Play screen's re-pick of a "pick N" choice (invocations, Metamagic, maneuvers,
 * mastered weapons): each group's title key and the write, the classic Features
 * tab's `applyRePick` with the new UI's 5 s undo.
 */
import { applyRePick, type RePickGroup, type RePickKey } from "@/lib/views/re-pick-view";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";

/** Each group's title, as the classic tab heads it. */
export const RE_PICK_TITLE: Record<RePickKey, string> = {
  maneuvers: "maneuvers.section",
  metamagic: "metamagic.section",
  invocations: "invocations.section",
  "weapon-mastery": "character.weaponMastery",
};

/** Write a group's picks on the sheet on screen, with an undo that puts the old
 *  ones back. A read-only sheet or another sheet is never written. */
export function saveRePick(
  docId: string,
  group: RePickGroup,
  ids: readonly string[],
  message: string
): void {
  registerUndoableToast(
    { message },
    () => {
      const store = useCharacterStore.getState();
      const doc = store.character;
      // `setCharacter` does not check the read-only flag, so the write does.
      if (!doc || store.readonly || doc.id !== docId) return null;
      store.setCharacter(applyRePick(doc, group.field, ids));
      return () => {
        const now = useCharacterStore.getState().character;
        if (now?.id === docId)
          useCharacterStore
            .getState()
            .setCharacter(applyRePick(now, group.field, group.current));
      };
    },
    { turnScoped: false }
  );
}
