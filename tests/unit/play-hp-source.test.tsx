/**
 * «Damage and healing» on the new sheet names the source of a hit when the character
 * resists one (#1613; the classic HP popover's source chip, e.g. a subclass's
 * resistance to damage from spells): the part carries the source to Damage, and the
 * note halves it. The hook is wrapped so the character resists spells; the real hook
 * does the rest.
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

const applied = vi.fn();
vi.mock("@/features/character/molecules/use-hp-controls", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/features/character/molecules/use-hp-controls")
    >();
  return {
    ...actual,
    useHpControls: () => {
      const real = actual.useHpControls();
      return {
        ...real,
        defenses: { ...real.defenses, sourceResistances: new Set(["spell"]) },
        resistedSources: ["spell"],
        handleApplyDamage: applied,
      };
    },
  };
});

import i18n from "@/i18n";
import { PlayHp } from "@/domains/play/ui/PlayHp";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  applied.mockReset();
  await i18n.changeLanguage("en");
});

function open() {
  const doc = makeCharacterDoc(
    { classId: "wizard", level: 10, hp: { max: 52 } },
    { hp: { current: 40, temp: 0 } }
  );
  useCharacterStore.setState({ character: doc, readonly: false });
  render(<PlayHp doc={doc} locale="en" onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText("How many hit points?"), {
    target: { value: "12" },
  });
}

describe("PlayHp — the source of a hit", () => {
  it("«Spells» marks the part, Damage sends the source, and the note halves it", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Spells" }));
    expect(screen.getByText(/go from 40 to 34/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(applied).toHaveBeenCalledWith([{ amount: 12, source: "spell" }], {
      crit: false,
    });
  });

  it("each staged part keeps its own source", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Slashing" }));
    fireEvent.click(screen.getByRole("button", { name: "Spells" }));
    fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(applied).toHaveBeenCalledWith(
      [{ amount: 12, type: "slashing", source: "spell" }, { amount: 5 }],
      { crit: false }
    );
  });
});
