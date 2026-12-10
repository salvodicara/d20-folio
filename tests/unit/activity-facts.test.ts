/**
 * #1680 part 2: «What do I roll for this?» answered for a real character. The facts
 * come from the sheet's own derivations (the skill rows, the roll state, the spells,
 * the speeds), so the answer's numbers are the numbers the sheet shows. The one new
 * piece of math, a plain ability check and a tool check, is pinned to the skill math.
 */
import { describe, expect, it } from "vitest";

import { ACTIVITY_CHECKS } from "@/data/activity-checks";
import { answerActivity } from "@/lib/views/activity-checks";
import { activityFactsFor } from "@/lib/views/activity-facts";
import { plainCheckBonus } from "@/lib/views/plain-check-bonus";
import { sheetNumbers } from "@/lib/views/sheet-numbers";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const entry = (id: string) => {
  const found = ACTIVITY_CHECKS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no activity ${id}`);
  return found;
};
const answer = (doc: CharacterDoc, id: string) =>
  answerActivity(entry(id), activityFactsFor(doc));
const sheetSkill = (doc: CharacterDoc, id: string) =>
  sheetNumbers(doc).skills.find((skill) => skill.id === id)?.total;

const rogue = (session: Parameters<typeof makeCharacterDoc>[1] = {}) =>
  makeCharacterDoc(
    {
      classId: "rogue",
      level: 5,
      abilityScores: { STR: 10, DEX: 16, CON: 12, INT: 12, WIS: 10, CHA: 14 },
      skills: { stealth: "expertise" },
      toolProficiencyIds: ["thieves-tools"],
    },
    session
  );

describe("a plain ability check", () => {
  it("is the skill math with no proficiency: equal to an untrained skill of the ability", () => {
    const doc = rogue({ exhaustion: 2 });
    // Sleight of Hand is DEX and untrained here.
    expect(plainCheckBonus(doc, "DEX", false)).toBe(sheetSkill(doc, "sleight-of-hand"));
    expect(plainCheckBonus(doc, "STR", false)).toBe(sheetSkill(doc, "athletics"));
  });

  it("a tool the character is proficient with adds the Proficiency Bonus", () => {
    const doc = rogue();
    expect(plainCheckBonus(doc, "DEX", true)).toBe(
      plainCheckBonus(doc, "DEX", false) + 3
    );
  });
});

describe("the answer for a real character", () => {
  it("a skill's bonus is the sheet's own number, Exhaustion included", () => {
    const doc = rogue({ exhaustion: 1 });
    expect(answer(doc, "hide").checks[0]?.bonus).toBe(sheetSkill(doc, "stealth"));
  });

  it("picking a lock uses the tool when the character has it, else the plain check", () => {
    const doc = rogue();
    expect(answer(doc, "pick-lock").checks[0]?.bonus).toBe(
      plainCheckBonus(doc, "DEX", true)
    );
    const untrained = makeCharacterDoc({ classId: "fighter", level: 5 });
    expect(answer(untrained, "pick-lock").checks[0]?.bonus).toBe(
      plainCheckBonus(untrained, "DEX", false)
    );
  });

  it("a condition's Disadvantage reaches the check, with its source", () => {
    const poisoned = rogue({ conditions: ["poisoned"] });
    const check = answer(poisoned, "hide").checks[0];
    expect(check?.rollState.state).toBe("disadvantage");
    expect(check?.rollState.sources.map((source) => source.sourceId)).toContain(
      "poisoned"
    );
    expect(answer(rogue(), "hide").checks[0]?.rollState.state).toBe("none");
  });

  it("names a helping spell as castable only when the character can cast it", () => {
    const fighter = makeCharacterDoc({ classId: "fighter", level: 5 });
    expect(answer(fighter, "climb").spells).toContainEqual({
      id: "spider-climb",
      castable: false,
    });
    const wizard = makeCharacterDoc({
      classId: "wizard",
      level: 5,
      spells: [{ srdId: "spider-climb", prepared: true }],
    });
    wizard.character.spellSlots = [{ level: 2, total: 3 }];
    wizard.session.spellSlots = {};
    expect(answer(wizard, "climb").spells).toContainEqual({
      id: "spider-climb",
      castable: true,
    });
    wizard.session.spellSlots = { "2": { used: 3 } };
    wizard.character.spellSlots = [{ level: 2, total: 3 }];
    expect(answer(wizard, "climb").spells).toContainEqual({
      id: "spider-climb",
      castable: false,
    });
  });

  it("a known cantrip is castable", () => {
    const cleric = makeCharacterDoc({
      classId: "cleric",
      level: 1,
      spells: [{ srdId: "guidance", prepared: true }],
    });
    expect(answer(cleric, "hide").spells).toContainEqual({
      id: "guidance",
      castable: true,
    });
  });
});
