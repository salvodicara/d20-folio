/**
 * #1500 — the fight shows Armor Class beside the HP, as D&D Beyond's and Foundry's
 * trackers do: on every line, and in the DM's target chips («Lyra Voss · AC 14»), so
 * a «+4» attack can be read against it. A player reads a monster's AC only when its
 * numbers are shown (revealed, or an ally), as for its HP.
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { dmTargets } from "@/domains/combat/dm-hit-plan";
import { fightRows } from "@/domains/combat/fight-rows-view";
import { FightLine } from "@/domains/combat/ui/FightLine";
import type { EncounterCombatantView } from "@/features/campaigns/encounter-view";

const base = {
  conditions: [],
  tempHp: 0,
  down: false,
  hidden: false,
} as const;
const hero = {
  ...base,
  id: "pc-lyra",
  kind: "pc",
  name: "Lyra Voss",
  ac: 14,
  initiative: 15,
  currentHp: 20,
  maxHp: 24,
  memberUid: "lyra",
} as unknown as EncounterCombatantView;
const goblin = (id: string, ac: number, extra = {}) =>
  ({
    ...base,
    id,
    kind: "monster",
    name: `Goblin ${id}`,
    ac,
    initiative: 12,
    currentHp: 7,
    maxHp: 7,
    ...extra,
  }) as unknown as EncounterCombatantView;

describe("AC in the fight", () => {
  it("a hero's line carries its AC", () => {
    const [row] = fightRows([hero], null, {}, "en");
    expect(row?.ac).toBe(14);
  });

  it("a hidden monster keeps its AC from the players; a revealed one shows it", () => {
    expect(fightRows([goblin("1", 15)], null, {}, "en")[0]?.ac).toBeNull();
    expect(fightRows([goblin("1", 15, { revealed: true })], null, {}, "en")[0]?.ac).toBe(
      15
    );
  });

  it("a group shows one AC only when every creature shares it", () => {
    const same = fightRows(
      [goblin("1", 15, { revealed: true }), goblin("2", 15, { revealed: true })],
      null,
      {},
      "en"
    );
    expect(same).toHaveLength(1);
    expect(same[0]?.ac).toBe(15);
    const mixed = fightRows(
      [goblin("1", 15, { revealed: true }), goblin("2", 13, { revealed: true })],
      null,
      {},
      "en"
    );
    expect(mixed[0]?.ac).toBeNull();
  });

  it("the line draws «AC 14» beside the HP; the DM reads a hidden monster's AC", () => {
    const [row] = fightRows([hero], null, {}, "en");
    if (!row) throw new Error("no row");
    render(<FightLine row={row} />);
    expect(screen.getByText("AC 14")).toBeTruthy();
    const [foe] = fightRows([goblin("1", 15)], null, {}, "en");
    if (!foe) throw new Error("no row");
    render(
      <FightLine
        row={foe}
        dm={{ hp: { current: 7, max: 7 }, ac: 15, label: "hp", onHp: () => {} }}
      />
    );
    expect(screen.getByText("AC 15")).toBeTruthy();
  });

  it("the DM's targets carry their AC", () => {
    const [t] = dmTargets([hero], ["pc-lyra"]);
    expect(t?.ac).toBe(14);
  });
});
