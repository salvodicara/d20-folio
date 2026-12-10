/**
 * #1628 — a player's hit on a monster applies itself on the DM's screen (owner
 * 2026-12-10, Foundry midi-qol's auto-apply). The player's sheet logs the hit; the DM's
 * device reads the session log and lands each line on the monster exactly once, through
 * the monster's own defenses, with the DM's Undo. A line the player takes back gives the
 * HP back; a line the DM undid never comes back. A line written before this existed is
 * left alone, so a hit the DM already typed by hand is never applied twice.
 */
import { describe, expect, it } from "vitest";

import { planUndoBeats } from "@/features/campaigns/combat-lifecycle";
import {
  pendingPlayerHits,
  planPlayerHit,
  planPlayerHitRetraction,
  playerHitApplied,
  retractedPlayerHits,
} from "@/features/campaigns/player-hit-apply";
import { addMonster, beginEncounterTurns, startEncounter } from "@/lib/play/encounter";
import { combatEventToPlayEvent } from "@/lib/session-log/character-events";
import { mirrorEncounter, retractedTargets } from "@/lib/session-log/encounter-mirror";
import type { SessionEntry } from "@/lib/session-log/fold";
import type { PlayEvent } from "@/lib/session-log/types";
import type { CampaignDoc, EncounterState } from "@/types/campaign";

const EPOCH = 1_000;

const fight = (defenses?: { damageResistances: ["fire"] }): EncounterState => {
  let state = startEncounter({}, [], EPOCH);
  state = addMonster(state, {
    ac: 13,
    count: 1,
    initiative: 12,
    maxHp: 20,
    name: "Ogre",
  });
  state = {
    ...state,
    combatants: state.combatants.map((c) =>
      c.kind === "monster" && defenses ? { ...c, defenses } : c
    ),
  };
  return beginEncounterTurns(state, ["monster-1"]);
};

const table = (encounter: EncounterState | null) =>
  ({
    id: "camp",
    dmUid: "dm",
    memberDetails: {},
    encounterInit: {},
    encounter,
  }) as unknown as CampaignDoc;

const hpOf = (state: EncounterState | null | undefined) => {
  const m = state?.combatants.find((c) => c.id === "monster-1");
  return m?.kind === "monster" ? m.hp.current : undefined;
};

const line = (
  over: Partial<SessionEntry> = {},
  event: Partial<Extract<PlayEvent, { kind: "damage" | "heal" | "temp-hp" }>> = {}
): SessionEntry => ({
  id: "pc:char-ana:e1",
  by: "ana",
  at: 1,
  corrected: false,
  corrections: 0,
  encounterId: String(EPOCH),
  event: {
    kind: "damage",
    amount: 7,
    target: "monster-1",
    actor: "pc-ana",
    provenance: "manual",
    dmApplies: true,
    ...event,
  },
  ...over,
});

const dm = { uid: "dm", campaignId: "camp" };

/** Plan every pending line in turn, as the DM's screen does. */
const applyAll = (encounter: EncounterState, entries: SessionEntry[]) => {
  let next = encounter;
  for (const hit of pendingPlayerHits(next, entries)) {
    const patch = planPlayerHit(table(next), { ...dm, hit });
    if (patch?.encounter) next = patch.encounter;
  }
  return next;
};

describe("which player lines the DM's screen applies (#1628)", () => {
  it("a player's hit on a monster in this fight is pending", () => {
    expect(pendingPlayerHits(fight(), [line()])).toEqual([
      { line: "pc:char-ana:e1", target: "monster-1", parts: [{ amount: 7 }] },
    ]);
  });

  it.each([
    ["another fight's line", line({ encounterId: "999" })],
    ["a line with no fight stamp", line({ encounterId: undefined })],
    ["the DM mirror's own beat", line({ id: "enc:1000:beat-1" })],
    ["a hit on a hero", line({}, { target: "pc-bo" })],
    ["a heal", line({}, { kind: "heal" })],
    ["a non-lethal hit (left for the DM)", line({}, { knockOut: true })],
    [
      "a line written before the DM's screen applied hits",
      line({}, { dmApplies: undefined }),
    ],
    ["a hit on a creature not in the fight", line({}, { target: "monster-9" })],
  ])("ignores %s", (_, entry) => {
    expect(pendingPlayerHits(fight(), [entry])).toEqual([]);
  });

  it("the player's typed parts travel with the hit", () => {
    const parts = [{ amount: 10, type: "fire" as const, delivery: "attack" as const }];
    expect(pendingPlayerHits(fight(), [line({}, { parts })])[0]?.parts).toEqual(parts);
  });
});

describe("applying a player's hit on the DM's screen (#1628)", () => {
  it("lands once: a second snapshot, a second tab or a reload applies nothing", () => {
    const once = applyAll(fight(), [line()]);
    expect(hpOf(once)).toBe(13);
    expect(pendingPlayerHits(once, [line()])).toEqual([]);
    // Two DM tabs racing: the transaction re-reads the fight and finds the mark.
    const [hit] = pendingPlayerHits(fight(), [line()]);
    if (!hit) throw new Error("no pending hit");
    expect(planPlayerHit(table(once), { ...dm, hit })).toBeNull();
  });

  it("goes through the monster's own defenses", () => {
    const parts = [{ amount: 10, type: "fire" as const }];
    const next = applyAll(fight({ damageResistances: ["fire"] }), [line({}, { parts })]);
    expect(hpOf(next)).toBe(15);
  });

  it("only the DM's device applies it", () => {
    const [hit] = pendingPlayerHits(fight(), [line()]);
    if (!hit) throw new Error("no pending hit");
    expect(
      planPlayerHit(table(fight()), { uid: "ana", campaignId: "camp", hit })
    ).toBeNull();
  });

  it("the DM's Undo wins: the HP comes back and the line never re-applies", () => {
    const applied = applyAll(fight(), [line()]);
    const beats = applied.playerHits?.[0]?.beats ?? [];
    expect(beats.length).toBeGreaterThan(0);
    const undone = planUndoBeats(table(applied), { ...dm, eventIds: beats })?.encounter;
    expect(hpOf(undone)).toBe(20);
    expect(undone && pendingPlayerHits(undone, [line()])).toEqual([]);
  });

  it("a hit that changes nothing is still marked, so it is not retried", () => {
    const immune = {
      ...fight(),
      combatants: fight().combatants.map((c) =>
        c.kind === "monster"
          ? { ...c, defenses: { damageImmunities: ["fire" as const] } }
          : c
      ),
    };
    const parts = [{ amount: 10, type: "fire" as const }];
    const next = applyAll(immune, [line({}, { parts })]);
    expect(hpOf(next)).toBe(20);
    expect(pendingPlayerHits(next, [line({}, { parts })])).toEqual([]);
  });

  it.each([
    ["the player takes back", "pc:char-ana:e1:x"],
    ["the DM strikes from the record", "pc:char-ana:e1:struck"],
  ])("a line %s gives the HP back, once", (_, retraction) => {
    const applied = applyAll(fight(), [line()]);
    const logged = retractedTargets([
      { type: "event", id: "pc:char-ana:e1", by: "u-ana", at: 1, event: line().event },
      { type: "retract", id: retraction, target: "pc:char-ana:e1", by: "u", at: 2 },
    ]);
    expect(retractedPlayerHits(applied, logged)).toEqual(["pc:char-ana:e1"]);
    const back = planPlayerHitRetraction(table(applied), {
      ...dm,
      line: "pc:char-ana:e1",
    })?.encounter;
    expect(hpOf(back)).toBe(20);
    expect(back && retractedPlayerHits(back, logged)).toEqual([]);
    expect(back && pendingPlayerHits(back, [line()])).toEqual([]);
  });
});

describe("the record of an applied hit (#1628)", () => {
  it("the DM's line says the hit already landed, with the HP it moved, so it is never retyped", () => {
    const applied = applyAll(fight(), [line()]);
    expect(playerHitApplied(applied, "pc:char-ana:e1")).toEqual({
      from: 20,
      to: hpOf(applied),
    });
    expect(playerHitApplied(applied, "pc:char-ana:other")).toBeNull();
    const back = planPlayerHitRetraction(table(applied), {
      ...dm,
      line: "pc:char-ana:e1",
    })?.encounter;
    expect(back && playerHitApplied(back, "pc:char-ana:e1")).toBeNull();
  });

  it("the session report keeps the player's line, not a second copy from the DM's beat", () => {
    const applied = applyAll(fight(), [line()]);
    expect(applied.events?.some((e) => e.kind === "hp-damage")).toBe(true);
    const drafts = mirrorEncounter(applied, [], new Set(), { markersOnly: false });
    expect(drafts.some((d) => d.type === "event" && d.event.kind === "damage")).toBe(
      false
    );
  });

  it("the sheet's line carries the typed parts and the non-lethal choice to the session", () => {
    const parts = [{ amount: 10, type: "fire" as const }];
    const event = combatEventToPlayEvent(
      {
        kind: "effect-given",
        effect: "damage",
        target: "monster-1",
        targetName: "Ogre",
        amount: 10,
        parts,
        knockOut: true,
        dmApplies: true,
      },
      "pc-ana"
    );
    expect(event).toMatchObject({
      kind: "damage",
      amount: 10,
      parts,
      knockOut: true,
      dmApplies: true,
    });
  });
});
