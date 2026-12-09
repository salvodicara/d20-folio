/**
 * «Bio» on the new Play screen (parity checklist gap 5, text part). Pattern source:
 * D&D Beyond's Background tab and its Description editor: the character's details,
 * personality, appearance and backstory, each read in place and edited in a window.
 * It writes the classic fields (`name`, `playerName`, `alignment`, `quote`, `lore.*`),
 * each save one undoable write. A name cannot be emptied; a read-only sheet has no
 * edit controls.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { MemoryRouter } from "react-router";

import { PlayBio } from "@/domains/play/ui/PlayBio";
import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import i18n from "@/i18n";
import { asAlignmentId } from "@/lib/lore-utils";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

function Live() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayBio doc={doc} /> : null;
}

const region = (name: string) => screen.getByRole("region", { name });
const edit = (section: string) => {
  fireEvent.click(
    within(region(section)).getByRole("button", { name: `Edit: ${section}` })
  );
  return screen.getByRole("dialog", { name: section });
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useUndoStore.getState().clear();
  useToastStore.setState({ toasts: [] });
  const doc = makeCharacterDoc({ classId: "fighter", level: 3 });
  doc.character.playerName = "Test Player";
  doc.character.alignment = asAlignmentId("neutral-good");
  doc.character.quote = "Steel answers.";
  doc.character.lore = {
    traits: "Calm under fire.",
    ideals: "Duty.",
    bonds: "My old company.",
    flaws: "Too proud.",
    backstory: "Born in a border fort.\nRaised by the watch.",
    age: "31",
    height: "",
    weight: "",
    eyes: "Grey",
    hair: "",
    skin: "",
  };
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

describe("reading", () => {
  it("a character with no alignment shows no alignment row, never a raw key", () => {
    useCharacterStore.setState({
      character: {
        ...live(),
        character: { ...live().character, alignment: "" as never },
      },
    });
    render(<Live />);
    expect(within(region("Character")).queryByText("Alignment")).toBeNull();
    expect(within(region("Character")).queryByText(/lore\.alignments/)).toBeNull();
  });

  it("a part's heading is its own name; «Edit» sits beside it, not inside it", () => {
    render(<Live />);
    expect(screen.getByRole("heading", { name: "Personality" })).toBeTruthy();
  });

  it("spaces alone are no change: closing does not ask", () => {
    render(<Live />);
    const dialog = edit("Backstory");
    const box = within(dialog).getByRole("textbox", { name: "Backstory" });
    fireEvent.change(box, {
      target: { value: `${(box as HTMLTextAreaElement).value}   ` },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the details, personality, appearance and backstory", () => {
    render(<Live />);
    expect(within(region("Character")).getByText("Test Player")).toBeTruthy();
    expect(within(region("Character")).getByText("Neutral Good")).toBeTruthy();
    expect(within(region("Character")).getByText("Steel answers.")).toBeTruthy();
    // the name leads: it is renamed here too
    expect(within(region("Character")).getByText("Character Name")).toBeTruthy();
    expect(within(region("Personality")).getByText("Duty.")).toBeTruthy();
    expect(within(region("Appearance")).getByText("Grey")).toBeTruthy();
    // an empty detail is left out, as D&D Beyond leaves it out
    expect(within(region("Appearance")).queryByText("Height")).toBeNull();
    expect(within(region("Backstory")).getByText(/Raised by the watch/)).toBeTruthy();
  });
});

describe("editing", () => {
  it("saves the personality in one undoable write, keeping the rest of the lore", () => {
    render(<Live />);
    const dialog = edit("Personality");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Ideals" }), {
      target: { value: "Glory." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(live().character.lore.ideals).toBe("Glory.");
    expect(live().character.lore.backstory).toMatch(/border fort/);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.lore.ideals).toBe("Duty.");
  });

  it("Cancel with unsaved writing asks first; Discard writes nothing", () => {
    render(<Live />);
    const dialog = edit("Backstory");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Backstory" }), {
      target: { value: "Nothing." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(
      within(dialog).getByText("You have unsaved changes. Discard them?")
    ).toBeTruthy();
    // «Keep editing» goes back with the text still there
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep editing" }));
    expect(within(dialog).getByRole("textbox", { name: "Backstory" })).toHaveValue(
      "Nothing."
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(live().character.lore.backstory).toMatch(/border fort/);
  });

  it("Esc with unsaved writing asks too, instead of closing", () => {
    render(<Live />);
    const dialog = edit("Backstory");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Backstory" }), {
      target: { value: "Nothing." },
    });
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(dialog, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(
      within(dialog).getByText("You have unsaved changes. Discard them?")
    ).toBeTruthy();
    // a second Esc (or the browser closing the modal itself on it) is «Discard»: the
    // window goes, nothing is written, and «Edit» opens it again
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(live().character.lore.backstory).toMatch(/border fort/);
    expect(edit("Backstory")).toBeTruthy();
  });

  it("a window saves only its own fields: a backstory saved meanwhile is kept", () => {
    render(<Live />);
    const dialog = edit("Personality");
    // another device saves the backstory while the window is open
    useCharacterStore.setState({
      character: {
        ...live(),
        character: {
          ...live().character,
          lore: { ...live().character.lore, backstory: "Rewritten elsewhere." },
        },
      },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Ideals" }), {
      target: { value: "  Glory.  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(live().character.lore.backstory).toBe("Rewritten elsewhere.");
    // what the player typed is stored trimmed
    expect(live().character.lore.ideals).toBe("Glory.");
  });

  it("Save with nothing changed writes nothing and shows no toast", () => {
    render(<Live />);
    const dialog = edit("Appearance");
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(useToastStore.getState().toasts).toHaveLength(0);
    expect(useUndoStore.getState().undo()).toBe(false);
  });

  it("renames the character, sets the player and the alignment", () => {
    render(<Live />);
    const dialog = edit("Character");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Character Name" }), {
      target: { value: "Bran the Wall" },
    });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Player" }), {
      target: { value: "Someone" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Chaotic Good" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(live().character.name).toBe("Bran the Wall");
    expect(live().character.playerName).toBe("Someone");
    expect(live().character.alignment).toBe("chaotic-good");
  });

  it("a name cannot be emptied: Save stays off and says why", () => {
    render(<Live />);
    const before = live().character.name;
    const dialog = edit("Character");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Character Name" }), {
      target: { value: "   " },
    });
    expect(within(dialog).getByText("Give it a name.")).toBeTruthy();
    const save = within(dialog).getByRole("button", { name: "Save" });
    fireEvent.click(save);
    expect(live().character.name).toBe(before);
  });
});

describe("where it lives", () => {
  class FakeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  it("the centre's tab after Features, and the phone's «Sections» tile", () => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    render(
      <MemoryRouter>
        <PlaySheet
          characterId={live().id}
          campaign={null}
          back={{ to: "/characters", label: "Characters" }}
        />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("tab", { name: "Bio" }));
    expect(screen.getByRole("region", { name: "Personality" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Actions" }));
    expect(screen.queryByRole("region", { name: "Personality" })).toBeNull();
    // the phone: «Sections» › Bio opens the same tab
    fireEvent.click(screen.getByRole("button", { name: "Sections" }));
    fireEvent.click(screen.getByRole("button", { name: "Bio" }));
    expect(screen.getByRole("region", { name: "Personality" })).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe("a read-only sheet", () => {
  it("shows the bio with no edit controls", () => {
    useCharacterStore.setState({ readonly: true });
    render(<Live />);
    expect(within(region("Personality")).getByText("Duty.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
  });
});
