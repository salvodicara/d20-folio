/**
 * The Scontro tab's «Tira l'iniziativa» (rehearsal, 2026-11-13): the dialog showed «+0»
 * until the party's sheets were read, and a roll confirmed then was ordered and
 * reported without the bonus. While the bonus is not known the dialog says so and
 * «Conferma» waits; once known it shows it and the total.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RollDialog } from "@/domains/combat/ui/FightActions";

describe("the initiative roll dialog", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  it("bonus not known yet: no +0, and Confirm waits", () => {
    const onRoll = vi.fn();
    render(<RollDialog bonus={null} onClose={() => {}} onRoll={onRoll} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12" } });
    expect(screen.queryByText(/\+0/)).toBeNull();
    expect(screen.getByText(/Reading the party/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onRoll).not.toHaveBeenCalled();
  });

  it("bonus known: the total with it, and Confirm rolls", () => {
    const onRoll = vi.fn();
    render(<RollDialog bonus={3} onClose={() => {}} onRoll={onRoll} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12" } });
    expect(screen.getByText(/With your bonus \(\+3\): 15/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onRoll).toHaveBeenCalledWith(12);
  });
});

describe("the initiative roll dialog's Advantage and Disadvantage", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  const roll = (
    mode: "advantage" | "disadvantage" | "none",
    preset?: "advantage" | "disadvantage"
  ) => ({ mode, surprised: false, onSurprise: () => {}, ...(preset ? { preset } : {}) });
  const chip = (name: string) => screen.getByRole("button", { name });
  const fields = () => screen.getAllByRole("spinbutton");
  const enter = (a: string, b: string) => {
    const [first, second] = fields();
    if (first) fireEvent.change(first, { target: { value: a } });
    if (second) fireEvent.change(second, { target: { value: b } });
  };

  it("a tap on «Advantage» asks for two d20s and keeps the higher", () => {
    const onRoll = vi.fn();
    render(
      <RollDialog bonus={2} roll={roll("none")} onClose={() => {}} onRoll={onRoll} />
    );
    expect(fields()).toHaveLength(1);
    fireEvent.click(chip("Advantage"));
    expect(chip("Advantage").getAttribute("aria-pressed")).toBe("true");
    enter("4", "15");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onRoll).toHaveBeenCalledWith(15);
  });

  it("the two chips are one choice: «Disadvantage» replaces «Advantage»", () => {
    const onRoll = vi.fn();
    render(
      <RollDialog bonus={2} roll={roll("none")} onClose={() => {}} onRoll={onRoll} />
    );
    fireEvent.click(chip("Advantage"));
    fireEvent.click(chip("Disadvantage"));
    expect(chip("Advantage").getAttribute("aria-pressed")).toBe("false");
    enter("4", "15");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onRoll).toHaveBeenCalledWith(4);
  });

  it("a stored classic override arrives pre-selected, and a tap clears it", () => {
    render(
      <RollDialog
        bonus={2}
        roll={roll("none", "advantage")}
        onClose={() => {}}
        onRoll={() => {}}
      />
    );
    expect(chip("Advantage").getAttribute("aria-pressed")).toBe("true");
    expect(fields()).toHaveLength(2);
    fireEvent.click(chip("Advantage"));
    expect(fields()).toHaveLength(1);
  });

  it("Advantage on a Disadvantaged roll (Surprised) cancels to one d20", () => {
    render(
      <RollDialog
        bonus={2}
        roll={roll("disadvantage")}
        onClose={() => {}}
        onRoll={() => {}}
      />
    );
    expect(fields()).toHaveLength(2);
    fireEvent.click(chip("Advantage"));
    expect(fields()).toHaveLength(1);
  });
});
