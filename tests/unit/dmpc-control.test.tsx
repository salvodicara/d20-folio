/**
 * The DM plays a character too (the classic «Collega un personaggio (facoltativo)»): on
 * the new Gruppo tab the DM picks one of their own characters, or lets it go; nothing
 * changes mid-fight.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ db: {} }));

import { dmpcFootShown } from "@/domains/campaign/dmpc-foot";
import { DmpcControl } from "@/domains/campaign/ui/DmpcControl";

const roster = [
  { id: "c1", character: { name: "Vesper" } },
  { id: "c2", character: { name: "Orrin" } },
] as never;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

describe("the DM's own character", () => {
  it("the DM picks one of their characters", () => {
    const onAttach = vi.fn();
    render(
      <DmpcControl
        characterId={null}
        roster={roster}
        inCombat={false}
        onAttach={onAttach}
      />
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Attach a character (optional)" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Orrin" }));
    expect(onAttach).toHaveBeenCalledWith("c2");
  });

  it("an attached one can be let go", () => {
    const onAttach = vi.fn();
    render(
      <DmpcControl
        characterId="c1"
        name="Vesper"
        roster={roster}
        inCombat={false}
        onAttach={onAttach}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Detach Vesper" }));
    expect(onAttach).toHaveBeenCalledWith("");
  });

  it("Gruppo draws the control's footer only when it holds the control", () => {
    // a player with no character attaches from their own row: no footer box at all
    expect(dmpcFootShown({ isDm: false, hasCharacter: false, inFight: false })).toBe(
      false
    );
    expect(dmpcFootShown({ isDm: false, hasCharacter: false, inFight: true })).toBe(
      false
    );
    // a player once attached swaps or detaches from the footer, between fights
    expect(dmpcFootShown({ isDm: false, hasCharacter: true, inFight: false })).toBe(true);
    expect(dmpcFootShown({ isDm: false, hasCharacter: true, inFight: true })).toBe(false);
    // the DM sees it between fights; mid-fight it has nothing to say
    expect(dmpcFootShown({ isDm: true, hasCharacter: false, inFight: false })).toBe(true);
    expect(dmpcFootShown({ isDm: true, hasCharacter: true, inFight: true })).toBe(false);
  });

  it("nothing changes mid-fight", () => {
    render(
      <DmpcControl characterId={null} roster={roster} inCombat onAttach={() => {}} />
    );
    expect(
      screen.queryByRole("button", { name: "Attach a character (optional)" })
    ).toBeNull();
  });

  it("a player attaches their own character, with their own words", () => {
    const onAttach = vi.fn();
    render(
      <DmpcControl
        characterId={null}
        roster={roster}
        inCombat={false}
        attachLabel="Attach your character"
        onAttach={onAttach}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Attach your character" }));
    fireEvent.click(screen.getByRole("button", { name: "Vesper" }));
    expect(onAttach).toHaveBeenCalledWith("c1");
  });

  it("an attached character can be swapped for another", () => {
    const onAttach = vi.fn();
    render(
      <DmpcControl
        characterId="c1"
        name="Vesper"
        roster={roster}
        inCombat={false}
        onAttach={onAttach}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Change character" }));
    // the one attached now is not offered again
    expect(screen.queryByRole("button", { name: "Vesper" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Orrin" }));
    expect(onAttach).toHaveBeenCalledWith("c2");
  });
});
