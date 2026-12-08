/**
 * The «Choices» step's questions, read from the draft: each with the count the
 * class, background and species give, the options the rules allow, and the
 * ready-made picks pre-selected among them.
 */
import { describe, expect, it } from "vitest";

import { classTables } from "@/data/classes";
import { choicesSectionAction, choicesSections } from "@/domains/creation/choices-view";
import {
  creationDraftReducer,
  creationFacts,
  initialCreationDraft,
  type CreationDraft,
  type CreationDraftAction,
} from "@/lib/creation/draft";

const run = (d: CreationDraft, ...actions: CreationDraftAction[]) =>
  actions.reduce(creationDraftReducer, d);

/** A class with a background and a Dwarf, the ready-made picks filled. */
function filled(classId: string, backgroundId: string): CreationDraft {
  return run(
    initialCreationDraft(),
    { type: "selectClass", classId },
    { type: "selectBackground", backgroundId },
    { type: "selectRace", raceId: "dwarf" },
    { type: "fillReadyMade" }
  );
}

describe("choicesSections", () => {
  it("a Cleric Acolyte: its order, 2 class skills, 3 cantrips, 4 spells, the feat's spells, 2 languages", () => {
    const d = filled("cleric", "acolyte");
    const sections = choicesSections(d, creationFacts(d), "en");
    expect(sections.map((s) => [s.group, s.title, s.count])).toEqual([
      ["class", "Divine Order", 1],
      ["skills", "Class skills", 2],
      ["spells", "Cantrips", 3],
      ["spells", "Prepared spells", 4],
      ["spells", "Magic Initiate (Cleric): Pick 2 Cleric Cantrips", 2],
      ["spells", "Magic Initiate (Cleric): Pick 1 Cleric Spell", 1],
      ["languages", "Languages", 2],
    ]);
    const skills = sections.find((s) => s.key === "classSkills");
    // The Acolyte already gives Insight and Religion: they are not offered again.
    expect(skills?.options.map((o) => o.id)).toEqual([
      "history",
      "medicine",
      "persuasion",
    ]);
    expect(skills?.help).toBe(
      "Your background already gives you Insight and Religion. Choose 2 more from the Cleric's list."
    );
  });

  it("every class: each ready-made pick is one of its section's options, at its count", () => {
    for (const { id } of classTables) {
      const d = filled(id, "sage");
      for (const s of choicesSections(d, creationFacts(d), "en")) {
        const ids = s.options.map((o) => o.id);
        expect(
          s.picked.every((p) => ids.includes(p)),
          `${id} ${s.key}`
        ).toBe(true);
        if (s.key.startsWith("bundle:")) continue;
        expect(s.picked.length, `${id} ${s.key}`).toBe(s.count);
      }
    }
  });

  it("a Wizard's spells: the spellbook of 6, 4 of them prepared", () => {
    const d = filled("wizard", "sage");
    const spells = choicesSections(d, creationFacts(d), "en").find(
      (s) => s.key === "spells"
    );
    expect(spells?.title).toBe("Spellbook");
    expect(spells?.count).toBe(6);
    expect(spells?.help).toMatch(/first 4 you pick are prepared/);
  });
});

describe("choicesSectionAction", () => {
  it("dropping a class skill drops its Expertise too", () => {
    const d = filled("rogue", "criminal");
    const facts = creationFacts(d);
    const expert = d.classPicks.expertise[0] ?? "";
    expect(d.classSkills).toContain(expert);
    const skills = choicesSections(d, facts, "en").find((s) => s.key === "classSkills");
    if (!skills) throw new Error("no class skills");
    const next = run(d, choicesSectionAction(d, skills, expert));
    expect(next.classSkills).not.toContain(expert);
    expect(next.classPicks.expertise).not.toContain(expert);
    expect(creationFacts(next).classChoicesComplete).toBe(false);
  });

  it("a cantrip, a language and a feat's spell toggle in their own stored fields", () => {
    const d = filled("cleric", "acolyte");
    const sections = choicesSections(d, creationFacts(d), "en");
    const byKey = (k: string) => {
      const found = sections.find((s) => s.key.startsWith(k));
      if (!found) throw new Error(`no ${k}`);
      return found;
    };
    const cantrip = byKey("cantrips").picked[0] ?? "";
    let next = run(d, choicesSectionAction(d, byKey("cantrips"), cantrip));
    expect(next.cantrips).not.toContain(cantrip);
    const lang = byKey("languages").picked[0] ?? "";
    next = run(next, choicesSectionAction(next, byKey("languages"), lang));
    expect(Object.values(next.languagePicks).flat()).not.toContain(lang);
    const feat = byKey("slot:spell:");
    const spell = feat.picked[0] ?? "";
    next = run(next, choicesSectionAction(next, feat, spell));
    expect(Object.values(next.choicePicks.spell).flat()).not.toContain(spell);
  });
});
