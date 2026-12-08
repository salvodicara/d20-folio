/**
 * The new Play's «Resources» spends an item's charge with a tap, as the classic rail's
 * item row does (parity checklist: «Item charges on the Resources rail»), through the
 * same item-resource commands, with the undo toast. A read-only sheet only shows it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { ItemResourceCommandProvider } from "@/features/character/center/ItemResourceCommandProvider";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

const WAND = "wand-of-magic-missiles";
const COPY = "wand-copy";

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayLeft doc={doc} locale="en" /> : null;
}

function wizard(readonly = false, equipped = true) {
  const doc = makeCharacterDoc({ classId: "wizard", level: 5 });
  doc.character.equipment = [
    { srdId: WAND, quantity: 1, instanceId: COPY, equipped, attuned: true },
  ];
  useCharacterStore.setState({ character: doc, readonly });
  render(
    <ItemResourceCommandProvider renderPrompts={false}>
      <Live />
    </ItemResourceCommandProvider>
  );
}

const charges = () =>
  useCharacterStore.getState().character?.session.itemResources?.[COPY]?.resources.charges
    ?.current;

beforeEach(async () => {
  await i18n.changeLanguage("en");
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear(null);
});

describe("PlayLeft: an item's charges", () => {
  it("a tap spends one charge; the undo gives it back", async () => {
    wizard();
    fireEvent.click(
      screen.getByRole("button", { name: /^Wand of Magic Missiles: 7 of 7\. Tap/ })
    );
    await waitFor(() => expect(charges()).toBe(6));
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    act(() => undo?.());
    // the undo puts back the stored state as it was: none, a full wand
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /^Wand of Magic Missiles: 7 of 7\. Tap/ })
      ).toBeTruthy()
    );
    expect(charges() ?? 7).toBe(7);
  });

  it("a wand not at hand (in the pack) shows its charges but spends none", () => {
    wizard(false, false);
    expect(screen.queryByRole("button", { name: /^Wand of Magic Missiles/ })).toBeNull();
  });

  it("a read-only sheet shows the charges but spends none", () => {
    wizard(true);
    expect(screen.queryByRole("button", { name: /^Wand of Magic Missiles/ })).toBeNull();
    expect(screen.getByText("7/7")).toBeTruthy();
  });
});
