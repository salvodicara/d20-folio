/**
 * Hit/Miss and Saved/Failed derived from the typed d20 when the DM runs the fight in
 * the app (#1681), so the target's AC and save bonuses are known.
 *
 * This module holds no rule of its own: it builds a closed D20 Test request and lets
 * the kernel (`evaluateEnteredCombatD20Test`) compare the total with the AC or DC,
 * apply natural 1 and 20 on attacks, net Advantage and Disadvantage and take a DM's
 * ruling. The answer has the shape `resolveCombatDamage` reads (`CombatTargetOutcome`),
 * so full and half damage follow from it unchanged.
 *
 * Whenever a fact is missing (no AC, no stat block, a face the kernel refuses) the
 * answer is `pick`: the player or DM marks the outcome by hand, as today. The player's
 * result never carries the AC, the total or the margin, so hidden AC stays hidden.
 */
import type { AbilityCode, MonsterStatBlock } from "@/data/types";
import type { CombatTargetOutcome } from "@/lib/combat-resolution";
import {
  combatTableEntityRef,
  evaluateEnteredCombatD20Test,
} from "@/lib/combat-test-context";
import { monsterSaveBonus } from "@/lib/monster";
import type { D20TestRequest, D20TestResult } from "@/types/d20-test";

/** The target as the app's fight knows it. */
export interface DerivedTarget {
  combatantId: string;
  /** Its AC, or `null` when the app does not know it (0 counts as unknown). */
  armorClass: number | null;
  /** Its stat block, or `null` for a creature the DM improvised. */
  monster: MonsterStatBlock | null;
}

/** Advantage and Disadvantage sources already decided by the caller (conditions, features). */
interface RollSources {
  advantage?: readonly string[];
  disadvantage?: readonly string[];
}

export interface DerivedAttackInput extends RollSources {
  attackerId: string;
  target: DerivedTarget;
  /** The natural d20 faces typed: one, or two under Advantage or Disadvantage. */
  faces: readonly number[];
  attackBonus: number;
  /** The lowest natural face that crits (20, or 19 with Improved Critical). */
  criticalThreshold?: number;
  /** The DM's ruling, which replaces the computed outcome. */
  dmRuling?: "hit" | "miss";
}

export interface DerivedSaveInput extends RollSources {
  casterId: string;
  target: DerivedTarget;
  ability: AbilityCode;
  difficultyClass: number;
  faces: readonly number[];
  /** The condition that fails this save outright (Paralyzed on STR and DEX). */
  autoFailSourceId?: string;
  dmRuling?: "saved" | "failed-save";
}

export type DerivedAttack =
  | { kind: "derived"; attack: CombatTargetOutcome["attack"]; critical: boolean }
  | { kind: "pick" };

export type DerivedSave =
  | { kind: "derived"; save: CombatTargetOutcome["save"] }
  | { kind: "pick" };

const PICK = { kind: "pick" } as const;
const BONUS_SOURCE = "derived-bonus";
const RULING_SOURCE = "dm-ruling";

/** The request fields every derived test shares: one fixed bonus, the roll mode. */
function commonFields(
  actorId: string,
  testId: string,
  bonus: number,
  sources: RollSources
) {
  return {
    actor: combatTableEntityRef(actorId),
    enteredModifiers: [],
    modifiers: [
      { sourceId: BONUS_SOURCE, value: { kind: "fixed" as const, value: bonus } },
    ],
    resolution: { kind: "rolled" as const },
    rollRules: {
      advantageSourceIds: [...(sources.advantage ?? [])],
      disadvantageSourceIds: [...(sources.disadvantage ?? [])],
      extraD20SourceIds: [],
      faceFloors: [],
      replacements: [],
      substitutions: [],
      totalFloors: [],
    },
    testId,
  };
}

function evaluate(
  request: D20TestRequest,
  faces: readonly number[],
  ruling: "success" | "failure" | null
): D20TestResult | null {
  return evaluateEnteredCombatD20Test(request, {
    faces,
    manualOutcome: ruling,
    manualOutcomeSourceId: RULING_SOURCE,
  });
}

/** Hit or miss, and whether it crits, from the typed d20 against a known AC. */
export function deriveAttackOutcome(input: DerivedAttackInput): DerivedAttack {
  const armorClass = input.target.armorClass;
  if (armorClass === null || armorClass <= 0) return PICK;
  const request: D20TestRequest = {
    ...commonFields(input.attackerId, "derived-attack", input.attackBonus, input),
    armorClass: { kind: "fixed", value: armorClass },
    automaticCriticalSourceIds: [],
    criticalThreshold: { kind: "fixed", value: input.criticalThreshold ?? 20 },
    kind: "attack",
    target: combatTableEntityRef(input.target.combatantId),
  };
  const ruling = input.dmRuling
    ? input.dmRuling === "hit"
      ? "success"
      : "failure"
    : null;
  const outcome = evaluate(request, input.faces, ruling)?.outcome;
  if (outcome?.kind !== "attack") return PICK;
  return {
    kind: "derived",
    attack: outcome.hit ? "hit" : "miss",
    critical: outcome.hit && outcome.critical,
  };
}

/** Saved or failed, from the monster's typed d20 against the caster's DC. */
export function deriveSaveOutcome(input: DerivedSaveInput): DerivedSave {
  const monster = input.target.monster;
  if (!monster) return PICK;
  const common = commonFields(
    input.casterId,
    "derived-save",
    monsterSaveBonus(monster, input.ability),
    input
  );
  const request: D20TestRequest = {
    ...common,
    ...(input.autoFailSourceId
      ? {
          resolution: {
            kind: "automatic",
            outcome: "failure",
            reasonId: "condition-auto-fail",
            sourceId: input.autoFailSourceId,
          },
        }
      : {}),
    ability: input.ability,
    difficultyClass: { kind: "fixed", value: input.difficultyClass },
    kind: "saving-throw",
    target: combatTableEntityRef(input.target.combatantId),
  };
  const ruling = input.dmRuling
    ? input.dmRuling === "saved"
      ? "success"
      : "failure"
    : null;
  const faces = input.autoFailSourceId ? [] : input.faces;
  const status = evaluate(request, faces, ruling)?.outcome.status;
  if (status !== "success" && status !== "failure") return PICK;
  return { kind: "derived", save: status === "success" ? "saved" : "failed-save" };
}
