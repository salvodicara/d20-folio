/**
 * Pins and search on the new Play's «Azioni» (pattern source: D&D Beyond's action list
 * with its filter box, and the classic Play tab's pins). A pin is the classic's own
 * stored list (`pinnedActions`, `unpinnedActions` for a weapon pinned by default): a
 * pinned row leads its group and the «Pinned» chip shows only the pinned rows. The
 * search finds a row by either language's name, the common actions included.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayCentre } from "@/domains/play/ui/PlayCentre";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { makeCharacterDoc } from "./_helpers";

const live = () => {
  const doc = useCharacterStore.getState().character;
  if (!doc) throw new Error("no character");
  return doc;
};

function mount() {
  return render(
    <MemoryRouter>
      <TurnEconomyProvider renderPrompts={false}>
        <PlayCentre doc={live()} locale="en" />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
}

/** The row names of the «Actions» group, in order. */
const actionNames = () => {
  const group = document.querySelector('.f-act-group[data-group="actions"]');
  return [...(group?.querySelectorAll(".f-act .f-row-t") ?? [])].map(
    (n) => n.textContent
  );
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useCombatStore.getState().endCombat();
  const doc = makeCharacterDoc({ classId: "wizard", level: 5 });
  doc.id = "wiz";
  doc.character.spells = [
    { srdId: "fire-bolt", prepared: true },
    { srdId: "magic-missile", prepared: true },
  ];
  doc.character.spellSlots = [{ level: 1, total: 4 }];
  doc.session.pinnedActions = [];
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

describe("pins on the new Play's actions", () => {
  it("a pin is stored in the classic's list and the row leads its group", () => {
    const view = mount();
    // the unarmed strike is pinned by default, as a weapon is on the classic Play
    const before = actionNames();
    expect(before[0]).toBe("Unarmed Strike");
    expect(before.indexOf("Fire Bolt")).toBeLessThan(before.indexOf("Magic Missile"));
    const pin = screen.getByRole("button", { name: "Pin to top: Magic Missile" });
    expect(pin).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pin);
    expect(live().session.pinnedActions).toEqual([
      expect.stringMatching(/magic-missile/),
    ]);
    view.unmount();
    mount();
    // pinned rows first, in the engine's order
    expect(actionNames().slice(0, 2)).toEqual(["Unarmed Strike", "Magic Missile"]);
    expect(
      screen.getByRole("button", { name: "Pin to top: Magic Missile" })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("unpinning a weapon pinned by default goes to the classic's unpinned list", () => {
    mount();
    const pin = screen.getByRole("button", { name: "Pin to top: Unarmed Strike" });
    expect(pin).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(pin);
    expect(live().session.unpinnedActions).toHaveLength(1);
    expect(live().session.pinnedActions).toEqual([]);
  });

  it("the «Pinned» chip shows only the pinned rows", () => {
    // the sheet re-renders with the stored pin (the screen passes the live doc down)
    const view = mount();
    fireEvent.click(screen.getByRole("button", { name: "Pin to top: Magic Missile" }));
    view.unmount();
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Pinned" }));
    const names = [...document.querySelectorAll(".f-act-table .f-act .f-row-t")].map(
      (n) => n.textContent
    );
    expect(names).toEqual(["Unarmed Strike", "Magic Missile"]);
  });

  it("a reaction has no pin, and a read-only sheet has none at all", () => {
    const view = mount();
    const reactions = document.querySelector('.f-act-group[data-group="reactions"]');
    expect(reactions).not.toBeNull();
    expect(
      within(reactions as HTMLElement).queryByRole("button", { name: /^Pin to top/ })
    ).toBeNull();
    view.unmount();
    useCharacterStore.setState({ readonly: true });
    mount();
    expect(screen.queryByRole("button", { name: /^Pin to top/ })).toBeNull();
  });
});

describe("searching the new Play's actions", () => {
  it("keeps only the rows whose name matches", () => {
    mount();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search actions…" }), {
      target: { value: "missile" },
    });
    const names = [...document.querySelectorAll(".f-act-table .f-act .f-row-t")].map(
      (n) => n.textContent
    );
    expect(names).toEqual(["Magic Missile"]);
  });

  it("finds a common action, shown as its own row", () => {
    mount();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search actions…" }), {
      target: { value: "dash" },
    });
    const names = [...document.querySelectorAll(".f-act-table .f-act .f-row-t")].map(
      (n) => n.textContent
    );
    expect(names).toEqual(["Dash"]);
  });

  it("says so when nothing matches", () => {
    mount();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search actions…" }), {
      target: { value: "zzzz" },
    });
    expect(screen.getByText("No actions match the current filter.")).toBeInTheDocument();
  });
});
