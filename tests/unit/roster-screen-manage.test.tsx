/**
 * The new roster manages the list (inventory gap 19): retire and bring back a
 * character from its ⋮ menu, see the retired under their own filter, search by name or
 * class, and select several characters to act on them at once. The classic hooks write
 * the same `{ status }` field the classic roster writes; `useCharacters` (data) and the
 * Firestore writers are mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { assertNonEmptyString } from "@/lib/non-empty-string";
import { MOCK_CHARACTER } from "@/lib/mock";
import type { CharacterDoc } from "@/types/character";

const { useCharactersMock, updateCharacterMock } = vi.hoisted(() => ({
  useCharactersMock: vi.fn<() => { characters: CharacterDoc[]; loading: boolean }>(),
  updateCharacterMock: vi.fn<(...args: unknown[]) => Promise<void>>(() =>
    Promise.resolve()
  ),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/hooks/useCharacters", () => ({ useCharacters: () => useCharactersMock() }));
vi.mock("@/lib/firestore", () => ({
  updateCharacter: updateCharacterMock,
  createCharacter: vi.fn(),
  getFullCharacter: vi.fn(),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: { user: { uid: string } }) => unknown) =>
    selector({ user: { uid: "u1" } }),
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  listSharedCampaigns: () => Promise.resolve([]),
}));
vi.mock("@/features/roster/ImportCharacterHost", () => ({
  ImportCharacterHost: () => null,
}));
vi.mock("@/features/roster/delete-character", () => ({
  deleteCharactersAndDetach: vi.fn(() => Promise.resolve({ deleted: 0, failed: 0 })),
  deleteCharacterAndDetach: vi.fn(() => Promise.resolve()),
}));

import { RosterScreen } from "@/domains/roster/ui/RosterScreen";

function doc(id: string, name: string, status: CharacterDoc["status"] = "active") {
  return {
    ...MOCK_CHARACTER,
    id,
    status,
    character: { ...MOCK_CHARACTER.character, name: assertNonEmptyString(name) },
  };
}

function roster(...characters: CharacterDoc[]) {
  useCharactersMock.mockReturnValue({ characters, loading: false });
}

function renderRoster() {
  return render(
    <MemoryRouter>
      <RosterScreen />
    </MemoryRouter>
  );
}

const card = (name: string) => screen.queryByRole("link", { name: new RegExp(name) });

beforeEach(() => {
  updateCharacterMock.mockClear();
});

describe("RosterScreen, retire and bring back", () => {
  it("retires from the card menu, then brings the character back from «Retired»", async () => {
    roster(doc("a", "Wren Hollow"), doc("b", "Oskar Fenn"));
    const { rerender } = renderRoster();

    fireEvent.click(screen.getByRole("button", { name: "More actions: Wren Hollow" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Retire" }));
    await waitFor(() =>
      expect(updateCharacterMock).toHaveBeenCalledWith("u1", "a", { status: "retired" })
    );

    // The live listener answers with the retired character: it leaves the default view.
    roster(doc("a", "Wren Hollow", "retired"), doc("b", "Oskar Fenn"));
    rerender(
      <MemoryRouter>
        <RosterScreen />
      </MemoryRouter>
    );
    expect(card("Wren Hollow")).toBeNull();
    expect(card("Oskar Fenn")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Retired/ }));
    expect(card("Wren Hollow")).not.toBeNull();
    expect(card("Oskar Fenn")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "More actions: Wren Hollow" }));
    expect(screen.queryByRole("menuitem", { name: "Retire" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Bring back into play" }));
    await waitFor(() =>
      expect(updateCharacterMock).toHaveBeenLastCalledWith("u1", "a", {
        status: "active",
      })
    );
  });
});

describe("RosterScreen, search", () => {
  it("filters by name and says so when nothing matches", () => {
    roster(doc("a", "Wren Hollow"), doc("b", "Oskar Fenn"));
    renderRoster();
    const search = screen.getByRole("searchbox", { name: "Filter by name or class…" });

    fireEvent.change(search, { target: { value: "osk" } });
    expect(card("Oskar Fenn")).not.toBeNull();
    expect(card("Wren Hollow")).toBeNull();

    fireEvent.change(search, { target: { value: "zzz" } });
    expect(card("Oskar Fenn")).toBeNull();
    expect(screen.getByText("No characters match")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(card("Wren Hollow")).not.toBeNull();
    expect(card("Oskar Fenn")).not.toBeNull();
  });
});

describe("RosterScreen, multi-select", () => {
  it("retires every selected character, and only those", async () => {
    roster(doc("a", "Wren Hollow"), doc("b", "Oskar Fenn"), doc("c", "Ida Marsh"));
    renderRoster();

    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(screen.getByRole("button", { name: /Wren Hollow/, pressed: false }));
    fireEvent.click(screen.getByRole("button", { name: /Ida Marsh/, pressed: false }));
    const bar = screen.getByRole("region", { name: "Selection actions" });
    expect(within(bar).getByText("2 selected")).toBeTruthy();

    await act(async () => {
      fireEvent.click(within(bar).getByRole("button", { name: "Retire" }));
      await Promise.resolve();
    });
    await waitFor(() => expect(updateCharacterMock).toHaveBeenCalledTimes(2));
    expect(updateCharacterMock).toHaveBeenCalledWith("u1", "a", { status: "retired" });
    expect(updateCharacterMock).toHaveBeenCalledWith("u1", "c", { status: "retired" });
    // the action done, the bar leaves
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Selection actions" })).toBeNull()
    );
  });
});
