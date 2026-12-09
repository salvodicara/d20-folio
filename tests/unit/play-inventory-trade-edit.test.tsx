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
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import i18n from "@/i18n";
import { PlayAddItem } from "@/domains/play/ui/PlayAddItem";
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

/** The inventory tab over the live store, as the Play screen mounts it. */
function LiveCentre({ locale }: { locale: "en" | "it" }) {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayCentre doc={doc} locale={locale} tab="inventory" /> : null;
}

function mount(locale: "en" | "it" = "en"): void {
  render(
    <MemoryRouter>
      <TurnEconomyProvider>
        <LiveCentre locale={locale} />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
}

/** Open an item's pane from its row. */
function open(name: RegExp): HTMLElement {
  fireEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("dialog");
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
    mount("it");
    fireEvent.change(screen.getByRole("searchbox", { name: "Cerca nell'inventario" }), {
      target: { value: "torch" },
    });
    expect(screen.getByRole("button", { name: /^Torcia/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pugnale/ })).toBeNull();
  });
});

describe("sell from the item pane (the classic's half price, SRD «Selling Treasure»)", () => {
  it("a Chain Shirt (50 gp) leaves the sheet and brings 25 gp; undo puts both back", () => {
    mount();
    const pane = open(/^Chain Shirt/);
    fireEvent.click(within(pane).getByRole("button", { name: "Sell for 25 gp" }));
    expect(live().character.equipment.map((r) => r.instanceId)).toEqual(["torch"]);
    expect(live().session.currency.gp).toBe(35);
    // the last one is gone: its pane closes
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.equipment.map((r) => r.instanceId)).toEqual([
      "torch",
      "shirt",
    ]);
    expect(live().session.currency.gp).toBe(10);
  });

  it("sells one of a stack: two Daggers (2 gp) become one, and 1 gp comes in", () => {
    mount();
    const pane = open(/^Dagger/);
    fireEvent.click(within(pane).getByRole("button", { name: "Sell for 1 gp" }));
    expect(live().character.weapons[0]?.quantity).toBe(1);
    expect(live().session.currency.gp).toBe(11);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("offers no sale for what is worth less than a copper, or for homebrew", () => {
    load((doc) => {
      doc.character.equipment.push({
        custom: true,
        name: "Lucky stone",
        quantity: 1,
        mechanics: { weight: 0.5, price: "25 GP" },
        instanceId: "4b7e1c62-3f0a-4c7e-9d11-2a6f5b8e9c01",
      });
    });
    mount();
    let pane = open(/^Torch/);
    expect(within(pane).queryByRole("button", { name: /^Sell/ })).toBeNull();
    fireEvent.click(within(pane).getByRole("button", { name: "Close" }));
    pane = open(/^Lucky stone/);
    expect(within(pane).queryByRole("button", { name: /^Sell/ })).toBeNull();
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    mount("it");
    const pane = open(/^Giaco di Maglia/);
    expect(within(pane).getByRole("button", { name: "Vendi per 25 mo" })).toBeTruthy();
  });
});

describe("buy on add (D&D Beyond's «Buy» when adding an item)", () => {
  function addDialog(locale: "en" | "it" = "en"): void {
    render(<PlayAddItem locale={locale} onClose={() => undefined} />);
  }
  const search = (value: string, name = "Search items") =>
    fireEvent.change(screen.getByRole("searchbox", { name }), { target: { value } });
  const torches = () =>
    live()
      .character.equipment.filter((r) => !("custom" in r) && r.srdId === "torch")
      .reduce((n, r) => n + (r.quantity ?? 1), 0);

  it("pays a Torch's 1 cp from 10 gp, with change, and undo refunds it", () => {
    addDialog();
    search("torch");
    fireEvent.click(screen.getByRole("button", { name: "Pay with coins" }));
    fireEvent.click(screen.getByRole("button", { name: "Buy for 1 cp: Torch" }));
    expect(torches()).toBe(5);
    expect(live().session.currency).toEqual({ pp: 0, gp: 9, ep: 0, sp: 9, cp: 9 });
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(torches()).toBe(4);
    expect(live().session.currency).toEqual({ pp: 0, gp: 10, ep: 0, sp: 0, cp: 0 });
  });

  it("without «Pay with coins» it adds for free", () => {
    addDialog();
    search("torch");
    fireEvent.click(screen.getByRole("button", { name: "Add: Torch" }));
    expect(torches()).toBe(5);
    expect(live().session.currency.gp).toBe(10);
  });

  it("an empty purse cannot buy, and says why", () => {
    load((doc) => {
      doc.session.currency = { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 };
    });
    addDialog();
    search("torch");
    fireEvent.click(screen.getByRole("button", { name: "Pay with coins" }));
    const buy = screen.getByRole("button", { name: "Buy for 1 cp: Torch" });
    expect(buy).toHaveAttribute("aria-disabled", "true");
    // the reason sits on the row, under the name
    const row = buy.parentElement as HTMLElement;
    expect(within(row).getByText("Your coins come to 0: not enough")).toBeTruthy();
    fireEvent.click(buy);
    expect(torches()).toBe(4);
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    addDialog("it");
    search("torcia", "Cerca un oggetto");
    fireEvent.click(screen.getByRole("button", { name: "Paga con le monete" }));
    expect(screen.getByRole("button", { name: "Compra per 1 mr: Torcia" })).toBeTruthy();
  });
});

describe("row edits in the item pane's «Customize» (the classic card's edit fields)", () => {
  const STONE = "4b7e1c62-3f0a-4c7e-9d11-2a6f5b8e9c01";
  const BLADE = "9c2d4e6f-1a3b-4c5d-8e7f-0a1b2c3d4e5f";
  beforeEach(() =>
    load((doc) => {
      doc.character.equipment.push({
        custom: true,
        name: "Lucky stone",
        quantity: 1,
        mechanics: { weight: 0.5, price: "25 GP" },
        instanceId: STONE,
      });
      doc.character.weapons.push({
        custom: true,
        name: "Glass blade",
        quantity: 1,
        damageDie: "1d6",
        damageType: "slashing",
        attackStat: "STR",
        properties: "",
        instanceId: BLADE,
      });
    })
  );
  const customize = (pane: HTMLElement) =>
    fireEvent.click(within(pane).getByRole("button", { name: "Customize" }));
  const edit = (pane: HTMLElement, name: string, value: string) => {
    const box = within(pane).getByRole("textbox", { name });
    fireEvent.change(box, { target: { value } });
    fireEvent.blur(box);
  };
  const stone = () => live().character.equipment.find((r) => r.instanceId === STONE);
  const blade = () => live().character.weapons.find((r) => "custom" in r);

  it("renames a homebrew item, and its row shows the new name", () => {
    mount();
    const pane = open(/^Lucky stone/);
    customize(pane);
    edit(pane, "Name", "Moon stone");
    expect(stone()).toMatchObject({ name: "Moon stone" });
    fireEvent.click(within(pane).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: /^Moon stone/ })).toBeTruthy();
  });

  it("an emptied name keeps the old one", () => {
    mount();
    const pane = open(/^Lucky stone/);
    customize(pane);
    edit(pane, "Name", "  ");
    expect(stone()).toMatchObject({ name: "Lucky stone" });
  });

  it("sets a homebrew weapon's damage die and attack ability; the row shows the die", () => {
    mount();
    const pane = open(/^Glass blade/);
    customize(pane);
    edit(pane, "Damage die", "1d10");
    fireEvent.click(within(pane).getByRole("button", { name: "Dexterity" }));
    expect(blade()).toMatchObject({ damageDie: "1d10", attackStat: "DEX" });
    fireEvent.click(within(pane).getByRole("button", { name: "Close" }));
    const row = screen.getByRole("button", { name: /^Glass blade/ })
      .parentElement as HTMLElement;
    expect(within(row).getByText(/^1d10/)).toBeTruthy();
  });

  it("writes notes on a catalogue item, shown in its pane; a catalogue item keeps its name", () => {
    mount();
    let pane = open(/^Dagger/);
    customize(pane);
    expect(within(pane).queryByRole("textbox", { name: "Name" })).toBeNull();
    expect(within(pane).queryByRole("textbox", { name: "Damage die" })).toBeNull();
    edit(pane, "Your notes", "Silvered");
    expect(live().character.weapons[0]?.notes).toBe("Silvered");
    fireEvent.click(within(pane).getByRole("button", { name: "Close" }));
    pane = open(/^Dagger/);
    expect(within(pane).getByText("Silvered")).toBeTruthy();
  });

  it("a read-only sheet shows the notes but offers no edits", () => {
    load((doc) => {
      doc.character.weapons[0] = { srdId: "dagger", quantity: 2, notes: "Silvered" };
    });
    useCharacterStore.setState({ readonly: true });
    mount();
    const pane = open(/^Dagger/);
    expect(within(pane).getByText("Silvered")).toBeTruthy();
    expect(within(pane).queryByRole("button", { name: "Customize" })).toBeNull();
    useCharacterStore.setState({ readonly: false });
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    mount("it");
    const pane = open(/^Glass blade/);
    fireEvent.click(within(pane).getByRole("button", { name: "Personalizza" }));
    expect(within(pane).getByRole("textbox", { name: "Nome" })).toBeTruthy();
    expect(within(pane).getByRole("textbox", { name: "Dado del danno" })).toBeTruthy();
    expect(within(pane).getByRole("button", { name: "Destrezza" })).toBeTruthy();
    expect(within(pane).getByRole("textbox", { name: "Le tue note" })).toBeTruthy();
  });
});
