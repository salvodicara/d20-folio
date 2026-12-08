import { useEffect, useRef, type ReactNode } from "react";
import { PanelHeader, type PanelColor } from "./Panel";
import { Icon } from "./Icon";
import { popDialog, pushDialog } from "./dialog-stack";

/** A modal: centred on laptop, a bottom sheet on phone. Uses the native <dialog> (focus trap, Esc, backdrop). */
export function Dialog({
  open,
  onClose,
  title,
  color = "act",
  closeLabel,
  actions,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  color?: PanelColor;
  closeLabel: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The first focus is the field that asks for it, else the ✕: never a footer
      // button, whose focus ring would light «Annulla» like the main action (#1488).
      (d.querySelector<HTMLElement>("[data-autofocus]") ?? close.current)?.focus();
    }
    if (!open && d.open) d.close();
    // while open, the toasts are drawn inside it (the page under it is inert)
    if (open) pushDialog(d);
    else popDialog(d);
    return () => popDialog(d);
  }, [open]);
  // A phone's keyboard covers the bottom of the screen; the sheet rises above it (the
  // pattern every mobile bottom sheet follows) and the field typed in scrolls into the
  // part still visible. Read from the visual viewport (iOS and Android alike).
  useEffect(() => {
    const d = ref.current;
    const vv = typeof window === "undefined" ? undefined : window.visualViewport;
    if (!open || !d || !vv) return;
    const fit = () => {
      const covered = Math.max(
        0,
        Math.round(window.innerHeight - vv.height - vv.offsetTop)
      );
      d.style.setProperty("--kb", `${String(covered)}px`);
      const field = document.activeElement;
      if (covered > 0 && field instanceof HTMLElement && d.contains(field))
        field.scrollIntoView({ block: "nearest" });
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [open]);
  // The actions bar draws its rule only while the body scrolls under it: a list that
  // fits closes on the panel, with no divider under its last row.
  const bd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const body = bd.current;
    const d = ref.current;
    if (!open || !body || !d) return;
    const mark = () =>
      d.toggleAttribute("data-scrolls", body.scrollHeight > body.clientHeight + 1);
    mark();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(mark);
    ro.observe(body);
    for (const c of body.children) ro.observe(c);
    return () => ro.disconnect();
  }, [open, children]);
  return (
    <dialog
      ref={ref}
      className="f-dlg"
      data-c={color}
      // a screen reader names the pane by its title
      aria-label={typeof title === "string" ? title : undefined}
      onClose={onClose}
      onCancel={onClose}
    >
      <PanelHeader
        title={title}
        aside={
          <button
            type="button"
            ref={close}
            className="f-close"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <Icon name="u-close" />
          </button>
        }
      />
      <div ref={bd} className="f-bd">
        {children}
      </div>
      {actions && <div className="f-pn-foot">{actions}</div>}
    </dialog>
  );
}
