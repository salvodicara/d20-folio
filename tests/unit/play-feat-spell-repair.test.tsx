/**
 * A feat whose spell choice never reached the sheet (an older or imported character)
 * on the Play screen's «Privilegi»: its row asks «Complete choices» in plain sight,
 * the prompt offers the classic repair's slots (the feat's own cantrip and spell
 * picks), «Save» waits for every slot, and saving writes the classic's spells with
 * the feat as their source, after which the ask is gone. A read-only viewer gets no
 * ask.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayFeatures } from "@/domains/play/ui/PlayFeatures";
import {
  featSpellRepairSlots,
  incompleteFreeCastChoiceFeatIds,
} from "@/lib/feature-choice-repair";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const FEAT = "magic-initiate-wizard";

/** A Fighter holding the feat with none of its spells on the sheet. */
const broken = (): CharacterDoc =>
  makeCharacterDoc({
    classId: "fighter",
    level: 3,
    features: [{ srdId: FEAT }],
    spells: [],
  });

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayFeatures doc={doc} locale="en" /> : null;
}

function put(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const live = () => useCharacterStore.getState().character as CharacterDoc;

const option = (dialog: HTMLElement, name: string) =>
  within(dialog).getAllByRole("button", { name })[0] as HTMLElement;

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
});

afterEach(() => {
  cleanup();
  useCharacterStore.setState({ character: null, readonly: false });
});

describe("a feat's missing spell choice on «Privilegi»", () => {
  it("asks for the classic repair's picks and writes them with the feat as source", () => {
    const doc = broken();
    expect(incompleteFreeCastChoiceFeatIds(doc.character)).toEqual([FEAT]);
    put(doc);
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Complete choices" }));
    const dialog = screen.getByRole("dialog", {
      name: "Complete Magic Initiate (Wizard)",
    });
    const save = within(dialog).getByRole("button", { name: "Save" });
    // one heading per slot of the classic repair: two cantrips, one spell
    expect(featSpellRepairSlots(FEAT).map((s) => [s.kind, s.count])).toEqual([
      ["cantrip", 2],
      ["spell", 1],
    ]);
    expect(within(dialog).getByText("Pick 2 Wizard Cantrips")).toBeTruthy();
    expect(within(dialog).getByText("Pick 1 Wizard Spell")).toBeTruthy();

    fireEvent.click(option(dialog, "Ray of Frost"));
    fireEvent.click(option(dialog, "Mind Sliver"));
    expect(save.getAttribute("aria-disabled") === "true").toBe(true);
    fireEvent.click(option(dialog, "Shield"));
    expect(save.getAttribute("aria-disabled") === "true").toBe(false);
    fireEvent.click(save);

    const spells = live().character.spells.filter((s) => !("custom" in s));
    expect(spells.map((s) => ("srdId" in s ? s.srdId : "")).sort()).toEqual([
      "mind-sliver",
      "ray-of-frost",
      "shield",
    ]);
    expect(incompleteFreeCastChoiceFeatIds(live().character)).toEqual([]);
    expect(screen.queryByRole("button", { name: "Complete choices" })).toBeNull();

    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.spells).toEqual([]);
    // one spell grid per slot is a heavy render under a loaded machine
  }, 15_000);

  it("shows no ask for a feat whose choice is made", () => {
    put(
      makeCharacterDoc({ classId: "fighter", level: 3, features: [{ srdId: "alert" }] })
    );
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Complete choices" })).toBeNull();
  });

  it("gives a read-only viewer no ask", () => {
    put(broken(), true);
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Complete choices" })).toBeNull();
  });
});
