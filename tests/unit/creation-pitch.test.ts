/**
 * #1491: the Background and Specie steps describe the option picked, as D&D
 * Beyond opens each one: its own text, then what it gives.
 */
import { describe, expect, it } from "vitest";

import { backgroundDetail, speciesDetail } from "@/domains/creation/creation-view";

describe("backgroundDetail", () => {
  it("the Acolyte: its own text, two skills, a tool, its origin feat, three abilities", () => {
    const d = backgroundDetail("acolyte", "en");
    expect(d.description).toMatch(/^You devoted yourself to service in a temple/);
    expect(d.facts.map((f) => [f.label, f.value])).toEqual([
      ["Skills", "Insight and Religion"],
      ["Tool", "Calligrapher's Supplies"],
      ["Origin Feat", "Magic Initiate (Cleric)"],
      ["Abilities", "Intelligence, Wisdom, and Charisma"],
    ]);
    // The origin feat says what it does, in a few words.
    expect(d.facts[2]?.note).toMatch(/\w/);
  });

  it("speaks Italian too", () => {
    const [skills] = backgroundDetail("acolyte", "it").facts;
    expect([skills?.label, skills?.value]).toEqual(["Abilità", "Intuizione e Religione"]);
  });
});

describe("speciesDetail", () => {
  it("the Dwarf: size, speed and every trait by name", () => {
    const d = speciesDetail("dwarf", "en");
    const facts = d.facts.map((f) => [f.label, f.value]);
    expect(facts[0]).toEqual(["Size", "Medium"]);
    expect(facts[1]).toEqual(["Speed", "30 ft"]);
    expect(facts[2]?.[0]).toBe("Species Traits");
    expect(facts[2]?.[1]).toMatch(/Darkvision.*Dwarven Resilience/);
  });
});
