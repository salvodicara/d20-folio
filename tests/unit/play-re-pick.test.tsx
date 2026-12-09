/**
 * Changing a "pick N" choice outside level-up on the Play screen's «Privilegi» (D&D
 * Beyond's «Manage» on a class feature): the row that lists the invocations (or the
 * Metamagic, maneuvers, mastered weapons) opens the level-up's pick grid with the
 * classic re-pick's options and total, and «Save» writes the classic's field on the
 * class entry, with a 5 s undo. A read-only viewer gets no button.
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
import { invocationsKnownAt } from "@/lib/invocation-pick";
import { metamagicKnownAt } from "@/lib/metamagic-pick";
import { rePickGroups } from "@/lib/views/re-pick-view";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

function warlock(invocationChoices: string[] | undefined): CharacterDoc {
  return makeCharacterDoc({
    classes: [{ classId: "warlock", level: 5, invocationChoices }],
    features: [{ srdId: "warlock-eldritch-invocations" }],
  });
}

function sorcerer(metamagicChoices: string[]): CharacterDoc {
  return makeCharacterDoc({
    classes: [{ classId: "sorcerer", level: 3, metamagicChoices }],
    features: [{ srdId: "sorcerer-metamagic" }],
  });
}

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayFeatures doc={doc} locale="en" /> : null;
}

function put(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const entry = () =>
  (useCharacterStore.getState().character as CharacterDoc).character.classes[0];

function openRePick(row: RegExp, title: string, verb = "Change") {
  fireEvent.click(screen.getByRole("button", { name: row }));
  fireEvent.click(screen.getByRole("button", { name: `${verb} ${title}` }));
  return screen.getByRole("dialog", { name: title });
}

const option = (dialog: HTMLElement, name: string | RegExp) =>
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

describe("re-picking a «pick N» choice on «Privilegi»", () => {
  it("offers the classic re-pick's invocations and total, and saves the swap on the class entry", () => {
    const doc = warlock(["agonizing-blast"]);
    put(doc);
    render(<Live />);
    const dialog = openRePick(/^Eldritch Invocations/, "Eldritch Invocations");
    const group = rePickGroups(doc, "en").find((g) => g.key === "invocations");
    // the classic's options: the known one first, then the still-eligible ones
    expect(group?.options[0]?.id).toBe("agonizing-blast");
    expect(
      within(dialog).getByText(`Picked: 1 of ${String(invocationsKnownAt(5))}`)
    ).toBeTruthy();
    expect(option(dialog, "Agonizing Blast").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(option(dialog, "Agonizing Blast"));
    fireEvent.click(option(dialog, /^Devil.s Sight/));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(entry()?.invocationChoices).toEqual(["devils-sight"]);

    expect(useUndoStore.getState().undo()).toBe(true);
    expect(entry()?.invocationChoices).toEqual(["agonizing-blast"]);
  });

  it("keeps no more than the level's total: a pick past it drops the oldest", () => {
    const max = metamagicKnownAt(3);
    const doc = sorcerer([]);
    put(doc);
    render(<Live />);
    // nothing picked yet: the button asks to choose
    const dialog = openRePick(/^Metamagic/, "Metamagic", "Choose");
    const ids = rePickGroups(doc, "en")
      .find((g) => g.key === "metamagic")
      ?.options.slice(0, max + 1);
    for (const o of ids ?? []) fireEvent.click(option(dialog, o.label));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(entry()?.metamagicChoices).toEqual(ids?.slice(1).map((o) => o.id));
  });

  it("writes nothing on «Cancel»", () => {
    put(warlock(["agonizing-blast"]));
    render(<Live />);
    const dialog = openRePick(/^Eldritch Invocations/, "Eldritch Invocations");
    fireEvent.click(option(dialog, /^Devil.s Sight/));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(entry()?.invocationChoices).toEqual(["agonizing-blast"]);
  });

  it("gives a read-only viewer the picks but no button", () => {
    put(warlock(["agonizing-blast"]), true);
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: /^Eldritch Invocations/ }));
    expect(screen.queryByRole("button", { name: /^Change/ })).toBeNull();
  });
});
