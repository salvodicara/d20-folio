/**
 * The Play inventory's item and coin panes (#1230, D&D Beyond's item pane and «Manage
 * Coin»): the stepper sets how many and never goes below 1, armor goes on or off,
 * «Remove from inventory» removes with its undo, the coin pane adds or takes in one
 * move, and a read-only sheet shows the details with no controls.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen } from "@testing-library/react";

import { playInventoryView, type PlayItem } from "@/domains/play/play-inventory-view";
import { PlayCoinPane, PlayItemPane } from "@/domains/play/ui/PlayItemPane";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

const live = () => useCharacterStore.getState().character as CharacterDoc;

function load(): void {
  const doc = structuredClone(MOCK_CHARACTER);
  doc.character.equipment = [
    { srdId: "torch", instanceId: "torch", quantity: 4 },
    { srdId: "chain-shirt", instanceId: "shirt", quantity: 1 },
  ];
  doc.session.currency = { pp: 1, gp: 10, ep: 0, sp: 3, cp: 0 };
  useCharacterStore.setState({ character: doc, loading: false, error: null });
}

const itemNamed = (re: RegExp): PlayItem => {
  const item = playInventoryView(live(), "en")
    .groups.flatMap((g) => g.items)
    .find((i) => re.test(i.name));
  if (!item) throw new Error(`no ${String(re)}`);
  return item;
};

describe("the item pane", () => {
  beforeEach(() => {
    useUndoStore.getState().clear();
    load();
  });

  it("sets how many, and never below 1", () => {
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(live().character.equipment[0]?.quantity).toBe(5);
    fireEvent.change(
      screen.getAllByRole("spinbutton", { name: "Quantity" })[0] as HTMLElement,
      {
        target: { value: "0" },
      }
    );
    expect(live().character.equipment[0]?.quantity).toBe(1);
  });

  it("armor goes on with one tap; a torch has no such toggle", () => {
    const { unmount } = render(
      <PlayItemPane
        item={itemNamed(/chain shirt/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Equip" }));
    expect(live().character.equipment[1]?.equipped).toBe(true);
    unmount();
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    expect(screen.queryByRole("button", { name: /^Equip/ })).toBeNull();
  });

  it("a weapon shows its attack: to hit, damage, range and properties (#1479)", () => {
    render(
      <PlayItemPane
        item={itemNamed(/rapier/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    const fact = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    // reach next to the bonus, so a versatile weapon's two damages share a row
    expect(screen.getAllByRole("term").map((dt) => dt.textContent)).toEqual([
      "To hit",
      "Range",
      "Damage",
      "Properties",
      "Weight",
      "Cost",
    ]);
    expect(fact("To hit")).toBe("+3 · untrained");
    expect(fact("Damage")).toBe("1d8+3 Piercing");
    expect(fact("Range")).toBe("5 ft");
    expect(fact("Properties")).toBe("Martial, Finesse");
    expect(fact("Weight")).toBe("2 lb");
    expect(fact("Cost")).toBe("25 gp");
    expect(screen.getByText(/^A slender thrusting sword/)).toBeTruthy();
  });

  it("a versatile weapon names both damages", () => {
    render(
      <PlayItemPane
        item={itemNamed(/quarterstaff/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    const fact = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    expect(fact("Damage (one-handed)")).toBe("1d6−1 Bludgeoning");
    expect(fact("Damage (two-handed)")).toBe("1d8−1 Bludgeoning");
    // the two-handed die is already a row of its own
    expect(fact("Properties")).toBe("Simple, Versatile");
    // each property opens its rule, as the classic sheet's chips do
    for (const term of ["Simple", "Versatile"]) {
      expect(
        screen.getByRole("button", { name: term }).getAttribute("aria-haspopup")
      ).toBe("dialog");
    }
  });

  it("armor that hampers Stealth says so; a charged item counts its charges", () => {
    const fact = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    const base = itemNamed(/torch/i);
    const { unmount } = render(
      <PlayItemPane
        item={{ ...base, stealthDisadvantage: true }}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(fact("Stealth")).toBe("Disadvantage");
    unmount();
    render(
      <PlayItemPane
        item={{ ...base, line: { kind: "charges", current: 3, max: 7 } }}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(fact("Charges")).toBe("3/7");
  });

  it("armor and a potion name their number: Armor Class, healing", () => {
    const doc = live();
    useCharacterStore.setState({
      character: {
        ...doc,
        character: {
          ...doc.character,
          equipment: [
            ...doc.character.equipment,
            { srdId: "potion-of-healing", instanceId: "potion", quantity: 2 },
          ],
        },
      },
    });
    const fact = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    const { unmount } = render(
      <PlayItemPane
        item={itemNamed(/chain shirt/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(fact("Armor Class")).toBe("13");
    unmount();
    render(
      <PlayItemPane
        item={itemNamed(/potion of healing/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(fact("Heal")).toBe("2d4+2");
  });

  it("a catalogue item shows its rules text, a read-only sheet too", () => {
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    // its rules terms are tappable, so the sentence spans several nodes
    expect(
      screen.getByText(
        (_, el) => el?.tagName === "P" && /^Burns for 1 hour/.test(el.textContent)
      )
    ).toBeTruthy();
  });

  it("a magic item says its type, rarity and that it takes attunement", () => {
    const doc = live();
    useCharacterStore.setState({
      character: {
        ...doc,
        character: {
          ...doc.character,
          equipment: [
            { srdId: "brooch-of-shielding", instanceId: "brooch", quantity: 1 },
          ],
        },
      },
    });
    render(
      <PlayItemPane
        item={itemNamed(/brooch/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    // D&D Beyond's subtitle under the name
    expect(screen.getByText("Wondrous · Uncommon · Requires attunement")).toBeTruthy();
    // wearing it and attuning to it are one row of choices
    expect(screen.getByRole("button", { name: "Equip" }).parentElement).toBe(
      screen.getByRole("button", { name: "Attune" }).parentElement
    );
  });

  it("removing is the quiet red action, last", () => {
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    const remove = screen.getByRole("button", { name: "Remove from inventory" });
    // DESIGN.md's button table: a quiet action reads red when it carries the trash icon
    expect(remove.dataset.kind).toBe("quiet");
    expect(remove.querySelector('use[href$="#u-delete"]')).toBeTruthy();
  });

  it("removes the item and closes; undo brings it back", () => {
    const onClose = vi.fn();
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly={false}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove from inventory" }));
    expect(onClose).toHaveBeenCalled();
    expect(live().character.equipment.map((r) => r.instanceId)).toEqual(["shirt"]);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.equipment.map((r) => r.instanceId)).toEqual([
      "torch",
      "shirt",
    ]);
  });

  it("a read-only sheet shows the details, with no controls", () => {
    render(
      <PlayItemPane
        item={itemNamed(/torch/i)}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "One more" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove from inventory" })).toBeNull();
  });

  it("a custom item shows its weight, its cost and its notes", () => {
    const doc = live();
    useCharacterStore.setState({
      character: {
        ...doc,
        character: {
          ...doc.character,
          equipment: [
            {
              custom: true,
              name: "Lucky stone",
              description: "Warm to the touch.",
              quantity: 2,
              mechanics: { weight: 0.5, price: "25 GP" },
              instanceId: "4b7e1c62-3f0a-4c7e-9d11-2a6f5b8e9c01",
            },
          ],
        },
      },
    });
    render(
      <PlayItemPane
        item={itemNamed(/lucky stone/i)}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    // two of them: the weight and the cost are each one's
    const fact = (label: string) =>
      screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    expect(fact("Weight")).toBe("0.5 lb each");
    expect(fact("Cost")).toBe("25 gp each");
    expect(screen.getByText("Warm to the touch.")).toBeTruthy();
  });
});

describe("the coin pane", () => {
  beforeEach(() => {
    useUndoStore.getState().clear();
    load();
  });

  it("totals the coins in gold and says what each is worth", () => {
    render(
      <PlayCoinPane
        coins={live().session.currency}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    // 1 pp + 10 gp + 3 sp = 20.3 gp
    expect(screen.getByText("Worth 20.3 gp in all")).toBeTruthy();
    expect(screen.getByText("10 sp = 1 gp")).toBeTruthy();
  });

  it("adds or takes several coins in one move", () => {
    render(
      <PlayCoinPane
        coins={live().session.currency}
        locale="en"
        readonly={false}
        onClose={() => undefined}
      />
    );
    const add = screen.getByRole("button", { name: "Add" });
    expect(add.getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(screen.getByRole("spinbutton", { name: "gp" }), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: "sp" }), {
      target: { value: "2" },
    });
    fireEvent.click(add);
    expect(live().session.currency).toMatchObject({ gp: 15, sp: 5 });
    fireEvent.change(screen.getByRole("spinbutton", { name: "gp" }), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Take" }));
    expect(live().session.currency.gp).toBe(8);
  });

  it("a read-only sheet shows the coins, with no adjust row", () => {
    render(
      <PlayCoinPane
        coins={live().session.currency}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
    expect(screen.queryByRole("spinbutton", { name: "gp" })).toBeNull();
  });
});
