/**
 * #1630 — the new sheet's attack rows say the engine's netted roll state (Advantage,
 * Disadvantage, a straight roll) exactly as the classic combat cards do: one shared
 * derivation (`characterAttackChips` + `attackRollForCard`), fed by the conditions,
 * the grants and armor worn without training. The cases come from the condition gate
 * table itself, so a new condition row is covered without touching this file.
 */
import { describe, expect, it } from "vitest";

import { playActionsView, type PlayActionRow } from "@/domains/play/play-actions-view";
import { CONDITION_GATES, netRollState } from "@/lib/condition-effects";
import type { ConditionId } from "@/data/types";
import type { SrdEquipmentRef } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const fighter = (session = {}, equipment: SrdEquipmentRef[] = []) =>
  makeCharacterDoc(
    {
      classId: "fighter",
      level: 3,
      weapons: [{ srdId: "dagger", quantity: 1 }],
      equipment,
    },
    session
  );

const wizard = (session = {}, equipment: SrdEquipmentRef[] = []) =>
  makeCharacterDoc(
    {
      classId: "wizard",
      level: 3,
      spellSlots: [{ level: 1, total: 4 }],
      spells: [{ srdId: "fire-bolt", prepared: true }],
      weapons: [{ srdId: "dagger", quantity: 1 }],
      equipment,
    },
    session
  );

const rows = (doc: ReturnType<typeof fighter>, ctx = {}): PlayActionRow[] =>
  playActionsView(doc, "en", undefined, "combat", ctx).groups.flatMap((g) => g.rows);
const dagger = (list: PlayActionRow[]) => {
  const row = list.find(
    (r) => r.attack && r.action.weaponFacts && r.id === "weapon-dagger"
  );
  if (!row) throw new Error("no dagger row");
  return row;
};

describe("attack rows carry the netted roll state (#1630)", () => {
  it("a character with nothing on reads a straight roll on every attack row", () => {
    for (const r of rows(fighter()).filter((r) => r.attackBonus !== undefined))
      expect(r.attackRoll).toEqual({ state: "none", scoped: [] });
  });

  const gated = (Object.keys(CONDITION_GATES) as ConditionId[]).filter((id) =>
    [
      ...(CONDITION_GATES[id]?.advantages ?? []),
      ...(CONDITION_GATES[id]?.disadvantages ?? []),
    ].some((c) => c.rollType === "attack")
  );

  it("the gate table has conditions that change attack rolls", () => {
    expect(gated.length).toBeGreaterThan(2);
  });

  it.each(gated)("%s nets into the weapon row as the gate table says", (id) => {
    const gate = CONDITION_GATES[id];
    const adv = (gate?.advantages ?? []).some((c) => c.rollType === "attack");
    const dis = (gate?.disadvantages ?? []).some((c) => c.rollType === "attack");
    const row = dagger(rows(fighter({ conditions: [id] })));
    expect(row.attackRoll?.state).toBe(netRollState(adv, dis));
  });

  it("a spell attack row nets the same blanket clauses (Poisoned on Fire Bolt)", () => {
    const bolt = rows(wizard({ conditions: ["poisoned"] })).find(
      (r) => r.spellId === "fire-bolt"
    );
    expect(bolt?.attackRoll?.state).toBe("disadvantage");
  });

  it("rows with no attack roll carry no roll state", () => {
    for (const r of rows(wizard({ conditions: ["poisoned"] })).filter(
      (r) => r.attackBonus === undefined
    ))
      expect(r.attackRoll).toBeUndefined();
  });

  it("the turn's «next attack has Advantage» reaches the rows", () => {
    const row = dagger(rows(fighter(), { nextAttackAdvantage: true }));
    expect(row.attackRoll?.state).toBe("advantage");
    const poisoned = dagger(
      rows(fighter({ conditions: ["poisoned"] }), { nextAttackAdvantage: true })
    );
    expect(poisoned.attackRoll?.state).toBe("none");
  });

  it("armor worn without training states a Str/Dex Disadvantage on weapons, never on spells", () => {
    const plate = [{ srdId: "plate-armor", quantity: 1, equipped: true }];
    const list = rows(wizard({}, plate));
    const weapon = dagger(list);
    expect(weapon.attackRoll?.state).toBe("none");
    expect(weapon.attackRoll?.scoped).toContainEqual({
      scope: "strDex",
      state: "disadvantage",
    });
    const bolt = list.find((r) => r.spellId === "fire-bolt");
    expect(bolt?.attackRoll?.scoped ?? []).not.toContainEqual(
      expect.objectContaining({ scope: "strDex" })
    );
  });
});
