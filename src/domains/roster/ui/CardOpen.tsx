/**
 * The body of a roster card: a link to the sheet, or, while the player selects several
 * characters, a toggle with its check (Google Drive's selection: a tap picks, it does
 * not open).
 */
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Icon } from "@/ui";

export interface CardPick {
  selected: boolean;
  onToggle: () => void;
}

export function CardOpen({
  id,
  pick,
  children,
}: {
  id: string;
  pick?: CardPick | undefined;
  children: ReactNode;
}) {
  if (!pick)
    return (
      <Link className="f-ccard-link" to={`/characters/${id}`}>
        {children}
      </Link>
    );
  return (
    <button
      type="button"
      className="f-ccard-link f-ccard-pick"
      aria-pressed={pick.selected}
      onClick={pick.onToggle}
    >
      <span className="f-ccard-check" aria-hidden="true">
        {pick.selected && <Icon name="u-check" size={16} />}
      </span>
      {children}
    </button>
  );
}
