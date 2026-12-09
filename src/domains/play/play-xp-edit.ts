/**
 * Experience points on the Play screen (parity checklist gap 11): one undoable write
 * of the build's `experience`, or its removal for milestone levelling (the same
 * stored field the classic header edits). Pure writes; no React.
 */
import { withExperience } from "@/lib/experience";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";

function writeExperience(xp: number | undefined): void {
  const state = useCharacterStore.getState();
  if (state.readonly || !state.character) return;
  state.setCharacter({
    ...state.character,
    character: withExperience(state.character.character, xp),
  });
}

/** Set the XP total (`undefined`: level by milestone), with the undo toast; nothing
 *  when read-only or when the total does not change. */
export function saveExperience(xp: number | undefined, message: string): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const before = doc.character.experience;
  if (before === xp) return;
  registerUndoableToast(
    { message },
    () => {
      writeExperience(xp);
      return () => writeExperience(before);
    },
    { turnScoped: false }
  );
}
