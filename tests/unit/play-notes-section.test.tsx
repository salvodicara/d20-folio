/**
 * Where «Note» lives on the Play screen: the centre's tab after «Privilegi» (D&D
 * Beyond's Notes tab), and a «Sezioni» tile on the phone that opens the centre on it,
 * marked current, with «Azioni» bringing the actions back.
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

const doc = makeCharacterDoc(
  { classId: "fighter", level: 3, name: "Brann" as never },
  { notes: "Owe the innkeeper 5 gp" }
);

function renderSheet() {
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

function openSections() {
  fireEvent.click(screen.getByRole("button", { name: "Sections" }));
  const menu = [...document.querySelectorAll<HTMLElement>("dialog.f-menu")].find(
    (d) => d.querySelector(".f-menu-head")?.textContent === "Sections"
  );
  if (!menu) throw new Error("no «Sezioni» menu");
  return menu;
}

describe("«Note» on the Play screen", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
    useCharacterStore.getState().setCharacter(doc);
    useCharacterStore.setState({ readonly: false, error: null } as never);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("is the centre's last tab, after «Privilegi» and «Bio», and opens the notes", () => {
    renderSheet();
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
    // D&D Beyond's order: Features & Traits, Background, Notes
    expect(tabs.slice(-3)).toEqual(["Features", "Bio", "Notes"]);
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    expect(screen.getByRole("textbox", { name: "Personal notes" })).toHaveProperty(
      "value",
      "Owe the innkeeper 5 gp"
    );
  });

  it("has a «Sezioni» tile that opens the centre on it, marked current", () => {
    renderSheet();
    fireEvent.click(within(openSections()).getByRole("button", { name: "Notes" }));
    expect(screen.getByRole("textbox", { name: "Personal notes" })).toBeTruthy();
    expect(
      within(openSections())
        .getByRole("button", { name: "Notes" })
        .getAttribute("aria-current")
    ).toBe("true");
    fireEvent.click(within(openSections()).getByRole("button", { name: "Actions" }));
    expect(screen.queryByRole("textbox", { name: "Personal notes" })).toBeNull();
  });
});
