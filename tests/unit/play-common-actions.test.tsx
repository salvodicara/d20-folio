/**
 * #1474 — the actions list leads with the character's own actions; the actions every
 * creature has (Dash, Disengage, Help…) sit in one «Common actions» row that opens on a
 * tap, as D&D Beyond's «Actions in Combat» line does. The opportunity attack stays with
 * the reactions.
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
const doc = makeCharacterDoc({ classId: "fighter", level: 3, name: "Brann" as never });

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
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
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const group = (name: string) =>
  document.querySelector<HTMLElement>(`.f-act-group[data-group="${name}"]`);

describe("the common actions", () => {
  it("leave the Actions group, which keeps the character's own", () => {
    const actions = group("actions");
    expect(actions).not.toBeNull();
    expect(within(actions as HTMLElement).queryByText("Dash")).toBeNull();
    expect(within(actions as HTMLElement).queryByText("Disengage")).toBeNull();
  });

  it("sit in one closed «Common actions» row naming them, that opens on a tap", () => {
    const common = group("common");
    expect(common).not.toBeNull();
    const toggle = within(common as HTMLElement).getByRole("button", {
      name: /Common actions/,
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.textContent).toMatch(/Dash/);
    expect(
      within(common as HTMLElement).queryByRole("button", { name: "Use" })
    ).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(common as HTMLElement).getAllByText("Dash").length).toBeGreaterThan(0);
  });

  it("keeps the opportunity attack with the reactions", () => {
    const reactions = group("reactions");
    expect(within(reactions as HTMLElement).getByText("Opportunity Attack")).toBeTruthy();
    expect(screen.queryAllByText("Opportunity Attack")).toHaveLength(1);
  });
});
