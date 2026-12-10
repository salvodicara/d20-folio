/**
 * The DM's device watcher for the players' logged hits (#1628): on every fight or
 * session-log change it applies each pending hit and reverses each taken-back one, one
 * write per line at a time. The transaction's mark makes a repeat harmless; the
 * in-flight set only spares the writes a burst of snapshots would repeat.
 */
import type { EncounterState } from "@/types/campaign";
import type { SessionEntry } from "@/lib/session-log/fold";
import { diagnosticsLog } from "@/lib/diagnostics";

import { applyMove } from "./combat-lifecycle-io";
import {
  pendingPlayerHits,
  planPlayerHit,
  planPlayerHitRetraction,
  retractedPlayerHits,
  type PlayerHit,
} from "./player-hit-apply";

/** The DM's device lands a player's logged hit on a monster (#1628), once: the mark is
 *  read and written in the same transaction. True when it applied. */
async function applyPlayerHit(
  campaignId: string,
  input: { uid: string; hit: PlayerHit }
): Promise<boolean> {
  return (
    (await applyMove(campaignId, (campaign) => {
      const patch = planPlayerHit(campaign, { ...input, campaignId });
      return patch && { patch, result: true };
    })) === true
  );
}

/** The player took an applied hit back: the DM's device reverses its beats, once. */
async function takeBackPlayerHit(
  campaignId: string,
  input: { uid: string; line: string }
): Promise<boolean> {
  return (
    (await applyMove(campaignId, (campaign) => {
      const patch = planPlayerHitRetraction(campaign, { ...input, campaignId });
      return patch && { patch, result: true };
    })) === true
  );
}

export function playerHitApplier(
  campaignId: string,
  uid: string
): (
  encounter: EncounterState | null,
  entries: readonly SessionEntry[],
  retracted: ReadonlySet<string>
) => void {
  const inFlight = new Set<string>();
  const run = (key: string, write: () => Promise<boolean>): void => {
    if (inFlight.has(key)) return;
    inFlight.add(key);
    write()
      .then((applied) => {
        if (applied) diagnosticsLog("info", "player-hit.applied", { line: key });
      })
      .catch((error: unknown) =>
        diagnosticsLog("warn", "player-hit.apply-failed", {
          line: key,
          message: String(error),
        })
      )
      .finally(() => inFlight.delete(key));
  };
  return (encounter, entries, retracted) => {
    for (const hit of pendingPlayerHits(encounter, entries))
      run(hit.line, () => applyPlayerHit(campaignId, { uid, hit }));
    for (const line of retractedPlayerHits(encounter, retracted))
      run(`${line}:x`, () => takeBackPlayerHit(campaignId, { uid, line }));
  };
}
