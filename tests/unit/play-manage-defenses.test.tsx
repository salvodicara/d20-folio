/**
 * «Manage defenses» on the Play screen (parity checklist gap 8, part three). Pattern
 * source: D&D Beyond's «Defenses» customize. Each kind (resistances, immunities,
 * vulnerabilities, condition immunities) lists what the character has; a search adds
 * a permanent one. What a grant gives is locked and names its source («from …»). It
 * writes the same build override maps the classic sheet writes, and never a
 * force-remove pin. Each change is undoable, and a read-only sheet has no button.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { asRaceId } from "@/data/srd-names";
import { PlayDefenses } from "@/domains/play/ui/PlayDefenses";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayDefenses doc={doc} locale="en" /> : null;
}

const open = () => {
  render(<Live />);
  fireEvent.click(screen.getByRole("button", { name: "Manage defenses" }));
  return screen.getByRole("dialog", { name: "Manage defenses" });
};
const section = (name: string) =>
  within(screen.getByRole("dialog")).getByRole("region", { name });
const search = (region: HTMLElement, value: string) =>
  fireEvent.change(within(region).getByRole("searchbox", { name: "Add" }), {
    target: { value },
  });

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
  // a Dwarf: Dwarven Resilience gives Poison resistance
  const doc = makeCharacterDoc({ classId: "fighter", level: 3, race: asRaceId("dwarf") });
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

describe("a permanent defense", () => {
  it("a search adds a resistance; it is stored as the classic override, and undo takes it back", () => {
    open();
    search(section("Resistances"), "fir");
    fireEvent.click(
      within(section("Resistances")).getByRole("button", { name: "Add: Fire" })
    );
    expect(live().character.damageResistanceOverrides).toEqual({ fire: true });
    expect(
      within(section("Resistances")).getByRole("button", { name: "Remove: Fire" })
    ).toBeTruthy();
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.damageResistanceOverrides).toBeUndefined();
  });

  it("removes one added by hand, leaving the map empty", () => {
    useCharacterStore.setState({
      character: {
        ...live(),
        character: {
          ...live().character,
          conditionImmunityOverrides: { frightened: true },
        },
      },
    });
    open();
    fireEvent.click(
      within(section("Condition Immunities")).getByRole("button", {
        name: "Remove: Frightened",
      })
    );
    expect(live().character.conditionImmunityOverrides).toBeUndefined();
  });

  it("adds an immunity and a vulnerability in their own lists", () => {
    open();
    search(section("Immunities"), "cold");
    fireEvent.click(
      within(section("Immunities")).getByRole("button", { name: "Add: Cold" })
    );
    search(section("Vulnerabilities"), "thun");
    fireEvent.click(
      within(section("Vulnerabilities")).getByRole("button", { name: "Add: Thunder" })
    );
    expect(live().character.damageImmunityOverrides).toEqual({ cold: true });
    expect(live().character.damageVulnerabilityOverrides).toEqual({ thunder: true });
  });
});

describe("a granted defense", () => {
  it("is locked and names its source: a fact, not a control", () => {
    open();
    const res = section("Resistances");
    expect(within(res).getByText("Poison · from Dwarven Resilience")).toBeTruthy();
    expect(within(res).queryByRole("button", { name: /Poison/ })).toBeNull();
    // a held one is not offered again
    search(res, "poi");
    expect(
      within(section("Resistances")).queryByRole("button", { name: /Poison/ })
    ).toBeNull();
  });

  it("one the classic sheet switched off can come back, and no off pin is ever written", () => {
    useCharacterStore.setState({
      character: {
        ...live(),
        character: { ...live().character, damageResistanceOverrides: { poison: false } },
      },
    });
    open();
    const res = section("Resistances");
    expect(within(res).queryByText(/Poison · from/)).toBeNull();
    search(res, "poi");
    fireEvent.click(
      within(section("Resistances")).getByRole("button", { name: "Add: Poison" })
    );
    expect(live().character.damageResistanceOverrides).toBeUndefined();
    expect(
      within(section("Resistances")).getByText("Poison · from Dwarven Resilience")
    ).toBeTruthy();
  });
});

describe("the two ways to add", () => {
  it("the window says it changes the character; the panel's Add stays temporary", () => {
    const dialog = open();
    expect(
      within(dialog).getByText(
        "These stay with the character. For a potion or a spell, use Add under Defenses."
      )
    ).toBeTruthy();
  });
});

describe("a read-only sheet", () => {
  it("has no «Manage defenses»", () => {
    useCharacterStore.setState({ readonly: true });
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Manage defenses" })).toBeNull();
  });
});
