/**
 * Fixing a mistake by hand on the new Play screen (parity checklist gap 7), beyond the
 * 5-second toast. Pattern source: D&D Beyond's limited-use boxes (a spent use can be
 * given back) and every editor's ⌘Z / ⌘⇧Z with Undo and Redo in its menu.
 * - A spent slot or class use is given back by hand, as one undoable write.
 * - ⌘Z / ⌘⇧Z undo and redo, never while typing nor with a dialog open.
 * - The sheet's menu offers Undo and Redo when there is something to undo or redo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { playLeftView } from "@/domains/play/play-left-view";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import i18n from "@/i18n";
import { useAuthStore } from "@/stores/authStore";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { PageBarSlot, type PageMenuAction } from "@/ui/shell-bar";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;
/** Level 1 slots spent, as the rail counts them. */
const slot1 = () => {
  const r = playLeftView(live(), "en").resources.find(
    (x) => x.row.kind === "spell-slot" && x.row.level === 1 && !x.row.pact
  );
  return r ? r.max - r.left : -1;
};

function Left() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayLeft doc={doc} locale="en" /> : null;
}

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  useUndoStore.getState().clear();
  useAuthStore.setState({ user: { uid: "owner-1" } as never });
  const doc = { ...makeCharacterDoc({ classId: "wizard", level: 3 }), id: "char-1" };
  doc.character.spellSlots = [
    { level: 1, total: 4 },
    { level: 2, total: 2 },
  ];
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("giving a spent use back", () => {
  it("a full slot has nothing to give back; a spent one has «Restore», undoable", () => {
    render(<Left />);
    expect(screen.queryByRole("button", { name: "Restore: Level 1 slots" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Level 1 slots/ }));
    expect(slot1()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Restore: Level 1 slots" }));
    expect(slot1()).toBe(0);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(slot1()).toBe(1);
  });

  it("the last one back fills the pool: the «+» goes and focus stays on the row", async () => {
    render(<Left />);
    fireEvent.click(screen.getByRole("button", { name: /^Level 1 slots/ }));
    fireEvent.click(screen.getByRole("button", { name: "Restore: Level 1 slots" }));
    expect(screen.queryByRole("button", { name: "Restore: Level 1 slots" })).toBeNull();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /^Level 1 slots/ })
      )
    );
  });

  it("a read-only sheet has no «Restore»", () => {
    render(<Left />);
    fireEvent.click(screen.getByRole("button", { name: /^Level 1 slots/ }));
    cleanup();
    useCharacterStore.setState({ readonly: true });
    render(<Left />);
    expect(screen.queryByRole("button", { name: /^Restore/ })).toBeNull();
  });
});

describe("⌘Z and ⌘⇧Z", () => {
  const sheet = () => {
    let actions: PageMenuAction[] = [];
    render(
      <PageBarSlot.Provider
        value={{
          slot: null,
          openMenu: () => undefined,
          setPageActions: (a) => {
            actions = a;
          },
        }}
      >
        <MemoryRouter>
          <PlaySheet
            characterId="char-1"
            campaign={null}
            back={{ to: "/characters", label: "Characters" }}
          />
        </MemoryRouter>
      </PageBarSlot.Provider>
    );
    return () => actions;
  };
  const spendSlot = () =>
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Level 1 slots/ })[0] as HTMLElement
    );

  it("undo and redo the last change", () => {
    sheet();
    spendSlot();
    expect(slot1()).toBe(1);
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(slot1()).toBe(0);
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    expect(slot1()).toBe(1);
  });

  it("never while typing", () => {
    sheet();
    spendSlot();
    const input = document.createElement("input");
    document.body.append(input);
    fireEvent.keyDown(input, { key: "z", metaKey: true });
    expect(slot1()).toBe(1);
    input.remove();
  });

  it("never with a dialog open, even when the focus is outside it", () => {
    sheet();
    spendSlot();
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(slot1()).toBe(1);
    dialog.remove();
  });

  it("a read-only sheet ignores them", () => {
    sheet();
    spendSlot();
    cleanup();
    useCharacterStore.setState({ readonly: true });
    sheet();
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(slot1()).toBe(1);
  });

  it("the sheet's menu offers Undo, then Redo, when there is something to do", () => {
    const actions = sheet();
    expect(actions().some((a) => a.label.startsWith("Undo"))).toBe(false);
    spendSlot();
    const undo = actions().find((a) => a.label.startsWith("Undo"));
    expect(undo).toBeTruthy();
    act(() => undo?.onSelect());
    expect(slot1()).toBe(0);
    const redo = actions().find((a) => a.label.startsWith("Redo"));
    expect(redo).toBeTruthy();
    act(() => redo?.onSelect());
    expect(slot1()).toBe(1);
  });
});

void within;
