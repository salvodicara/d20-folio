/**
 * «Manage proficiencies» on the Play screen (parity checklist gap 8, part two).
 * Pattern source: D&D Beyond's «Proficiencies & Training» customize. Armour kinds
 * are choices; weapons, tools and languages list what the character has and a search
 * adds one; a tool or language the catalogue lacks is added by name. What a grant
 * gives is locked. Each change is undoable, and a read-only sheet has no button.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { PlayProficiencies } from "@/domains/play/ui/PlayFeatures";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayProficiencies doc={doc} locale="en" /> : null;
}

const open = () => {
  render(<Live />);
  fireEvent.click(screen.getByRole("button", { name: "Manage proficiencies" }));
  return screen.getByRole("dialog", { name: "Manage proficiencies" });
};
const section = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole("region", { name });

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
  const doc = makeCharacterDoc({ classId: "rogue", level: 3 });
  doc.character.features = [{ srdId: "rogue-thieves-cant" }];
  doc.character.languageIds = ["common"];
  doc.character.customLanguages = [];
  doc.character.toolProficiencyIds = [];
  doc.character.customToolProficiencies = [];
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

describe("armour and weapons (the class's lists, with overrides on top)", () => {
  it("adds an armour kind and takes it back; the stored map stays minimal", () => {
    const dialog = open();
    const armor = section(dialog, "Armor");
    const medium = within(armor).getByRole("button", { name: /^Medium armor$/ });
    expect(medium).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(medium);
    expect(live().character.armorProficiencyOverrides).toEqual({ "medium-armor": true });
    fireEvent.click(
      within(section(dialog, "Armor")).getByRole("button", { name: /^Medium armor$/ })
    );
    expect(live().character.armorProficiencyOverrides).toBeUndefined();
  });

  it("takes away a weapon the class gives, and undo puts it back", () => {
    const dialog = open();
    const weapons = section(dialog, "Weapons");
    // the class's own wording outside the main kinds is listed too
    expect(
      within(weapons).getByRole("button", {
        name: "Remove: Martial weapons (Finesse or Light)",
      })
    ).toBeTruthy();
    fireEvent.click(
      within(weapons).getByRole("button", { name: "Remove: Simple weapons" })
    );
    expect(live().character.weaponProficiencyOverrides).toEqual({
      "simple-weapons": false,
    });
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.weaponProficiencyOverrides).toBeUndefined();
  });
});

describe("languages and tools", () => {
  it("a search adds a language, and it can be removed", () => {
    const dialog = open();
    const langs = section(dialog, "Languages");
    fireEvent.change(within(langs).getByRole("searchbox", { name: "Add" }), {
      target: { value: "elv" },
    });
    // a real match: no homebrew «elv» offered beside it
    expect(within(langs).queryByRole("button", { name: "Add “elv”" })).toBeNull();
    fireEvent.click(within(langs).getByRole("button", { name: "Add: Elvish" }));
    expect(live().character.languageIds).toEqual(["common", "elvish"]);
    fireEvent.click(
      within(section(dialog, "Languages")).getByRole("button", { name: "Remove: Elvish" })
    );
    expect(live().character.languageIds).toEqual(["common"]);
  });

  it("a tool the catalogue lacks is added by its name", () => {
    const dialog = open();
    const tools = section(dialog, "Tools");
    fireEvent.change(within(tools).getByRole("searchbox", { name: "Add" }), {
      target: { value: "Glassblower's kit" },
    });
    fireEvent.click(
      within(tools).getByRole("button", { name: "Add “Glassblower's kit”" })
    );
    expect(live().character.customToolProficiencies).toEqual(["Glassblower's kit"]);
  });

  it("a language a feature gives is locked: shown as a fact, not a control", () => {
    const dialog = open();
    const langs = section(dialog, "Languages");
    expect(within(langs).getByText("Thieves' Cant")).toBeTruthy();
    expect(within(langs).queryByRole("button", { name: /Thieves' Cant/ })).toBeNull();
    expect(within(langs).getByRole("button", { name: "Remove: Common" })).toBeTruthy();
    expect(
      within(dialog).getByText(
        "Locked ones come from your class, species, background or a feat."
      )
    ).toBeTruthy();
  });
});

describe("one order for the panel and the window", () => {
  it("armour reads Light · Medium · Heavy · Shields in both, weapons Simple · Martial", () => {
    const doc = live();
    doc.character.classes = [{ classId: "fighter", level: 3 }];
    useCharacterStore.setState({ character: { ...doc } });
    render(<Live />);
    const panel = screen
      .getByText("Proficiencies and training")
      .closest("section") as HTMLElement;
    expect(panel).toHaveTextContent("Light armor, Medium armor, Heavy armor, Shields");
    expect(panel).toHaveTextContent("Simple weapons, Martial weapons");
    fireEvent.click(screen.getByRole("button", { name: "Manage proficiencies" }));
    const armor = section(screen.getByRole("dialog"), "Armor");
    expect(
      within(armor)
        .getAllByRole("button")
        .map((b) => b.textContent)
    ).toEqual(["Light armor", "Medium armor", "Heavy armor", "Shields"]);
  });
});

describe("a read-only sheet", () => {
  it("has no «Manage proficiencies»", () => {
    useCharacterStore.setState({ readonly: true });
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Manage proficiencies" })).toBeNull();
  });
});
