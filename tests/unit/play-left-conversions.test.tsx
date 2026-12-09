/**
 * The new Play's left column offers Font of Magic's trades, as the classic rail does
 * (`ResourceConversions`): a button under the pools opens the trades legal right now;
 * one tap commits the trade, and the undo toast takes it back.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayLeft doc={doc} locale="en" /> : null;
}

const session = () => useCharacterStore.getState().character?.session;

function sorcerer(pointsUsed: number) {
  return makeCharacterDoc(
    {
      classId: "sorcerer",
      level: 5,
      abilityScores: { STR: 8, DEX: 14, CON: 12, INT: 10, WIS: 10, CHA: 16 },
      features: [{ srdId: "sorcerer-font-of-magic" }],
      spellSlots: [
        { level: 1, total: 4 },
        { level: 2, total: 3 },
        { level: 3, total: 2 },
      ],
    },
    {
      spellSlots: { "2": { used: 1 } },
      trackers: { "sorcerer-font-of-magic": { used: pointsUsed } },
    }
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear(null);
});

describe("PlayLeft: Font of Magic's trades", () => {
  it("creates a spell slot from Sorcery Points; the undo gives both back", () => {
    useCharacterStore.setState({ character: sorcerer(0), readonly: false });
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Create spell slot" }));
    const dialog = screen.getByRole("dialog", { name: "Create spell slot" });
    fireEvent.click(within(dialog).getByRole("button", { name: /^Level 2 slot · 3/ }));
    expect(session()?.trackers["sorcerer-font-of-magic"]?.used).toBe(3);
    expect(session()?.spellSlots["2"]?.used ?? 0).toBe(0);
    expect(screen.queryByRole("dialog")).toBeNull();
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    act(() => undo?.());
    expect(session()?.trackers["sorcerer-font-of-magic"]?.used ?? 0).toBe(0);
    expect(session()?.spellSlots["2"]?.used).toBe(1);
  });

  it("turns a spell slot into Sorcery Points", () => {
    useCharacterStore.setState({ character: sorcerer(4), readonly: false });
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Convert a slot into points" }));
    const dialog = screen.getByRole("dialog", { name: "Convert a slot into points" });
    fireEvent.click(within(dialog).getByRole("button", { name: /^Level 1 slot → \+1/ }));
    expect(session()?.spellSlots["1"]?.used).toBe(1);
    expect(session()?.trackers["sorcerer-font-of-magic"]?.used).toBe(3);
  });

  it("offers no trade the character cannot pay for", () => {
    useCharacterStore.setState({ character: sorcerer(5), readonly: false });
    render(<Live />);
    const create = screen.getByRole("button", { name: "Create spell slot" });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(create);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows no trade on a read-only sheet", () => {
    useCharacterStore.setState({ character: sorcerer(0), readonly: true });
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Create spell slot" })).toBeNull();
  });
});
