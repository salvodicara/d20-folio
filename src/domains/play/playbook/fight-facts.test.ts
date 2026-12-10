/**
 * #1644 follow-up: the playbook facts an open fight already holds are derived, never
 * guessed. A fact the fight cannot show stays unknown (absent), so the player's tap
 * still decides it. Cases follow the trigger vocabulary: enemy adjacent, ally down,
 * tough foe.
 */
import { describe, expect, it } from "vitest";

import { getMonster } from "@/data/monsters";
import type { EncounterCombatant, EncounterMonster } from "@/types/campaign";
import { fightPlaybookFacts, type FightFactsInput } from "./fight-facts";

const monster = (
  id: string,
  extra: Partial<EncounterMonster> = {}
): EncounterMonster => ({
  kind: "monster",
  id,
  name: id,
  ac: 12,
  initiative: 10,
  conditions: [],
  hp: { current: 10, temp: 0, max: 10 },
  ...extra,
});

const self: EncounterCombatant = {
  kind: "pc",
  id: "pc-me",
  memberUid: "me",
  characterId: "c1",
};

const input = (
  combatants: EncounterCombatant[],
  extra: Partial<FightFactsInput> = {}
): FightFactsInput => ({
  selfCombatantId: "pc-me",
  characterLevel: 5,
  conditionSources: {},
  combatants: [self, ...combatants],
  ...extra,
});

describe("enemy adjacent", () => {
  it.each(["grappled", "restrained"])(
    "is known when a living enemy has the character %s",
    (condition) => {
      const facts = fightPlaybookFacts(
        input([monster("monster-1")], { conditionSources: { [condition]: "monster-1" } })
      );
      expect(facts.enemyAdjacent).toBe(true);
    }
  );

  it("stays unknown otherwise: the fight holds no positions", () => {
    expect(
      fightPlaybookFacts(input([monster("monster-1")])).enemyAdjacent
    ).toBeUndefined();
  });

  it("an ally's grapple, or a fallen enemy's, says nothing", () => {
    const ally = monster("monster-1", { side: "ally" });
    const fallen = monster("monster-2", { hp: { current: 0, temp: 0, max: 10 } });
    expect(
      fightPlaybookFacts(input([ally], { conditionSources: { grappled: "monster-1" } }))
        .enemyAdjacent
    ).toBeUndefined();
    expect(
      fightPlaybookFacts(input([fallen], { conditionSources: { grappled: "monster-2" } }))
        .enemyAdjacent
    ).toBeUndefined();
  });

  it("another condition's source is not a grapple", () => {
    expect(
      fightPlaybookFacts(
        input([monster("monster-1")], { conditionSources: { frightened: "monster-1" } })
      ).enemyAdjacent
    ).toBeUndefined();
  });
});

describe("ally down", () => {
  it("is true when an allied creature is at 0 Hit Points", () => {
    const down = monster("monster-1", {
      side: "ally",
      hp: { current: 0, temp: 0, max: 9 },
    });
    expect(fightPlaybookFacts(input([down])).allyDown).toBe(true);
  });

  it("is false when every ally's Hit Points are known and above 0", () => {
    expect(
      fightPlaybookFacts(input([monster("monster-1", { side: "ally" })])).allyDown
    ).toBe(false);
  });

  it("stays unknown while another player is in the fight: the sheet can't read their HP", () => {
    const peer: EncounterCombatant = {
      kind: "pc",
      id: "pc-friend",
      memberUid: "friend",
      characterId: "c2",
    };
    expect(fightPlaybookFacts(input([peer])).allyDown).toBeUndefined();
  });

  it("the character itself is not its own ally", () => {
    expect(fightPlaybookFacts(input([])).allyDown).toBe(false);
  });
});

describe("tough foe", () => {
  const cr = (id: string) => getMonster(id)?.cr ?? Number.NaN;

  it("is true when a living enemy's CR is above the character's level", () => {
    expect(cr("troll")).toBe(5);
    const troll = monster("monster-1", { srdId: "troll" });
    expect(fightPlaybookFacts(input([troll], { characterLevel: 4 })).toughFoe).toBe(true);
    expect(fightPlaybookFacts(input([troll], { characterLevel: 5 })).toughFoe).toBe(
      false
    );
  });

  it("stays unknown when an enemy's CR is unknown (a hand-typed creature)", () => {
    expect(
      fightPlaybookFacts(
        input([monster("monster-1", { srdId: "troll" }), monster("monster-2")])
      ).toughFoe
    ).toBeUndefined();
  });

  it("a fallen enemy or an allied creature does not count", () => {
    const fallen = monster("monster-1", {
      srdId: "troll",
      hp: { current: 0, temp: 0, max: 10 },
    });
    const ally = monster("monster-2", { srdId: "troll", side: "ally" });
    expect(
      fightPlaybookFacts(input([fallen, ally], { characterLevel: 1 })).toughFoe
    ).toBe(false);
  });
});
