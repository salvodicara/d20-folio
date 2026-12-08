/**
 * The new Short Rest says what a Hit Die tap does (#1482, D&D Beyond's short rest):
 * a hint, each die with the Constitution it adds («d8 +4», the effective score, so an
 * Amulet of Health counts), and the Hit Points it leads to while the roll is not in yet.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlayRest } from "@/domains/play/ui/PlayRest";
import { ItemResourceCommandProvider } from "@/features/character/center/ItemResourceCommandProvider";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";

const doc = structuredClone(MOCK_CHARACTER);
doc.character.abilityScores = { ...doc.character.abilityScores, CON: 8 };
doc.character.equipment = [{ srdId: "amulet-of-health", equipped: true, attuned: true }];

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useCharacterStore.setState({ character: doc, loading: false, error: null });
});

function renderRest() {
  render(
    <ItemResourceCommandProvider>
      <PlayRest doc={doc} kind="short" locale="en" onClose={() => undefined} />
    </ItemResourceCommandProvider>
  );
}

describe("PlayRest: the Hit Dice tiles", () => {
  it("says what a tap does", () => {
    renderRest();
    expect(
      screen.getByText(/^Tap a die, then type what you rolled\. \d+ of \d+ available\.$/)
    ).toBeTruthy();
  });

  it("each die shows the effective Constitution it adds", () => {
    renderRest();
    const tiles = document.querySelectorAll(".f-rest-dice > *");
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) expect(tile.textContent).toMatch(/^d\d+Constitution \+4$/);
  });

  it("a picked die shows where the Hit Points go before the roll is typed", () => {
    renderRest();
    const die = document.querySelector<HTMLElement>(".f-rest-dice > *");
    if (!die) throw new Error("no Hit Die tile");
    fireEvent.click(die);
    // the lowest and highest one die can restore: d8 + 4 (effective CON) is 5 to 12
    const from = doc.session.hp.current;
    expect(
      screen.getByText(
        `Hit Points ${String(from)} → ${String(from + 5)}–${String(from + 12)}`
      )
    ).toBeTruthy();
  });
});
