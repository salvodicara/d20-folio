/**
 * The new sheet's experience points (parity checklist gap 11): an XP table sees its
 * total against the next level under the identity line, as D&D Beyond's XP bar, and
 * sets it in a small window; «Level by milestone» removes the total, as clearing the
 * classic header's field does. A milestone table has no line.
 */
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
import { PlayXpDialog, PlayXpLine } from "@/domains/play/ui/PlayXp";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

function bard(xp: number | undefined, level = 3, readonly = false) {
  const doc = makeCharacterDoc({
    classId: "bard",
    level,
    ...(xp === undefined ? {} : { experience: xp }),
  });
  useCharacterStore.setState({ character: doc, readonly });
  return doc;
}

const stored = () => useCharacterStore.getState().character?.character;
const hasXp = () => Object.hasOwn(stored() ?? {}, "experience");
const undoLast = () => useToastStore.getState().toasts.at(-1)?.onUndo?.();
const typeTotal = (n: string) =>
  fireEvent.change(screen.getByLabelText("Total XP"), { target: { value: n } });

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

describe("PlayXpLine", () => {
  it("reads the total against the next level, with its bar, and opens the window", () => {
    const onOpen = vi.fn();
    render(<PlayXpLine doc={bard(2450)} locale="en" readonly={false} onOpen={onOpen} />);
    const line = screen.getByRole("button", { name: /Experience points/ });
    expect(line.textContent).toContain("2,450 / 2,700 XP");
    // level 3 starts at 900: (2450 − 900) / (2700 − 900) = 86 %
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("86");
    fireEvent.click(line);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("a milestone table has no line", () => {
    const { container } = render(
      <PlayXpLine doc={bard(undefined)} locale="en" readonly={false} onOpen={() => {}} />
    );
    expect(container.textContent).toBe("");
  });

  it("a read-only sheet shows the total with no button", () => {
    render(
      <PlayXpLine doc={bard(2450, 3, true)} locale="en" readonly onOpen={() => {}} />
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/2,450 \/ 2,700 XP/)).toBeTruthy();
  });

  it("at level 20 the total stands alone, with no bar", () => {
    render(
      <PlayXpLine doc={bard(400000, 20)} locale="en" readonly={false} onOpen={() => {}} />
    );
    expect(screen.getByRole("button").textContent).toContain("400,000 XP");
    expect(screen.getByRole("button").textContent).not.toContain("/");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});

describe("PlayXpDialog", () => {
  it("saves a new total, with an undo back to the old one", () => {
    render(<PlayXpDialog doc={bard(2450)} locale="en" onClose={() => {}} />);
    typeTotal("2800");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(stored()?.experience).toBe(2800);
    undoLast();
    expect(stored()?.experience).toBe(2450);
  });

  it("a milestone sheet starts tracking XP, and the undo leaves no total behind", () => {
    render(<PlayXpDialog doc={bard(undefined)} locale="en" onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Level by milestone" })).toBeNull();
    typeTotal("300");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(stored()?.experience).toBe(300);
    undoLast();
    expect(hasXp()).toBe(false);
  });

  it("«Level by milestone» removes the total, and the undo brings it back", () => {
    render(<PlayXpDialog doc={bard(2450)} locale="en" onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Level by milestone" }));
    expect(hasXp()).toBe(false);
    undoLast();
    expect(stored()?.experience).toBe(2450);
  });

  it("refuses a total that is not a whole number from 0 up", () => {
    render(<PlayXpDialog doc={bard(2450)} locale="en" onClose={() => {}} />);
    typeTotal("-5");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(stored()?.experience).toBe(2450);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
