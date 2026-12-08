import type { ReactNode, Ref } from "react";

import { Icon } from "./Icon";

/** A panel's meaning sets its colour cap: resources, abilities, initiative, log, actions, group, treasure, compendium. */
export type PanelColor =
  | "res"
  | "abi"
  | "ini"
  | "log"
  | "act"
  | "grp"
  | "tes"
  | "cmp"
  | "cond"
  | "dng";

/** The one panel header: colour cap and band reaching the panel edges, title, optional action on the right. */
export function PanelHeader({
  title,
  aside,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <h2 className="f-pnh">
      {children}
      <span className="f-ttl">{title}</span>
      {aside && <span className="f-x">{aside}</span>}
    </h2>
  );
}

/** The panel header's close control (✕), the same in a dialog and in a popover. */
export function PanelClose({
  label,
  onClose,
  ref,
}: {
  label: string;
  onClose: () => void;
  /** A dialog's first focus lands here when nothing asks for it (#1488). */
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className="f-close"
      aria-label={label}
      onClick={onClose}
    >
      <Icon name="u-close" />
    </button>
  );
}

/** The one panel: a box with a header, a body and an optional footer of actions. */
export function Panel({
  color = "act",
  title,
  aside,
  foot,
  className,
  children,
}: {
  color?: PanelColor;
  className?: string;
  title: ReactNode;
  aside?: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={className ? `f-pn ${className}` : "f-pn"} data-c={color}>
      <PanelHeader title={title} aside={aside} />
      <div className="f-pnb">{children}</div>
      {foot && <div className="f-pn-foot">{foot}</div>}
    </section>
  );
}
