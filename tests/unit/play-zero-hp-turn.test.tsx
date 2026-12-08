/**
 * #1478 — at 0 Hit Points the hero is Unconscious (SRD "Falling Unconscious"), and the
 * sheet says so: the turn strip names the condition and strikes the Action, Bonus
 * Action, Reaction and movement it forbids (BG3's downed hero has no actions; D&D
 * Beyond's Unconscious is Incapacitated with Speed 0). The down block names the state.
 * A standing hero's strip stays as it was.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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

const down = makeCharacterDoc(
  { classId: "fighter", level: 3, name: "Brann" as never },
  { hp: { current: 0, temp: 0 }, conditions: ["unconscious"] }
);
const standing = makeCharacterDoc(
  { classId: "fighter", level: 3, name: "Brann" as never },
  { hp: { current: 17, temp: 0 } }
);

function renderSheet(doc: typeof down) {
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly: false, error: null } as never);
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

/** The strip's slots: kind → whether a condition forbids it. */
const slots = (): Record<string, boolean> =>
  Object.fromEntries(
    [...document.querySelectorAll(".f-turn-slots li")].map((li): [string, boolean] => [
      li.getAttribute("data-kind") ?? "",
      li.hasAttribute("data-blocked"),
    ])
  );

describe("the turn strip at 0 Hit Points", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("names Unconscious and strikes every slot it forbids", () => {
    renderSheet(down);
    expect(document.querySelector(".f-turn-t")?.textContent).toMatch(/Unconscious/);
    expect(slots()).toEqual({ action: true, bonus: true, reaction: true, move: true });
  });

  it("the down block names the state", () => {
    renderSheet(down);
    expect(screen.getByRole("group", { name: /Unconscious/ })).toBeInTheDocument();
  });

  it("«Other reaction» is blocked with the condition's reason, like the other reactions", () => {
    renderSheet(down);
    const other = screen.getByText("Other reaction").closest(".f-act");
    expect(other).toHaveAttribute("data-blocked");
    expect(other?.querySelector(".f-act-why")?.textContent).toBe("Unconscious");
    // its button dims as the other rows' do, still tappable
    const button = other?.querySelector("button");
    expect(button).toHaveAttribute("data-dim");
    expect(button).not.toBeDisabled();
  });

  it("a standing hero's «Other reaction» is open", () => {
    renderSheet(standing);
    const other = screen.getByText("Other reaction").closest(".f-act");
    expect(other).not.toHaveAttribute("data-blocked");
    expect(other?.querySelector(".f-act-why")).toBeNull();
  });

  it("a standing hero's strip forbids nothing", () => {
    renderSheet(standing);
    expect(document.querySelector(".f-turn-t")?.textContent).not.toMatch(/Unconscious/);
    expect(slots()).toEqual({
      action: false,
      bonus: false,
      reaction: false,
      move: false,
    });
  });
});
