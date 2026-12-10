/**
 * Clear the character's own log from the Play screen's «Report» panel, as the classic
 * Action Log's footer «Clear» does. One tap with the standard undo toast: Undo (or ⌘Z)
 * puts every cleared line back, in the sheet and in its IndexedDB copy. Pure write; no
 * React.
 */
import { saveLogToIDB } from "@/lib/log-persistence";
import { MAX_LOG } from "@/lib/play/log";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";

/** Empty the own log with the undo toast; nothing when read-only or already empty. */
export function clearOwnLog(message: string): void {
  const state = useCharacterStore.getState();
  if (state.readonly || !state.character?.session.logEntries.length) return;
  registerUndoableToast({ message }, clearWithInverse, { turnScoped: false });
}

/** Clear the log and return the inverse that puts the cleared lines back. */
function clearWithInverse(): (() => void) | null {
  const { character, readonly, clearLog } = useCharacterStore.getState();
  if (readonly || !character) return null;
  const { id, session } = character;
  const cleared = session.logEntries;
  clearLog();
  return () => {
    // Only the same character gets its lines back: after a switch the inverse is stale.
    const cur = useCharacterStore.getState().character;
    if (!cur || cur.id !== id) return;
    // The entry outlives its toast (⌘Z later): keep any line logged since the clear,
    // after the restored ones, under the usual cap.
    const restored = [...cleared, ...cur.session.logEntries].slice(-MAX_LOG);
    useCharacterStore.setState({
      character: { ...cur, session: { ...cur.session, logEntries: restored } },
    });
    // IndexedDB serialises readwrite transactions on one store in the order they were
    // opened, so this put lands after the clear's delete.
    void saveLogToIDB(id, restored);
  };
}
