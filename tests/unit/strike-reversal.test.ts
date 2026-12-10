/**
 * A damage line someone strikes from the record gives the hero back what that hit took
 * (#1631): the Hit Points and Temporary Hit Points it removed, and the Unconscious it
 * caused when it dropped them to 0. A later heal stays, capped at the maximum. A line
 * written before the hit recorded what it removed is a record only.
 */
import { describe, expect, it, vi } from "vitest";

import {
  strikeRecord,
  strikeReversal,
  struckCondition,
  struckOwnEntries,
  watchStruckLines,
  type HeroVitals,
} from "@/lib/play/strike-reversal";
import { createMemorySessionLogStore } from "@/lib/session-log/recorder";
import type { CombatEvent } from "@/types/combat-log";

const vitals = (over: Partial<HeroVitals> = {}): HeroVitals => ({
  current: 0,
  temp: 0,
  max: 24,
  deathSucc: 0,
  deathFail: 0,
  conditions: [],
  ...over,
});

const hit = (over: Partial<Extract<CombatEvent, { kind: "hp-damage" }>> = {}) =>
  ({
    kind: "hp-damage",
    amount: 30,
    current: 0,
    max: 24,
    ...over,
  }) as const;

describe("striking a damage line (#1631)", () => {
  it("a hit that dropped the hero gives back the HP it took and ends Unconscious", () => {
    const after = vitals({ conditions: ["unconscious", "prone"], deathFail: 1 });
    expect(strikeReversal(after, hit({ applied: 10, downed: true }))).toEqual({
      current: 10,
      temp: 0,
      deathSucc: 0,
      deathFail: 0,
      conditions: ["prone"],
    });
  });

  it("gives back the Temporary Hit Points the hit ate first", () => {
    const after = vitals({ current: 17 });
    expect(
      strikeReversal(after, hit({ amount: 8, applied: 8, tempAbsorbed: 5 }))
    ).toEqual({ current: 20, temp: 5, deathSucc: 0, deathFail: 0, conditions: [] });
  });

  it("keeps a later heal, capped at the maximum", () => {
    const after = vitals({ current: 20 });
    expect(strikeReversal(after, hit({ amount: 9, applied: 9 }))?.current).toBe(24);
  });

  it("leaves Unconscious alone when the hit did not cause it", () => {
    const after = vitals({ current: 4, conditions: ["unconscious"] });
    expect(strikeReversal(after, hit({ amount: 3, applied: 3 }))?.conditions).toEqual([
      "unconscious",
    ]);
  });

  it("a line from before the hit recorded what it took is a record only", () => {
    expect(strikeReversal(vitals(), hit())).toBeNull();
  });

  it("a line no correction can undo exactly (Temporary Hit Points) is a record only", () => {
    expect(
      strikeReversal(vitals({ temp: 5 }), { kind: "temp-hp-gain", amount: 5 })
    ).toBeNull();
  });
});

describe("striking a heal or condition line (#1631)", () => {
  it("a struck heal takes back the Hit Points it gave", () => {
    const after = vitals({ current: 15 });
    expect(
      strikeReversal(after, { kind: "hp-heal", amount: 7, current: 15, max: 24 })
    ).toEqual({ current: 8, temp: 0, deathSucc: 0, deathFail: 0, conditions: [] });
  });

  it("never below 0, when a hit since took part of what the heal gave", () => {
    const after = vitals({ current: 3 });
    expect(
      strikeReversal(after, { kind: "hp-heal", amount: 7, current: 15, max: 24 })?.current
    ).toBe(1);
  });

  it("a heal that stood the hero up from 0 is a record only (its death saves are gone)", () => {
    expect(
      strikeReversal(vitals({ current: 5 }), {
        kind: "hp-heal",
        amount: 5,
        current: 5,
        max: 24,
      })
    ).toBeNull();
  });

  it("a hero down again since: the heal is a record only, it never raises them", () => {
    expect(
      strikeReversal(vitals({ current: 0, conditions: ["unconscious"] }), {
        kind: "hp-heal",
        amount: 7,
        current: 15,
        max: 24,
      })
    ).toBeNull();
  });

  it("a struck condition comes off; a struck removal puts it back", () => {
    const gain = { kind: "condition-gain", conditionId: "poisoned" } as const;
    const loss = { kind: "condition-loss", conditionId: "poisoned" } as const;
    expect(struckCondition(gain, ["prone", "poisoned"])).toEqual({ remove: "poisoned" });
    expect(struckCondition(loss, ["prone"])).toEqual({ add: "poisoned" });
    // already as the strike leaves it: nothing to do
    expect(struckCondition(gain, ["prone"])).toBeNull();
    expect(struckCondition(loss, ["poisoned"])).toBeNull();
  });

  it("Unconscious follows the Hit Points, never a struck line", () => {
    const gain = { kind: "condition-gain", conditionId: "unconscious" } as const;
    expect(struckCondition(gain, ["unconscious"])).toBeNull();
    expect(strikeReversal(vitals({ current: 9 }), gain)).toBeNull();
  });
});

describe("what a hit records for its strike (#1631)", () => {
  const transition = (
    events: Parameters<typeof strikeRecord>[0]["events"],
    instantDeath = false
  ) => ({ events, instantDeath });
  const damage = {
    kind: "hp-damage",
    incoming: 30,
    applied: 10,
    current: 0,
    max: 24,
  } as const;

  it("a hit that drops a standing hero records what it took and the fall", () => {
    expect(
      strikeRecord(
        transition([damage, { kind: "condition-gain", conditionId: "unconscious" }]),
        10
      )
    ).toEqual({ applied: 10, downed: true });
  });

  it("records the Temporary Hit Points it ate", () => {
    expect(
      strikeRecord(
        transition([{ ...damage, applied: 8, tempAbsorbed: 5, current: 17 }]),
        20
      )
    ).toEqual({ applied: 8, tempAbsorbed: 5 });
  });

  it.each([
    ["a hit taken at 0 Hit Points", transition([damage]), 0],
    ["a hit that kills outright", transition([damage], true), 10],
  ])("%s records nothing to give back", (_, t, before) => {
    expect(strikeRecord(t, before)).toEqual({});
  });
});

describe("which of the sheet's lines were struck (#1631)", () => {
  const retract = (target: string, id = `${target}:struck`) =>
    ({ type: "retract", id, target, by: "dm", at: 1 }) as const;

  it("a line someone struck from the record, that this sheet still holds", () => {
    expect(
      struckOwnEntries([retract("pc:char-ana:e1")], "char-ana", new Set(["e1", "e2"]))
    ).toEqual(["e1"]);
  });

  // Their sheet already undid it; a second open sheet of the same hero gets that undo
  // with the character, so reversing it again would give the hit back twice.
  it("never the player's own take-back", () => {
    expect(
      struckOwnEntries(
        [retract("pc:char-ana:e2", "pc:char-ana:e2:x")],
        "char-ana",
        new Set(["e2"])
      )
    ).toEqual([]);
  });

  it("never another hero's line, a DM line, or one the sheet no longer holds", () => {
    expect(
      struckOwnEntries(
        [retract("pc:char-bo:e1"), retract("enc:1:round:1"), retract("pc:char-ana:gone")],
        "char-ana",
        new Set(["e1"])
      )
    ).toEqual([]);
  });
});

describe("the open sheet watching for its struck lines (#1631)", () => {
  it("reverses a line the DM strikes, once, even when it was struck before the sheet opened", async () => {
    const store = createMemorySessionLogStore();
    const at = Date.now();
    await store.append("s1", {
      type: "event",
      id: "pc:char-ana:e1",
      by: "u",
      at,
      event: { kind: "note", text: "x" } as never,
    });
    await store.append("s1", {
      type: "retract",
      id: "pc:char-ana:e1:struck",
      target: "pc:char-ana:e1",
      by: "dm",
      at,
    });
    const held = new Set(["e1", "e2"]);
    const reversed: string[] = [];
    const stop = watchStruckLines(store, "char-ana", {
      held: () => held,
      reverse: (id) => {
        reversed.push(id);
        held.delete(id);
      },
    });
    await vi.waitFor(() => expect(reversed).toEqual(["e1"]));
    await store.append("s1", {
      type: "retract",
      id: "pc:char-ana:e2:struck",
      target: "pc:char-ana:e2",
      by: "dm",
      at,
    });
    await vi.waitFor(() => expect(reversed).toEqual(["e1", "e2"]));
    stop.stop();
  });
});

describe("the watch costs nothing without a session tonight (#1631)", () => {
  const sheet = { held: () => new Set<string>(), reverse: () => {} };

  it("a campaign with no session opens no listener", async () => {
    const store = createMemorySessionLogStore();
    const subscribe = vi.spyOn(store, "subscribe");
    const stop = watchStruckLines(store, "char-ana", sheet);
    await new Promise((r) => setTimeout(r, 0));
    expect(subscribe).not.toHaveBeenCalled();
    stop.stop();
  });

  it("a session from an earlier evening opens no listener either", async () => {
    const store = createMemorySessionLogStore();
    const long = Date.now() - 2 * 24 * 60 * 60 * 1000;
    await store.append("2026-01-01", {
      type: "event",
      id: "n1",
      by: "u",
      at: long,
      event: { kind: "note", text: "x" } as never,
    });
    const head = await store.latest();
    expect(head?.id).toBe("2026-01-01");
    const subscribe = vi.spyOn(store, "subscribe");
    const stop = watchStruckLines(store, "char-ana", sheet);
    await new Promise((r) => setTimeout(r, 0));
    expect(subscribe).not.toHaveBeenCalled();
    stop.stop();
  });

  it("closing the sheet detaches the listener", async () => {
    const store = createMemorySessionLogStore();
    await store.append("s1", {
      type: "event",
      id: "n1",
      by: "u",
      at: Date.now(),
      event: { kind: "note", text: "x" } as never,
    });
    const off = vi.fn();
    const subscribe = vi.spyOn(store, "subscribe").mockReturnValue(off);
    const stop = watchStruckLines(store, "char-ana", sheet);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());
    stop.stop();
    expect(off).toHaveBeenCalled();
  });
});

describe("a session that opens after the sheet (#1631)", () => {
  it("the watch says it is not listening, and a later wake after the first line does", async () => {
    const store = createMemorySessionLogStore();
    const sheet = { held: () => new Set(["e1"]), reverse: vi.fn() };
    const before = watchStruckLines(store, "char-ana", sheet);
    await new Promise((r) => setTimeout(r, 0));
    expect(before.listening()).toBe(false);
    const at = Date.now();
    await store.append("s1", {
      type: "event",
      id: "pc:char-ana:e1",
      by: "u",
      at,
      event: { kind: "note", text: "x" } as never,
    });
    const after = watchStruckLines(store, "char-ana", sheet);
    await vi.waitFor(() => expect(after.listening()).toBe(true));
    await store.append("s1", {
      type: "retract",
      id: "pc:char-ana:e1:struck",
      target: "pc:char-ana:e1",
      by: "dm",
      at,
    });
    await vi.waitFor(() => expect(sheet.reverse).toHaveBeenCalledWith("e1"));
    before.stop();
    after.stop();
  });
});
