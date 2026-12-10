/**
 * The facts «What do I roll for this?» (#1680) reads, derived from a real character
 * by the sheet's own derivations, so an answer's numbers are the numbers the sheet
 * shows:
 *   - skills: `deriveSavesAndChecks` (bonus, ability and dice per skill);
 *   - plain and tool checks: `plainCheckBonus`;
 *   - Advantage or Disadvantage: `d20TestRollState`, whose labelled sources name the
 *     features and items that help;
 *   - castable helper spells: the spell cast routes (`resolveSpellCastOptions`);
 *   - climbing and swimming speeds: `sheetNumbers`.
 * Only the catalogue's own helper spells and tools are looked up.
 */
import { ACTIVITY_CHECKS } from "@/data/activity-checks";
import { getSpellById } from "@/data/spells";
import { ABILITY_CODES } from "@/types/ability";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import type { ConditionEncounter } from "@/lib/condition-sources";
import { isSpellcastingBlocked } from "@/lib/smart-tracker";
import type { CharacterDoc } from "@/types/character";
import type { ActivityFacts } from "./activity-checks";
import { d20TestRollState } from "./d20-test-roll-state";
import { plainCheckBonus, toolProficiencies } from "./plain-check-bonus";
import { deriveSavesAndChecks } from "./saves-checks-view";
import { sheetNumbers } from "./sheet-numbers";
import { canCastSpellWithSlots, resolveSpellCastOptions } from "./spell-cast-sources";

/** Guidance helps every check, so the answer always asks about it. */
const HELPER_SPELLS = [
  "guidance",
  ...ACTIVITY_CHECKS.flatMap((entry) => entry.helpers?.spells ?? []),
];

/** The labels only name cast routes; a yes or no about casting never reads them. */
const NO_LABELS = { mastery: "", signature: "" };

/** Whether the character can cast `spellId` now: known, not blocked, a route left. */
function canCastNow(doc: CharacterDoc, spellId: string): boolean {
  const spell = getSpellById(spellId);
  if (!spell || isSpellcastingBlocked(doc, spellId)) return false;
  if (spell.level === 0) return canCastSpellWithSlots(doc, spellId);
  return (
    resolveSpellCastOptions(doc, spellId, spell.level, true, "en", NO_LABELS).length > 0
  );
}

/** The tool checks the catalogue names, with the bonus of each tool the character has. */
function toolBonuses(doc: CharacterDoc): Record<string, number> {
  const owned = toolProficiencies(doc);
  const bonuses: Record<string, number> = {};
  for (const entry of ACTIVITY_CHECKS) {
    for (const check of entry.checks) {
      if (check.kind === "tool" && owned.has(check.tool))
        bonuses[check.tool] = plainCheckBonus(doc, check.ability, true);
    }
  }
  return bonuses;
}

export function activityFactsFor(
  doc: CharacterDoc,
  encounter?: ConditionEncounter
): ActivityFacts {
  const speeds = sheetNumbers(doc).otherSpeeds;
  const anyCheckDice = aggregateCharacterGrants(
    doc.character,
    doc.session
  ).rollDieAdjustments.filter((d) => d.rollType === "check" && d.appliesTo === undefined);
  return {
    skills: deriveSavesAndChecks(doc.character, doc.session).skills,
    abilityCheckBonus: Object.fromEntries(
      ABILITY_CODES.map((code) => [code, plainCheckBonus(doc, code, false)])
    ) as ActivityFacts["abilityCheckBonus"],
    toolBonus: toolBonuses(doc),
    castable: new Set(HELPER_SPELLS.filter((id) => canCastNow(doc, id))),
    speeds: {
      ...(speeds.climb ? { climb: speeds.climb.total } : {}),
      ...(speeds.swim ? { swim: speeds.swim.total } : {}),
    },
    anyCheckDice,
    rollStateFor: (test) => d20TestRollState(doc, test, encounter),
  };
}
