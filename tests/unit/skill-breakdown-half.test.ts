/**
 * A skill a Bard is not proficient in still adds half the Proficiency Bonus (Jack of All
 * Trades). Its breakdown line says «half», never «Proficiency Bonus +2» under a
 * proficiency choice reading «None» (browser check of the build-edits bundle: the pane
 * now shows that choice beside the breakdown).
 */
import { describe, expect, it } from "vitest";

import { buildSkillBreakdown } from "@/lib/compute";

describe("a skill's half proficiency", () => {
  it("is labelled as half the bonus, with the half value", () => {
    const parts = buildSkillBreakdown({
      ability: "STR",
      abilityScore: 8,
      level: 9,
      proficiency: "halfProficiency",
    });
    const prof = parts.find((p) => "term" in p.label && p.label.term !== "abilities.STR");
    expect(prof).toMatchObject({
      value: 2,
      label: { term: "breakdown.halfProficiency" },
    });
  });
});
