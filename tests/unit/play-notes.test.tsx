/**
 * «Note» on the Play screen (D&D Beyond's Notes tab): the player's own notes, the same
 * `session.notes` the classic sheet's post-it edits. The centre has the tab; the box
 * writes the note as the player types; a read-only viewer reads it and cannot write.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PlayNotes } from "@/domains/play/ui/PlayNotes";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

function seed(notes: string, readonly = false) {
  const doc = makeCharacterDoc({}, { notes });
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
  return doc;
}

afterEach(() => {
  cleanup();
  useCharacterStore.setState({ character: null, readonly: false });
});

describe("PlayNotes", () => {
  it("edits the character's own notes, the classic post-it's field", () => {
    seed("Owe the innkeeper 5 gp");
    render(<PlayNotes />);
    const box = screen.getByRole("textbox", { name: "Personal notes" });
    expect((box as HTMLTextAreaElement).value).toBe("Owe the innkeeper 5 gp");
    fireEvent.change(box, { target: { value: "Paid the innkeeper" } });
    expect(useCharacterStore.getState().character?.session.notes).toBe(
      "Paid the innkeeper"
    );
  });

  it("shows a read-only viewer the note as text, with no box", () => {
    seed("Line one\nLine two", true);
    render(<PlayNotes />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText(/Line one/).textContent).toBe("Line one\nLine two");
  });

  it("tells a read-only viewer there are no notes", () => {
    seed("", true);
    render(<PlayNotes />);
    expect(screen.getByText("No notes yet.")).toBeTruthy();
  });
});
