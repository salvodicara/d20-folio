/**
 * «What do I roll for this?» (#1680), the engine part. Two pure steps:
 *   - `findActivity` reads a plain-language activity in English or Italian and
 *     ranks the catalogue's activities it names (`@/data/activity-checks`);
 *   - `answerActivity` turns one activity into the character's live numbers: each
 *     check's bonus and dice from the sheet's own rows, the helping spells (marked
 *     when castable) and a speed that makes the check unnecessary.
 * It suggests and never decides (principle 6): unknown text falls back to the skill
 * list, and every match is offered, best first.
 */
import {
  ACTIVITY_CHECKS,
  type ActivityCheck,
  type ActivityEntry,
} from "@/data/activity-checks";
import type { AbilityCode } from "@/data/types";
import type { RollDieAdjustmentClause } from "@/lib/grants";
import { ALL_SKILLS } from "@/lib/skills";
import type { D20Test, D20TestRollState } from "./d20-test-roll-state";
import type { SaveCheckSkillRow } from "./saves-checks-view";

export type { ActivityCheck, ActivityEntry };

/** The ranked matches, or the skill list when nothing in the text is known. */
export type ActivityFind =
  | { kind: "match"; entries: ActivityEntry[] }
  | { kind: "skill-list" };

/** The sheet facts an answer reads; the caller derives them once per sheet. */
export interface ActivityFacts {
  skills: ReadonlyArray<
    Pick<SaveCheckSkillRow, "id" | "ability" | "bonus" | "dieAdjustments">
  >;
  /** A plain ability check's bonus per ability (a check with no skill). */
  abilityCheckBonus: Readonly<Record<AbilityCode, number>>;
  /** A tool check's bonus per tool id, when the character has the tool's proficiency. */
  toolBonus: Readonly<Record<string, number>>;
  /** Spell ids the character can cast now (prepared, known or from an item). */
  castable: ReadonlySet<string>;
  speeds: Readonly<{ climb?: number; swim?: number }>;
  /** Dice on every ability check (Guidance with no skill named): a tool check gets them. */
  anyCheckDice: readonly RollDieAdjustmentClause[];
  /** The Advantage or Disadvantage on one check, with its sources (`d20TestRollState`). */
  rollStateFor: (test: D20Test) => D20TestRollState;
}

export interface ActivityCheckAnswer {
  check: ActivityCheck;
  bonus: number;
  dieAdjustments: readonly RollDieAdjustmentClause[];
  /** Its Advantage or Disadvantage now; the labelled sources name the features that help. */
  rollState: D20TestRollState;
}

export interface ActivityAnswer {
  checks: ActivityCheckAnswer[];
  spells: { id: string; castable: boolean }[];
  speed?: { kind: "climb" | "swim"; feet: number };
}

/** Guidance adds its die to any ability check, so every answer names it. */
const ANY_CHECK_SPELL = "guidance";

/** Lower-case words with accents folded away: «Equilìbrio» → «equilibrio». */
function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** A phrase's letters when each of its stems starts one of the words, else 0. */
function phraseScore(phrase: string, textWords: readonly string[]): number {
  const stems = words(phrase);
  const matched = stems.every((stem) => textWords.some((word) => word.startsWith(stem)));
  return matched ? stems.join("").length : 0;
}

/** An activity's score: the letters of every phrase of `locale` that matches. */
function activityScore(
  entry: ActivityEntry,
  locale: "en" | "it",
  textWords: readonly string[]
): number {
  return entry.phrases[locale].reduce(
    (total, phrase) => total + phraseScore(phrase, textWords),
    0
  );
}

/** Rank the activities a player's text names; ties keep the catalogue's order. */
export function findActivity(text: string, locale: "en" | "it"): ActivityFind {
  const textWords = words(text);
  const scored = ACTIVITY_CHECKS.map((entry) => ({
    entry,
    score: activityScore(entry, locale, textWords),
  })).filter(({ score }) => score > 0);
  if (scored.length === 0) return { kind: "skill-list" };
  scored.sort((a, b) => b.score - a.score);
  return { kind: "match", entries: scored.map(({ entry }) => entry) };
}

const SKILL_ABILITY = new Map(ALL_SKILLS.map((skill) => [skill.id, skill.ability]));

/** One check's live numbers: the sheet's row, else the plain ability check. */
function answerCheck(check: ActivityCheck, facts: ActivityFacts): ActivityCheckAnswer {
  if (check.kind === "tool") {
    return {
      check,
      bonus: facts.toolBonus[check.tool] ?? facts.abilityCheckBonus[check.ability],
      dieAdjustments: facts.anyCheckDice,
      rollState: facts.rollStateFor({ kind: "check", ability: check.ability }),
    };
  }
  const row = facts.skills.find((candidate) => candidate.id === check.skill);
  // The row's ability, which a feature can change (a skill rolled with another ability).
  const ability = row?.ability ?? SKILL_ABILITY.get(check.skill) ?? "STR";
  return {
    check,
    bonus: row ? row.bonus : facts.abilityCheckBonus[ability],
    dieAdjustments: row ? row.dieAdjustments : facts.anyCheckDice,
    rollState: facts.rollStateFor({ kind: "check", ability, skill: check.skill }),
  };
}

/** One activity's answer for this character: checks, helping spells and speed. */
export function answerActivity(
  entry: ActivityEntry,
  facts: ActivityFacts
): ActivityAnswer {
  const spellIds = [...new Set([...(entry.helpers?.spells ?? []), ANY_CHECK_SPELL])];
  const speedKind = entry.helpers?.speed;
  const feet = speedKind ? facts.speeds[speedKind] : undefined;
  return {
    checks: entry.checks.map((check) => answerCheck(check, facts)),
    spells: spellIds.map((id) => ({ id, castable: facts.castable.has(id) })),
    ...(speedKind && feet ? { speed: { kind: speedKind, feet } } : {}),
  };
}
