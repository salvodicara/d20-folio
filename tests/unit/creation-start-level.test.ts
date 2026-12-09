/**
 * Creation above level 1 on the new screen (parity gap 14): the character is built
 * at level 1 by creation, then taken up level by level through the level-up screen's
 * own engine (`levelUpAsks` + `commitLevelUp`). The walk is the pure model the
 * «Livelli» step draws (`startLevelBuild`). Expected numbers come from the SRD 5.2.1
 * tables, worked out by hand: Fighter d10 (fixed 6 per level after the first),
 * Cleric d8 (fixed 5).
 */
import { describe, expect, it } from "vitest";

import {
  alignmentChoices,
  answersAfterChange,
  startLevelBuild,
  type StartLevelBuild,
} from "@/domains/creation/start-level";
import {
  NO_ANSWERS,
  toggleAnswer,
  type LevelUpAnswers,
} from "@/domains/leveling/level-up-asks";
import { buildNewCharacter } from "@/lib/creation/build";
import {
  creationDraftReducer,
  initialCreationDraft,
  type CreationDraft,
  type CreationDraftAction,
} from "@/lib/creation/draft";
import { owedChoiceCount } from "@/lib/unresolved-build-choices";
import { getClasses, totalLevel } from "@/lib/classes";
import "@/i18n";

const SCORES = { STR: 15, DEX: 13, CON: 14, INT: 10, WIS: 14, CHA: 8 } as const;

/** A complete level-1 draft: a Halfling (no Hit Point grant), CON 14 (+2). */
function draftFor(classId: string, alignment = ""): CreationDraft {
  const actions: CreationDraftAction[] = [
    { type: "setName", name: "Test Hero" },
    { type: "setAlignment", alignment },
    { type: "selectClass", classId },
    { type: "selectRace", raceId: "halfling" },
    { type: "selectBackground", backgroundId: "soldier" },
    { type: "setUsePointBuy", usePointBuy: false },
    { type: "setAbilityScores", abilityScores: { ...SCORES } },
    // the Soldier's +1 to STR, DEX and CON: STR 16, CON 15 (still +2)
    { type: "switchAbilityBonusMode", mode: "+1/+1/+1" },
    { type: "toggleAbilityBonus", code: "STR" },
    { type: "toggleAbilityBonus", code: "DEX" },
    { type: "toggleAbilityBonus", code: "CON" },
    { type: "fillReadyMade" },
  ];
  return actions.reduce(creationDraftReducer, initialCreationDraft());
}

/**
 * Every level answered as a player would on the «Livelli» step: the subclass, +2 to
 * STR at an Ability Score Improvement, the first legal options elsewhere, and the
 * given die faces when Hit Points are rolled.
 */
function walk(
  draft: CreationDraft,
  target: number,
  subclassId: string,
  rolled: ReadonlyArray<number> = []
): StartLevelBuild {
  let answers: LevelUpAnswers[] = [];
  for (let pass = 0; pass < 200; pass++) {
    const build = startLevelBuild(draft, target, answers, "en");
    if (build.complete) return build;
    const i = build.steps.length - 1;
    const step = build.steps[i];
    if (!step) throw new Error("no step to answer");
    let a = answers[i] ?? { ...NO_ANSWERS, rolled: rolled[i] ?? null };
    const row = step.asks.rows.find((r) => r.count > 0 && r.picked.length < r.count);
    if (!row) throw new Error(`level ${String(step.level)}: incomplete, nothing owed`);
    const want =
      row.key === "subclass"
        ? subclassId
        : row.key === "asiMode"
          ? "plus2"
          : row.key === "asiPlusTwo"
            ? "STR"
            : row.options.find((o) => !o.disabled && !row.picked.includes(o.id))?.id;
    if (!want) throw new Error(`level ${String(step.level)}: no option for ${row.key}`);
    a = toggleAnswer(a, row, want);
    answers = answersAfterChange(answers, i, a);
  }
  throw new Error("the walk never ended");
}

function character(build: StartLevelBuild) {
  if (!build.payload) throw new Error("no payload");
  return build.payload;
}

describe("creation above level 1 (startLevelBuild)", () => {
  it("level 1 is creation's own build", () => {
    const draft = draftFor("fighter");
    const build = startLevelBuild(draft, 1, [], "en");
    const own = buildNewCharacter(draft, { displayName: null });
    expect(build.steps).toEqual([]);
    expect(build.complete).toBe(true);
    expect(own.ok && build.payload?.character).toEqual(own.ok && own.payload.character);
  });

  it("a level-5 Fighter: Champion, fixed Hit Points, no open picks", () => {
    const build = walk(draftFor("fighter"), 5, "champion");
    const { character: c, session } = character(build);
    expect(build.steps.map((s) => s.level)).toEqual([2, 3, 4, 5]);
    expect(getClasses(c)).toEqual([
      expect.objectContaining({ classId: "fighter", level: 5, subclassId: "champion" }),
    ]);
    expect(totalLevel(c)).toBe(5);
    // d10: 10 + 4 × 6, plus CON +2 at each of the 5 levels
    expect(c.hp.max).toBe(10 + 4 * 6 + 5 * 2);
    expect(c.hpRolled ?? 0).toBe(0);
    // the Ability Score Improvement at level 4 raised STR 16 → 18
    expect(c.abilityScores.STR).toBe(18);
    expect(owedChoiceCount(c, session)).toBe(0);
    // the Armor Class saved is creation's own, grants included (Defense's +1)
    const own = buildNewCharacter(draftFor("fighter"), { displayName: null });
    expect(own.ok && c.ac).toBe(own.ok && own.payload.character.ac);
    // a fresh character: full Hit Points, every Hit Die, nothing left to do
    expect(session.hp.current).toBe(c.hp.max);
    expect(session.hitDice.used).toBe(0);
    expect(c.levelUpChecklist ?? null).toBeNull();
  });

  it("a level-5 Fighter with rolled Hit Points keeps each die face", () => {
    const build = walk(draftFor("fighter"), 5, "champion", [2, 9, 4, 10]);
    const { character: c } = character(build);
    // level 1 is the die's maximum; then the faces rolled, plus CON +2 each level
    expect(c.hp.max).toBe(10 + 2 + 9 + 4 + 10 + 5 * 2);
    // the stored input: the surplus over the fixed 6 per level
    expect(c.hpRolled).toBe(2 - 6 + (9 - 6) + (4 - 6) + (10 - 6));
  });

  it("a level-3 Cleric: Life Domain, its spells, no open picks", () => {
    const build = walk(draftFor("cleric"), 3, "life-domain");
    const { character: c, session } = character(build);
    expect(getClasses(c)).toEqual([
      expect.objectContaining({ classId: "cleric", level: 3, subclassId: "life-domain" }),
    ]);
    // d8: 8 + 2 × 5, plus CON +2 at each of the 3 levels
    expect(c.hp.max).toBe(8 + 2 * 5 + 3 * 2);
    expect(owedChoiceCount(c, session)).toBe(0);
    expect(session.hp.current).toBe(c.hp.max);
    expect(c.levelUpChecklist ?? null).toBeNull();
  });

  it("a level-3 Cleric with rolled Hit Points keeps each die face", () => {
    const build = walk(draftFor("cleric"), 3, "life-domain", [8, 1]);
    const { character: c, session } = character(build);
    // d8: 8 at level 1, then the faces 8 and 1, plus CON +2 each level
    expect(c.hp.max).toBe(8 + 8 + 1 + 3 * 2);
    expect(c.hpRolled).toBe(8 - 5 + (1 - 5));
    expect(session.hp.current).toBe(c.hp.max);
  });

  it("a later level waits for the one before it", () => {
    const build = startLevelBuild(draftFor("fighter"), 5, [], "en");
    // level 2 asks nothing of a Fighter: it is done, level 3 owes the subclass
    expect(build.steps.map((s) => s.level)).toEqual([2, 3]);
    expect(build.complete).toBe(false);
    expect(build.payload).toBeNull();
  });

  it("a changed answer drops the later levels' picks, keeping their Hit Point rolls", () => {
    const later = { ...NO_ANSWERS, rolled: 7, subclassId: "champion" };
    const next = answersAfterChange([NO_ANSWERS, later], 0, { ...NO_ANSWERS, rolled: 3 });
    expect(next).toEqual([
      { ...NO_ANSWERS, rolled: 3 },
      { ...NO_ANSWERS, rolled: 7 },
    ]);
  });
});

describe("alignment at creation", () => {
  it("offers the nine alignments, then «None»", () => {
    const ids = alignmentChoices("en").map((c) => c.id);
    expect(ids).toEqual([
      "lawful-good",
      "neutral-good",
      "chaotic-good",
      "lawful-neutral",
      "true-neutral",
      "chaotic-neutral",
      "lawful-evil",
      "neutral-evil",
      "chaotic-evil",
      "",
    ]);
  });

  it("is written to the character, and «None» clears it", () => {
    const chosen = startLevelBuild(draftFor("fighter", "chaotic-good"), 1, [], "en");
    expect(chosen.payload?.character.alignment).toBe("chaotic-good");
    const none = creationDraftReducer(draftFor("fighter", "chaotic-good"), {
      type: "setAlignment",
      alignment: alignmentChoices("en").at(-1)?.id ?? "x",
    });
    expect(startLevelBuild(none, 1, [], "en").payload?.character.alignment).toBe("");
  });
});
