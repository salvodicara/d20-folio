/**
 * An ability's base score on the new sheet (#1607). Pattern source: D&D Beyond's
 * «Manage ability scores» (base, bonuses and override as separate rows), and our
 * classic sheet's edit-mode score field.
 *
 * - `baseScorePatch` stores what the classic field stored: its code from `main` is
 *   copied here verbatim as the oracle (a CON change re-derives max HP, RA-22).
 * - The ability pane edits it, 1 to 30, with an undo; the total follows the bonuses.
 * - A read-only sheet shows no field.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen } from "@testing-library/react";

import { PlayNumberPane } from "@/domains/play/ui/PlayNumberPane";
import type { AbilityCode } from "@/data/types";
import { baseScorePatch } from "@/features/character/number-overrides";
import i18n from "@/i18n";
import { withConScore } from "@/lib/aggregate-character";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterData, CharacterDoc } from "@/types/character";

import { makeCharacterDoc } from "./_helpers";

/** The classic LeftHud score field's write, verbatim from `main`. */
function legacyPatch(charData: CharacterData, code: AbilityCode, v: number) {
  if (code === "CON") {
    const next = withConScore(charData, v);
    return { abilityScores: next.abilityScores, hp: next.hp };
  }
  const patch: Partial<CharacterData> = {
    abilityScores: { ...charData.abilityScores, [code]: v },
  };
  return patch;
}

const scores = { STR: 14, DEX: 12, CON: 13, INT: 10, WIS: 10, CHA: 10 };
const fighter = (): CharacterDoc =>
  makeCharacterDoc({ classId: "fighter", level: 5, abilityScores: scores });

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useUndoStore.getState().clear();
  await i18n.changeLanguage("en");
});

describe("baseScorePatch", () => {
  it.each([
    ["STR", 17],
    ["DEX", 8],
    ["CON", 16],
    ["CON", 8],
    ["CHA", 30],
  ] as const)("%s → %i stores what the classic field stored", (code, v) => {
    const c = fighter().character;
    expect(JSON.stringify(baseScorePatch(c, code, v))).toBe(
      JSON.stringify(legacyPatch(c, code, v))
    );
  });

  it("a CON change moves the max HP across every level", () => {
    const c = fighter().character;
    // CON 13 → 16: the modifier goes +1 → +3, so +2 HP at each of the 5 levels
    const at = (con: number) => baseScorePatch(c, "CON", con).hp?.max ?? 0;
    expect(at(16) - at(13)).toBe(5 * 2);
  });
});

const live = () => useCharacterStore.getState().character as CharacterDoc;

function pane(ability: AbilityCode, readonly = false, locale: "en" | "it" = "en") {
  const doc = fighter();
  useCharacterStore.setState({ character: doc, readonly });
  render(
    <PlayNumberPane
      numberKey={{ kind: "ability", ability }}
      doc={doc}
      locale={locale}
      readonly={readonly}
      onClose={() => undefined}
    />
  );
}

describe("the ability pane's base score", () => {
  it("saves 1–30 with an undo", () => {
    pane("STR");
    const field = screen.getByLabelText("Base score");
    expect((field as HTMLInputElement).value).toBe("14");
    fireEvent.change(field, { target: { value: "31" } });
    expect(
      screen
        .getByRole("button", { name: "Save: Base score" })
        .getAttribute("aria-disabled")
    ).toBe("true");
    fireEvent.change(field, { target: { value: "17" } });
    fireEvent.click(screen.getByRole("button", { name: "Save: Base score" }));
    expect(live().character.abilityScores.STR).toBe(17);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.abilityScores.STR).toBe(14);
  });

  it("a read-only sheet shows no field", () => {
    pane("STR", true);
    expect(screen.queryByLabelText("Base score")).toBeNull();
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    pane("DEX", false, "it");
    expect(screen.getByLabelText("Punteggio base")).toBeTruthy();
  });
});
