/**
 * What a player's hit on a monster tells the DM's screen, which applies it (#1628):
 * the attack's outcome, «Non letale» (the DM's apply leaves the monster at 1 HP instead
 * of 0) and each damage type before the monster's own defenses, which the DM's screen
 * applies through its stat block. A light module: the sheet's apply path imports it.
 */
import type { DamageInstance } from "@/lib/damage-intake";
import type { CombatEvent } from "@/types/combat-log";

type EffectGiven = Extract<CombatEvent, { kind: "effect-given" }>;

export function hitForTheDm(hit: {
  outcome?: EffectGiven["outcome"];
  knockOut?: boolean;
  parts?: ReadonlyArray<DamageInstance>;
}): Pick<EffectGiven, "outcome" | "knockOut" | "parts" | "dmApplies"> {
  return {
    ...(hit.outcome ? { outcome: hit.outcome } : {}),
    ...(hit.knockOut ? { knockOut: true as const } : {}),
    ...(hit.parts ? { parts: [...hit.parts] } : {}),
    dmApplies: true,
  };
}
