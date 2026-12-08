/**
 * The new campaign Gruppo panel (approved prototype camp-group, 2026-11-02): one row per
 * character with name, class line, player, HP, AC and passive Perception, plus a chip for
 * Concentration and one per condition. Live numbers come from the member's hydrated
 * character doc (the same derivation as their own sheet); without it the row falls back
 * to the party card in the campaign, and HP stays unknown.
 */
import { describe, expect, it } from "vitest";

import { buildMemberSnapshot } from "@/features/campaigns/member-snapshot";
import { derivePartyMemberStats } from "@/features/campaigns/party-stats";
import { partyNames, partyRows, type PartyRow } from "@/domains/campaign/party-rows-view";
import { concentrationValue } from "@/lib/concentration";
import { conditionLabel } from "@/lib/views/tracker-view";
import type { CampaignDoc } from "@/types/campaign";
import { makeCharacterDoc } from "./_helpers";

const cleric = makeCharacterDoc(
  { classId: "cleric", level: 5, name: "Selene" as never },
  { concentration: concentrationValue("bless"), conditions: ["prone"] }
);
const rogue = makeCharacterDoc({ classId: "rogue", level: 5, name: "Kaela" as never });

const details = {
  dm: { displayName: "Ottavio", characterId: null, role: "dm" },
  // A stale party card (AC 1, Perception 1): the live doc must win over it.
  a: {
    displayName: "Nico",
    characterId: "c1",
    role: "player",
    character: {
      ...buildMemberSnapshot(cleric),
      ac: 1,
      passives: { perception: 1, investigation: 1, insight: 1 },
    },
  },
  b: {
    displayName: "Ludovica",
    characterId: "c2",
    role: "player",
    character: buildMemberSnapshot(rogue),
  },
} as unknown as CampaignDoc["memberDetails"];
const campaign = { members: ["dm", "a", "b"], memberDetails: details };

function rowOf(uid: string, rows: PartyRow[]): PartyRow {
  const row = rows.find((r) => r.uid === uid);
  if (!row) throw new Error(`no row for ${uid}`);
  return row;
}

describe("partyRows", () => {
  it("one row per character, A–Z by character name as on the classic Party; a DM without a character has none", () => {
    // Kaela (b) before Selene (a), whatever order the members joined in (OWNER-1).
    expect(partyRows(campaign, {}, "it").map((r) => r.uid)).toEqual(["b", "a"]);
  });

  it("a player who joined with no character has a row of their own, after the characters", () => {
    const joined = {
      members: ["dm", "a", "b", "c"],
      memberDetails: {
        ...details,
        c: { displayName: "Bea", characterId: null, role: "player" },
      } as unknown as CampaignDoc["memberDetails"],
    };
    const rows = partyRows(joined, {}, "it");
    expect(rows.map((r) => r.uid)).toEqual(["b", "a", "c"]);
    const bea = rowOf("c", rows);
    expect(bea.noCharacter).toBe(true);
    expect(bea.player).toBe("Bea");
    // the DM with no character is still not a row: their own character is the DMPC
    expect(rows.some((r) => r.uid === "dm")).toBe(false);
  });

  it("live numbers come from the hydrated doc, as the sheet derives them", () => {
    const stats = derivePartyMemberStats(cleric);
    const row = rowOf("a", partyRows(campaign, { a: cleric }, "it"));
    expect(row).toMatchObject({
      name: "Selene",
      player: "Nico",
      hp: { current: stats.currentHp, max: stats.maxHp, temp: stats.tempHp },
      ac: stats.ac,
      perception: stats.passivePerception,
    });
  });

  it("Concentration first, then each condition, localized", () => {
    const row = rowOf("a", partyRows(campaign, { a: cleric }, "it"));
    expect(row.chips).toEqual([
      { kind: "conc", label: "Benedizione" },
      { kind: "cond", label: conditionLabel("prone", "it") },
    ]);
  });

  it("with the live doc, its name and classes win over a stale party card", () => {
    const renamed = makeCharacterDoc({
      classId: "wizard",
      level: 6,
      name: "Selene la Saggia" as never,
    });
    expect(rowOf("a", partyRows(campaign, { a: renamed }, "en"))).toMatchObject({
      name: "Selene la Saggia",
      classLine: "Wizard 6",
    });
  });

  it("the class line names each class with its level", () => {
    expect(rowOf("b", partyRows(campaign, { b: null }, "en")).classLine).toBe("Rogue 5");
  });

  it("when the live doc can't be read: AC and Perception from the party card, HP unknown, no chips", () => {
    const row = rowOf("a", partyRows(campaign, { a: null }, "it"));
    expect(row).toMatchObject({
      loading: false,
      hp: null,
      ac: 1,
      perception: 1,
      chips: [],
    });
  });

  it("while the live doc is loading the row says so, so the screen never shows a name that then changes", () => {
    const rows = partyRows(campaign, { b: rogue }, "en");
    const loading = rowOf("a", rows);
    const ready = rowOf("b", rows);
    expect(loading).toMatchObject({ uid: "a", loading: true });
    expect(ready).toMatchObject({ uid: "b", loading: false, name: "Kaela" });
  });
});

describe("partyNames", () => {
  it("each character's name as the Gruppo panel shows it: the live sheet's, else the party card's", () => {
    const renamed = makeCharacterDoc({
      classId: "cleric",
      level: 5,
      name: "Selene la Saggia" as never,
    });
    expect(partyNames(campaign, { a: renamed })).toEqual({
      a: "Selene la Saggia",
      b: "Kaela",
    });
  });
});
