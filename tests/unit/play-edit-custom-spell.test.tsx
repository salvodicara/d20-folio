/**
 * «Gestisci incantesimi» → «I miei» edits a homebrew spell (#1610), as the classic
 * card's inline edit does: «Modifica» opens the custom spell form on the spell, Save
 * stores only what changed, and undo puts the spell back as it was.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen, within } from "@testing-library/react";

import { PlayPrepare } from "@/domains/play/ui/PlayPrepare";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc, CustomSpell } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const live = () => useCharacterStore.getState().character as CharacterDoc;
const ward = (): CustomSpell =>
  live().character.spells.find((s) => "custom" in s) as CustomSpell;

const seed: CustomSpell = {
  custom: true,
  name: "Ember Ward",
  level: 2,
  school: "abjuration",
  castingTime: "action",
  range: "Self",
  components: { v: true, s: true, m: false },
  duration: "1 minute",
  concentration: true,
  description: "A ward of embers.",
  prepared: false,
  notes: "from the DM",
  instanceId: "sp-ember",
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

beforeEach(() => {
  useUndoStore.getState().clear();
  const doc = makeCharacterDoc({ classId: "wizard", level: 3 });
  doc.character.spells = [{ srdId: "magic-missile", prepared: true }, { ...seed }];
  useCharacterStore.setState({ character: doc, loading: false, error: null });
});

afterEach(() => void i18n.changeLanguage("en"));

/** «Manage spells» on the live sheet, as the Play screen passes it. */
function LivePrepare({ locale }: { locale: "en" | "it" }) {
  const doc = useCharacterStore((s) => s.character) as CharacterDoc;
  return <PlayPrepare doc={doc} locale={locale} onClose={() => undefined} />;
}

const openMine = (locale: "en" | "it" = "en") => {
  render(<LivePrepare locale={locale} />);
  fireEvent.click(
    screen.getByRole("tab", { name: locale === "it" ? "I tuoi" : "Your spells" })
  );
};

describe("editing a homebrew spell from «Manage spells»", () => {
  it("only a homebrew spell offers «Edit»", () => {
    openMine();
    expect(screen.getByRole("button", { name: "Edit: Ember Ward" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit: Magic Missile" })).toBeNull();
  });

  it("opens on the spell, saves only the change, and undo puts it back", () => {
    openMine();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Ember Ward" }));
    const name = screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
    expect(name.value).toBe("Ember Ward");
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    fireEvent.change(name, { target: { value: "Ember Shield" } });
    fireEvent.click(
      within(screen.getByRole("group", { name: "Level" })).getByRole("button", {
        name: "Level 3",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // what the form does not show stays: unprepared, the notes, its identity
    expect(ward()).toEqual({ ...seed, name: "Ember Shield", level: 3 });
    expect(screen.getByRole("button", { name: "Edit: Ember Shield" })).toBeTruthy();

    expect(useUndoStore.getState().undo()).toBe(true);
    expect(ward()).toEqual(seed);
  });

  it("«Back to the list» leaves the spell as it was", () => {
    openMine();
    fireEvent.click(screen.getByRole("button", { name: "Edit: Ember Ward" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Something else" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Back to the list" }));
    expect(ward()).toEqual(seed);
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    openMine("it");
    fireEvent.click(screen.getByRole("button", { name: "Modifica: Ember Ward" }));
    fireEvent.click(
      within(screen.getByRole("group", { name: "Livello" })).getByRole("button", {
        name: "Livello 1",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(ward().level).toBe(1);
    expect(useToastStore.getState().toasts.at(-1)?.message).toBe(
      "Incantesimo modificato: Ember Ward"
    );
  });
});
