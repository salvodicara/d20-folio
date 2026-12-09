/**
 * After a Wish cast, the new Play offers its two follow-ups, as the classic tracker's
 * banner does: «Duplicate a spell» opens the free-cast picker on every spell of level 8
 * or lower, and «Wish Stress» lights the state for any other use. Either answers the
 * note.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { useSoloTurn } from "@/domains/play/ui/PlaySoloTurn";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { usePlayPromptStore } from "@/features/character/center/playPromptStore";
import { WISH_ID } from "@/lib/play/wish";
import { WISH_STRESS_STATE } from "@/lib/wish-state";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

function Solo() {
  const solo = useSoloTurn("en");
  return <>{solo.notes}</>;
}

function renderAfterWish() {
  render(
    <MemoryRouter>
      <TurnEconomyProvider renderPrompts={false}>
        <Solo />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
  act(() => {
    useCharacterStore.getState().logEvent({
      kind: "action-use",
      action: { srd: { kind: "spell", key: WISH_ID, field: "name" } },
      slot: "action",
      effect: "spell-cast",
    });
  });
}

const NOTE = /duplicate a spell of level 8 or lower/i;
const stressed = () =>
  (useCharacterStore.getState().character?.session.activeFeatures ?? []).includes(
    WISH_STRESS_STATE.activeKey
  );

beforeEach(async () => {
  await i18n.changeLanguage("en");
  useCombatStore.getState().endCombat();
  useToastStore.setState({ toasts: [], timers: {} });
  useCharacterStore.setState({
    character: makeCharacterDoc({
      classId: "wizard",
      level: 17,
      spellSlots: [{ level: 9, total: 1 }],
      spells: [{ srdId: WISH_ID, prepared: true }],
    }),
    readonly: false,
    loading: false,
    error: null,
  });
});

afterEach(() => {
  useCharacterStore.setState({ character: null });
  useUndoStore.getState().clear(null);
});

describe("the new Play's Wish follow-up", () => {
  it("«Duplicate a spell» opens the picker on Wish's pool and answers the note", () => {
    renderAfterWish();
    expect(screen.getByText(NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Duplicate a spell" }));
    expect(usePlayPromptStore.getState().open["divine-intervention"]?.pool.sourceId).toBe(
      WISH_ID
    );
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it("«Wish Stress» lights the state with an undo and answers the note", () => {
    renderAfterWish();
    fireEvent.click(screen.getByRole("button", { name: "Wish Stress" }));
    expect(stressed()).toBe(true);
    expect(screen.queryByText(NOTE)).toBeNull();
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    act(() => undo?.());
    expect(stressed()).toBe(false);
  });

  it("no «Wish Stress» while it is already lit", () => {
    renderAfterWish();
    act(() => {
      useCharacterStore.getState().dispatch({ kind: "set-wish-stress", stressed: true });
    });
    expect(screen.getByRole("button", { name: "Duplicate a spell" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Wish Stress" })).toBeNull();
  });
});
