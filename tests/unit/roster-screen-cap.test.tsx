/**
 * The free-plan character cap on the new roster (new-UI inventory gap 24). The
 * classic roster disables «Crea» at `FREE_TIER_LIMITS.characters` and says why
 * (`roster.atCharCap`); no one is exempt; import and clone stay open. The new roster
 * does exactly the same through the same helper: the header «Crea personaggio» and the
 * «Crea un personaggio» tile are off with the reason, «Importa» and «Clona» still work.
 * The header count reads against the cap ("20 of 20 characters").
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import type { RosterCharacterDoc } from "@/lib/character-cache";
import { characterCap, FREE_TIER_LIMITS } from "@/lib/limits";
import { MOCK_CHARACTER } from "@/lib/mock";

const { charactersState, navigateMock, importMock, cloneMock } = vi.hoisted(() => ({
  charactersState: { value: { characters: [] as unknown[], loading: false } },
  navigateMock: vi.fn(),
  importMock: vi.fn(),
  cloneMock: vi.fn(),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/hooks/useCharacters", () => ({
  useCharacters: () => charactersState.value,
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  listSharedCampaigns: () => Promise.resolve([]),
}));
vi.mock("@/features/roster/import-trigger", () => ({
  triggerCharacterImport: importMock,
}));
vi.mock("@/features/roster/ImportCharacterHost", () => ({
  ImportCharacterHost: () => null,
}));
vi.mock("@/features/roster/use-roster-actions", () => ({
  useRosterActions: () => ({ clone: cloneMock, exportJson: vi.fn() }),
}));
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigateMock,
}));

import { RosterScreen } from "@/domains/roster/ui/RosterScreen";

const MAX = FREE_TIER_LIMITS.characters;
const REASON = `Character limit reached (${String(MAX)}). Delete one to add another.`;

const doc = (i: number): RosterCharacterDoc => ({
  id: `c${String(i)}`,
  createdAt: new Date("2026-10-01T00:00:00Z"),
  updatedAt: new Date("2026-11-03T12:00:00Z"),
  portraitUrl: null,
  portraitCrop: null,
  status: "active",
  character: {
    projection: true,
    name: `Hero ${String(i)}` as RosterCharacterDoc["character"]["name"],
    race: "elf",
    classes: [{ classId: "bard", level: 3 }],
    ac: 14,
    speed: "30",
    hp: { max: 20 },
  },
  session: { ...MOCK_CHARACTER.session, hp: { current: 20, temp: 0 } },
});
const roster = (n: number) => Array.from({ length: n }, (_, i) => doc(i));

function renderWith(n: number) {
  charactersState.value = { characters: roster(n), loading: false };
  return render(
    <MemoryRouter>
      <RosterScreen />
    </MemoryRouter>
  );
}

function openFirstMenu() {
  const [first] = screen.getAllByRole("button", { name: /^More actions: / });
  if (first) fireEvent.click(first);
}

describe("characterCap", () => {
  it("is reached at the free-plan number, not before", () => {
    expect(characterCap(MAX - 1)).toEqual({ atCap: false, max: MAX });
    expect(characterCap(MAX)).toEqual({ atCap: true, max: MAX });
    expect(characterCap(MAX + 3).atCap).toBe(true);
  });
});

describe("RosterScreen, free-plan cap", () => {
  beforeEach(() => {
    navigateMock.mockReset();
    importMock.mockReset();
    cloneMock.mockReset();
  });

  it("the count reads against the cap", () => {
    renderWith(3);
    expect(screen.getByText(`3 of ${String(MAX)} characters`)).toBeTruthy();
  });

  it("below the cap, create, the new tile, import and duplicate all work", () => {
    renderWith(MAX - 1);
    expect(screen.queryByText(REASON)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create character" }));
    expect(navigateMock).toHaveBeenCalledWith("/characters/new");
    expect(screen.getByRole("link", { name: /Create a character/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(importMock).toHaveBeenCalledTimes(1);
    openFirstMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Clone" }));
    expect(cloneMock).toHaveBeenCalledTimes(1);
  });

  it("at the cap, the create entries are blocked and say why", () => {
    renderWith(MAX);
    // the reason, visible on the page (a phone has no hover for a tooltip)
    expect(screen.getAllByText(REASON).length).toBeGreaterThan(0);
    expect(screen.getByText(`${String(MAX)} of ${String(MAX)} characters`)).toBeTruthy();

    const create = screen.getByRole("button", { name: "Create character" });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    expect(create.getAttribute("title")).toBe(REASON);
    fireEvent.click(create);
    expect(navigateMock).not.toHaveBeenCalled();

    // the «Create a character» tile no longer leads to creation
    expect(screen.queryByRole("link", { name: /Create a character/ })).toBeNull();
  });

  it("at the cap, import and clone still work, as on the classic", () => {
    renderWith(MAX);
    const importBtn = screen.getByRole("button", { name: "Import" });
    expect(importBtn.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(importBtn);
    expect(importMock).toHaveBeenCalledTimes(1);
    openFirstMenu();
    const clone = screen.getByRole("menuitem", { name: "Clone" });
    expect(clone.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(clone);
    expect(cloneMock).toHaveBeenCalledTimes(1);
  });

  it("retired and fallen characters count toward the cap, as on the classic", () => {
    charactersState.value = {
      characters: roster(MAX).map((d, i) =>
        i % 2 ? { ...d, status: "retired" as const } : d
      ),
      loading: false,
    };
    render(
      <MemoryRouter>
        <RosterScreen />
      </MemoryRouter>
    );
    expect(
      screen
        .getByRole("button", { name: "Create character" })
        .getAttribute("aria-disabled")
    ).toBe("true");
  });
});
