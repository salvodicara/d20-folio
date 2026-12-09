/**
 * The fight panel's foot (#1501, #1502). On a phone it is one sticky bar at the
 * thumb: «‹» back and the lit «Turno successivo», with the rarer actions behind «⋮»
 * (Foundry's tracker pins previous / next at its foot). A player who has to roll sees
 * «Tira l'iniziativa» as the lit action, never as a secondary beside «Fine scontro».
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import type { FightControls } from "@/domains/combat/fight-controls";
import { FightFoot } from "@/domains/combat/ui/FightFoot";

const none: FightControls = {
  roll: false,
  rollMissing: false,
  pass: false,
  back: false,
  end: false,
  reopen: false,
  suggestEnd: null,
};
const actions = () => ({
  pass: vi.fn(),
  back: vi.fn(),
  roll: vi.fn(),
  rollMissing: vi.fn(),
  end: vi.fn(),
});
const kind = (name: string | RegExp) =>
  screen.getByRole("button", { name }).getAttribute("data-kind");

describe("the fight foot", () => {
  it("phone, the DM's turn: back and the lit next turn, the rest behind «⋮»", () => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
    const a = actions();
    const { container } = render(
      <FightFoot
        phone
        controls={{ ...none, pass: true, back: true, rollMissing: true, end: true }}
        actions={a}
      />
    );
    const bar = container.querySelector(".f-fight-bar");
    expect(bar).not.toBeNull();
    const shown = within(bar as HTMLElement)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(shown).toEqual(["Back one turn", "Next turn", "More fight actions"]);
    expect(kind("Next turn")).toBe("primary");
    fireEvent.click(screen.getByRole("button", { name: "More fight actions" }));
    fireEvent.click(screen.getByRole("button", { name: "End fight" }));
    expect(a.end).toHaveBeenCalledOnce();
  });

  it("laptop: every action in the row, the lit one first", () => {
    render(
      <FightFoot
        controls={{ ...none, pass: true, back: true, end: true }}
        actions={actions()}
      />
    );
    expect(kind("Next turn")).toBe("primary");
    expect(screen.getByRole("button", { name: "End fight" })).toBeTruthy();
  });

  it.each([false, true])(
    "a player who must roll gets the lit roll (phone: %s)",
    (phone) => {
      render(
        <FightFoot
          phone={phone}
          controls={{ ...none, roll: true, end: true }}
          actions={actions()}
        />
      );
      expect(kind("Roll initiative")).toBe("primary");
    }
  );

  it.each([false, true])(
    "the player's own «Sit out» is a rarer action: in the row, or behind «⋮» (phone: %s)",
    (phone) => {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.open = true;
      };
      const run = vi.fn();
      render(
        <FightFoot
          phone={phone}
          controls={{ ...none, pass: true, end: true }}
          actions={actions()}
          more={[{ key: "sitOut", label: "Sit out", run }]}
        />
      );
      if (phone) {
        expect(screen.queryByRole("button", { name: "Sit out" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "More fight actions" }));
      }
      fireEvent.click(screen.getByRole("button", { name: "Sit out" }));
      expect(run).toHaveBeenCalledOnce();
    }
  );
});
