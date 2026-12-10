/**
 * Clearing the character's own log from the new sheet's «Report» panel, as the classic
 * Action Log's footer «Clear» does. Clearing is one tap with an undo toast: Undo puts
 * every line back, ahead of any line logged since. A read-only sheet offers no clear verb.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlayRight } from "@/domains/play/ui/PlayRight";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { LogEntry } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const ENTRIES: LogEntry[] = [
  { id: "h", ts: 1_000, event: { kind: "hp-heal", amount: 7, current: 20, max: 30 } },
  { id: "d", ts: 2_000, event: { kind: "hp-damage", amount: 4, current: 16, max: 30 } },
];

function seedLog(readonly: boolean) {
  const doc = makeCharacterDoc({});
  doc.session.logEntries = [...ENTRIES];
  useCharacterStore.getState().setCharacter(doc);
  useCharacterStore.setState({ readonly });
}

function mount() {
  return render(
    <MemoryRouter>
      <PlayRight campaign={null} locale="en" onToast={() => {}} />
    </MemoryRouter>
  );
}

function logEntries() {
  return useCharacterStore.getState().character?.session.logEntries ?? [];
}

describe("clearing the own log on the new sheet", () => {
  beforeEach(() => {
    useCombatStore.setState({ fightStarted: false, round: 1 });
    useUndoStore.getState().clear();
    useToastStore.setState({ toasts: [] });
  });

  it("a sheet with a log offers «Clear Log»; it empties the log and the panel goes", () => {
    seedLog(false);
    mount();
    expect(screen.getByText("Report")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear Log" }));
    expect(logEntries()).toEqual([]);
    expect(screen.queryByText("Report")).toBeNull();
  });

  it("the toast's Undo brings every line back", () => {
    seedLog(false);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Clear Log" }));
    expect(logEntries()).toEqual([]);
    const toast = useToastStore
      .getState()
      .toasts.find((t) => t.message === "Log cleared");
    expect(toast?.onUndo).toBeTypeOf("function");
    act(() => toast?.onUndo?.());
    expect(logEntries()).toEqual(ENTRIES);
    expect(screen.getByText("Report")).toBeTruthy();
  });

  it("a later Undo keeps the lines logged since the clear", () => {
    seedLog(false);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Clear Log" }));
    act(() => {
      useCharacterStore
        .getState()
        .logEvent({ kind: "hp-heal", amount: 2, current: 18, max: 30 });
    });
    expect(useUndoStore.getState().undo()).toBe(true);
    const entries = logEntries();
    expect(entries.slice(0, 2)).toEqual(ENTRIES);
    expect(entries).toHaveLength(3);
    expect(entries[2]?.event).toEqual({
      kind: "hp-heal",
      amount: 2,
      current: 18,
      max: 30,
    });
  });

  it("a read-only sheet offers no clear verb", () => {
    seedLog(true);
    mount();
    expect(screen.getByText("Report")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear Log" })).toBeNull();
  });
});
