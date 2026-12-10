/**
 * The bonus of an ability check that uses no skill: a plain check («a Strength check»)
 * or a tool check (Thieves' Tools on a lock). It is the skill math with no skill tier:
 * the ability modifier, the grants that reach every check or every check of this
 * ability, and Exhaustion. A tool the character is proficient with adds the
 * Proficiency Bonus.
 *
 * Jack of All Trades does not reach these checks: in the 2024 rules it adds half the
 * bonus only to a check that uses a skill the character lacks. The 2024 rule that a
 * tool and a skill proficiency on the same check give Advantage is not modelled here.
 */
import type { AbilityCode } from "@/data/types";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import { totalLevel } from "@/lib/classes";
import {
  aggregateAbilityScores,
  exhaustionOf,
  resolveAbilityCheckBonus,
  skillBonus,
} from "@/lib/compute";
import type { CharacterDoc } from "@/types/character";

/** No skill id: only the every-check and this-ability check grants apply. */
const NO_SKILL = "";

export function plainCheckBonus(
  doc: CharacterDoc,
  ability: AbilityCode,
  proficient: boolean
): number {
  const { character, session } = doc;
  const aggregate = aggregateCharacterGrants(character, session);
  const scores = aggregateAbilityScores(
    character.abilityScores,
    aggregate,
    character.abilityScoreOverrides
  );
  return skillBonus(
    scores[ability],
    totalLevel(character),
    proficient ? "proficient" : null,
    null,
    exhaustionOf(session),
    character.proficiencyBonusOverride,
    resolveAbilityCheckBonus(aggregate.values, NO_SKILL, ability, scores)
  );
}

/** The tools the character is proficient with: its own picks and its grants. */
export function toolProficiencies(doc: CharacterDoc): ReadonlySet<string> {
  const granted = aggregateCharacterGrants(doc.character, doc.session).toolProficiencies;
  return new Set([...doc.character.toolProficiencyIds, ...granted]);
}
