/**
 * The Speed pane lists the character's other movement (inventory gap #15). Pattern
 * source: D&D Beyond's Speed pane, which lists every speed the character has (Walking,
 * Fly, Swim, Climb, Burrow), and our classic sheet's rail, which adds the jumps.
 *
 * - Only the speeds the character has: a Thief's Second-Story Work gives a Climb Speed
 *   equal to the walking Speed (SRD 5.2.1), so a 30-ft Thief climbs 30 ft and has no
 *   Fly or Swim row.
 * - The jumps (SRD 5.2.1 rules glossary): with a 10-ft running start a Long Jump covers
 *   feet equal to the Strength score and a High Jump 3 + the Strength modifier; from a
 *   standstill, half. STR 14 → 14 ft (7 ft standing) and 5 ft (2.5 ft standing).
 * - Metres on an Italian sheet, as the walking Speed is.
 * - Only the Speed pane shows them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { render, screen, within } from "@testing-library/react";

import { PlayNumberPane } from "@/domains/play/ui/PlayNumberPane";
import i18n from "@/i18n";
import type { CharacterDoc } from "@/types/character";

import { makeCharacterDoc } from "./_helpers";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

const scores = { STR: 14, DEX: 12, CON: 10, INT: 10, WIS: 10, CHA: 10 };

const thief = (): CharacterDoc =>
  makeCharacterDoc({
    classId: "rogue",
    subclassId: "thief",
    level: 3,
    abilityScores: scores,
    features: [{ srdId: "rogue-thief-second-story-work" }],
  });

function movement(
  doc: CharacterDoc,
  locale: "en" | "it" = "en",
  kind: "speed" | "ac" = "speed"
) {
  render(
    <PlayNumberPane
      numberKey={{ kind }}
      doc={doc}
      locale={locale}
      readonly
      onClose={() => undefined}
    />
  );
  return screen.queryByRole("list", { name: locale === "it" ? "Movimento" : "Movement" });
}

const rows = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((li) => li.textContent);

describe("the Speed pane's other movement", () => {
  it("lists the speeds the character has and the jumps, running and standing", () => {
    const list = movement(thief());
    expect(list).not.toBeNull();
    expect(rows(list as HTMLElement)).toEqual([
      "Climb30 ft",
      "Long Jump14 ft · 7 ft standing",
      "High Jump5 ft · 2.5 ft standing",
    ]);
  });

  it("a character with no other speed still has the jumps", () => {
    const list = movement(makeCharacterDoc({ abilityScores: scores }));
    expect(rows(list as HTMLElement)).toEqual([
      "Long Jump14 ft · 7 ft standing",
      "High Jump5 ft · 2.5 ft standing",
    ]);
  });

  it("reads in metres on an Italian sheet", async () => {
    await i18n.changeLanguage("it");
    try {
      const list = movement(thief(), "it");
      expect(rows(list as HTMLElement)).toEqual([
        "Scalata9 m",
        "Salto in Lungo4,2 m · 2,1 m da fermo",
        "Salto in Alto1,5 m · 0,8 m da fermo",
      ]);
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("only the Speed pane shows it", () => {
    expect(movement(thief(), "en", "ac")).toBeNull();
  });
});
