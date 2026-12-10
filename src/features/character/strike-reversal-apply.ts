/**
 * The open sheet's side of a struck line (#1631): when the session's record loses one
 * of this sheet's damage lines, the sheet gives the hero back what that hit took (see
 * `src/lib/play/strike-reversal.ts`) and drops the line, with the Unconscious line the same hit
 * wrote. Dropping the line is what makes a second snapshot of the same strike do
 * nothing. A line that recorded nothing to give back is only dropped.
 */
import { useEffect } from "react";

import { createAttachedCampaignTracker } from "@/features/campaigns/refresh-attached-sheets";
import { sessionLogStoreFor } from "@/features/campaigns/session-log-source";
import { effectiveMaxHp } from "@/lib/aggregate-character";
import { diagnosticsLog } from "@/lib/diagnostics";
import { useCharacterStore } from "@/stores/characterStore";

import { strikeReversal, watchStruckLines } from "@/lib/play/strike-reversal";

function reverseStruckEntry(entryId: string): void {
  const store = useCharacterStore.getState();
  const doc = store.character;
  if (!doc || store.readonly) return;
  const entries = doc.session.logEntries;
  const index = entries.findIndex((e) => e.id === entryId);
  const entry = entries[index];
  if (!entry) return;
  const { session } = doc;
  const restored = strikeReversal(
    {
      current: session.hp.current,
      temp: session.hp.temp,
      max: effectiveMaxHp(doc.character, session),
      deathSucc: session.deathSucc,
      deathFail: session.deathFail,
      conditions: session.conditions,
    },
    entry.event
  );
  if (restored) store.restoreHpSnapshot(restored);
  store.removeLogEntry(entryId, { alreadyRetracted: true });
  // The fall the hit caused is the next line it wrote: the report drops it too.
  const next = entries[index + 1];
  if (
    entry.event.kind === "hp-damage" &&
    entry.event.downed &&
    next?.event.kind === "condition-gain" &&
    next.event.conditionId === "unconscious"
  )
    store.removeLogEntry(next.id);
  diagnosticsLog("info", "strike.reversed", { entryId, restored: restored !== null });
}

/**
 * While the owner's sheet is open, a line of theirs struck from the session's record
 * gives its hit back here. This costs the one membership read the sheet's session-log
 * panel already makes, and one listener on tonight's session.
 */
export function useStruckLineReversal(
  uid: string | undefined,
  characterId: string | undefined
): void {
  useEffect(() => {
    if (!uid || !characterId) return;
    const onError = (error: unknown): void =>
      diagnosticsLog("warn", "strike.watch-failed", { message: String(error) });
    let stop: (() => void) | null = null;
    let gone = false;
    createAttachedCampaignTracker(uid, characterId)
      .ensure()
      .then(([campaignId]) => {
        if (gone || campaignId === undefined) return;
        stop = watchStruckLines(sessionLogStoreFor(campaignId), characterId, {
          held: () => heldEntryIds(characterId),
          reverse: reverseStruckEntry,
          onError,
        });
      })
      .catch(onError);
    return () => {
      gone = true;
      stop?.();
    };
  }, [uid, characterId]);
}

function heldEntryIds(characterId: string): ReadonlySet<string> {
  const { character, readonly } = useCharacterStore.getState();
  if (readonly || character?.id !== characterId) return new Set();
  return new Set(character.session.logEntries.map((e) => e.id));
}
