/**
 * Parity gap 25 — on a phone the hero's stat band shows the Proficiency Bonus beside
 * Armor Class, Initiative and Speed (D&D Beyond's mobile sheet keeps it in its top
 * strip), and tapping it opens the same number pane the laptop opens.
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
import { PageBarSlot } from "@/ui/shell-bar";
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

// Level 5: the Proficiency Bonus is +3, so the badge's number is the rule's, not a default.
const doc = makeCharacterDoc({ classId: "fighter", level: 5, name: "Brann" as never });

function renderSheet() {
  render(
    <MemoryRouter>
      <PageBarSlot.Provider
        value={{ pageActions: [], setPageActions: () => {} } as never}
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
  // jsdom's <dialog> has no showModal: open it the plain way.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly: false, error: null } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.matchMedia = realMatchMedia;
});

describe.each([
  ["phone", true],
  ["laptop", false],
])("the Proficiency Bonus on a %s", (_, phone) => {
  it("shows in the hero's band and opens its number pane", () => {
    asPhone(phone);
    renderSheet();
    const badge = within(band()).getByRole("button", { name: "Proficiency +3" });
    fireEvent.click(badge);
    expect(screen.getByRole("dialog", { name: "Proficiency" })).toBeTruthy();
  });
});
