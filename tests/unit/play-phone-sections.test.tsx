/**
 * #1472 — the phone's «Sezioni» reaches every part of the sheet, as D&D Beyond's phone
 * section menu does: actions, spells (for a caster), inventory, resources and skills,
 * features, proficiencies, the fight. A pick opens its section in view, under the phone
 * bar, not at the top of the page behind the hero.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const realMatchMedia = window.matchMedia;
function asPhone() {
  window.matchMedia = (query: string) => ({
    matches: query.includes("max-width"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

const wizard = makeCharacterDoc({
  classId: "wizard",
  level: 3,
  name: "Odo" as never,
  spells: [{ srdId: "magic-missile", prepared: true }] as never,
});
const fighter = makeCharacterDoc({
  classId: "fighter",
  level: 3,
  name: "Brann" as never,
});

function renderSheet(doc: typeof wizard) {
  useCharacterStore.getState().setCharacter(doc);
  render(
    <MemoryRouter>
      <PlaySheet
        characterId={doc.id}
        campaign={null}
        back={{ to: "/characters", label: "Characters" }}
      />
    </MemoryRouter>
  );
}
const menu = () => {
  fireEvent.click(screen.getByRole("button", { name: "Sections" }));
  const open = [...document.querySelectorAll<HTMLElement>("dialog.f-menu[open]")].find(
    (d) => d.querySelector(".f-menu-head")?.textContent === "Sections"
  );
  if (!open) throw new Error("the Sections menu did not open");
  return open;
};
const entries = (dialog: HTMLElement) =>
  within(dialog)
    .getAllByRole("button")
    .map((b) => b.textContent.trim())
    .filter((s) => s && s !== "Close");

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useCharacterStore.setState({ readonly: false, error: null } as never);
  asPhone();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.matchMedia = realMatchMedia;
});

describe("the phone's «Sezioni»", () => {
  it("lists spells for a caster and the inventory for everyone", () => {
    renderSheet(wizard);
    expect(entries(menu())).toEqual(
      expect.arrayContaining(["Actions", "Spells", "Inventory"])
    );
  });

  it("a hero with no spells gets no spells entry", () => {
    renderSheet(fighter);
    const list = entries(menu());
    expect(list).toContain("Inventory");
    expect(list).not.toContain("Spells");
  });

  it("«Inventory» opens the centre on its tab, scrolled into view", () => {
    const into = vi.spyOn(Element.prototype, "scrollIntoView");
    const top = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    renderSheet(wizard);
    fireEvent.click(within(menu()).getByRole("button", { name: /Inventory/ }));
    expect(screen.getByRole("tab", { name: "Inventory" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(document.querySelector(".f-play")?.getAttribute("data-section")).toBe(
      "inventory"
    );
    expect(into).toHaveBeenCalled();
    expect(top).not.toHaveBeenCalledWith({ top: 0 });
    // it lands on the tab's own content, not on the turn strip above it
    // («Esplorazione» and «Inizia il combattimento» stay above, out of view)
    const target = into.mock.contexts.at(-1) as Element;
    expect(target.closest(".f-centre")).not.toBeNull();
    expect(target.querySelector(".f-turn")).toBeNull();
    expect(target.textContent).toMatch(/Weight|Peso/);
  });
});
