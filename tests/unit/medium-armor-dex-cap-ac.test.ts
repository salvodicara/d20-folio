/**
 * A raised Medium armor DEX cap (a `medium-armor-dex-cap` grant) reaches the AC the
 * sheet shows and its breakdown (#1570). Before, `computeCharacterAC` passed `null`
 * where the cap goes, so the grant never moved the shown AC.
 */
import { describe, expect, it } from "vitest";

import {
  aggregateCharacterGrants,
  computeCharacterAcBreakdown,
  effectiveAC,
} from "@/lib/aggregate-character";
import { breakdownTotal } from "@/lib/value-breakdown";
import { MOCK_CHARACTER } from "@/lib/mock";

const capFeature = (cap: number, minDex: number) => ({
  custom: true as const,
  title: "Armor Drills",
  emoji: "*",
  source: "Homebrew",
  tags: [],
  contentBlocks: [],
  grants: [{ type: "medium-armor-dex-cap" as const, cap, minDex }],
  instanceId: "custom-armor-drills",
});

const fighter = (dex: number, features: unknown[]) =>
  ({
    ...MOCK_CHARACTER.character,
    classes: [{ classId: "fighter", level: 4 }],
    abilityScores: { STR: 14, DEX: dex, CON: 14, INT: 10, WIS: 12, CHA: 8 },
    abilityScoreOverrides: undefined,
    acOverride: null,
    equipment: [{ srdId: "half-plate-armor", equipped: true }],
    features,
  }) as unknown as typeof MOCK_CHARACTER.character;

const session = { activeFeatures: [], grantBundleChoices: {} };

describe("the Medium armor DEX cap reaches the shown AC", () => {
  it("half plate with DEX 16 takes +3 under a cap of 3, +2 without it", () => {
    expect(effectiveAC(fighter(16, []), session)).toBe(17);
    expect(effectiveAC(fighter(16, [capFeature(3, 16)]), session)).toBe(18);
  });

  it("the cap needs its minimum DEX score", () => {
    expect(effectiveAC(fighter(15, [capFeature(3, 16)]), session)).toBe(17);
  });

  it("the breakdown sums to the same AC", () => {
    const character = fighter(16, [capFeature(3, 16)]);
    const parts = computeCharacterAcBreakdown(
      character,
      aggregateCharacterGrants(character, session)
    );
    expect(breakdownTotal(parts)).toBe(18);
  });
});
