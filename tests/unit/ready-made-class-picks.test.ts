/**
 * The ready-made fill makes the class's own picks too (#1397), the way it already
 * makes cantrips and spells (D&D Beyond's quick build): a character built from it
 * owes nothing in «Scelte da completare» and its next level-up asks only the new
 * level's picks. Cases from SRD 5.2.1:
 *
 *   - Weapon Mastery: Barbarian 2, Fighter 3, Paladin 2, Ranger 2, Rogue 2 at level 1,
 *     weapons the class is proficient with, the starting equipment's first;
 *   - Fighting Style: Fighter 1, Paladin 2, Ranger 2 — a style the class allows;
 *   - Expertise: Rogue 1 and 6, Bard 2 and 9, two proficient skills each time;
 *   - Eldritch Invocations: the Warlock's known count;
 *   - Metamagic: the Sorcerer's known count (2 at 2, 4 at 10, 6 at 17);
 *   - the Wizard's spellbook: six level-1 spells, then two per Wizard level.
 */
import { describe, expect, it } from "vitest";

import { classTables } from "@/data/classes";
import { QUICKBUILD_PRESETS } from "@/data/quickbuild";
import { buildNewCharacter } from "@/lib/creation/build";
import {
  creationDraftReducer,
  creationFacts,
  initialCreationDraft,
  type CreationDraft,
  type CreationDraftAction,
} from "@/lib/creation/draft";
import { owedClassPicks } from "@/lib/owed-class-picks";
import { listMasterableWeapons } from "@/lib/weapon-mastery-pick";
import { wizardBookOwed } from "@/lib/wizard-spellbook";
import type { CharacterData } from "@/types/character";

const KINDS = [
  "fightingStyles",
  "weaponMasteries",
  "invocations",
  "expertise",
  "metamagic",
] as const;

const apply = (d: CreationDraft, ...a: CreationDraftAction[]) =>
  a.reduce(creationDraftReducer, d);

/** The class's ready-made build at `level` (the classic screen's starting point). */
function readyMade(classId: string, level: number): CreationDraft {
  const table = classTables.find((t) => t.id === classId);
  const preset = QUICKBUILD_PRESETS[classId];
  if (!table || !preset) throw new Error(classId);
  const sub = table.subclasses[0]?.id ?? "";
  return apply(
    initialCreationDraft(),
    { type: "setName", name: "Lia" },
    { type: "applyQuickbuild", classId, preset },
    { type: "setLevel", level },
    ...(level >= 3 && sub
      ? [{ type: "setSubclass", subclassId: sub } as CreationDraftAction]
      : []),
    { type: "fillReadyMade" }
  );
}

function built(draft: CreationDraft): CharacterData {
  const result = buildNewCharacter(draft, { displayName: null });
  if (!result.ok) throw new Error(result.error);
  return result.payload.character;
}

const owed = (draft: CreationDraft) => {
  const result = buildNewCharacter(draft, { displayName: null });
  if (!result.ok) throw new Error(result.error);
  return owedClassPicks(
    result.payload.character,
    result.payload.session.grantBundleChoices
  );
};

describe("the ready-made fill makes the class's own picks", () => {
  for (const classId of [
    "barbarian",
    "fighter",
    "paladin",
    "ranger",
    "rogue",
    "bard",
    "sorcerer",
    "warlock",
    "wizard",
  ]) {
    for (const level of [1, 2, 3, 5, 6, 9, 10]) {
      it(`${classId} ${level}: the class picks are complete and nothing is owed`, () => {
        const draft = readyMade(classId, level);
        // Each kind at its count, from its legal options (a subclass's own option,
        // as the Hunter's Prey, is the player's to choose and not counted here).
        const { classNeeds, classOptions } = creationFacts(draft);
        for (const kind of KINDS) {
          expect(draft.classPicks[kind], kind).toHaveLength(classNeeds[kind]);
          for (const id of draft.classPicks[kind]) {
            expect(classOptions[kind], kind).toContain(id);
          }
        }
        expect(owed(draft)).toEqual([]);
      });
    }
  }

  it("a Paladin masters two weapons of its starting kit (Longsword, Javelins)", () => {
    const draft = readyMade("paladin", 1);
    expect([...draft.classPicks.weaponMasteries].sort()).toEqual([
      "javelin",
      "longsword",
    ]);
    expect(built(draft).classes[0]?.weaponMasteries?.toSorted()).toEqual([
      "javelin",
      "longsword",
    ]);
  });

  it("a mastery is always a weapon the class may master", () => {
    for (const classId of ["barbarian", "fighter", "paladin", "ranger", "rogue"]) {
      const legal = listMasterableWeapons(classId).map((w) => w.id);
      for (const id of readyMade(classId, 1).classPicks.weaponMasteries) {
        expect(legal, `${classId}: ${id}`).toContain(id);
      }
    }
  });

  it("a Paladin at 2 takes a Fighting Style it allows: Defense, since it starts in armor", () => {
    const draft = readyMade("paladin", 2);
    expect(draft.classPicks.fightingStyles).toEqual(["defense"]);
    expect(built(draft).features.map((f) => ("srdId" in f ? f.srdId : ""))).toContain(
      "defense"
    );
  });

  it("a Champion at 7 keeps both Fighting Styles (Fighter 1, Additional Fighting Style 7)", () => {
    const draft = readyMade("fighter", 7);
    expect(draft.classPicks.fightingStyles).toHaveLength(2);
    const ids = built(draft).features.map((f) => ("srdId" in f ? f.srdId : ""));
    for (const style of draft.classPicks.fightingStyles) expect(ids).toContain(style);
  });

  for (const [level, known] of [
    [1, 0],
    [2, 2],
    [3, 2],
    [10, 4],
  ] as const) {
    it(`a Sorcerer at ${level} knows ${known} Metamagic options`, () => {
      const character = built(readyMade("sorcerer", level));
      expect(character.classes[0]?.metamagicChoices ?? []).toHaveLength(known);
    });
  }

  it("a Bard at 2 has Expertise in two of its own proficient skills", () => {
    const character = built(readyMade("bard", 2));
    const expert = Object.entries(character.skills).filter(([, v]) => v === "expertise");
    expect(expert).toHaveLength(2);
  });

  it("a Bard at 9 has Expertise in four skills (2 at level 2, 2 at level 9)", () => {
    const character = built(readyMade("bard", 9));
    const expert = Object.entries(character.skills).filter(([, v]) => v === "expertise");
    expect(expert).toHaveLength(4);
  });

  for (const [level, book] of [
    [1, 6],
    [3, 10],
    [5, 14],
  ] as const) {
    it(`a Wizard at ${level} has a book of ${book} levelled spells`, () => {
      const character = built(readyMade("wizard", level));
      expect(book).toBe(6 + 2 * (level - 1));
      expect(wizardBookOwed(character, level)).toBe(0);
    });
  }

  it("keeps a mastery the player picked and tops up the rest", () => {
    let draft = readyMade("paladin", 1);
    draft = apply(
      draft,
      { type: "setClassPick", kind: "weaponMasteries", ids: ["warhammer"] },
      { type: "fillReadyMade" }
    );
    expect(draft.classPicks.weaponMasteries).toHaveLength(2);
    expect(draft.classPicks.weaponMasteries[0]).toBe("warhammer");
  });

  it("drops a pick that is no longer legal before topping up", () => {
    let draft = readyMade("barbarian", 1);
    // A Barbarian masters melee weapons only: a Longbow is never one of its picks.
    draft = apply(
      draft,
      { type: "setClassPick", kind: "weaponMasteries", ids: ["longbow"] },
      { type: "fillReadyMade" }
    );
    expect(draft.classPicks.weaponMasteries).not.toContain("longbow");
    expect(draft.classPicks.weaponMasteries).toHaveLength(2);
  });
});

describe("the new screen's path: class, background, species, then the fill", () => {
  for (const classId of ["paladin", "bard", "wizard", "fighter", "rogue"]) {
    // The four SRD 5.2.1 backgrounds.
    for (const backgroundId of ["acolyte", "criminal", "sage", "soldier"]) {
      for (const level of [1, 3, 9]) {
        it(`${classId} ${level} + ${backgroundId}: nothing owed`, () => {
          const draft = apply(
            initialCreationDraft(),
            { type: "setName", name: "Lia" },
            { type: "selectClass", classId },
            { type: "setLevel", level },
            {
              type: "setSubclass",
              subclassId:
                level >= 3
                  ? (classTables.find((t) => t.id === classId)?.subclasses[0]?.id ?? "")
                  : "",
            },
            { type: "selectBackground", backgroundId },
            { type: "selectRace", raceId: "dwarf" },
            { type: "fillReadyMade" }
          );
          expect(owed(draft)).toEqual([]);
        });
      }
    }
  }
});

describe("Expertise is offered only in a skill the character will hold", () => {
  /** A Human Bard 3 with Skilled: its three picks may be skills or tools. */
  function skilledBard(picks: string[]): CreationDraft {
    let draft = apply(
      initialCreationDraft(),
      { type: "setName", name: "Lia" },
      { type: "selectClass", classId: "bard" },
      { type: "setLevel", level: 3 },
      { type: "setSubclass", subclassId: "college-of-lore" },
      { type: "selectBackground", backgroundId: "soldier" },
      { type: "selectRace", raceId: "human" },
      { type: "setHumanFeat", featId: "skilled" }
    );
    const slot = creationFacts(draft).humanFeatSlots.skillOrTool[0];
    if (!slot) throw new Error("Skilled has no skill-or-tool slot");
    draft = apply(draft, {
      type: "setChoicePicks",
      picks: { ...draft.choicePicks, skillOrTool: { [slot.slotId]: picks } },
    });
    return draft;
  }

  it("never a tool chosen with Skilled (Thieves' Tools, Lute)", () => {
    const options = creationFacts(skilledBard(["thieves-tools", "arcana", "lute"]))
      .classOptions.expertise;
    expect(options).toContain("arcana");
    expect(options).not.toContain("thieves-tools");
    expect(options).not.toContain("lute");
  });

  it("never a pick its feat no longer gives (Skilled swapped for Alert)", () => {
    const draft = apply(skilledBard(["thieves-tools", "arcana", "lute"]), {
      type: "setHumanFeat",
      featId: "alert",
    });
    expect(creationFacts(draft).classOptions.expertise).not.toContain("arcana");
  });

  it("so every Expertise option offered lands on the sheet", () => {
    const draft = skilledBard(["thieves-tools", "arcana", "lute"]);
    const options = creationFacts(draft).classOptions.expertise;
    const filled = apply(draft, { type: "fillReadyMade" });
    const skills = built(filled).skills;
    for (const id of options) expect(skills[id], id).toBeDefined();
  });
});

describe("a spell the build already grants is never a class pick (#1407)", () => {
  const SPELL_KINDS = new Set(["cantrips", "spells", "spellbook"]);
  /** The new screen's path for `classId` at `level`, as `raceId`, then the fill. */
  const filled = (classId: string, level: number, raceId: string) =>
    apply(
      initialCreationDraft(),
      { type: "setName", name: "Lia" },
      { type: "selectClass", classId },
      { type: "setLevel", level },
      {
        type: "setSubclass",
        subclassId:
          level >= 3
            ? (classTables.find((t) => t.id === classId)?.subclasses[0]?.id ?? "")
            : "",
      },
      { type: "selectBackground", backgroundId: "sage" },
      { type: "selectRace", raceId },
      { type: "fillReadyMade" }
    );

  it("a Tiefling Cleric 1 keeps Thaumaturgy as its species' and picks three others", () => {
    const draft = filled("cleric", 1, "tiefling");
    expect(draft.cantrips).not.toContain("thaumaturgy");
    expect(draft.cantrips).toHaveLength(3);
    const spells = built(draft).spells;
    expect(spells.filter((s) => !("custom" in s) && s.srdId === "thaumaturgy")).toEqual([
      expect.objectContaining({ alwaysPrepared: true }),
    ]);
    expect(owed(draft)).toEqual([]);
  });

  // Every SRD 5.2.1 species with every caster: no cantrip, spell or book spell owed.
  for (const classId of ["bard", "cleric", "druid", "sorcerer", "warlock", "wizard"]) {
    for (const raceId of [
      "dragonborn",
      "dwarf",
      "elf",
      "gnome",
      "goliath",
      "halfling",
      "human",
      "orc",
      "tiefling",
    ]) {
      for (const level of [1, 3, 5]) {
        it(`${classId} ${level} + ${raceId}: no spell pick owed`, () => {
          const draft = filled(classId, level, raceId);
          expect(owed(draft).filter((o) => SPELL_KINDS.has(o.pick))).toEqual([]);
        });
      }
    }
  }
});
