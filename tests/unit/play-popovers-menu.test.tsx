/**
 * The sheet's popovers and its ⋯ menu (#1481), after D&D Beyond and BG3:
 * - a popover's title is a capitalised name («Concentration»), and every popover has the
 *   panel's close control (shown on a phone, where it is a bottom sheet);
 * - Bardic Inspiration's die chips answer a question, and Heroic Inspiration's button
 *   says what it does («Mark received»), not a state;
 * - the menu has plain words («Save a copy (file)») and no «Level up» while the header
 *   already shows that button.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlayConcentration } from "@/domains/play/ui/PlayConcentration";
import { PlayInspiration } from "@/domains/play/ui/PlayInspiration";
import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { concentrationValue } from "@/lib/concentration";
import { useAuthStore } from "@/stores/authStore";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const doc = makeCharacterDoc(
  {
    classId: "cleric",
    level: 3,
    name: "Brann" as never,
    spells: [{ srdId: "bless", prepared: true }],
  },
  { concentration: concentrationValue("bless") }
);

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
  useCombatStore.setState({ fightStarted: false, round: 1 } as never);
  useAuthStore.setState({ user: { uid: "u1" } } as never);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useCombatStore.setState({ fightStarted: false, round: 1 } as never);
  useAuthStore.setState({ user: null } as never);
});

describe("the popovers", () => {
  it("the Concentration chip says the time it has left, like the classic's count (#1633)", () => {
    const timed = makeCharacterDoc(
      {
        classId: "wizard",
        level: 3,
        spells: [{ srdId: "detect-magic", prepared: true }],
      },
      {
        concentration: concentrationValue("detect-magic"),
        effectTimers: { "concentration:detect-magic": { roundsLeft: 97 } },
      }
    );
    render(<PlayConcentration doc={timed} locale="en" />);
    expect(
      screen.getByRole("button", { name: "Concentration · Detect Magic · 10 minutes" })
    ).toBeTruthy();
  });

  it("Concentration's title is the capitalised name", () => {
    render(<PlayConcentration doc={doc} locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: /^Concentration · / }));
    const pop = screen.getByRole("dialog");
    expect(within(pop).getByRole("heading", { name: /^Concentration/ })).toBeTruthy();
  });

  it("a popover closes from its own close control", () => {
    render(<PlayConcentration doc={doc} locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: /^Concentration · / }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Close" })
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    // the keyboard keeps its place: the focus is back on the chip
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /^Concentration · / })
    );
  });

  it("Inspiration asks which die, and its button says what it does", () => {
    render(<PlayInspiration doc={doc} />);
    fireEvent.click(screen.getByRole("button", { name: /^Inspiration/ }));
    const pop = screen.getByRole("dialog");
    expect(within(pop).getByText("Which die did they give you?")).toBeTruthy();
    expect(within(pop).getByRole("button", { name: "Mark received" })).toBeTruthy();
    expect(within(pop).getByRole("button", { name: "Close" })).toBeTruthy();
  });
});

function openMenu() {
  render(
    <MemoryRouter initialEntries={[`/characters/${doc.id}`]}>
      <PlaySheet
        characterId={doc.id}
        campaign={null}
        back={{ to: "/characters", label: "Characters" }}
      />
    </MemoryRouter>
  );
  const band = screen.getByRole("region", { name: "Brann" });
  fireEvent.click(within(band).getByRole("button", { name: "Menu" }));
  return screen.getByRole("dialog", { name: "Brann" });
}

describe("the sheet's ⋯ menu", () => {
  it("names the file export plainly", () => {
    const menu = openMenu();
    expect(within(menu).getByRole("button", { name: "Save a copy (file)" })).toBeTruthy();
    expect(within(menu).queryByRole("button", { name: "Export JSON" })).toBeNull();
  });

  it("has no «Level up» while the header shows it, and keeps it in a fight", () => {
    const menu = openMenu();
    expect(within(menu).queryByRole("button", { name: "Level up" })).toBeNull();
    fireEvent.keyDown(menu, { key: "Escape" });
    // a fight takes the header's button away: the menu offers it again
    act(() => {
      useCombatStore.setState({ fightStarted: true } as never);
    });
    const band = screen.getByRole("region", { name: "Brann" });
    fireEvent.click(within(band).getByRole("button", { name: "Menu" }));
    const inFight = screen.getByRole("dialog", { name: "Brann" });
    expect(within(inFight).getByRole("button", { name: "Level up" })).toBeTruthy();
  });
});
