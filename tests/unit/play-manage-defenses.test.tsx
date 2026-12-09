/**
 * «Manage defenses» on the Play screen (parity checklist gap 8, part three). Pattern
 * source: D&D Beyond's «Defenses» customize. Each kind (resistances, immunities,
 * vulnerabilities, condition immunities) lists what the character has; «+ Add» opens
 * the missing types as «+» chips. What a grant gives is locked and names its source
 * («from …»). It writes the same build override maps the classic sheet writes, and
 * never a force-remove pin. Each change is undoable, and a read-only sheet has no
 * button.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { asRaceId } from "@/data/srd-names";
import { defenseEditView } from "@/domains/play/play-defense-edit";
import { defenseKindViews } from "@/domains/play/forms-defenses-view";
import { PlayDefenses } from "@/domains/play/ui/PlayDefenses";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc, SessionDefenseKind } from "@/types/character";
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
/** «+ Add» on one kind, then the type's «+» chip. */
const add = (kind: string, region: string, type: string) => {
  fireEvent.click(within(section(region)).getByRole("button", { name: `Add ${kind}` }));
  fireEvent.click(within(section(region)).getByRole("button", { name: `Add: ${type}` }));
};
const setCharacter = (patch: Partial<CharacterDoc["character"]>) =>
  useCharacterStore.setState({
    character: { ...live(), character: { ...live().character, ...patch } },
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
  it("«+ Add» lists the missing types; one tap stores the classic override, and undo takes it back", () => {
    open();
    // closed until asked: the window stays short
    expect(
      within(section("Resistances")).queryByRole("button", { name: "Add: Fire" })
    ).toBeNull();
    add("resistance", "Resistances", "Fire");
    expect(live().character.damageResistanceOverrides).toEqual({ fire: true });
    expect(
      within(section("Resistances")).getByRole("button", { name: "Remove: Fire" })
    ).toBeTruthy();
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.damageResistanceOverrides).toBeUndefined();
  });

  it("after a tap, focus stays on the list's open toggle, not lost with the chip", async () => {
    open();
    add("resistance", "Resistances", "Fire");
    const toggle = within(section("Resistances")).getByRole("button", {
      name: "Close: resistance",
    });
    await waitFor(() => expect(document.activeElement).toBe(toggle));
    fireEvent.click(
      within(section("Resistances")).getByRole("button", { name: "Remove: Fire" })
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(section("Resistances")).getByRole("button", { name: "Close: resistance" })
      )
    );
  });

  it("every defense the panel shows as the build's is in the window", () => {
    setCharacter({
      damageResistanceOverrides: { fire: true, poison: false },
      damageImmunityOverrides: { cold: true },
      conditionImmunityOverrides: { charmed: true },
    });
    const doc = live();
    const panel = defenseKindViews(doc);
    const window = defenseEditView(doc, "en", i18n.getFixedT("en"));
    for (const kind of Object.keys(panel) as SessionDefenseKind[])
      expect(
        window[kind]
          .filter((i) => i.on)
          .map((i) => i.id)
          .sort()
      ).toEqual([...panel[kind].permanent].sort());
  });

  it("the toast names the kind and what happened", () => {
    open();
    add("vulnerability", "Vulnerabilities", "Thunder");
    expect(JSON.stringify(useToastStore.getState().toasts)).toContain(
      "Added vulnerability: Thunder"
    );
  });

  it("removes one added by hand, leaving the map empty", () => {
    setCharacter({ conditionImmunityOverrides: { frightened: true } });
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
    add("immunity", "Immunities", "Cold");
    add("vulnerability", "Vulnerabilities", "Thunder");
    expect(live().character.damageImmunityOverrides).toEqual({ cold: true });
    expect(live().character.damageVulnerabilityOverrides).toEqual({ thunder: true });
  });

  it("a type another list holds says so", () => {
    setCharacter({ damageVulnerabilityOverrides: { cold: true } });
    open();
    fireEvent.click(
      within(section("Resistances")).getByRole("button", { name: "Add resistance" })
    );
    // visible on the chip: a phone has no hover
    expect(
      within(section("Resistances")).getByRole("button", {
        name: "Add: Cold · already vulnerability",
      })
    ).toHaveTextContent("Cold · already vulnerability");
  });

  it("the open toggle reads Close and says it is expanded", () => {
    open();
    const toggle = within(section("Immunities")).getByRole("button", {
      name: "Add immunity",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(
      within(section("Immunities")).getByRole("button", { name: "Close: immunity" })
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      within(section("Immunities")).getByText("Tap a type to add it to this list.")
    ).toBeTruthy();
  });
});

describe("a granted defense", () => {
  it("is locked, names its source and comes first: a fact, not a control", () => {
    setCharacter({ damageResistanceOverrides: { acid: true } });
    const dialog = open();
    const res = section("Resistances");
    expect(within(res).getByText("Poison · from Dwarven Resilience")).toBeTruthy();
    expect(within(res).queryByRole("button", { name: /Poison/ })).toBeNull();
    // the locked chip leads, the one added by hand follows
    const text = res.textContent;
    expect(text.indexOf("Poison")).toBeLessThan(text.indexOf("Acid"));
    // a held one is not offered again
    fireEvent.click(within(res).getByRole("button", { name: "Add resistance" }));
    expect(
      within(section("Resistances")).queryByRole("button", { name: "Add: Poison" })
    ).toBeNull();
    expect(within(dialog).getByText(/come from a rule/)).toBeTruthy();
  });

  it("one the classic sheet switched off can come back, and no off pin is ever written", () => {
    setCharacter({ damageResistanceOverrides: { poison: false } });
    open();
    expect(within(section("Resistances")).queryByText(/Poison · from/)).toBeNull();
    add("resistance", "Resistances", "Poison");
    expect(live().character.damageResistanceOverrides).toBeUndefined();
    expect(
      within(section("Resistances")).getByText("Poison · from Dwarven Resilience")
    ).toBeTruthy();
  });

  it("with nothing locked, no hint", () => {
    setCharacter({ race: asRaceId("human") });
    const dialog = open();
    expect(within(dialog).queryByText(/come from a rule/)).toBeNull();
  });
});

describe("the two ways to add", () => {
  it("the panel's chip says temporary; «Manage defenses» sits beside it at the foot", () => {
    render(<Live />);
    expect(screen.getByRole("button", { name: "Temporary defense" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Manage defenses" })).toBeTruthy();
  });

  it("the panel lists a kind in the window's order: granted, then added by hand", () => {
    setCharacter({ damageResistanceOverrides: { acid: true } });
    render(<Live />);
    const group = screen.getByRole("group", { name: "Resistances" });
    const text = group.textContent;
    expect(text.indexOf("Poison")).toBeLessThan(text.indexOf("Acid"));
  });
});

describe("a read-only sheet", () => {
  it("has no «Manage defenses»", () => {
    useCharacterStore.setState({ readonly: true });
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Manage defenses" })).toBeNull();
  });
});
