/**
 * «Aggiungi privilegio personalizzato» on the Play screen's «Privilegi» (D&D Beyond's
 * «Add custom feature», Foundry's feature item sheet): a name, the rules text and
 * optional uses with their recovery, written to `features[]` exactly as the classic
 * «Create Custom Feature» form writes it, with a 5 s undo. A read-only viewer gets no
 * button.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { DEFAULT_ALGO_ICON } from "@/components/shared/icon-registry";
import { PlayFeatures } from "@/domains/play/ui/PlayFeatures";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc, CustomFeature } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayFeatures doc={doc} locale="en" /> : null;
}

function put(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const customs = () =>
  (useCharacterStore.getState().character as CharacterDoc).character.features.filter(
    (f): f is CustomFeature => "custom" in f
  );

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
});

afterEach(() => {
  cleanup();
  useCharacterStore.setState({ character: null, readonly: false });
});

describe("adding a homebrew feature on «Privilegi»", () => {
  it("writes the classic's homebrew feature with its uses and recovery, and undo takes it back", () => {
    put(makeCharacterDoc({ classId: "fighter", level: 3 }));
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Add a homebrew feature" }));
    const dialog = screen.getByRole("dialog", { name: "Add a homebrew feature" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Name/ }), {
      target: { value: "Storm Step" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Description" }), {
      target: { value: "Teleport 10 feet." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Limited uses" }));
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Total uses" }), {
      target: { value: "PB" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Short Rest" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add feature" }));

    const [added] = customs();
    expect(added).toEqual({
      custom: true,
      title: "Storm Step",
      emoji: DEFAULT_ALGO_ICON.id,
      source: "Homebrew",
      tags: [],
      contentBlocks: [{ text: "Teleport 10 feet.", type: "text" }],
      trackers: [
        {
          id: `custom-${added?.instanceId ?? ""}`,
          label: "Storm Step",
          total: "PB",
          recovery: "short-rest",
          recordedRolls: undefined,
        },
      ],
      actions: [],
      instanceId: added?.instanceId,
    });
    expect(added?.instanceId).toBeTruthy();
    // the new row is listed under «Homebrew»
    expect(screen.getByRole("heading", { name: "Custom" })).toBeTruthy();
    expect(screen.getByText("Storm Step")).toBeTruthy();

    expect(useUndoStore.getState().undo()).toBe(true);
    expect(customs()).toEqual([]);
  });

  it("asks for a name before it adds anything", () => {
    put(makeCharacterDoc({ classId: "fighter", level: 3 }));
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Add a homebrew feature" }));
    const dialog = screen.getByRole("dialog", { name: "Add a homebrew feature" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add feature" }));
    expect(customs()).toEqual([]);
    expect(within(dialog).getByText("Give it a name.")).toBeTruthy();
  });

  it("stores no uses when «Limited uses» is off", () => {
    put(makeCharacterDoc({ classId: "fighter", level: 3 }));
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Add a homebrew feature" }));
    const dialog = screen.getByRole("dialog", { name: "Add a homebrew feature" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Name/ }), {
      target: { value: "Keen Nose" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add feature" }));
    expect(customs()[0]?.trackers).toEqual([]);
  });

  it("gives a read-only viewer no add button", () => {
    put(makeCharacterDoc({ classId: "fighter", level: 3 }), true);
    render(<Live />);
    expect(screen.queryByRole("button", { name: "Add a homebrew feature" })).toBeNull();
  });
});
