/**
 * The new sheet's «Damage and healing» has the fall preset (SRD «Falling»), as the
 * classic HP popover has (parity checklist #23): the distance names the d6 to roll
 * (1d6 per 10 ft, at most 20d6), the rolled total applies as Bludgeoning, and a fall
 * that hurts lands the character Prone.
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

import i18n from "@/i18n";
import { PlayHp } from "@/domains/play/ui/PlayHp";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

function standing() {
  const doc = makeCharacterDoc(
    { classId: "fighter", level: 5, hp: { max: 44 } },
    { hp: { current: 40, temp: 0 } }
  );
  useCharacterStore.setState({ character: doc, readonly: false });
  return doc;
}

const live = () => useCharacterStore.getState().character?.session;

function openFall(distance: string) {
  render(<PlayHp doc={standing()} locale="en" onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Fall" }));
  fireEvent.change(screen.getByLabelText("Distance fallen (ft)"), {
    target: { value: distance },
  });
}

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  await i18n.changeLanguage("en");
});

describe("PlayHp — the fall preset", () => {
  it("30 ft names 3d6 to roll", () => {
    openFall("30");
    expect(screen.getByText("3d6 bludgeoning")).toBeTruthy();
  });

  it("the rolled total applies as damage, and the character lands Prone", () => {
    openFall("30");
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "11" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live()?.hp.current).toBe(29);
    expect(live()?.conditions).toContain("prone");
  });

  it("a total no 3d6 can roll is refused", () => {
    openFall("30");
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "19" },
    });
    const damage = screen.getByRole("button", { name: "Damage" });
    expect(damage.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(damage);
    expect(live()?.hp.current).toBe(40);
  });

  it("with «Land Prone» off, no Prone", () => {
    openFall("30");
    fireEvent.click(screen.getByRole("button", { name: "Land Prone" }));
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "8" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live()?.hp.current).toBe(32);
    expect(live()?.conditions ?? []).not.toContain("prone");
  });
});
