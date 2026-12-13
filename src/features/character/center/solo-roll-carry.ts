/**
 * A sheet roll made seconds before the DM's fight reaches the sheet (#1525). With no
 * fight visible yet the roll correctly starts a solo fight: the roll on `combat/state`
 * plus a sheet-log `fight-start`. When the fight then arrives with this player's row
 * still empty, the roll belongs to it: it moves into the fight (`encounterInit` plus
 * the report line) and the solo fight closes as if it never started (the roll cleared,
 * its log bound removed). Anything older, or a solo fight already played, stays solo.
 */
import type { GlobalCombat } from "@/features/campaigns/global-combat-context";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import type { LogEntry } from "@/types/character";

/** How old a solo fight may be and still be the DM's fight arriving late. */
export const SOLO_ROLL_CARRY_MS = 60_000;

export interface SoloRollCarryInput {
  /** The open sheet's fight (`sheetEncounter`), `null` when none. */
  status: GlobalCombat | null;
  /** The solo roll the sheet holds (`combatStore.initiative`, the raw d20). */
  soloInitiative: string;
  /** The solo round: a carried fight never advanced. */
  soloRound: number;
  /** No action, movement or reaction is spent in the solo turn. */
  turnUntouched: boolean;
  /** The sheet log, oldest first. */
  log: readonly LogEntry[];
  now: number;
}

export interface SoloRollCarry {
  roll: number;
  bonus: number;
  campaignId: string;
  uid: string;
  /** The solo fight's `fight-start` log entry, removed by the carry. */
  fightStartId: string;
}

/** The roll to carry into the arriving fight, or `null` to leave everything as it is. */
export function soloRollToCarry(input: SoloRollCarryInput): SoloRollCarry | null {
  const { status } = input;
  if (!status || status.initiativeRoll !== null || status.initiativeBonus === null)
    return null;
  const roll = Number(input.soloInitiative);
  if (input.soloInitiative === "" || !Number.isInteger(roll) || roll < 1 || roll > 20)
    return null;
  if (input.soloRound !== 1 || !input.turnUntouched) return null;
  // The solo fight's open bound: the newest fight-start or fight-end must be a start,
  // logged within the window.
  let bound: LogEntry | undefined;
  for (let i = input.log.length - 1; i >= 0; i--) {
    const entry = input.log[i];
    if (entry?.event.kind === "fight-start" || entry?.event.kind === "fight-end") {
      bound = entry;
      break;
    }
  }
  if (!bound || bound.event.kind !== "fight-start") return null;
  const age = input.now - bound.ts;
  if (age < 0 || age > SOLO_ROLL_CARRY_MS) return null;
  return {
    roll,
    bonus: status.initiativeBonus,
    campaignId: status.campaignId,
    uid: status.myId.startsWith("pc-") ? status.myId.slice(3) : status.myId,
    fightStartId: bound.id,
  };
}

/**
 * Close the solo fight and move its roll into the campaign fight. The local part is
 * synchronous, so a second status in the same tick finds no solo roll to carry. The
 * fight row is written only if it is still empty: the DM may have rolled for the player.
 */
export async function carrySoloRoll(carry: SoloRollCarry): Promise<void> {
  const combat = useCombatStore.getState();
  combat.setInitiative("");
  if (combat.fightStarted) combat.setFightStarted(false);
  useCharacterStore.getState().removeLogEntry(carry.fightStartId);
  const live = useCombatStatusStore.getState().status;
  if (live?.campaignId === carry.campaignId && live.initiativeRoll !== null) return;
  const { setEncounterInitiative } = await import("@/features/campaigns/campaign-io");
  await setEncounterInitiative(carry.campaignId, carry.uid, carry.roll);
  const { recordOwnInitiative } =
    await import("@/features/campaigns/combat-lifecycle-io");
  await recordOwnInitiative(carry.campaignId, carry.uid, carry.roll, carry.bonus);
}
