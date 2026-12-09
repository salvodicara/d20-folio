/**
 * The new roster when the player's characters fail to load (new-UI inventory gap 18):
 * an error card with «Riprova» in place of the list, never the first-run tiles that
 * would make the account look empty. Retry re-runs the load the way the classic
 * roster does (a reload gives a fresh Firestore instance).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

const { charactersState } = vi.hoisted(() => ({
  charactersState: {
    value: {
      characters: [] as never[],
      loading: false,
      error: "unavailable",
    },
  },
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/hooks/useCharacters", () => ({
  useCharacters: () => charactersState.value,
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  listSharedCampaigns: () => Promise.resolve([]),
}));
vi.mock("@/features/roster/ImportCharacterHost", () => ({
  ImportCharacterHost: () => null,
}));

import { RosterScreen } from "@/domains/roster/ui/RosterScreen";

const reload = vi.fn();
const realLocation = window.location;

function renderScreen() {
  return render(
    <MemoryRouter>
      <RosterScreen />
    </MemoryRouter>
  );
}

describe("RosterScreen, failed load", () => {
  beforeEach(() => {
    reload.mockReset();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { href: realLocation.href, origin: realLocation.origin, reload },
    });
  });
  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: realLocation,
    });
    vi.restoreAllMocks();
  });

  it("shows the error and Retry, not the first-run tiles", () => {
    charactersState.value = { characters: [], loading: false, error: "unavailable" };
    renderScreen();
    expect(screen.getByText("Couldn't load your characters.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText("Already have a sheet?")).toBeNull();
    expect(screen.queryByRole("button", { name: "A character in a minute" })).toBeNull();
    expect(screen.queryByText(/0 characters/)).toBeNull();
  });

  it("names the cause: offline", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    charactersState.value = { characters: [], loading: false, error: "unavailable" };
    renderScreen();
    expect(screen.getByText(/You're offline/)).toBeTruthy();
  });

  it("Retry runs the load again", () => {
    charactersState.value = { characters: [], loading: false, error: "unavailable" };
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
