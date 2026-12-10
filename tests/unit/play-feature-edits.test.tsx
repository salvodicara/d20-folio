/**
 * «Privilegi» on the Play screen, parity gap 21b (D&D Beyond's Features & Traits):
 * a homebrew feature is edited in the add dialog and removed with a 5 s undo, as the
 * classic Features tab's pencil and bin do; a rules feature and a read-only viewer get
 * neither. A search box filters the list by name in either language and by rules text.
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
import { PlayFeatures } from "@/domains/play/ui/PlayFeatures";
import { useCharacterStore } from "@/stores/characterStore";
import { useLibraryStore } from "@/stores/libraryStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc, CustomFeature } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

function Live({ locale = "en" }: { locale?: "en" | "it" }) {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayFeatures doc={doc} locale={locale} /> : null;
}

function put(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, loading: false, error: null, readonly });
}

const stored = () =>
  (useCharacterStore.getState().character as CharacterDoc).character.features;

// A homebrew feature carrying every field the dialog does not show.
const SEA_LEGS: CustomFeature = {
  custom: true,
  instanceId: "h1",
  title: { en: "Sea Legs", it: "Piede marino" },
  emoji: "anchor",
  source: "Ship life",
  tags: [],
  contentBlocks: [{ type: "text", text: "You never lose your footing on deck." }],
  trackers: [
    {
      id: "custom-h1",
      label: "Sea Legs",
      total: "2",
      recovery: "long",
      recordedRolls: { min: 1, max: 6 },
    } as never,
  ],
  actions: [{ type: "bonus" } as never],
  grants: [{ kind: "speed", speed: "swim", value: 30 } as never],
};

const BARE: CustomFeature = {
  custom: true,
  instanceId: "h2",
  title: "Keen Nose",
  emoji: "nose",
  source: "Homebrew",
  tags: [],
  contentBlocks: [{ type: "text", text: "" }],
  trackers: [],
  actions: [],
};

// a stored rules feature sits first, so a homebrew's stored index is not its list place
const SECOND_WIND = { srdId: "fighter-second-wind" };

const withHomebrew = () =>
  makeCharacterDoc({
    classId: "fighter",
    level: 3,
    features: [SECOND_WIND, SEA_LEGS, BARE],
  });

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useCharacterStore.setState({ character: null, readonly: false });
});

const openRow = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("editing a homebrew feature on «Privilegi»", () => {
  it("prefills the dialog and keeps every field it does not show", () => {
    put(withHomebrew());
    const sync = vi.spyOn(useLibraryStore.getState(), "syncFromCharacter");
    render(<Live />);
    openRow(/^Sea Legs/);
    fireEvent.click(screen.getByRole("button", { name: "Edit Sea Legs" }));
    const dialog = screen.getByRole("dialog", { name: "Edit feature" });
    const name = within(dialog).getByRole("textbox", { name: /^Name/ });
    expect(name).toHaveProperty("value", "Sea Legs");
    expect(within(dialog).getByRole("textbox", { name: "Description" })).toHaveProperty(
      "value",
      "You never lose your footing on deck."
    );
    expect(within(dialog).getByRole("textbox", { name: "Total uses" })).toHaveProperty(
      "value",
      "2"
    );
    fireEvent.change(name, { target: { value: "Storm Legs" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    const [wind, edited, bare] = stored();
    expect(wind).toEqual(SECOND_WIND);
    expect(edited).toEqual({
      ...SEA_LEGS,
      // an edit writes the viewer's language; the Italian title is kept
      title: { en: "Storm Legs", it: "Piede marino" },
      contentBlocks: [{ type: "text", text: "You never lose your footing on deck." }],
      trackers: [
        {
          id: "custom-h1",
          label: "Storm Legs",
          total: "2",
          recovery: "long",
          recordedRolls: { min: 1, max: 6 },
        },
      ],
    });
    expect(bare).toEqual(BARE);
    expect(sync).toHaveBeenCalledWith(
      expect.objectContaining({ features: stored() }),
      "feature",
      "h1"
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a homebrew feature with no rules text, to reach its controls", () => {
    put(withHomebrew());
    render(<Live />);
    openRow(/^Keen Nose/);
    expect(screen.getByRole("button", { name: "Edit Keen Nose" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete Keen Nose" })).toBeTruthy();
  });
});

describe("removing a homebrew feature on «Privilegi»", () => {
  it("takes it off the sheet, and undo puts it back where it was", () => {
    put(withHomebrew());
    render(<Live />);
    openRow(/^Sea Legs/);
    fireEvent.click(screen.getByRole("button", { name: "Delete Sea Legs" }));
    expect(stored()).toEqual([SECOND_WIND, BARE]);
    expect(screen.queryByText("Sea Legs")).toBeNull();

    expect(useUndoStore.getState().undo()).toBe(true);
    expect(stored()).toEqual([SECOND_WIND, SEA_LEGS, BARE]);
  });
});

describe("who gets the controls", () => {
  it("gives a stored rules feature no edit or delete", () => {
    put(withHomebrew());
    render(<Live />);
    openRow(/^Second Wind/);
    expect(screen.queryByRole("button", { name: /^Edit Second Wind/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete Second Wind/ })).toBeNull();
  });

  it("gives a read-only viewer no edit or delete on a homebrew feature", () => {
    put(withHomebrew(), true);
    render(<Live />);
    openRow(/^Sea Legs/);
    expect(screen.queryByRole("button", { name: "Edit Sea Legs" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete Sea Legs" })).toBeNull();
  });
});

describe("searching «Privilegi»", () => {
  const search = (value: string) =>
    fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
  const headings = () =>
    screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

  it("finds a feature by its English name on the Italian sheet", async () => {
    await i18n.changeLanguage("it");
    put(withHomebrew());
    render(<Live locale="it" />);
    search("sea legs");
    expect(headings()).toEqual(["Personalizzati"]);
    expect(screen.getByText("Piede marino")).toBeTruthy();
    expect(screen.queryByText("Keen Nose")).toBeNull();
  });

  it("finds a feature by its rules text and keeps only the groups with a match", () => {
    put(withHomebrew());
    render(<Live />);
    search("deck");
    expect(headings()).toEqual(["Custom"]);
    expect(screen.getByText("Sea Legs")).toBeTruthy();
    search("second wind");
    expect(headings()).toEqual(["Class Features"]);
  });

  it("says so when nothing matches, and keeps the box and the add button", () => {
    put(withHomebrew());
    render(<Live />);
    search("zzzz");
    expect(screen.getByText("No features match your search.")).toBeTruthy();
    expect(screen.queryAllByRole("heading", { level: 3 })).toEqual([]);
    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add a homebrew feature" })).toBeTruthy();
  });
});
