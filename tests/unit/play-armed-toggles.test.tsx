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
import type { CustomFeature } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";
import { customInstanceId } from "./__helpers__/custom-items";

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

  it("a form an action assumes (Wild Shape) is not a chip", () => {
    // A feature that adds a benefit while Wild Shaped keys its group to the form.
    const whileShaped: CustomFeature = {
      custom: true,
      title: "Hide of the Wild",
      emoji: "*",
      source: "Homebrew",
      tags: [],
      contentBlocks: [],
      grants: [
        {
          type: "while-active",
          activeKey: "druid-wild-shape",
          grants: [{ type: "damage-resistance", damageType: "cold" }],
        },
      ],
      instanceId: customInstanceId("hide-of-the-wild"),
    };
    useCharacterStore.setState({
      character: makeCharacterDoc({
        classId: "druid",
        level: 4,
        features: [{ srdId: "druid-wild-shape" }, whileShaped],
      }),
      readonly: false,
    });
    render(<PlaySituations />);
    expect(
      screen.queryByRole("button", { name: /Wild Shape|Hide of the Wild/ })
    ).toBeNull();
  });

  it("a spell's own state (Bless) is lit by its cast, not a chip", () => {
    useCharacterStore.setState({
      character: makeCharacterDoc({
        classId: "cleric",
        level: 1,
        spells: [{ srdId: "bless", prepared: true }],
      }),
      readonly: false,
    });
    render(<PlaySituations />);
    expect(screen.queryByRole("button", { name: /Bless/ })).toBeNull();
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
