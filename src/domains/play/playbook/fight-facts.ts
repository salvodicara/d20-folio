/**
 * The playbook facts an open fight already holds (#1644 follow-up), derived so the
 * player does not tap them. Each fact is derived only from what the fight records;
 * anything else stays absent (unknown), and the player's one-tap declaration decides.
 *
 *  - Enemy adjacent: the character is Grappled or Restrained by a living enemy, which
 *    holds it within that enemy's reach. The fight stores no positions, so nothing
 *    else shows adjacency.
 *  - Ally down: an allied creature is at 0 Hit Points. Another player's HP lives on
 *    their own sheet, which this sheet cannot read, so their presence keeps it unknown.
 *  - Tough foe: a living enemy's Challenge Rating is above the character's level (the
 *    2024 DMG warns that creatures above the party's level are dangerous). A creature
 *    without a stat block has no known CR, so it keeps the fact unknown.
 */
import { getMonster } from "@/data/monsters";
import type { EncounterCombatant, EncounterMonster } from "@/types/campaign";
import type { PlaybookContext } from "./types";

export interface FightFactsInput {
  /** This character's combatant id in the fight. */
  selfCombatantId: string;
  characterLevel: number;
  /** Condition id → the combatant that caused it (`session.conditionSources`). */
  conditionSources: Readonly<Record<string, string>>;
  /** The combatants this sheet sees (hidden ones are already filtered out). */
  combatants: ReadonlyArray<EncounterCombatant>;
}

type FightFacts = Pick<PlaybookContext, "enemyAdjacent" | "allyDown" | "toughFoe">;

/** Conditions that hold the character within the reach of the creature that caused them. */
const HELD_BY_SOURCE = ["grappled", "restrained"] as const;

const isEnemy = (c: EncounterCombatant): c is EncounterMonster =>
  c.kind === "monster" && c.side !== "ally";
const isStanding = (c: EncounterMonster) => c.hp.current > 0;

function enemyAdjacent(input: FightFactsInput): true | undefined {
  const holders = HELD_BY_SOURCE.map((id) => input.conditionSources[id]);
  const held = input.combatants.some(
    (c) => isEnemy(c) && isStanding(c) && holders.includes(c.id)
  );
  return held || undefined;
}

function allyDown(input: FightFactsInput): boolean | undefined {
  const allies = input.combatants.filter(
    (c) => c.id !== input.selfCombatantId && !isEnemy(c)
  );
  if (allies.some((c) => c.kind === "monster" && c.hp.current === 0)) return true;
  return allies.some((c) => c.kind === "pc") ? undefined : false;
}

function toughFoe(input: FightFactsInput): boolean | undefined {
  const enemies = input.combatants.filter(isEnemy).filter(isStanding);
  const ratings = enemies.map((c) => (c.srdId ? getMonster(c.srdId)?.cr : undefined));
  if (ratings.some((cr) => cr !== undefined && cr > input.characterLevel)) return true;
  return ratings.every((cr) => cr !== undefined) ? false : undefined;
}

/** The facts this fight shows; an absent field means the fight cannot tell. */
export function fightPlaybookFacts(input: FightFactsInput): FightFacts {
  const facts: FightFacts = {};
  const adjacent = enemyAdjacent(input);
  const down = allyDown(input);
  const tough = toughFoe(input);
  if (adjacent !== undefined) facts.enemyAdjacent = adjacent;
  if (down !== undefined) facts.allyDown = down;
  if (tough !== undefined) facts.toughFoe = tough;
  return facts;
}
