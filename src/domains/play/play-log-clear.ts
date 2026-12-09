/**
 * Clear the character's own log from the Play screen's «Report» panel, as the classic
 * Action Log's footer «Clear» does. One tap with the standard undo toast: Undo (or ⌘Z)
 * puts every cleared line back, in the sheet and in its IndexedDB copy. Pure write; no
 * React.
 */
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";

/** Empty the own log with the undo toast; nothing when read-only or already empty. */
export function clearOwnLog(message: string): void {
  const state = useCharacterStore.getState();
  if (state.readonly || !state.character?.session.logEntries.length) return;
  registerUndoableToast(
    { message },
    () => {
      const current = useCharacterStore.getState();
      return current.readonly ? null : current.clearLog();
    },
    { turnScoped: false }
  );
}
