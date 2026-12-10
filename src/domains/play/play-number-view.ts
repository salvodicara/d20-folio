/**
 * One sheet number as its pane shows it (#1230, gap map E2 «every number explained»):
 * the total the tile shows, where it comes from (a localized line each), and the
 * hand-set value stored for it, if any. Read from `sheetNumbersView`, the one source
 * the header and the skill list read too, so the pane's total is the tile's number by
 * construction. Pure: no React, no store.
 */
import type { SheetNumberKey } from "@/features/character/number-overrides";
import { storedOverride } from "@/features/character/number-overrides";
import type { Locale } from "@/lib/locale";
import { OVERRIDE_TERM, type BreakdownLine } from "@/lib/value-breakdown";
import { classTables } from "@/data/classes";
import { deriveSavesAndChecks } from "@/lib/views/saves-checks-view";
import {
  sheetNumbers,
  sheetNumbersView,
  type Explained,
} from "@/lib/views/sheet-numbers-view";
import type { SpeedKind } from "@/lib/views/sheet-view";
import { ALL_SKILLS } from "@/lib/skills";
import type { ConditionEncounter } from "@/lib/condition-sources";
import {
  d20TestRollState,
  type D20Test,
  type D20TestRollState,
} from "@/lib/views/d20-test-roll-state";
import type { CharacterDoc } from "@/types/character";

export type { SheetNumberKey };

export interface PlayNumberView {
  total: number;
  /** Where the total comes from; null when the engine has nothing to add up. */
  parts: BreakdownLine[] | null;
  /** The hand-set value (feet for speed), or null when the number is computed. */
  stored: number | null;
  /**
   * What «Use the computed value» brings back, when the hand-set value is a FIXED
   * value that replaces the computed one (every number but max HP). Its parts are then
   * the computed ones alone: a fixed value is not a correction, so no «Manual
   * adjustment» row. Null when nothing is fixed, and for max HP, which IS stored as a
   * correction (#1315) and keeps that row.
   */
  computed: number | null;
}

const isOverrideLine = (l: BreakdownLine) =>
  l.kind === "term" && l.term === OVERRIDE_TERM;
const lineNumber = (l: BreakdownLine) => Number(l.value.replace("−", "-"));

export function playNumberView(
  doc: CharacterDoc,
  locale: Locale,
  key: SheetNumberKey
): PlayNumberView {
  const n = sheetNumbersView(doc, locale);
  const pick = (): Explained<BreakdownLine> | undefined => {
    switch (key.kind) {
      case "ac":
        return n.ac;
      case "initiative":
        return n.initiative;
      case "speed":
        return n.speed;
      case "proficiency":
        return n.proficiencyBonus;
      case "maxHp":
        return n.maxHp;
      case "ability":
        return n.abilities[key.ability];
      case "save":
        return n.saves.find((s) => s.ability === key.ability);
      case "skill":
        return n.skills.find((s) => s.id === key.id);
      case "passive":
        return n.passives[key.id];
    }
  };
  const value = pick();
  const total = value?.total ?? 0;
  const parts = value?.parts ?? null;
  const stored = storedOverride(doc.character, key);
  const override = parts?.find(isOverrideLine);
  if (stored === null || key.kind === "maxHp" || !override)
    return { total, parts, stored, computed: null };
  const adjust = lineNumber(override);
  return {
    total,
    parts: parts?.filter((l) => !isOverrideLine(l)) ?? null,
    stored,
    computed: Number.isFinite(adjust) ? total - adjust : null,
  };
}

/**
 * The other movement the Speed pane lists under the walking Speed (inventory gap #15;
 * D&D Beyond's Speed pane lists every speed the character has): each non-walking
 * speed the character has (a hand-set one, a form's), and the jumps, running and from
 * a standstill, with a grant's once-per-turn leap. All in feet, from `sheetNumbers`.
 */
export interface PlayMovementView {
  speeds: { kind: SpeedKind; ft: number }[];
  jump: {
    long: number;
    high: number;
    standingLong: number;
    standingHigh: number;
    leap: { distanceFt: number; movementCostFt: number } | null;
  };
}

export function playMovementView(doc: CharacterDoc): PlayMovementView {
  const n = sheetNumbers(doc);
  return {
    speeds: Object.entries(n.otherSpeeds).map(([kind, value]) => ({
      kind: kind as SpeedKind,
      ft: value.total,
    })),
    jump: {
      long: n.jump.long.total,
      high: n.jump.high.total,
      standingLong: n.jump.standing.long,
      standingHigh: n.jump.standing.high,
      leap: n.jump.leap,
    },
  };
}

/** Each passive score's label key («Percezione Passiva»). */
export const PASSIVE_LABEL = {
  perception: "abilities.passivePerceptionLabel",
  insight: "abilities.passiveInsightLabel",
  investigation: "abilities.passiveInvestigationLabel",
} as const;

export type ProficiencyLevel = "none" | "proficient" | "expertise";

/**
 * A skill's or a save's proficiency as its pane sets it (D&D Beyond's «Customize» →
 * Proficiency): the level shown, and the floor the grants give (a class's save, a
 * feat's skill), which a hand edit cannot go below. A Bard's Jack of All Trades half
 * reads as none: it is not a proficiency to set. Null for every other number.
 */
export function playProficiencyView(
  doc: CharacterDoc,
  key: SheetNumberKey
): { level: ProficiencyLevel; floor: ProficiencyLevel } | null {
  if (key.kind !== "skill" && key.kind !== "save") return null;
  const rows = deriveSavesAndChecks(doc.character, doc.session);
  const level = (tier: string | null): ProficiencyLevel =>
    tier === "proficient" || tier === "expertise" ? tier : "none";
  if (key.kind === "save") {
    const row = rows.saves.find((r) => r.id === key.ability);
    if (!row) return null;
    // the first class's saves are stored on the sheet, but its class gives them
    const first = doc.character.classes[0]?.classId;
    const classSave =
      classTables.find((c) => c.id === first)?.savingThrows.includes(key.ability) ??
      false;
    return {
      level: row.proficient ? "proficient" : "none",
      floor: row.granted || classSave ? "proficient" : "none",
    };
  }
  const row = rows.skills.find((r) => r.id === key.id);
  if (!row) return null;
  return { level: level(row.proficiency), floor: level(row.granted) };
}

/** The roll a pane's number is the bonus of: an ability's check, a save, a skill. */
export function rollStateFor(
  doc: CharacterDoc,
  key: SheetNumberKey,
  encounter?: ConditionEncounter
): D20TestRollState | null {
  const test = d20TestOf(key);
  return test ? d20TestRollState(doc, test, encounter) : null;
}

function d20TestOf(key: SheetNumberKey): D20Test | null {
  if (key.kind === "save") return key;
  if (key.kind === "ability") return { kind: "check", ability: key.ability };
  if (key.kind !== "skill") return null;
  const skill = ALL_SKILLS.find((s) => s.id === key.id);
  return skill ? { kind: "check", ability: skill.ability, skill: skill.id } : null;
}
