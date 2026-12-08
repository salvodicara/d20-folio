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
import { levelUpAsks, NO_ANSWERS } from "@/domains/leveling/level-up-asks";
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

  it("Expertise at a level that raises the proficiency bonus reads the new level", () => {
    // A Bard 8 (bonus +3) reaching 9 (bonus +4): Acrobatics, DEX 16, is +7 at level 9
    // and +11 with Expertise, never the level-8 sheet's +6 → +9 (browser check).
    const bard8 = {
      ...MOCK_CHARACTER,
      character: {
        ...MOCK_CHARACTER.character,
        classes: [{ classId: "bard", subclassId: "college-of-lore", level: 8 }],
      },
    };
    const row = levelUpAsks(bard8, "bard", NO_ANSWERS, "en").rows.find(
      (r) => r.key === "expertise"
    );
    expect(row?.options.find((o) => o.id === "acrobatics")?.note).toBe("DEX · +7 → +11");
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
    // read after the name, by every screen reader (aria-describedby)
    expect(screen.getByRole("button", { description: "DEX · +7 → +11" })).toBe(chip);
  });

  it("a picker whose every option has numbers marks itself to lay them out as rows", () => {
    // on a phone the numbers line up in one column to compare (browser check)
    const { rerender } = render(
      <PickGrid
        label="Expertise"
        options={[
          { id: "acrobatics", label: "Acrobatics", note: "DEX · +7 → +11" },
          { id: "history", label: "History", note: "INT · +6 → +10" },
        ]}
        picked={[]}
        chips
        locale="en"
        onToggle={() => {}}
      />
    );
    expect(
      screen.getByRole("group", { name: "Expertise" }).hasAttribute("data-numbered")
    ).toBe(true);
    rerender(
      <PickGrid
        label="Expertise"
        options={[{ id: "acrobatics", label: "Acrobatics" }]}
        picked={[]}
        chips
        locale="en"
        onToggle={() => {}}
      />
    );
    expect(
      screen.getByRole("group", { name: "Expertise" }).hasAttribute("data-numbered")
    ).toBe(false);
  });

  it("a chip's number after the pick stands apart from the number before it", () => {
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
    expect(chip.querySelector(".f-chip-to")?.textContent).toBe("+11");
    expect(chip.textContent).toContain("DEX · +7 → +11");
  });

  it("an option that cannot be taken stays in its place, greyed out", () => {
    const onToggle = vi.fn();
    render(
      <PickGrid
        label="Ability"
        options={[
          { id: "STR", label: "Strength", note: "8 → 10" },
          { id: "INT", label: "Intelligence", note: "20 · max", disabled: true },
        ]}
        picked={[]}
        chips
        locale="en"
        onToggle={onToggle}
      />
    );
    const int = screen.getByRole("button", { name: "Intelligence" });
    expect(int.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(int);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("chips with a count say how many are picked", () => {
    render(
      <PickGrid
        label="Expertise"
        options={[{ id: "acrobatics", label: "Acrobatics" }]}
        picked={[]}
        chips
        count={1}
        locale="en"
        onToggle={() => {}}
      />
    );
    expect(screen.getByText("Picked: 0 of 1")).toBeTruthy();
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
    expect(screen.getByRole("button", { description: "8 → 10" })).toBe(tile);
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
    // a borrowed painting reads as a stand-in, so it never looks recommended
    expect(screen.getAllByTestId("crest")[0]?.parentElement?.className).toBe(
      "f-art-stand"
    );
  });
});
