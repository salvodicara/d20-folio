import { useLayoutEffect, useRef, type ReactNode } from "react";

import { scrollLeftToShow, useScrollMore } from "./scroll-more";

/** The fade at a cut edge (ui.css `.f-filters[data-more]`). */
const FADE = 56;

/** A row of filter chips; on a phone it is one line that scrolls sideways, and the
 *  pressed chip is always shown whole: a pressed chip out of sight would make the
 *  filtered list look complete (audit #1484, like `Tabs`). */
export function Filters({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollMore(ref);
  // Only when the pressed chip changes: a row the player scrolled stays where it is.
  const shown = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? null;
    if (!row || !chip || chip === shown.current) return;
    shown.current = chip;
    row.scrollLeft = scrollLeftToShow(row, chip, FADE);
  });
  return (
    <div ref={ref} className="f-filters" role="group" aria-label={label} data-hscroll="">
      {children}
    </div>
  );
}
