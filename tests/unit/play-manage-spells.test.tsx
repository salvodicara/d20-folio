/**
 * «Gestisci incantesimi» for every character (parity checklist gap 4). Pattern source:
 * D&D Beyond's «Manage Spells» window (your spells, each removable, beside the add
 * list) and the classic sheet's Spells tab, shown to every owner with an empty state.
 * A Fighter adds a spell a feat or an item gave them and casts it; anyone removes a
 * spell, with undo putting it back where it was; a spell a subclass always prepares
 * stays.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayCentre } from "@/domains/play/ui/PlayCentre";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

/** The Play centre as the screen mounts it: it follows the stored character. */
function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayCentre doc={doc} locale="en" /> : null;
}

function mount() {
  render(
    <MemoryRouter>
      <TurnEconomyProvider renderPrompts={false}>
        <Live />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
}

function put(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const openManage = () => {
  fireEvent.click(screen.getByRole("tab", { name: "Spells" }));
  fireEvent.click(screen.getByRole("button", { name: "Manage spells" }));
  return screen.getByRole("dialog", { name: "Manage spells" });
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
  // jsdom has no modal <dialog>: open it in place.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useCombatStore.getState().endCombat();
  useUndoStore.getState().clear();
});

describe("a character with no spellcasting class (a Fighter)", () => {
  beforeEach(() => {
    const doc = makeCharacterDoc({ classId: "fighter", level: 3 });
    doc.id = "fighter";
    doc.character.spells = [];
    doc.character.spellSlots = [];
    put(doc);
  });

  it("has a Spells tab with an empty state and «Manage spells»", () => {
    mount();
    fireEvent.click(screen.getByRole("tab", { name: "Spells" }));
    expect(screen.getByText(/No spells yet/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Manage spells" })).toBeTruthy();
  });

  it("the window has «Your spells» and «Add», no prepared list, and opens on «Add»", () => {
    mount();
    const dialog = openManage();
    const tabs = within(dialog)
      .getAllByRole("tab")
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(["Your spells", "Add"]);
    // nothing to list yet: the window opens where the first spell comes from
    expect(within(dialog).getByRole("tab", { name: "Add" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("adds a level 1 spell with no slots; it is never held back as unprepared", () => {
    mount();
    const dialog = openManage();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Add" }));
    fireEvent.change(within(dialog).getByRole("searchbox", { name: "Search spells" }), {
      target: { value: "shield" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add: Shield" }));
    expect(live().character.spells).toEqual([{ srdId: "shield" }]);
    // the first spell fills the tab behind: the window stays on «Add»
    expect(within(dialog).getByRole("tab", { name: "Add" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    // nothing to prepare: its row carries no «not prepared»; with no slot to spend,
    // its button waits for one (a feat's free cast or a slot)
    expect(screen.queryByText("not prepared")).toBeNull();
    expect(screen.getByRole("button", { name: "React: Shield" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    // and its row says why, as every other blocked action does
    const row = screen.getByRole("button", { name: "React: Shield" }).closest(".f-act");
    expect(row).toHaveTextContent("No slot: needs a spell slot or a free cast");
  });

  it("adds a custom spell, lists it in «Your spells», removes it and undo keeps its id", () => {
    mount();
    const dialog = openManage();
    fireEvent.click(within(dialog).getByRole("button", { name: "Custom spell" }));
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), {
      target: { value: "Ember Ward" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Description" }), {
      target: { value: "A ward of embers." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add the spell" }));
    const added = live().character.spells[0];
    expect(added).toEqual(expect.objectContaining({ custom: true, name: "Ember Ward" }));
    fireEvent.click(within(dialog).getByRole("tab", { name: "Your spells" }));
    const row = within(dialog)
      .getByText("Ember Ward")
      .closest(".f-add-row") as HTMLElement;
    expect(within(row).getByText("Level 1")).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: "Remove: Ember Ward" }));
    expect(live().character.spells).toEqual([]);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.spells).toEqual([added]);
  });

  it("a read-only sheet with no spells shows no Spells tab", () => {
    put(live(), true);
    mount();
    expect(screen.queryByRole("tab", { name: "Spells" })).toBeNull();
  });
});

describe("removing a spell from «Your spells»", () => {
  const always = { srdId: "shield", prepared: true, alwaysPrepared: true } as const;
  const missile = { srdId: "magic-missile", prepared: true, notes: "my favourite" };
  // a spell a feature's spell choice picked (a School Savant addition)
  const picked = { srdId: "sleep", prepared: false, grantedBy: "school-savant" };
  beforeEach(() => {
    const doc = makeCharacterDoc({ classId: "wizard", level: 3 });
    doc.id = "wiz";
    doc.character.spellcasting = {
      ability: "INT",
      preparedCaster: true,
      preparedMax: 6,
      saveDCOverride: null,
      attackBonusOverride: null,
    };
    doc.character.spells = [{ srdId: "fire-bolt" }, missile, always, picked];
    doc.character.spellSlots = [
      { level: 1, total: 4 },
      { level: 2, total: 2 },
    ];
    put(doc);
  });

  const yours = () => {
    const dialog = openManage();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Your spells" }));
    return dialog;
  };

  it("a prepared caster keeps «Prepared spells» first", () => {
    mount();
    const dialog = openManage();
    const tabs = within(dialog)
      .getAllByRole("tab")
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(["Prepared", "Your spells", "Add"]);
  });

  it("lists every spell, cantrips included, and removes one; undo puts it back", () => {
    mount();
    const dialog = yours();
    expect(within(dialog).getByText("Fire Bolt")).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove: Magic Missile" })
    );
    expect(live().character.spells.map((s) => ("srdId" in s ? s.srdId : ""))).toEqual([
      "fire-bolt",
      "shield",
      "sleep",
    ]);
    expect(within(dialog).queryByText("Magic Missile")).toBeNull();
    expect(useUndoStore.getState().undo()).toBe(true);
    // the same spell, its notes and flags, at the same place
    expect(live().character.spells[1]).toEqual(missile);
    expect(live().character.spells).toHaveLength(4);
  });

  it("a spell the subclass always prepares cannot be removed and says why", () => {
    mount();
    const dialog = yours();
    expect(within(dialog).queryByRole("button", { name: "Remove: Shield" })).toBeNull();
    const row = within(dialog).getByText("Shield").closest(".f-add-row") as HTMLElement;
    expect(within(row).getByText("always prepared")).toBeTruthy();
  });

  it("a spell a feature's choice picked stays: the new screen cannot re-pick it yet", () => {
    mount();
    const dialog = yours();
    expect(within(dialog).queryByRole("button", { name: "Remove: Sleep" })).toBeNull();
    const row = within(dialog).getByText("Sleep").closest(".f-add-row") as HTMLElement;
    expect(within(row).getByText("from a feature")).toBeTruthy();
  });

  it("an add's undo takes back that spell only, with a later remove still in place", () => {
    mount();
    const dialog = yours();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Add" }));
    fireEvent.change(within(dialog).getByRole("searchbox", { name: "Search spells" }), {
      target: { value: "misty step" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add: Misty Step" }));
    const addId = useUndoStore.getState().past.at(-1)?.id;
    fireEvent.click(within(dialog).getByRole("tab", { name: "Your spells" }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove: Magic Missile" })
    );
    // the add's own toast «Annulla», pressed after the remove
    expect(useUndoStore.getState().undo(addId)).toBe(true);
    expect(live().character.spells.map((s) => ("srdId" in s ? s.srdId : ""))).toEqual([
      "fire-bolt",
      "shield",
      "sleep",
    ]);
  });
});
