/**
 * The numbers a pick changes, for the pick lists (#1483, D&D Beyond's ASI and skill
 * picks): Expertise shows the skill's ability and its bonus before and with the pick,
 * an Ability Score Improvement the score before and after. Both read the sheet's own
 * math, so the list agrees with the sheet once the pick is confirmed.
 */
import { deriveSavesAndChecks } from "@/lib/views/saves-checks-view";
import type { AbilityCode } from "@/types/ability";
import type { CharacterDoc } from "@/types/character";

/** The highest a score rises by an Ability Score Improvement (SRD 5.2.1). */
const SCORE_CAP = 20;

/** A skill's bonus now, and with Expertise in it: the sheet's skill row, twice. */
export function expertiseStep(
  doc: CharacterDoc,
  skillId: string
): { ability: AbilityCode; before: number; after: number } {
  const row = (skills: CharacterDoc["character"]["skills"]) =>
    deriveSavesAndChecks({ ...doc.character, skills }, doc.session).skills.find(
      (s) => s.id === skillId
    );
  const now = row(doc.character.skills);
  const then = row({ ...doc.character.skills, [skillId]: "expertise" });
  return {
    ability: now?.ability ?? "STR",
    before: now?.bonus ?? 0,
    after: then?.bonus ?? now?.bonus ?? 0,
  };
}

/** A score before and after a step up, never past 20. */
export function abilityStep(
  score: number,
  step: number
): { before: number; after: number } {
  return { before: score, after: Math.min(SCORE_CAP, score + step) };
}

/** A modifier as the sheet writes it: «+2», «−1» (a real minus sign). */
const signed = (n: number): string => (n >= 0 ? `+${String(n)}` : `−${String(-n)}`);

/** An Expertise option's line: «DES · +7 → +11». */
export function expertiseNote(
  doc: CharacterDoc,
  skillId: string,
  t: (key: string) => string
): string {
  const { ability, before, after } = expertiseStep(doc, skillId);
  return `${t(`abilities.${ability}_short`)} · ${signed(before)} → ${signed(after)}`;
}
