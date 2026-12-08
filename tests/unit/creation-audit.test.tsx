/**
 * The new-UI audit of creation (2026-12-07, #1489, #1490, #1492), on D&D Beyond's
 * builder:
 *
 *   - a pick's explanation and its own choices open in place, right under the picked
 *     row (never under a list that scrolls on its own);
 *   - a waiting «Next» names the open choice by its own label;
 *   - the starting equipment names each package by what it is, never «Option A/B»;
 *   - from the abilities step the summary shows all six scores.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { CreationScreen } from "@/domains/creation/ui/CreationScreen";

vi.mock("@/lib/firebase", () => ({ db: {} }));

function renderScreen() {
  const router = createMemoryRouter(
    [
      { path: "/characters/new", element: <CreationScreen /> },
      { path: "*", element: null },
    ],
    { initialEntries: ["/characters/new"] }
  );
  return render(<RouterProvider router={router} />);
}

const next = () => screen.getByRole("button", { name: "Next" });

function toSpecies() {
  renderScreen();
  fireEvent.click(screen.getByRole("button", { name: "Cleric" }));
  fireEvent.click(next());
  fireEvent.click(screen.getByRole("button", { name: /^Acolyte/ }));
}

describe("creation: a pick opens in place", () => {
  it("the background's explanation sits right under the picked row", () => {
    toSpecies();
    const row = screen.getByRole("button", { name: /^Acolyte/ });
    const after = row.nextElementSibling;
    expect(after?.classList.contains("f-create-pitch")).toBe(true);
  });

  it("the species' own choice sits under it, and Next names that choice", () => {
    toSpecies();
    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: /^Elf/ }));
    const row = screen.getByRole("button", { name: /^Elf/ });
    const open = row.nextElementSibling as HTMLElement | null;
    expect(open?.classList.contains("f-create-open")).toBe(true);
    // the owed choice's own label (the explanation above it has its fact labels)
    const label = open?.querySelector(":scope > .f-ask > .f-lbl")?.textContent ?? "";
    expect(label).not.toBe("");
    const foot = next().parentElement as HTMLElement;
    // the hint leads there: the open choice's first option takes the focus
    Element.prototype.scrollIntoView = () => {};
    fireEvent.click(within(foot).getByRole("button", { name: `Choose: ${label}.` }));
    expect(open?.contains(document.activeElement)).toBe(true);
  });
});

describe("creation: the opened species, in order and owed first", () => {
  it("what the species still owes comes first under its row, its explanation after", () => {
    toSpecies();
    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: /^Elf/ }));
    const open = document.getElementById("create-open");
    // the reason «Next» waits is in sight first; the traits to read come after it
    expect(open?.firstElementChild?.classList.contains("f-ask")).toBe(true);
    expect(open?.lastElementChild?.classList.contains("f-create-pitch")).toBe(true);
  });

  it("the picked row keeps its column: only its opened panel spans the list", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      ""
    );
    // a spanning row would let the dense grid pull the next row above it (A, C, B)
    expect(css).not.toMatch(/:has\(\+ \.f-create-open\)\s*\{[^}]*grid-column/);
    expect(css).toMatch(/\.f-create-open\s*\{[^}]*grid-column:\s*1 \/ -1/);
  });

  it("a phone's drawer never caps its facts: the cap would widen it past the screen", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      ""
    );
    // an auto-fit grid with a max-width counts its tracks from that width when the
    // drawer sizes to its content: two 220 px facts made a 390 px phone 515 px wide
    const top = css.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "");
    expect(top).not.toMatch(/\.f-create-open \.f-create-pitch-facts\s*\{[^}]*max-width/);
  });

  it("an answered question's «Modifica» keeps its size beside a long title", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8");
    expect(css).toMatch(/\.f-lvl-sec > h4 > \.f-btn\s*\{[^}]*flex-shrink:\s*0/);
  });
});

describe("creation: a waiting «Next» on «Choices» names its question", () => {
  it("names the first owed question and leads to it, as the species step does", () => {
    toSpecies();
    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: /^Dwarf/ }));
    fireEvent.click(next()); // Abilities
    fireEvent.click(next()); // Choices: the Cleric's Divine Order is owed
    const foot = next().parentElement as HTMLElement;
    Element.prototype.scrollIntoView = () => {};
    fireEvent.click(within(foot).getByRole("button", { name: "Choose: Divine Order." }));
    const owed = document.querySelector("[data-owed]");
    expect(owed?.textContent).toContain("Divine Order");
    expect(owed?.contains(document.activeElement)).toBe(true);
  });
});

describe("creation: equipment and scores, named", () => {
  it("names each package by what it is, and the summary shows six scores", () => {
    toSpecies();
    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: /^Dwarf/ }));
    fireEvent.click(next());
    const sum = screen.getByText("Character").closest("section") ?? document.body;
    expect(sum.querySelectorAll(".f-lvl-abil > div")).toHaveLength(6);
    fireEvent.click(next());
    // «Choices»: ready-made, but the Cleric's Divine Order is the player's to pick
    const order = document.querySelector<HTMLElement>(
      '.f-create-step .f-chips button[aria-pressed="false"]'
    );
    if (order) fireEvent.click(order);
    fireEvent.click(next());
    expect(screen.queryByText(/^Option [A-Z]/)).toBeNull();
    expect(screen.getAllByText(/^Coins only · \d+ gp$/).length).toBeGreaterThan(0);
  });
});

describe("creation: a waiting «Next» stays reachable and says what is owed", () => {
  it("is focusable (aria-disabled, never disabled) and described by the owed hint", () => {
    toSpecies();
    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: /^Elf/ }));
    const button = next();
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
    const id = button.getAttribute("aria-describedby");
    expect(id).toBeTruthy();
    const hint = document.getElementById(id ?? "");
    // the description is the visible hint beside it, naming the owed choice
    expect(hint?.textContent.trim()).not.toBe("");
    const foot = button.parentElement as HTMLElement;
    expect(foot.contains(hint)).toBe(true);
  });
});
