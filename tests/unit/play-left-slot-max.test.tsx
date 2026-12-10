/**
 * The new Play's «Manage slots» (D&D Beyond's spell-slot «Manage», the classic sheet's
 * slot-total cell): a level's maximum set by hand shows on the Resources rail and is
 * stored as the classic sheet stores it (`spellcasting.slotMaxOverrides`); «Use the
 * computed value» brings the class table's count back and drops the stored map; a
 * read-only sheet offers no control.
 */
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { deriveSpellSlots } from "@/lib/multiclass-slots";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayLeft doc={doc} locale="en" /> : null;
}

const stored = () => useCharacterStore.getState().character?.character;

function load(slotMaxOverrides?: Record<string, number>, readonly = false) {
  const classes = [{ classId: "wizard", level: 3 }];
  const base = deriveSpellSlots(classes);
  const doc = makeCharacterDoc({
    classes,
    abilityScores: { STR: 8, DEX: 14, CON: 12, INT: 16, WIS: 10, CHA: 10 },
    spellcasting: {
      ability: "INT",
      preparedCaster: true,
      preparedMax: 6,
      saveDCOverride: null,
      attackBonusOverride: null,
      ...(slotMaxOverrides ? { slotMaxOverrides } : {}),
    },
    spellSlots: base.map((s) => {
      const o = slotMaxOverrides?.[String(s.level)];
      return o != null ? { ...s, total: o } : s;
    }),
  });
  useCharacterStore.setState({ character: doc, readonly });
}

/** The rail's row for the level-1 slots. */
const l1Row = () => screen.getByRole("button", { name: /^Level 1 slots: / });

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear();
});

describe("PlayLeft: a spell slot level's maximum set by hand", () => {
  it("sets level 1 to 6: the rail shows 6/6 and the override is stored", () => {
    load();
    render(<Live />);
    expect(l1Row()).toHaveAccessibleName(/^Level 1 slots: 4 of 4/);
    fireEvent.click(screen.getByRole("button", { name: "Manage slots" }));
    const dialog = screen.getByRole("dialog");
    const field = within(dialog).getByRole("spinbutton", {
      name: "Edit total slots for level 1",
    });
    fireEvent.change(field, { target: { value: "6" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(stored()?.spellcasting?.slotMaxOverrides).toEqual({ "1": 6 });
    expect(stored()?.spellSlots.find((s) => s.level === 1)?.total).toBe(6);
    expect(l1Row()).toHaveAccessibleName(/^Level 1 slots: 6 of 6/);
    // the rail says the count is set by hand
    expect(within(l1Row()).getByText("set by hand")).toBeInTheDocument();
    // one undoable change puts the computed count back
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    expect(undo).toBeTypeOf("function");
    act(() => undo?.());
    expect(stored()?.spellcasting).not.toHaveProperty("slotMaxOverrides");
    expect(stored()?.spellSlots.find((s) => s.level === 1)?.total).toBe(4);
    expect(l1Row()).toHaveAccessibleName(/^Level 1 slots: 4 of 4/);
  });

  it("«Use the computed value» brings back 4 and drops the stored map", () => {
    load({ "1": 6 });
    render(<Live />);
    expect(l1Row()).toHaveAccessibleName(/^Level 1 slots: 6 of 6/);
    fireEvent.click(screen.getByRole("button", { name: "Manage slots" }));
    const dialog = screen.getByRole("dialog");
    // the overridden level says what the computed count is
    expect(within(dialog).getByText(/Computed: 4/)).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Use the computed value" })
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(stored()?.spellcasting).not.toHaveProperty("slotMaxOverrides");
    expect(stored()?.spellSlots.find((s) => s.level === 1)?.total).toBe(4);
    expect(l1Row()).toHaveAccessibleName(/^Level 1 slots: 4 of 4/);
    expect(screen.queryByText("set by hand")).not.toBeInTheDocument();
  });

  it("a read-only sheet offers no «Manage slots»", () => {
    load({ "1": 6 }, true);
    render(<Live />);
    expect(screen.getByText("Level 1 slots")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Manage slots" })
    ).not.toBeInTheDocument();
  });
});
