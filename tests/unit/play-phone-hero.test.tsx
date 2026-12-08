/**
 * #1473 — the phone's hero stays compact, on D&D Beyond's phone model: the two rests
 * side by side in the header, «Lascia passare il tempo» and «Sali di livello» in the ⋮
 * menu (where the laptop's milestone button and the menu already offer them). A laptop
 * keeps the whole row.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { PageBarSlot } from "@/ui/shell-bar";
import type { PageMenuAction } from "@/ui/shell-bar";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const realMatchMedia = window.matchMedia;
function asPhone(phone: boolean) {
  window.matchMedia = (query: string) => ({
    matches: phone && query.includes("max-width"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

const doc = makeCharacterDoc({ classId: "fighter", level: 3, name: "Brann" as never });
let menu: PageMenuAction[] = [];

function renderSheet() {
  render(
    <MemoryRouter>
      <PageBarSlot.Provider
        value={
          {
            pageActions: [],
            setPageActions: (a: PageMenuAction[]) => (menu = a),
          } as never
        }
      >
        <PlaySheet
          characterId={doc.id}
          campaign={null}
          back={{ to: "/characters", label: "Characters" }}
        />
      </PageBarSlot.Provider>
    </MemoryRouter>
  );
}
const band = () => screen.getByRole("region", { name: "Brann" });

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  menu = [];
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly: false, error: null } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.matchMedia = realMatchMedia;
});

describe("the hero's between-fights row", () => {
  it("phone: the two rests in the header, passing time in the ⋮ menu", () => {
    asPhone(true);
    renderSheet();
    expect(within(band()).getByRole("button", { name: "Short rest" })).toBeTruthy();
    expect(within(band()).getByRole("button", { name: "Long rest" })).toBeTruthy();
    expect(within(band()).queryByRole("button", { name: "Let time pass" })).toBeNull();
    expect(menu.map((a) => a.label)).toContain("Let time pass");
  });

  it("phone: «Level up» stays in the ⋮ menu, the header has no button for it", () => {
    asPhone(true);
    renderSheet();
    expect(within(band()).queryByRole("button", { name: "Level up" })).toBeNull();
    expect(menu.map((a) => a.label)).toContain("Level up");
  });

  it("laptop: the whole row stays in the header", () => {
    asPhone(false);
    renderSheet();
    expect(within(band()).getByRole("button", { name: "Let time pass" })).toBeTruthy();
    expect(menu.map((a) => a.label)).not.toContain("Let time pass");
  });

  it("laptop: a milestone table's «Level up» is the header's button, not a menu entry", () => {
    asPhone(false);
    renderSheet();
    expect(within(band()).getByRole("button", { name: "Level up" })).toBeTruthy();
    expect(menu.map((a) => a.label)).not.toContain("Level up");
  });
});
