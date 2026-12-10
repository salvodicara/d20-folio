/**
 * The open sheet's side of a struck line (#1631): when the session's record loses one
 * of this sheet's lines (a hit, a heal, a condition gained or lost), the sheet undoes
 * what that line did (see
 * `src/lib/play/strike-reversal.ts`) and drops the line, with the Unconscious line a
 * struck hit wrote. Dropping the line is what makes a second snapshot of the same strike do
 * nothing. A line that recorded nothing to give back is only dropped.
 */
import type { AttachedCampaignTracker } from "@/features/campaigns/refresh-attached-sheets";
import { sessionLogStoreFor } from "@/features/campaigns/session-log-source";
import { effectiveMaxHp } from "@/lib/aggregate-character";
import { diagnosticsLog } from "@/lib/diagnostics";
import { useCharacterStore } from "@/stores/characterStore";

import {
  strikeReversal,
  struckCondition,
  watchStruckLines,
} from "@/lib/play/strike-reversal";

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
  // A condition goes through the store's own paths (sources, effects, Hide's find-DC),
  // which write the change as a line of its own: «loses Poisoned» after the strike.
  const condition = struckCondition(entry.event, session.conditions);
  if (condition && "remove" in condition) store.removeConditionSilent(condition.remove);
  if (condition && "add" in condition) store.addCondition(condition.add);
  // The fall the hit caused is the next line it wrote: the report drops it too.
  const next = entries[index + 1];
  if (
    entry.event.kind === "hp-damage" &&
    entry.event.downed &&
    next?.event.kind === "condition-gain" &&
    next.event.conditionId === "unconscious"
  )
    store.removeLogEntry(next.id);
  diagnosticsLog("info", "strike.reversed", {
    entryId,
    restored: restored !== null,
    condition: condition !== null,
  });
}

/**
 * While the owner's sheet is open, a line of theirs struck from tonight's session gives
 * its hit back here. It shares the recorder's campaign tracker (one membership read for
 * both) and listens only to a session open tonight: `wake` at open, and again after the
 * sheet writes a line, since that first line may be what opens tonight's session.
 */
export function createStruckLineWatch(
  tracker: AttachedCampaignTracker,
  characterId: string,
  onError: (error: unknown) => void
): { wake(): void; stop(): void } {
  let watch: ReturnType<typeof watchStruckLines> | null = null;
  let waking = false;
  let gone = false;
  return {
    wake() {
      if (gone || waking || watch?.listening()) return;
      waking = true;
      tracker
        .ensure()
        .then(([campaignId]) => {
          if (gone || campaignId === undefined) return;
          watch?.stop();
          watch = watchStruckLines(sessionLogStoreFor(campaignId), characterId, {
            held: () => heldEntryIds(characterId),
            reverse: reverseStruckEntry,
            onError,
          });
        })
        .catch(onError)
        .finally(() => {
          waking = false;
        });
    },
    stop() {
      gone = true;
      watch?.stop();
    },
  };
}

function heldEntryIds(characterId: string): ReadonlySet<string> {
  const { character, readonly } = useCharacterStore.getState();
  if (readonly || character?.id !== characterId) return new Set();
  return new Set(character.session.logEntries.map((e) => e.id));
}
