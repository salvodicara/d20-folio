/**
 * A feature's own note on the Play screen's «Privilegi» (the classic sheet writes it on
 * the feature's stored row, `SrdFeatureRef.notes`): the saved note shows under the row
 * with no tap, the player edits it in the opened row and it saves as they type, and a
 * read-only viewer, a homebrew feature or a derived one gets no box.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PlayFeatures } from "@/domains/play/ui/PlayFeatures";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import type { CharacterDoc, SrdFeatureRef } from "@/types/character";

function withNote(note: string | undefined): CharacterDoc {
  const features = [...MOCK_CHARACTER.character.features];
  features[0] = { ...(features[0] as SrdFeatureRef), notes: note };
  return { ...MOCK_CHARACTER, character: { ...MOCK_CHARACTER.character, features } };
}

function seed(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const stored = () =>
  (useCharacterStore.getState().character?.character.features[0] as SrdFeatureRef).notes;

afterEach(() => {
  cleanup();
  useCharacterStore.setState({ character: null, readonly: false });
});

describe("a feature's note on «Privilegi»", () => {
  it("shows the saved note under the row without opening it", () => {
    const doc = withNote("Use it on the first turn");
    seed(doc);
    render(<PlayFeatures doc={doc} locale="en" />);
    expect(screen.getByText("Use it on the first turn")).toBeTruthy();
  });

  it("saves the note as the player types in the opened row", () => {
    const doc = withNote(undefined);
    seed(doc);
    render(<PlayFeatures doc={doc} locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: /^Bardic Inspiration/ }));
    const box = screen.getByRole("textbox", { name: "Your note on Bardic Inspiration" });
    fireEvent.change(box, { target: { value: "Save it for the boss" } });
    expect(stored()).toBe("Save it for the boss");
  });

  it("opens the row to edit the note when the note is tapped", () => {
    const doc = withNote("Old note");
    seed(doc);
    render(<PlayFeatures doc={doc} locale="en" />);
    fireEvent.click(screen.getByText("Old note"));
    expect(
      screen.getByRole("textbox", { name: "Your note on Bardic Inspiration" })
    ).toHaveProperty("value", "Old note");
  });

  it("clears the stored note when the box is emptied", () => {
    const doc = withNote("Old note");
    seed(doc);
    render(<PlayFeatures doc={doc} locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: /^Bardic Inspiration/ }));
    const box = screen.getByRole("textbox", { name: "Your note on Bardic Inspiration" });
    fireEvent.change(box, { target: { value: "" } });
    fireEvent.blur(box);
    expect(stored()).toBeUndefined();
  });

  it("gives a read-only viewer the note but no box", () => {
    const doc = withNote("Hidden plan");
    seed(doc, true);
    render(<PlayFeatures doc={doc} locale="en" />);
    expect(screen.getByText("Hidden plan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Bardic Inspiration/ }));
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("gives a derived feature (no stored row) no box", () => {
    seed(MOCK_CHARACTER);
    render(<PlayFeatures doc={MOCK_CHARACTER} locale="en" />);
    // the Criminal background's Alert feat is derived, not stored
    fireEvent.click(screen.getByRole("button", { name: /^Alert/ }));
    expect(screen.queryByRole("textbox", { name: "Your note on Alert" })).toBeNull();
  });

  it("does not write onto another sheet that took the store's place", () => {
    const doc = withNote(undefined);
    seed(doc);
    render(<PlayFeatures doc={doc} locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: /^Bardic Inspiration/ }));
    const box = screen.getByRole("textbox", { name: "Your note on Bardic Inspiration" });
    useCharacterStore.setState({ character: { ...doc, id: "someone-else" } });
    fireEvent.change(box, { target: { value: "Wrong sheet" } });
    fireEvent.blur(box);
    expect(stored()).toBeUndefined();
  });
});
