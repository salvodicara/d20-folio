/**
 * The turn strip's movement is a button only in a fight the player can act in
 * (#1612): out of a fight the slot stays a read-out, and a read-only sheet (a DM or a
 * friend looking) never spends someone's movement.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import { useCombatStore } from "@/stores/combatStore";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function renderSheet(readonly: boolean) {
  const doc = makeCharacterDoc(
    { classId: "fighter", level: 3 },
    { hp: { current: 20, temp: 0 } }
  );
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly, error: null } as never);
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

const moveButton = () => screen.queryByRole("button", { name: /^Movement:/ });

describe("the turn strip's movement", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("out of a fight it is a read-out", () => {
    renderSheet(false);
    expect(document.querySelector('.f-turn-slots [data-kind="move"]')).toBeTruthy();
    expect(moveButton()).toBeNull();
  });

  it("in a fight it opens «Movement»", () => {
    renderSheet(false);
    fireEvent.click(screen.getByRole("button", { name: "Start combat" }));
    expect(moveButton()).toBeTruthy();
  });

  it("a read-only sheet never offers it, even in a fight", () => {
    renderSheet(true);
    act(() => useCombatStore.setState({ fightStarted: true }));
    expect(moveButton()).toBeNull();
  });
});
