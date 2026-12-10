/**
 * «Movimento» on the new sheet (#1612): the movement is spent a 5-ft step at a time,
 * Difficult Terrain doubles a step's cost, and both write the combat store the
 * classic tracker reads, so the two sheets share one turn.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen } from "@testing-library/react";

import { PlayMovementDialog } from "@/domains/play/ui/PlayMovement";
import i18n from "@/i18n";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { makeCharacterDoc } from "./_helpers";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

beforeEach(async () => {
  await i18n.changeLanguage("en");
  useCharacterStore
    .getState()
    .setCharacter(makeCharacterDoc({ classId: "fighter", level: 3 }));
  useCombatStore.setState({
    movementUsedFt: 0,
    difficultTerrain: false,
    movementLocked: false,
  });
});

const show = (speedZero = false) =>
  render(
    <PlayMovementDialog
      budgetFt={30}
      speedZero={speedZero}
      locale="en"
      onClose={() => {}}
    />
  );

describe("PlayMovementDialog", () => {
  it("spends and takes back 5 ft, and shows what is left", () => {
    show();
    expect(screen.getByRole("status").textContent).toBe("30 ft of 30 ft remaining");
    fireEvent.click(screen.getByRole("button", { name: "Move 5 ft" }));
    fireEvent.click(screen.getByRole("button", { name: "Move 5 ft" }));
    expect(useCombatStore.getState().movementUsedFt).toBe(10);
    expect(screen.getByRole("status").textContent).toBe("20 ft of 30 ft remaining");
    fireEvent.click(screen.getByRole("button", { name: "Take back 5 ft" }));
    expect(useCombatStore.getState().movementUsedFt).toBe(5);
  });

  it("Difficult Terrain makes a step cost double, in the shared store", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Difficult terrain/ }));
    expect(useCombatStore.getState().difficultTerrain).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Move 5 ft" }));
    expect(useCombatStore.getState().movementUsedFt).toBe(10);
  });

  it("a held character (Speed 0) cannot move", () => {
    show(true);
    expect(screen.getByRole("status").textContent).toBe("Speed 0");
    fireEvent.click(screen.getByRole("button", { name: "Move 5 ft" }));
    expect(useCombatStore.getState().movementUsedFt).toBe(0);
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    render(
      <PlayMovementDialog
        budgetFt={30}
        speedZero={false}
        locale="it"
        onClose={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Muovi di 1,5 m" }));
    expect(useCombatStore.getState().movementUsedFt).toBe(5);
    expect(screen.getByRole("status").textContent).toBe("7,5 m di 9 m rimanenti");
  });
});
