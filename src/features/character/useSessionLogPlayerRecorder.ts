/**
 * Record the owner's own sheet gestures into the session log of the campaign the
 * character is attached to. The campaign is resolved once when the sheet opens (one
 * membership read, shared with the struck-line watch below); a character attached
 * nowhere records nothing and listens to nothing. Every
 * failure goes to diagnostics and never touches the sheet. Each line carries the round of
 * the fight this sheet is in, so it lands in that round even while the DM's page is
 * closed and writes no round marker. The same sheet gives back a hit whose line someone
 * struck from tonight's session (`createStruckLineWatch`, #1631).
 */

import { useEffect } from "react";

import {
  seenRound,
  useCombatStatusStore,
} from "@/features/campaigns/global-combat-context";
import { createAttachedCampaignTracker } from "@/features/campaigns/refresh-attached-sheets";
import { diagnosticsLog } from "@/lib/diagnostics";
import { createCharacterLogMirror, createSessionRecorder } from "@/lib/session-log";
import { sessionLogStoreFor } from "@/features/campaigns/session-log-source";
import { useAuthStore } from "@/stores/authStore";
import { setPlayLogSink } from "@/stores/characterStore";

import { createStruckLineWatch } from "./strike-reversal-apply";

type Mirror = ReturnType<typeof createCharacterLogMirror>;

export function useSessionLogPlayerRecorder(characterId: string | undefined): void {
  const uid = useAuthStore((s) => s.user?.uid);

  useEffect(() => {
    if (!uid || !characterId) return;
    const onError = (error: unknown): void =>
      diagnosticsLog("warn", "session-log.player-failed", { message: String(error) });
    const tracker = createAttachedCampaignTracker(uid, characterId);
    const struck = createStruckLineWatch(tracker, characterId, onError);
    struck.wake();
    let mirror: Promise<Mirror | null> | null = null;
    const resolve = (): Promise<Mirror | null> =>
      (mirror ??= tracker.ensure().then(([campaignId]) => {
        if (campaignId === undefined) return null;
        const recorder = createSessionRecorder({
          store: sessionLogStoreFor(campaignId),
          uid,
          seen: () =>
            seenRound(useCombatStatusStore.getState().status, campaignId, characterId),
        });
        return createCharacterLogMirror({ recorder, characterId, actor: `pc-${uid}` });
      }));
    const forward = (send: (m: Mirror) => Promise<void>): void => {
      resolve()
        .then((m) => (m ? send(m) : undefined))
        .catch(onError);
    };
    setPlayLogSink({
      added: (id, entry) => {
        if (id === characterId) forward((m) => m.added(entry).then(() => struck.wake()));
      },
      removed: (id, entryId) => {
        if (id === characterId) forward((m) => m.removed(entryId));
      },
      corrected: (id, entry) => {
        if (id === characterId) forward((m) => m.corrected(entry));
      },
    });
    return () => {
      struck.stop();
      setPlayLogSink(null);
    };
  }, [uid, characterId]);
}
