/**
 * #1499 — the fight row shows whose turn it is and who still has to roll as one tag under
 * the name, in the same place on a phone and a laptop (D&D Beyond's and Foundry's trackers
 * mark the active combatant the same way on every viewport). The tag is the row's only
 * copy of those words, so a screen reader reads it.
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

/** The tag under the name: its words, and whether a screen reader skips it. */
const tag = (container: HTMLElement) => {
  const el = container.querySelector(".f-row-main .f-fight-tag");
  return el ? { text: el.textContent, hidden: el.getAttribute("aria-hidden") } : null;
};

describe("a fight row's state, on every screen", () => {
  it("the current row carries «Now» under its name", () => {
    const { container } = render(<FightLine row={row({ current: true })} />);
    expect(tag(container)).toEqual({ text: "Now", hidden: null });
    // one copy of the words: no second state column beside the HP
    expect(container.querySelector(".f-fight-state")).toBeNull();
  });

  it("a hero who must roll carries «Must roll»", () => {
    const { container } = render(<FightLine row={row({ mustRoll: true })} />);
    expect(tag(container)).toEqual({ text: "Must roll", hidden: null });
  });

  it("any other row carries no tag", () => {
    const { container } = render(<FightLine row={row({})} />);
    expect(tag(container)).toBeNull();
  });

  it("the stylesheet never hides the tag on a laptop", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8");
    expect(css).not.toMatch(/\.f-fight-tag \{\s*display: none;/);
    expect(css).not.toMatch(/\.f-fight-state/);
  });
});
