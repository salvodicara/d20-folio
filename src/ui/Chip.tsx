import { useId, type ReactNode } from "react";

/** A chip: a single choice (pressed) or a state with its colour (concentration, condition, effect, a form, inspiration held). */
export function Chip({
  pressed,
  expanded,
  kind,
  disabled,
  title,
  ariaLabel,
  description,
  onClick,
  children,
}: {
  pressed?: boolean;
  /** A chip that shows or hides a list below it (a disclosure): `aria-expanded`. */
  expanded?: boolean;
  kind?: "conc" | "cond" | "buff" | "form" | "insp";
  /** A choice that cannot be taken now (it stays visible, with `title` saying why). */
  disabled?: boolean;
  title?: string;
  /** The full name when the visible label is short (a bare level numeral). */
  ariaLabel?: string;
  /** What else it says, beside its name and read after it (a pick's numbers). */
  description?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const noteId = useId();
  // «+7 → +11»: the number after the pick stands apart from the one before it
  const arrow = description?.indexOf("→ ") ?? -1;
  // A chip that only shows a state is not a control (it may sit inside a link row).
  if (!onClick && pressed === undefined && expanded === undefined) {
    return (
      <span className="f-chip" data-kind={kind}>
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="f-chip"
      data-kind={kind}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-label={ariaLabel}
      aria-describedby={description ? noteId : undefined}
      aria-disabled={disabled || undefined}
      title={title}
      onClick={disabled ? undefined : onClick}
    >
      {children}
      {description && (
        <span id={noteId} className="f-chip-note" aria-hidden="true">
          {arrow < 0 ? (
            description
          ) : (
            <>
              {description.slice(0, arrow + 2)}
              <span className="f-chip-to">{description.slice(arrow + 2)}</span>
            </>
          )}
        </span>
      )}
    </button>
  );
}
