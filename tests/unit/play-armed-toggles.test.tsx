/**
 * A state the player switches on by hand, with no action of its own (Studied Attacks
 * after a miss, Shadowy Form in dim light), sits with the new Play's situation chips,
 * as the classic rail's «Active features» toggles. A state an action lights (Rage)
 * stays with its action, never twice.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlaySituations } from "@/domains/play/ui/PlaySituations";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import { makeCharacterDoc } from "./_helpers";

const STUDIED = "fighter-studied-attacks";
const active = () => useCharacterStore.getState().character?.session.activeFeatures ?? [];

function fighter() {
  return makeCharacterDoc({
    classId: "fighter",
    level: 13,
    features: [{ srdId: STUDIED }],
  });
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear(null);
});

describe("the new Play's hand-armed states", () => {
  it("Studied Attacks lights with a tap, with an undo", () => {
    useCharacterStore.setState({ character: fighter(), readonly: false });
    render(<PlaySituations />);
    const chip = screen.getByRole("button", { name: "Studied Attacks" });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    expect(active()).toContain(STUDIED);
    expect(
      screen.getByRole("button", { name: "Studied Attacks" }).getAttribute("aria-pressed")
    ).toBe("true");
    const undo = useToastStore.getState().toasts.at(-1)?.onUndo;
    act(() => undo?.());
    expect(active()).not.toContain(STUDIED);
  });

  it("a second tap switches it off", () => {
    useCharacterStore.setState({ character: fighter(), readonly: false });
    render(<PlaySituations />);
    fireEvent.click(screen.getByRole("button", { name: "Studied Attacks" }));
    fireEvent.click(screen.getByRole("button", { name: "Studied Attacks" }));
    expect(active()).not.toContain(STUDIED);
  });

  it("a state its own action lights (Rage) is not a chip", () => {
    useCharacterStore.setState({
      character: makeCharacterDoc({
        classId: "barbarian",
        level: 5,
        features: [{ srdId: "barbarian-rage" }],
      }),
      readonly: false,
    });
    render(<PlaySituations />);
    expect(screen.queryByRole("button", { name: /^Rage/ })).toBeNull();
  });

  it("a read-only sheet shows it but cannot switch it", () => {
    useCharacterStore.setState({ character: fighter(), readonly: true });
    render(<PlaySituations />);
    const chip = screen.getByRole("button", { name: "Studied Attacks" });
    expect(chip.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(chip);
    expect(active()).not.toContain(STUDIED);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
