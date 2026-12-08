/**
 * A choice dialog (audit #1488, D&D Beyond's modals): opening it never lights a footer
 * button by focus (the ✕ takes it, or the field that asks for it), and a Save that
 * waits says what it waits for («Choose a subclass to save»), next to its primary look.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { PlaySpeciesChoices } from "@/domains/play/ui/PlaySpeciesChoices";
import { buildScenario } from "@/lib/dev-scenarios";
import { useCharacterStore } from "@/stores/characterStore";
import { Button, Dialog } from "@/ui";

beforeEach(() => {
  // jsdom's <dialog> has no showModal: open it, focusing nothing (the native one
  // would focus the first control in the tree, which a footer may come before).
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(() => useCharacterStore.getState().setCharacter(null));

describe("Dialog's first focus", () => {
  it("goes to the ✕, never to a footer button", () => {
    render(
      <Dialog
        open
        onClose={() => {}}
        title="Choices to finish"
        closeLabel="Close"
        actions={
          <>
            <Button>Cancel</Button>
            <Button kind="primary" disabled>
              Save
            </Button>
          </>
        }
      >
        <p>Pick one.</p>
      </Dialog>
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });
});

describe("a Save that waits says why", () => {
  it("names the missing subclass until one is picked", () => {
    const doc = buildScenario({
      name: "Late Thief",
      raceId: "halfling",
      background: "",
      classId: "rogue",
      level: 6,
      abilityScores: { STR: 10, DEX: 16, CON: 14, INT: 12, WIS: 12, CHA: 10 },
      skills: { stealth: "proficient", perception: "proficient" },
    });
    useCharacterStore.getState().setCharacter({ ...doc, id: "late-thief" });
    const live = useCharacterStore.getState().character;
    if (!live) throw new Error("no character");
    render(<PlaySpeciesChoices doc={live} locale="en" readonly={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByText("Choose a subclass to save")).toBeTruthy();
    // a screen reader hears the reason on the Save it explains
    const save = screen.getByRole("button", { name: "Save" });
    const why = document.getElementById(save.getAttribute("aria-describedby") ?? "");
    expect(why?.textContent).toBe("Choose a subclass to save");
    fireEvent.click(screen.getByRole("button", { name: /^Thief/ }));
    expect(screen.queryByText("Choose a subclass to save")).toBeNull();
  });
});
