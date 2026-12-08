/**
 * ⌘Z / ⌘⇧Z (Ctrl+Z / Ctrl+Shift+Z) on the new Play screen (parity checklist gap 7):
 * the classic sheet's undo and redo (`useUndoActions`, the same stack and the same
 * Undone / Redone notes), with the turn keys' guards: never while typing, and never
 * while any dialog is open (the new UI's windows are native `<dialog>`s, which the
 * classic guard does not see). Inert on a read-only sheet. A key it does not act on
 * is left to the browser.
 */
import { useEffect } from "react";

import { useUndoActions } from "@/hooks/useUndoActions";
import { isTypingTarget } from "@/lib/shortcuts";

/** Any window or menu open on the page: its own keys come first. */
function dialogOpen(): boolean {
  return (
    document.querySelector("dialog[open], [role=dialog], [role=alertdialog]") !== null
  );
}

export function usePlayUndoKeys(readonly: boolean): void {
  const { triggerUndo, triggerRedo } = useUndoActions();
  useEffect(() => {
    if (readonly) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "z") return;
      if (isTypingTarget(e.target) || dialogOpen()) return;
      if (e.shiftKey ? triggerRedo() : triggerUndo()) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readonly, triggerUndo, triggerRedo]);
}
