/**
 * Picks show their numbers (#1483, D&D Beyond's ASI and skill picks): an Expertise
 * option says its ability and the bonus before and after («DES · +7 → +11»), an
 * ability option its score before and after («8 → 10», capped at 20), and a pick
 * without painted art wears the art its caller gives (a subclass: its class's crest),
 * never the generic feat ribbon. The option's name stays its accessible name.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({}));

import { PickGrid } from "@/domains/spells/ui/PickGrid";
import { abilityStep, expertiseStep } from "@/lib/views/pick-numbers";
import { MOCK_CHARACTER } from "@/lib/mock";
import { deriveSavesAndChecks } from "@/lib/views/saves-checks-view";

describe("the numbers a pick changes", () => {
  it("Expertise: the skill's ability and its bonus, before and with the pick", () => {
    expect(expertiseStep(MOCK_CHARACTER, "acrobatics")).toEqual({
      ability: "DEX",
      before: 7,
      after: 11,
    });
  });

  it("Expertise reads the sheet's own skill math", () => {
    const sheet = deriveSavesAndChecks(
      MOCK_CHARACTER.character,
      MOCK_CHARACTER.session
    ).skills.find((s) => s.id === "acrobatics");
    expect(expertiseStep(MOCK_CHARACTER, "acrobatics").before).toBe(sheet?.bonus);
  });

  it("an ability score rises by the step, never past 20", () => {
    expect(abilityStep(8, 2)).toEqual({ before: 8, after: 10 });
    expect(abilityStep(19, 2)).toEqual({ before: 19, after: 20 });
  });
});

describe("PickGrid draws each option's numbers", () => {
  it("a chip shows its note, and keeps its name as its accessible name", () => {
    render(
      <PickGrid
        label="Expertise"
        options={[{ id: "acrobatics", label: "Acrobatics", note: "DEX · +7 → +11" }]}
        picked={[]}
        chips
        locale="en"
        onToggle={() => {}}
      />
    );
    const chip = screen.getByRole("button", { name: "Acrobatics" });
    expect(chip.textContent).toContain("DEX · +7 → +11");
    expect(chip.getAttribute("aria-description")).toBe("DEX · +7 → +11");
  });

  it("a tile shows its note under its name", () => {
    render(
      <PickGrid
        label="Ability"
        options={[{ id: "STR", label: "Strength", note: "8 → 10" }]}
        picked={[]}
        locale="en"
        onToggle={() => {}}
      />
    );
    const tile = screen.getByRole("button", { name: "Strength" });
    expect(tile.textContent).toContain("8 → 10");
  });

  it("an option with no painted art wears the caller's fallback, not the ribbon", () => {
    const { container } = render(
      <PickGrid
        label="Subclass"
        options={[{ id: "no-such-subclass", label: "Some Path" }]}
        picked={[]}
        art="subclass"
        fallback={<span data-testid="crest" />}
        count={1}
        locale="en"
        onToggle={() => {}}
      />
    );
    // the painted file is missing: the image fails, the fallback shows
    for (const img of container.querySelectorAll("img")) fireEvent.error(img);
    expect(screen.getAllByTestId("crest").length).toBeGreaterThan(0);
  });
});
