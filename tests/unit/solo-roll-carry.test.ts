/**
 * #1525 — a sheet roll made seconds before the DM's fight arrives moves into that fight
 * instead of staying solo, and the solo fight closes without a stray log bound or a
 * leftover roll on `combat/state`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({
  setEncounterInitiative: vi.fn(() => Promise.resolve()),
  recordOwnInitiative: vi.fn(() => Promise.resolve("line-1")),
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  setEncounterInitiative: io.setEncounterInitiative,
}));
vi.mock("@/features/campaigns/combat-lifecycle-io", () => ({
  recordOwnInitiative: io.recordOwnInitiative,
}));

import {
  SOLO_ROLL_CARRY_MS,
  carrySoloRoll,
  soloRollToCarry,
  type SoloRollCarryInput,
} from "@/features/character/center/solo-roll-carry";
import type { GlobalCombat } from "@/features/campaigns/global-combat-context";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import type { LogEntry } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const NOW = 1_800_000_000_000;

function fight(over: Partial<GlobalCombat> = {}): GlobalCombat {
  return {
    campaignId: "campaign-1",
    encounter: { epoch: 7 } as GlobalCombat["encounter"],
    view: {} as GlobalCombat["view"],
    myId: "pc-user-1",
    characterId: "char-1",
    gathering: true,
    isMyTurn: false,
    initiativeBonus: 3,
    initiativeRoll: null,
    round: 1,
    ...over,
  };
}

const start = (ts: number, id = "start-1"): LogEntry => ({
  id,
  ts,
  event: { kind: "fight-start" },
});

function input(over: Partial<SoloRollCarryInput> = {}): SoloRollCarryInput {
  return {
    status: fight(),
    soloInitiative: "14",
    soloRound: 1,
    turnUntouched: true,
    log: [start(NOW - 5_000)],
    now: NOW,
    ...over,
  };
}

describe("soloRollToCarry (#1525)", () => {
  it("carries a seconds-old solo roll into the arriving fight", () => {
    expect(soloRollToCarry(input())).toEqual({
      roll: 14,
      bonus: 3,
      campaignId: "campaign-1",
      uid: "user-1",
      fightStartId: "start-1",
    });
  });

  it("leaves a fight row that already holds a roll alone", () => {
    expect(soloRollToCarry(input({ status: fight({ initiativeRoll: 9 }) }))).toBeNull();
  });

  it("waits while the fight's initiative bonus is unknown", () => {
    expect(
      soloRollToCarry(input({ status: fight({ initiativeBonus: null }) }))
    ).toBeNull();
  });

  it("does nothing with no fight, or no solo roll", () => {
    expect(soloRollToCarry(input({ status: null }))).toBeNull();
    expect(soloRollToCarry(input({ soloInitiative: "" }))).toBeNull();
  });

  it("keeps an old solo fight solo", () => {
    expect(
      soloRollToCarry(input({ log: [start(NOW - SOLO_ROLL_CARRY_MS - 1)] }))
    ).toBeNull();
    expect(
      soloRollToCarry(input({ log: [start(NOW - SOLO_ROLL_CARRY_MS)] }))
    ).not.toBeNull();
  });

  it("keeps a solo fight already played solo (a later round or a spent turn)", () => {
    expect(soloRollToCarry(input({ soloRound: 2 }))).toBeNull();
    expect(soloRollToCarry(input({ turnUntouched: false }))).toBeNull();
  });

  it("needs the solo fight's open start bound", () => {
    expect(soloRollToCarry(input({ log: [] }))).toBeNull();
    expect(
      soloRollToCarry(
        input({
          log: [
            start(NOW - 5_000),
            { id: "end-1", ts: NOW - 2_000, event: { kind: "fight-end" } },
          ],
        })
      )
    ).toBeNull();
  });
});

function carryOf(i: SoloRollCarryInput) {
  const carry = soloRollToCarry(i);
  if (!carry) throw new Error("expected a carry");
  return carry;
}
const logEntries = () => useCharacterStore.getState().character?.session.logEntries ?? [];

describe("carrySoloRoll (#1525)", () => {
  beforeEach(() => {
    io.setEncounterInitiative.mockClear();
    io.recordOwnInitiative.mockClear();
    const doc = makeCharacterDoc({});
    useCharacterStore.setState({
      character: {
        ...doc,
        id: "char-1",
        session: { ...doc.session, logEntries: [start(NOW - 5_000)] },
      },
      readonly: false,
    });
    useCombatStore.getState().endCombat();
    useCombatStore.setState({ hydratedCharacterId: "char-1" });
    useCombatStore.getState().setInitiative("14");
    useCombatStatusStore.setState({ status: fight() });
  });

  it("writes the roll and one report line to the fight, and closes the solo fight", async () => {
    const carry = carryOf(input({ log: logEntries() }));
    await carrySoloRoll(carry);
    expect(io.setEncounterInitiative).toHaveBeenCalledTimes(1);
    expect(io.setEncounterInitiative).toHaveBeenCalledWith("campaign-1", "user-1", 14);
    expect(io.recordOwnInitiative).toHaveBeenCalledTimes(1);
    expect(io.recordOwnInitiative).toHaveBeenCalledWith("campaign-1", "user-1", 14, 3);
    expect(useCombatStore.getState().initiative).toBe("");
    expect(logEntries().some((e) => e.event.kind === "fight-start")).toBe(false);
  });

  it("a second status after the carry finds nothing to carry", async () => {
    const carry = carryOf(input());
    await carrySoloRoll(carry);
    expect(
      soloRollToCarry(
        input({
          soloInitiative: useCombatStore.getState().initiative,
          log: logEntries(),
        })
      )
    ).toBeNull();
  });

  it("does not overwrite a roll the DM made for the player meanwhile", async () => {
    const carry = carryOf(input());
    useCombatStatusStore.setState({ status: fight({ initiativeRoll: 11 }) });
    await carrySoloRoll(carry);
    expect(io.setEncounterInitiative).not.toHaveBeenCalled();
    expect(io.recordOwnInitiative).not.toHaveBeenCalled();
  });
});
