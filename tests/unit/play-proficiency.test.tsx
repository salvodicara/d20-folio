/**
 * Permanent build edits, part one (parity checklist gap 8): a skill's or a save's
 * proficiency set by hand in its number pane. Pattern source: D&D Beyond's skill and
 * save panes, Proficiency (None · Proficient · Expertise) above «Customize». The stored
 * dots are the character's own (`skills`, `savingThrows`); what a class, feat or
 * species grants is a floor the pane says it cannot go below. Undoable.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { playNumberView } from "@/domains/play/play-number-view";
import { PlayNumberPane } from "@/domains/play/ui/PlayNumberPane";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;

/** The pane as the sheet mounts it: it follows the stored character. */
function Live({ numberKey }: { numberKey: Parameters<typeof playNumberView>[2] }) {
  const doc = useCharacterStore((s) => s.character);
  return doc ? (
    <PlayNumberPane
      numberKey={numberKey}
      doc={doc}
      locale="en"
      readonly={false}
      onClose={() => undefined}
    />
  ) : null;
}

const group = () => screen.getByRole("group", { name: "Proficiency" });
const press = (name: string) =>
  fireEvent.click(within(group()).getByRole("button", { name }));

beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  useUndoStore.getState().clear();
  const doc = makeCharacterDoc({ classId: "rogue", level: 15 });
  doc.character.skills = {};
  doc.character.savingThrows = ["DEX", "INT"];
  doc.character.features = [{ srdId: "rogue-slippery-mind" }];
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

// D&D Beyond shows proficiency as a top-level toggle: the owner sets it without opening
// «Customize», which keeps only the fixed value (browser check of the build-edits bundle).
describe("the proficiency choice", () => {
  it.each([
    [{ kind: "skill", id: "athletics" } as const],
    [{ kind: "save", ability: "WIS" } as const],
  ])("sits above «Customize», never inside it (%o)", (numberKey) => {
    render(<Live numberKey={numberKey} />);
    const custom = screen.getByText("Customize").closest("details");
    expect(custom).not.toBeNull();
    expect(custom?.contains(group())).toBe(false);
    expect(
      group().compareDocumentPosition(custom as Node) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});

describe("a skill's proficiency", () => {
  it("is set to Proficient, then Expertise, and the total follows; undo takes it back", () => {
    render(<Live numberKey={{ kind: "skill", id: "athletics" }} />);
    const before = playNumberView(live(), "en", { kind: "skill", id: "athletics" }).total;
    expect(within(group()).getByRole("button", { name: "None" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    press("Proficient");
    expect(live().character.skills).toEqual({ athletics: "proficient" });
    press("Expertise");
    expect(live().character.skills).toEqual({ athletics: "expertise" });
    const after = playNumberView(live(), "en", { kind: "skill", id: "athletics" }).total;
    expect(after).toBeGreaterThan(before);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.skills).toEqual({ athletics: "proficient" });
    press("None");
    expect(live().character.skills).toEqual({});
  });
});

describe("a save's proficiency", () => {
  it("is added and removed by hand", () => {
    render(<Live numberKey={{ kind: "save", ability: "STR" }} />);
    press("Proficient");
    expect(live().character.savingThrows).toEqual(["DEX", "INT", "STR"]);
    press("None");
    expect(live().character.savingThrows).toEqual(["DEX", "INT"]);
  });

  it("one a feature grants cannot go below it, and the pane says why", () => {
    render(<Live numberKey={{ kind: "save", ability: "WIS" }} />);
    expect(within(group()).getByRole("button", { name: "Proficient" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(within(group()).getByRole("button", { name: "None" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    press("None");
    expect(live().character.savingThrows).toEqual(["DEX", "INT"]);
    expect(
      screen.getByText("Given by your class, species or a feat: it cannot be removed.")
    ).toBeTruthy();
  });
});

describe("a class's own saves", () => {
  it("are stored on the sheet but locked: a Rogue keeps Dexterity", () => {
    render(<Live numberKey={{ kind: "save", ability: "DEX" }} />);
    expect(within(group()).getByRole("button", { name: "None" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    press("None");
    expect(live().character.savingThrows).toEqual(["DEX", "INT"]);
  });
});

describe("an ability's pane", () => {
  it("sets its save's proficiency: the header shows a save only once it counts", () => {
    render(<Live numberKey={{ kind: "ability", ability: "CON" }} />);
    fireEvent.click(
      within(screen.getByRole("group", { name: "Proficiency · Saving Throw" })).getByRole(
        "button",
        { name: "Proficient" }
      )
    );
    expect(live().character.savingThrows).toEqual(["DEX", "INT", "CON"]);
  });
});

describe("a read-only sheet", () => {
  it("shows no proficiency choice", () => {
    render(
      <PlayNumberPane
        numberKey={{ kind: "skill", id: "athletics" }}
        doc={live()}
        locale="en"
        readonly
        onClose={() => undefined}
      />
    );
    expect(screen.queryByRole("group", { name: "Proficiency" })).toBeNull();
  });
});
