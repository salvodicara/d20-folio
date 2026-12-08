/**
 * The Scontro tab's initiative list (approved prototype camp-fight, 2026-11-02): one row
 * per turn in order, the current one marked. Characters show their HP numbers; creatures
 * show only how hurt they look (the shared `hpBand`), never a number. The same creature on
 * the same initiative is always one row («Goblin ×3»), whatever state each is in (counted
 * by state) and even on its turn: no half grouping (owner review, 2026-11-02). Status chips
 * as on the Gruppo panel: Concentration first, then conditions.
 */
import { describe, expect, it } from "vitest";

import { fightRows } from "@/domains/combat/fight-rows-view";
import type { EncounterCombatantView } from "@/features/campaigns/encounter-view";

const pc = (id: string, name: string, init: number, hp: [number, number], extra = {}) =>
  ({
    id,
    kind: "pc",
    name,
    ac: 15,
    initiative: init,
    conditions: [],
    currentHp: hp[0],
    maxHp: hp[1],
    tempHp: 0,
    down: hp[0] <= 0,
    hidden: false,
    memberUid: id.replace(/^pc-/, ""),
    ...extra,
  }) as EncounterCombatantView;
const foe = (id: string, name: string, init: number, hp: [number, number], extra = {}) =>
  ({
    id,
    kind: "monster",
    name,
    ac: 13,
    initiative: init,
    conditions: [],
    currentHp: hp[0],
    maxHp: hp[1],
    tempHp: 0,
    down: hp[0] <= 0,
    hidden: false,
    ...extra,
  }) as EncounterCombatantView;

const rows = [
  foe("m1", "Hobgoblin Captain", 19, [20, 39]),
  pc("pc-kaela", "Kaela", 18, [17, 38], { conditions: ["prone"] }),
  foe("m2", "Raider 1", 17, [11, 11]),
  foe("m3", "Raider 2", 17, [11, 11]),
  foe("m4", "Raider 3", 17, [2, 11]),
  pc("pc-selene", "Selene", 15, [31, 38]),
  foe("m5", "Raider 4", 12, [11, 11]),
];

describe("fightRows", () => {
  const list = fightRows(
    rows,
    "pc-kaela",
    { "pc-selene": [{ kind: "conc", label: "Bless" }] },
    "en"
  );

  it("keeps the turn order and marks whose turn it is", () => {
    expect(list.map((r) => r.name)).toEqual([
      "Hobgoblin Captain",
      "Kaela",
      "Raider",
      "Selene",
      "Raider",
    ]);
    expect(list.filter((r) => r.current).map((r) => r.name)).toEqual(["Kaela"]);
  });

  it("a character shows HP numbers, a creature only how hurt it looks", () => {
    expect(list[1]).toMatchObject({ hp: { current: 17, max: 38 }, bands: [] });
    expect(list[0]).toMatchObject({ hp: null, bands: [{ band: "healthy", count: 1 }] });
  });

  it("the same creature on the same initiative is one line, its states counted", () => {
    expect(list[2]).toMatchObject({
      name: "Raider",
      count: 3,
      ids: ["m2", "m3", "m4"],
      bands: [
        { band: "healthy", count: 2 },
        { band: "nearDeath", count: 1 },
      ],
    });
    // Another initiative is another turn: its own line.
    expect(list[4]).toMatchObject({ count: 1, ids: ["m5"] });
  });

  it("chips: Concentration first, then conditions, localized", () => {
    expect(list[3]?.chips).toEqual([{ kind: "conc", label: "Bless" }]);
    expect(list[1]?.chips).toEqual([{ kind: "cond", label: "Prone" }]);
  });

  it("a group whose creature's turn it is stays whole and is marked as the current turn", () => {
    const now = fightRows(rows, "m3", {}, "en");
    expect(now.map((r) => [r.ids, r.current])[2]).toEqual([["m2", "m3", "m4"], true]);
    expect(now.filter((r) => r.current)).toHaveLength(1);
  });

  it("a character who hasn't rolled is never hidden: under the rolled ones, marked to roll", () => {
    const late = fightRows(
      [pc("pc-tib", "Tib", null as never, [7, 33]), ...rows],
      "pc-kaela",
      {},
      "en"
    );
    expect(late.at(-1)).toMatchObject({ name: "Tib", mustRoll: true, initiative: null });
    expect(late.slice(0, -1).every((r) => !r.mustRoll)).toBe(true);
  });

  it("leads each line with its art: the monster's painting, the character's portrait or class crest", () => {
    const art = fightRows(
      [
        foe("g1", "Goblin Warrior 1", 14, [7, 7], { srdId: "goblin-warrior" }),
        foe("g2", "Goblin Warrior 2", 14, [7, 7], { srdId: "goblin-warrior" }),
        foe("x1", "Ash Raider", 12, [11, 11]),
        pc("pc-a", "Ana", 10, [9, 9], { portraitUrl: "https://img/ana.webp" }),
        pc("pc-b", "Bo", 8, [9, 9], { classes: [{ classId: "wizard", level: 3 }] }),
      ],
      null,
      {},
      "en"
    ).map((r) => r.art);
    expect(art).toEqual([
      { kind: "monster", id: "goblin-warrior" },
      null,
      { url: "https://img/ana.webp", crop: null },
      { kind: "class", id: "wizard" },
    ]);
  });

  describe("who the players see (the DM's «Per i giocatori»)", () => {
    it("a revealed monster or an ally shows its HP numbers; any other creature only its band", () => {
      const seen = fightRows(
        [
          foe("r1", "Ogre", 16, [40, 59], { revealed: true }),
          foe("a1", "Guard", 14, [9, 11], { side: "ally" }),
          foe("e1", "Bandit", 12, [8, 11]),
        ],
        null,
        {},
        "en"
      );
      expect(seen.map((r) => r.hp)).toEqual([
        { current: 40, max: 59, temp: 0 },
        { current: 9, max: 11, temp: 0 },
        null,
      ]);
    });

    it("a group shows its numbers only when every creature in it is revealed", () => {
      const group = fightRows(
        [
          foe("w1", "Wolf 1", 13, [11, 11], { revealed: true }),
          foe("w2", "Wolf 2", 13, [5, 11]),
        ],
        null,
        {},
        "en"
      );
      expect(group).toHaveLength(1);
      expect(group[0]?.hp).toBeNull();
    });

    it("marks a line hidden, revealed or ally, counted on a group", () => {
      const marked = fightRows(
        [
          foe("w1", "Wolf 1", 13, [11, 11], { hidden: true }),
          foe("w2", "Wolf 2", 13, [11, 11], { hidden: true, revealed: true }),
          foe("a1", "Guard", 10, [11, 11], { side: "ally" }),
          pc("pc-kaela", "Kaela", 8, [17, 38]),
        ],
        null,
        {},
        "en"
      );
      expect(marked.map((r) => r.marks)).toEqual([
        [
          { mark: "hidden", count: 2 },
          { mark: "revealed", count: 1 },
        ],
        [{ mark: "ally", count: 1 }],
        [],
      ]);
    });
  });
});
