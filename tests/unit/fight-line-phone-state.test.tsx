/**
 * #1499 — on a phone the fight row shows whose turn it is and who still has to roll, as
 * a tag under the name (D&D Beyond's and Foundry's trackers mark the active combatant on
 * every viewport). The laptop keeps its state column; the phone's tag is the same words,
 * hidden from screen readers (the state column already says them).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";

import type { FightRow } from "@/domains/combat/fight-rows-view";
import { FightLine } from "@/domains/combat/ui/FightLine";

const row = (over: Partial<FightRow>): FightRow => ({
  ids: ["pc-1"],
  kind: "pc",
  name: "Lyra Voss",
  count: 1,
  initiative: 14,
  current: false,
  mustRoll: false,
  hp: { current: 20, max: 24, temp: 0 },
  ac: null,
  bands: [{ band: "healthy", count: 1 }],
  chips: [],
  art: null,
  marks: [],
  ...over,
});

/** The phone tag under the name: its words, and whether a screen reader skips it. */
const tag = (container: HTMLElement) => {
  const el = container.querySelector(".f-row-main .f-fight-tag");
  return el ? { text: el.textContent, hidden: el.getAttribute("aria-hidden") } : null;
};

describe("a fight row's state on a phone", () => {
  it("the current row carries «Now» under its name", () => {
    const { container } = render(<FightLine row={row({ current: true })} />);
    expect(tag(container)).toEqual({ text: "Now", hidden: "true" });
  });

  it("a hero who must roll carries «Must roll»", () => {
    const { container } = render(<FightLine row={row({ mustRoll: true })} />);
    expect(tag(container)).toEqual({ text: "Must roll", hidden: "true" });
  });

  it("any other row carries no tag", () => {
    const { container } = render(<FightLine row={row({})} />);
    expect(tag(container)).toBeNull();
  });

  it("the stylesheet shows the tag on a phone only", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8");
    expect(css).toMatch(
      /@media \(min-width: 641px\) \{\s*\.fui \.f-fight-tag \{\s*display: none;/
    );
  });
});
