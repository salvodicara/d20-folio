/**
 * The new-UI audit of the level-up (2026-12-07, #1484–#1487), on D&D Beyond's builder:
 *
 *   - a list of the spells the character already knows (the optional swap) opens on
 *     «All», so the swap offers every known spell; a long list to learn from keeps
 *     its newest level, and its pressed level chip is scrolled into view;
 *   - a multiclass hero's line names every class («Wizard 6 · Cleric 3»), and a pick
 *     another class still owes says so («Still to choose · Cleric 1»);
 *   - the summary of a hero with dozens of spells shows the count and this level's
 *     picks, the whole list one tap away, so «Confirm» stays in reach;
 *   - «2 choices still to make» is a button that leads to the first of them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { spells } from "@/data/spells";
import { LevelUpScreen } from "@/domains/leveling/ui/LevelUpScreen";
import { PickGrid } from "@/domains/spells/ui/PickGrid";
import { buildScenario, DEV_SCENARIOS } from "@/lib/dev-scenarios";
import type { CharacterDoc } from "@/types/character";
import "@/i18n";

const scrolled: Element[] = [];
beforeEach(() => {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this);
  };
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
});

const known = [1, 2, 3].flatMap((lv) => spells.filter((s) => s.level === lv).slice(0, 6));

function grid(props: { startAll?: boolean }) {
  return render(
    <PickGrid
      label="Change a spell you know"
      options={known.map((s) => ({ id: s.id, label: s.id }))}
      picked={[]}
      spells
      count={0}
      locale="en"
      onToggle={() => {}}
      {...props}
    />
  );
}

/** Replaces a layout getter jsdom leaves at 0; returns the undo. */
function stub(proto: object, key: string, get: (this: HTMLElement) => number) {
  const was = Object.getOwnPropertyDescriptor(proto, key);
  Object.defineProperty(proto, key, { configurable: true, get });
  return () => {
    if (was) Object.defineProperty(proto, key, was);
  };
}

const tiles = (root: HTMLElement) =>
  root.querySelectorAll(".f-slotrow:not(.f-slotrow-picked) .f-slot").length;

describe("PickGrid's level filter", () => {
  it("a list of the spells already known opens on «All»", () => {
    const { container } = grid({ startAll: true });
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(tiles(container)).toBe(known.length);
  });

  it("a list to learn from scrolls its pressed level chip into view", () => {
    // A phone's chip row: 300 px wide, the last chip («Level 3») at 400 px.
    const left = new WeakMap<Element, number>();
    const restore = [
      stub(HTMLElement.prototype, "offsetLeft", function (this: HTMLElement) {
        return this.textContent === "Level 3" ? 400 : 0;
      }),
      stub(HTMLElement.prototype, "offsetWidth", () => 80),
      stub(Element.prototype, "clientWidth", () => 300),
      stub(Element.prototype, "scrollWidth", () => 520),
    ];
    const wasLeft = Object.getOwnPropertyDescriptor(Element.prototype, "scrollLeft");
    if (wasLeft)
      restore.push(() => Object.defineProperty(Element.prototype, "scrollLeft", wasLeft));
    Object.defineProperty(Element.prototype, "scrollLeft", {
      configurable: true,
      get(this: Element) {
        return left.get(this) ?? 0;
      },
      set(this: Element, v: number) {
        left.set(this, v);
      },
    });
    try {
      grid({});
      const pressed = screen.getByRole("button", { name: "Level 3" });
      expect(pressed.getAttribute("aria-pressed")).toBe("true");
      const row = screen.getByRole("group", { name: /level/i });
      // shown whole, clear of the 56 px fade: 400 + 80 + 56 − 300
      expect(row.scrollLeft).toBe(236);
    } finally {
      restore.forEach((r) => r());
    }
  });
});

function scenarioDoc(key: string): CharacterDoc {
  const spec = DEV_SCENARIOS[key];
  if (!spec) throw new Error(`scenario ${key} missing`);
  return { ...buildScenario(spec), id: `scn-${key}` };
}

function mount(doc: CharacterDoc) {
  const router = createMemoryRouter(
    [
      {
        path: "/characters/:id/level-up",
        element: <LevelUpScreen doc={doc} locale="en" onClose={() => undefined} />,
      },
      { path: "*", element: null },
    ],
    { initialEntries: [`/characters/${doc.id}/level-up`] }
  );
  return render(<RouterProvider router={router} />);
}

describe("the level-up of a multiclass hero", () => {
  it("names every class with its level after the level-up", () => {
    mount(scenarioDoc("wizard-cleric-multiclass"));
    const hero = document.querySelector(".f-lvl-hero");
    expect(hero?.textContent).toContain("Wizard\u00a06\u00a0· Cleric\u00a03");
    const sum = screen.getByRole("complementary");
    expect(sum.textContent).toContain("Wizard\u00a06\u00a0· Cleric\u00a03");
  });

  it("tags a pick another class still owes with that class and level", () => {
    mount(scenarioDoc("wizard-cleric-multiclass"));
    const owed = document.querySelector('[id^="lvl-bundle:"]');
    expect(owed?.textContent).toContain("Still to choose · Cleric 1");
  });
});

describe("the summary of a hero with many spells", () => {
  it("shows the count and this level's picks, the whole list behind a button", () => {
    mount(scenarioDoc("wizard-18"));
    const sum = screen.getByRole("complementary");
    expect(sum.querySelectorAll(".f-known").length).toBeLessThanOrEqual(8);
    const all = within(sum).getByRole("button", { name: /Show the \d+ already known/ });
    fireEvent.click(all);
    expect(sum.querySelectorAll(".f-known").length).toBeGreaterThan(20);
  });

  it("«choices still to make» leads to the first owed question", () => {
    mount(scenarioDoc("wizard-cleric-multiclass"));
    const sum = screen.getByRole("complementary");
    fireEvent.click(within(sum).getByRole("button", { name: /still to make/ }));
    const target = scrolled.at(-1) as HTMLElement | undefined;
    expect(target?.id).toMatch(/^lvl-/);
    expect(target?.id).not.toBe("lvl-hp");
    // the focus lands there too, for a keyboard or a screen reader
    expect(document.activeElement).toBe(target);
  });
});
