/**
 * Inventory parity on the new sheet (gap 17): search the carried items (D&D Beyond's
 * filter box over the list), buy on add and sell from the item pane (the classic's
 * `buyItem` / `sellItem`: price with change, half price back, undoable), and the
 * classic card's row edits in the item pane's «Customize» (name, damage die, attack
 * ability, notes) through the same `updateItemField`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import i18n from "@/i18n";
import { PlayCentre } from "@/domains/play/ui/PlayCentre";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";

const live = () => useCharacterStore.getState().character as CharacterDoc;

function load(edit?: (doc: CharacterDoc) => void): void {
  const doc = structuredClone(MOCK_CHARACTER);
  doc.character.weapons = [{ srdId: "dagger", quantity: 2 }];
  doc.character.equipment = [
    { srdId: "torch", instanceId: "torch", quantity: 4 },
    { srdId: "chain-shirt", instanceId: "shirt", quantity: 1 },
  ];
  doc.session.currency = { pp: 0, gp: 10, ep: 0, sp: 0, cp: 0 };
  edit?.(doc);
  useCharacterStore.setState({ character: doc, loading: false, error: null });
}

function mount(): void {
  render(
    <MemoryRouter>
      <TurnEconomyProvider>
        <PlayCentre doc={live()} locale="en" tab="inventory" />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
}

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  await i18n.changeLanguage("en");
  useUndoStore.getState().clear();
  load();
});

afterEach(() => void i18n.changeLanguage("en"));

describe("search the inventory", () => {
  it("keeps only the items whose name matches", () => {
    mount();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the inventory" }), {
      target: { value: "tor" },
    });
    expect(screen.getByRole("button", { name: /^Torch/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Dagger/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Chain Shirt/ })).toBeNull();
  });

  it("says so when nothing matches", () => {
    mount();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the inventory" }), {
      target: { value: "zzzzqqq" },
    });
    expect(screen.getByText("No item matches.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Torch/ })).toBeNull();
  });

  it("finds an Italian item by its English name too", async () => {
    await i18n.changeLanguage("it");
    render(
      <MemoryRouter>
        <TurnEconomyProvider>
          <PlayCentre doc={live()} locale="it" tab="inventory" />
        </TurnEconomyProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Cerca nell'inventario" }), {
      target: { value: "torch" },
    });
    expect(screen.getByRole("button", { name: /^Torcia/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pugnale/ })).toBeNull();
  });
});
