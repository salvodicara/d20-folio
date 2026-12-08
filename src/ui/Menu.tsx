import { useEffect, useRef, type ReactNode, type RefObject } from "react";

/**
 * A short list of commands: a popover under the top bar on laptop (or under its
 * `anchor`, the button that opened it), a bottom sheet with its title and a grab handle
 * on phone. Uses the native <dialog> (focus trap, Esc); a tap outside closes it.
 */
export function Menu({
  open,
  onClose,
  title,
  children,
  anchor,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** The button that opens it: on a laptop the menu drops from under it. */
  anchor?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      const a = anchor?.current;
      // a phone keeps the bottom sheet (ui.css); a laptop drops it under its button
      const wide = window.matchMedia("(min-width: 641px)").matches;
      if (a && wide) {
        const r = a.getBoundingClientRect();
        const right = document.documentElement.clientWidth - r.right;
        d.style.inset = `${String(r.bottom + 8)}px ${String(right)}px auto auto`;
        d.dataset.anchored = "";
      } else {
        d.style.removeProperty("inset");
        delete d.dataset.anchored;
      }
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open, anchor]);
  // dropped under its button, it closes when the page moves under it, never floating away
  // (a phone's bottom sheet has nothing to follow, and stays)
  useEffect(() => {
    if (!open || !ref.current?.hasAttribute("data-anchored")) return;
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onClose, { passive: true });
    return () => {
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onClose);
    };
  }, [open, onClose]);
  return (
    <dialog
      ref={ref}
      className="f-menu"
      aria-label={typeof title === "string" ? title : undefined}
      onClose={onClose}
      onCancel={onClose}
      // A click on the dialog itself (not its content) is a click on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="f-menu-head">{title}</div>
      {children}
    </dialog>
  );
}
