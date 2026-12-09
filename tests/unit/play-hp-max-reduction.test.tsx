/**
 * The new sheet's «Damage and healing» reduces and restores the Hit Point maximum, as
 * the classic HP popover does (parity checklist #23; a life drain such as Harm): the
 * typed amount comes off the maximum until a Long Rest, and «Restore» gives it back.
 */
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayHp } from "@/domains/play/ui/PlayHp";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

function fighter(reduction = 0) {
  const doc = makeCharacterDoc(
    { classId: "fighter", level: 5, hp: { max: 44 } },
    { hp: { current: 40, temp: 0 }, ...(reduction ? { hpMaxReduction: reduction } : {}) }
  );
  useCharacterStore.setState({ character: doc, readonly: false });
  return doc;
}

const live = () => useCharacterStore.getState().character?.session;
const typeAmount = (n: string) =>
  fireEvent.change(screen.getByLabelText("How many hit points?"), {
    target: { value: n },
  });

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  await i18n.changeLanguage("en");
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear(null);
});

describe("PlayHp — the Hit Point maximum", () => {
  it("«Max HP −» takes the typed amount off the maximum, with an undo", () => {
    render(<PlayHp doc={fighter()} locale="en" onClose={() => {}} />);
    typeAmount("10");
    fireEvent.click(screen.getByRole("button", { name: "Max HP −" }));
    expect(live()?.hpMaxReduction).toBe(10);
    // the current HP never sits above the new maximum (44 − 10 = 34)
    expect(live()?.hp.current).toBe(34);
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    act(() => undo?.());
    expect(live()?.hpMaxReduction ?? 0).toBe(0);
    expect(live()?.hp.current).toBe(40);
  });

  it("with no amount typed it does nothing", () => {
    render(<PlayHp doc={fighter()} locale="en" onClose={() => {}} />);
    const reduce = screen.getByRole("button", { name: "Max HP −" });
    expect(reduce.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(reduce);
    expect(live()?.hpMaxReduction ?? 0).toBe(0);
  });

  it("a reduced maximum offers «Restore», which gives it all back", () => {
    render(<PlayHp doc={fighter(7)} locale="en" onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Restore max HP (−7)" }));
    expect(live()?.hpMaxReduction ?? 0).toBe(0);
  });

  it("no «Restore» while nothing is taken off", () => {
    render(<PlayHp doc={fighter()} locale="en" onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: /Restore max HP/ })).toBeNull();
  });
});
