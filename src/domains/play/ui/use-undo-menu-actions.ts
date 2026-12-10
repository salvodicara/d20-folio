/**
 * The sheet's ⋯ entries for undo and redo past the toast (every editor's Edit menu),
 * naming what they take back or put again, with the keyboard shortcut beside them so it
 * can be learned. The owner's only.
 */
import { useTranslation } from "react-i18next";

import { useToasts } from "@/hooks/useToasts";
import { useUndoActions } from "@/hooks/useUndoActions";
import { useUndoStore } from "@/stores/undoStore";
import type { PageMenuAction } from "@/ui";

/** The undo and redo keys, as a menu entry's trailing hint, on a device with a
 *  keyboard and a fine pointer only (a phone has neither). */
function undoKeyHints(): { undo: string; redo: string } {
  const fine =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: fine)").matches;
  if (!fine) return { undo: "", redo: "" };
  return /Mac|iPhone|iPad/.test(navigator.platform)
    ? { undo: " · ⌘Z", redo: " · ⌘⇧Z" }
    : { undo: " · Ctrl+Z", redo: " · Ctrl+Shift+Z" };
}

export function useUndoMenuActions(owner: boolean): PageMenuAction[] {
  const { t } = useTranslation();
  const { triggerUndo, triggerRedo } = useUndoActions();
  const { toastMessage } = useToasts();
  const undoTop = useUndoStore((s) => s.past.at(-1));
  const redoTop = useUndoStore((s) => s.future.at(-1));
  if (!owner) return [];
  const keys = undoKeyHints();
  const actions: PageMenuAction[] = [];
  if (undoTop)
    actions.push({
      label: `${t("combat.undoControl", { action: toastMessage(undoTop.label) })}${keys.undo}`,
      onSelect: () => void triggerUndo(),
    });
  if (redoTop)
    actions.push({
      label: `${t("combat.redoControl", { action: toastMessage(redoTop.label) })}${keys.redo}`,
      onSelect: () => void triggerRedo(),
    });
  return actions;
}
