/**
 * «Damage and healing» on the new sheet takes a hit in several parts (#1613), as the
 * classic HP popover stages them: «Add another» keeps the part typed so far, each part
 * meets the character's own defenses, and Damage commits every part together.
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

/** A fighter resistant to fire (a build override), 40 of 44 HP. */
function fireResistant() {
  const doc = makeCharacterDoc(
    { classId: "fighter", level: 5, hp: { max: 44 } },
    { hp: { current: 40, temp: 0 } }
  );
  doc.character.damageResistanceOverrides = { fire: true };
  useCharacterStore.setState({ character: doc, readonly: false });
  return doc;
}

const live = () => useCharacterStore.getState().character?.session;
const amount = (value: string) =>
  fireEvent.change(screen.getByLabelText(/hit points\?|punti ferita\?/), {
    target: { value },
  });

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  await i18n.changeLanguage("en");
});

describe("PlayHp — a hit in several parts", () => {
  it("8 slashing + 14 fire (resisted): the parts show their math and 15 is taken", () => {
    render(<PlayHp doc={fireResistant()} locale="en" onClose={() => {}} />);
    amount("8");
    fireEvent.click(screen.getByRole("button", { name: "Slashing" }));
    fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    expect(screen.getByText("Slashing · 8 → 8")).toBeTruthy();
    amount("14");
    fireEvent.click(screen.getByRole("button", { name: "Fire" }));
    expect(screen.getByText("Total: 22 → 15")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live()?.hp.current).toBe(25);
  });

  it("a part entered by mistake is removed before Damage", () => {
    render(<PlayHp doc={fireResistant()} locale="en" onClose={() => {}} />);
    amount("8");
    fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Untyped damage" }));
    amount("5");
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live()?.hp.current).toBe(35);
  });

  it("the parts alone are enough: Damage works with the field empty", () => {
    render(<PlayHp doc={fireResistant()} locale="en" onClose={() => {}} />);
    amount("10");
    fireEvent.click(screen.getByRole("button", { name: "Fire" }));
    fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live()?.hp.current).toBe(35);
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    render(<PlayHp doc={fireResistant()} locale="it" onClose={() => {}} />);
    amount("6");
    fireEvent.click(screen.getByRole("button", { name: "Aggiungi altro" }));
    expect(screen.getByText("Senza tipo · 6 → 6")).toBeTruthy();
  });
});
