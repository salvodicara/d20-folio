/**
 * The open modal dialogs, newest last. A modal <dialog> sits in the browser's top
 * layer and makes the page under it inert, so a toast drawn on the page (an act's
 * «Annulla») would be dimmed and unclickable while one is open: the toast host draws
 * it inside the newest one instead.
 */
import { useSyncExternalStore } from "react";

let stack: HTMLDialogElement[] = [];
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export function pushDialog(d: HTMLDialogElement) {
  stack = [...stack.filter((x) => x !== d), d];
  emit();
}

export function popDialog(d: HTMLDialogElement) {
  if (!stack.includes(d)) return;
  stack = stack.filter((x) => x !== d);
  emit();
}

/** The newest open modal dialog, or null. */
export function useTopDialog(): HTMLDialogElement | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => stack.at(-1) ?? null,
    () => null
  );
}
