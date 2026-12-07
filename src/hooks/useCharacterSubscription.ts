/**
 * useCharacterSubscription Hook
 *
 * Subscribes to real-time updates on a single character document.
 * Syncs data into the character store and sets up auto-save for mutations.
 * Restores action log from IndexedDB if Firestore data has no log entries.
 *
 * In dev bypass mode, loads the mock character directly (no Firestore).
 *
 * ── Sync design ──────────────────────────────────────────────────────────────
 * Auto-save watches BOTH session AND character.character changes.  When either
 * changes, both fields are saved together — this prevents the common race
 * condition where a session save triggers a Firestore snapshot that carries
 * stale character.character data and silently overwrites a pending local edit.
 *
 * isFromServerRef guards the store subscriber: when setCharacter() is called
 * from an incoming Firestore snapshot the flag is true, so the subscriber
 * skips the save and does not create an infinite loop.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useCampaignsReadStore } from "@/features/campaigns/campaigns-read";
import { useEffect, useRef } from "react";
import { useToastStore } from "@/stores/toastStore";
import { useAuthStore } from "@/stores/authStore";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import {
  subscribeToCharacter,
  createDebouncedSave,
  newWriteId,
  saveStatusCallbacks,
  type DebouncedSaveHandle,
  type WriteStamp,
} from "@/lib/firestore";
import {
  canonicalJsonEquals,
  createCharacterSnapshotReconciler,
  type CharacterSnapshotReconciler,
} from "@/lib/character-snapshot-reconciler";
import { serializeCharacterEnvelope } from "@/lib/character-codec";
import { subscribeCombatState, writeCombatState } from "@/lib/combat-state-io";
import { createCombatStateWriter } from "@/lib/combat-state-writer";
import { storedSessionChanged } from "@/lib/session-overlays";
import {
  readPeerSpends,
  removeFoldedPeerSpends,
  subscribePeerSpends,
} from "@/lib/peer-spends-io";
import type { PeerSpend } from "@/lib/play/peer-spends";
import { combatTrioRootsChanged, sessionToCombatState } from "@/lib/combat-state";
import { loadLogFromIDB } from "@/lib/log-persistence";
import { diagnosticsLog, setDiagnosticsContext } from "@/lib/diagnostics";
import { normalizeLogEntry } from "@/lib/sanitize-session";
import { normalizeLogEntryConcentration } from "@/lib/concentration";
import { sessionToPlayStateV1 } from "@/lib/session-state-codec";
import type { CharacterDoc, LogEntry } from "@/types/character";
import type { CombatState, CombatPersistence } from "@/types/combat-state";
import { effectiveAC, effectiveMaxHp } from "@/lib/aggregate-character";
import { DEV_BYPASS_AUTH as IMPORTED_DEV_BYPASS_AUTH } from "@/lib/dev-bypass";
import {
  MOCK_CHARACTER,
  MOCK_COMBAT_ROUND,
  MOCK_SHOWCASE_CHARACTER,
  MOCK_SHOWCASE_ID,
} from "@/lib/mock";
import { isDevFixtureId, loadDevFixture } from "@/lib/dev-fixtures";
import { isDevScenarioRouteId } from "@/lib/dev-scenario-id";
import { closeShapeGate, settleShapeGateRescue } from "@/lib/shape-gate";
import {
  createConflictRescue,
  type ConflictRescue,
} from "@/features/character/conflict-rescue";
import { CHARACTER_SCHEMA, PLAY_STATE_VERSION } from "@/lib/shape-numbers";
import {
  dropRescueCopy,
  dropUnackedPlay,
  dropUnackedSave,
  keepRescueCopy,
  keepUnackedPlay,
  keepUnackedSave,
  readRescueCopy,
  readUnackedPlay,
  readUnackedSave,
  type UnackedSave,
} from "@/lib/local-draft";
import {
  readDevDocument,
  subscribeDevDocument,
  writeDevDocument,
} from "@/lib/dev-document-store";
import {
  DEV_CHARACTER_COLLECTION,
  devCharacterDocumentId,
  mergeDevCharacterParent,
  projectDevCharacterParent,
  type DevCharacterParent,
} from "@/lib/dev-character-document";
import {
  createAttachedCampaignTracker,
  refreshAttachedSheets,
  type AttachedCampaignTracker,
} from "@/features/campaigns/refresh-attached-sheets";

// Keep unit-test mocking and dev dogfood intact, while letting the production build
// erase the local document-replica path (and its fixture-only dependencies).
function devBypassEnabled(): boolean {
  return import.meta.env.PROD ? false : IMPORTED_DEV_BYPASS_AUTH;
}

/**
 * The parent domain's IDENTITY for reconciliation (§5.3): the canonical form of exactly
 * what the PARENT owns — the codec's `build` plus the metadata a parent write can
 * change. `updatedAt` is a server timestamp and `createdAt`/`portrait*` are written by
 * other seams, so they are deliberately excluded: the question is only "did the server
 * come back with the payload we sent?".
 *
 * The SESSION is deliberately NOT part of this key. In v1 the play session lives in the
 * child, the parent stores `state: {}`, and `parseStoredCharacter` refuses a parent that
 * carries one — so a server-parsed parent ALWAYS hydrates an empty session while the
 * pending payload carries the live one. Keying on the whole envelope therefore made a
 * server snapshot unable to acknowledge a pending parent at all: the domain stayed
 * pending and `parentConflict` stayed true for the whole life of a save.
 */
function parentDomainKey(doc: CharacterDoc): unknown {
  return {
    build: serializeCharacterEnvelope(doc).build,
    revision: doc.revision,
    shared: doc.shared,
    status: doc.status,
  };
}

/**
 * #1414 — whether a server-confirmed sheet shows that a traced write (a save trace, or
 * a copy kept from a lost save) landed. With the write's id (the write chain, #1413):
 * the sheet carries it, or was built directly on it (`baseWriteId`). A sheet that only
 * reached the write's generation is no proof: another device's save looks the same.
 * Without an id (a trace or copy from an older build): the generation, as before.
 */
function writeLanded(
  doc: CharacterDoc,
  baseWriteId: string | null,
  traced: { revision?: number; writeId?: string }
): boolean {
  if (traced.writeId !== undefined)
    return doc.writeId === traced.writeId || baseWriteId === traced.writeId;
  return traced.revision !== undefined && doc.revision >= traced.revision;
}

/**
 * The rules' compare-and-set refusal — the ONLY rejection that invalidates the local
 * payload (another writer advanced `revision`, or access changed). Firestore reports it
 * as `code: "permission-denied"`; a transport that surfaces only a message is matched on
 * that instead. Every OTHER failure is transient as far as this client can tell, so the
 * edit must survive it.
 */
function isCompareAndSetConflict(error: unknown): boolean {
  if (typeof error === "object" && error !== null && "code" in error) {
    const { code } = error as { code?: unknown };
    if (typeof code === "string") return code === "permission-denied";
  }
  return error instanceof Error && error.message.includes("permission-denied");
}

/** The child domain's identity: the whole play document minus its server stamp. */
function childDomainKey(state: CombatState): unknown {
  const rest: Record<string, unknown> = { ...state };
  delete rest.updatedAt;
  return rest;
}

function isCharacterDocValue(value: unknown): value is CharacterDoc {
  return (
    typeof value === "object" &&
    value !== null &&
    "character" in value &&
    "session" in value
  );
}

/**
 * The single equality the reconciler uses for BOTH domains — it dispatches on the shape
 * because a parent and a child are never compared against each other (the reconciler
 * only ever asks "does this domain's pending payload equal this domain's value?").
 */
function reconciledDomainEquals(a: unknown, b: unknown): boolean {
  if (isCharacterDocValue(a) && isCharacterDocValue(b)) {
    return canonicalJsonEquals(parentDomainKey(a), parentDomainKey(b));
  }
  if (a === null || b === null || a === undefined || b === undefined) return a === b;
  return canonicalJsonEquals(
    childDomainKey(a as CombatState),
    childDomainKey(b as CombatState)
  );
}

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, canonicalJson(record[key])])
    );
  }
  return value;
}

/**
 * Subscribe to a character document in Firestore.
 * Loads the character into the store and auto-saves mutations.
 *
 * @param characterId - The Firestore document ID of the character
 */
export function useCharacterSubscription(characterId: string | undefined): void {
  const user = useAuthStore((s) => s.user);
  const setCharacter = useCharacterStore((s) => s.setCharacter);
  const setLoading = useCharacterStore((s) => s.setLoading);
  const setError = useCharacterStore((s) => s.setError);
  const debouncedSaveRef = useRef<DebouncedSaveHandle | null>(null);
  /**
   * T4 — per-character resolver for "which campaigns is this hero attached to?".
   * Lazily resolved on the FIRST auto-save (one membership-scoped read), then the
   * fan-out refreshes the DM-readable sheet + lite party snapshot only in those
   * campaigns. Null when there is no signed-in owner (dev-bypass / unauthed).
   */
  const attachedCampaignsRef = useRef<AttachedCampaignTracker | null>(null);

  /**
   * PER-DOMAIN RECONCILER (audit F7). The parent and the `combat/state` child arrive on
   * two independent listeners; republishing BOTH stored values on every snapshot of
   * EITHER is what clobbered a pending local edit (a re-added custom item, a spent
   * Focus). A domain with an unacknowledged local write keeps materializing that
   * payload, so a sibling snapshot can no longer overwrite it. Lives in a ref because
   * the autosave subscriber (a separate, mount-stable effect) settles the writes it
   * arms. `republishRef` re-publishes the resolved pair from that subscriber.
   */
  const reconcilerRef = useRef<CharacterSnapshotReconciler<
    CharacterDoc,
    CombatState
  > | null>(null);
  /** Re-base the compare-and-set cursor on the server's own generation (after a
   *  rejection). Owned by the subscription effect; a no-op while none is active. */
  const resetRevisionCursorRef = useRef<() => void>(() => {});
  const republishRef = useRef<() => void>(() => {});
  // #1320 — the unsaved-edit evidence the shape gate rescues: whether the last parent /
  // play snapshot still carried writes the server had not taken, and a build payload
  // the rules refused (held until the next snapshot says whether a newer shape caused it).
  const lastPendingRef = useRef({ parent: false, child: false });
  const refusedPayloadRef = useRef<CharacterDoc | null>(null);
  // The last parent that arrived still carrying our queued writes: on a reopened tab
  // the refusal can come before the sheet is published, and this is the edited sheet.
  const pendingParentRef = useRef<CharacterDoc | null>(null);
  // #1276 — whether this tab has sent a build write since the sheet loaded: until then a
  // stored sheet reaching a kept copy's generation can only be that lost write landing.
  const sentSinceLoadRef = useRef(false);
  // #1403 — a build save refused as a revision conflict is kept as a rescue copy. Owned
  // by the subscription effect (it sees the server's sheet); the autosave reports to it.
  const conflictRescueRef = useRef<ConflictRescue | null>(null);

  /**
   * True while setCharacter() is being called from an incoming Firestore
   * snapshot.  The auto-save subscriber checks this flag and skips saving
   * server-sourced state changes to avoid infinite loops.
   */
  const isFromServerRef = useRef(false);

  /**
   * True while the combat-mutable slice is being hydrated from the `combat/state`
   * subdoc into the in-memory session. The parent-doc auto-save subscriber checks it
   * (alongside `isFromServerRef`) so a combat-doc echo never re-persists the parent
   * doc (the snapshot → save → snapshot loop). The combat slice itself no longer has a
   * blanket writer: each store mutator self-persists its op through the injected
   * {@link CombatPersistence} (see below), so there is exactly ONE write per op.
   */
  const isFromCombatRef = useRef(false);

  // Set up subscription (or load mock in dev bypass mode)
  useEffect(() => {
    // Correlation id (ADR-0008): every breadcrumb/report logged while this character
    // is open is stamped with its id; cleared (both branches below) on unmount/switch.
    setDiagnosticsContext({ characterId });
    // Dev bypass: fixtures are only the initial seed. The same parent + combat/state
    // document split then runs through the local replica, including optimistic echoes,
    // reload survival, and cross-tab updates.
    if (devBypassEnabled()) {
      const id = characterId ?? "mock-1";
      const uid = user?.uid ?? "mock-uid";
      const storageId = devCharacterDocumentId(uid, id);
      let cancelled = false;
      let unsubscribeParent = () => {};
      let unsubscribeCombat = () => {};

      const activate = (seed: CharacterDoc, seedRound = 1): void => {
        if (cancelled) return;
        setLoading(true);
        let persisted = readDevDocument<DevCharacterParent>(
          DEV_CHARACTER_COLLECTION,
          storageId
        );
        // A new replica crosses the ownership boundary child-first, then exposes the
        // parent. There is never an observable parent without its complete play document.
        if (!persisted) {
          void writeCombatState(uid, id, sessionToCombatState(seed.session, seedRound));
          persisted = projectDevCharacterParent(seed);
          writeDevDocument(DEV_CHARACTER_COLLECTION, storageId, persisted);
        }

        let quarantined = false;
        // Same per-domain reconciliation as production, over the replica's own parent
        // projection: the dev replica has the SAME microtask-coalesced child write, so a
        // parent echo landing inside that window would revert the play state here too.
        const devReconciler = createCharacterSnapshotReconciler<
          DevCharacterParent,
          CombatState
        >();
        const devWriter = createCombatStateWriter({
          send: (state, base) => writeCombatState(uid, id, state, base),
          reconciler: devReconciler,
          onRejected: () => publish(),
        });
        useCharacterStore
          .getState()
          .setCombatPersistence({ write: (state) => devWriter.write(state) });
        // A level-up writes nothing to Firestore here, as the restore never did: the
        // autosave keeps the replica (#1276).
        useCharacterStore.getState().setWholeSheetWriter(() => Promise.resolve());

        const quarantine = (message: string): void => {
          if (quarantined) return;
          quarantined = true;
          devWriter.stop();
          devReconciler.reset();
          useCharacterStore.getState().setCombatPersistence(null);
          useCharacterStore.getState().setParentPersistenceFlush(null);
          useCharacterStore.getState().setWholeSheetWriter(null);
          setCharacter(null);
          setError(message);
          setLoading(false);
        };
        const publish = (): void => {
          if (quarantined) return;
          const { parent: latestParent, child: latestCombat } = devReconciler.current();
          if (!latestParent) return;
          const current = useCharacterStore.getState().character;
          let parent: CharacterDoc;
          try {
            parent = mergeDevCharacterParent(
              current?.id === id ? current : seed,
              latestParent
            );
          } catch (error) {
            quarantine(error instanceof Error ? error.message : String(error));
            return;
          }
          if (latestCombat === undefined) return;
          isFromServerRef.current = true;
          let loaded: boolean;
          try {
            loaded = useCharacterStore
              .getState()
              .loadCharacterWithCombat(parent, latestCombat, false);
          } catch (error) {
            quarantine(error instanceof Error ? error.message : String(error));
            return;
          } finally {
            isFromServerRef.current = false;
          }
          if (!loaded) {
            quarantine("Invalid character document");
            return;
          }
          setLoading(false);
        };

        unsubscribeParent = subscribeDevDocument<DevCharacterParent>(
          DEV_CHARACTER_COLLECTION,
          storageId,
          (parent) => {
            if (quarantined) return;
            if (!parent) {
              quarantine("Character not found");
              return;
            }
            devReconciler.receiveParent(parent, { hasPendingWrites: false });
            publish();
          }
        );
        unsubscribeCombat = subscribeCombatState(
          uid,
          id,
          (combat, meta) => {
            if (quarantined) return;
            if (combat === null) {
              quarantine("Invalid character document: missing-combat-state");
              return;
            }
            devWriter.observe(combat);
            devReconciler.receiveChild(combat, meta);
            publish();
          },
          (err) => {
            if (quarantined) return;
            quarantine(err.message);
          }
        );
      };

      const cleanup = (): void => {
        cancelled = true;
        unsubscribeParent();
        unsubscribeCombat();
        useCharacterStore.getState().setCombatPersistence(null);
        useCharacterStore.getState().setParentPersistenceFlush(null);
        useCharacterStore.getState().setWholeSheetWriter(null);
        useCharacterStore.getState().setDamageTransferSink(null);
        setCharacter(null);
        setDiagnosticsContext({ characterId: undefined });
      };

      // A `team-<kebab>` id loads one of the 6 real team fixtures (async — the
      // importer + JSON are lazy chunks). Every other id keeps the unchanged
      // synchronous MOCK path so existing previews/tests are untouched.
      if (isDevFixtureId(id)) {
        setLoading(true);
        void loadDevFixture(id).then((doc) => {
          activate(doc ?? { ...MOCK_CHARACTER, id });
        });
        return cleanup;
      }
      // A `scn-<name>` id BUILDS one of the registered dev scenarios (any
      // class/subclass/level) from a concise spec — the general counterpart of
      // the frozen team fixtures, for self-validating a mechanic in the running
      // app. See `lib/dev-scenarios.ts`.
      if (isDevScenarioRouteId(id)) {
        // The scenario builder + the engine it pulls are dev-only — lazy-import so
        // they never weigh on the eager cockpit bundle (mirrors the fixture path).
        setLoading(true);
        void import("@/lib/dev-scenarios").then(({ buildDevScenario }) => {
          activate(buildDevScenario(id) ?? { ...MOCK_CHARACTER, id });
        });
        return cleanup;
      }
      // the coherent showcase Lyra the frames use (`mock-lyra`); every other id keeps
      // the tests' mock
      activate(
        id === MOCK_SHOWCASE_ID ? MOCK_SHOWCASE_CHARACTER : { ...MOCK_CHARACTER, id },
        MOCK_COMBAT_ROUND
      );
      return cleanup;
    }

    if (!user || !characterId) {
      setCharacter(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const reconciler = createCharacterSnapshotReconciler<CharacterDoc, CombatState>(
      reconciledDomainEquals
    );
    reconcilerRef.current = reconciler;

    /**
     * The highest generation this client has SENT. It is allocated AT SEND TIME (see
     * `createDebouncedSave`): a payload superseded inside the debounce window consumes
     * nothing, so consecutive writes carry consecutive generations and the rules' CAS
     * accepts them in queue order — offline included. It never runs ahead of the server:
     * a snapshot from another device pulls the cursor forward through the `max` below.
     */
    let sentRevisionCursor = 0;
    // The write chain (#1413), kept with the cursor and reset with it: the id of the
    // last write this tab sent. While that write is ahead of the server's sheet, the
    // next one builds on it; otherwise on the write the server's sheet names.
    let lastSentWriteId: string | null = null;
    const acknowledgedRevision = (): number =>
      reconciler.current().parentRemote?.revision ?? 0;
    const nextRevision = (): WriteStamp => {
      const acknowledged = acknowledgedRevision();
      const baseWriteId =
        sentRevisionCursor > acknowledged && lastSentWriteId !== null
          ? lastSentWriteId
          : (reconciler.current().parentRemote?.writeId ?? null);
      sentRevisionCursor = Math.max(sentRevisionCursor, acknowledged);
      lastSentWriteId = newWriteId();
      return { revision: ++sentRevisionCursor, writeId: lastSentWriteId, baseWriteId };
    };
    const resetRevisionCursor = (): void => {
      // Back on the server's generation, so the next write builds on the server's id.
      sentRevisionCursor = acknowledgedRevision();
    };
    resetRevisionCursorRef.current = resetRevisionCursor;

    // #1403 — keep a conflict-refused build edit as a build-only rescue copy (no
    // `revision`: a stored sheet at that generation is the OTHER device's, so the
    // lost-save proof below must never drop it).
    conflictRescueRef.current = createConflictRescue({
      keep: async (payload) => {
        if (readRescueCopy(user.uid, characterId, Date.now())) return null;
        const { serializeCharacterEnvelope } = await import("@/lib/character-codec");
        const envelope = serializeCharacterEnvelope(payload);
        const savedAt = Date.now();
        const kept = keepRescueCopy(user.uid, characterId, {
          part: "build",
          savedAt,
          schema: CHARACTER_SCHEMA,
          playVersion: PLAY_STATE_VERSION,
          build: envelope.build,
          state: envelope.state,
        });
        return kept ? savedAt : null;
      },
      drop: (savedAt) => {
        if (readRescueCopy(user.uid, characterId, Date.now())?.savedAt === savedAt)
          dropRescueCopy(user.uid, characterId);
      },
      notify: (notice) =>
        useToastStore.getState().showToast({
          intent: { kind: "edit-not-saved", kept: notice === "kept" },
          duration: 8000,
        }),
    });

    // Create debounced save for auto-persistence
    debouncedSaveRef.current = createDebouncedSave(
      user.uid,
      characterId,
      undefined,
      nextRevision
    );
    // Slot/tracker mutators request this AFTER their synchronous composite action.
    // The microtask in characterStore lets the autosave subscriber arm the latest
    // full payload first, then this flush makes the play resource durable immediately.
    useCharacterStore
      .getState()
      .setParentPersistenceFlush(() => void debouncedSaveRef.current?.flush());
    // A level-up (and its undo) goes through the same ordered queue, so it takes the
    // generation after every write already sent, never the sheet's acknowledged one
    // (#1276). A refusal re-bases the cursor on the server, as a refused autosave does;
    // the listener then republishes the server's copy.
    // Nothing waits for the server, so the sheet is traced as it leaves: a reload or a
    // closed tab before the acknowledgement finds it on the next load (#1276).
    useCharacterStore.getState().setWholeSheetWriter((sheet, source) => {
      const saver = debouncedSaveRef.current;
      if (!saver) return Promise.reject(new Error("The sheet is not open"));
      let sentAt: number | null = null;
      // Retire the trace once settled, unless a newer write traced again since.
      const retire = (): void => {
        const trace = readUnackedSave(user.uid, characterId);
        if (sentAt !== null && trace && trace.revision <= sentAt)
          dropUnackedSave(user.uid, characterId);
      };
      return saver
        .sendWholeSheet(sheet, source, {
          onSend: (revision, writeId) => {
            sentAt = revision;
            sentSinceLoadRef.current = true;
            keepUnackedSave(user.uid, characterId, {
              character: sheet.character,
              session: sheet.session,
              revision,
              writeId,
              at: Date.now(),
              whole: true,
            });
          },
        })
        .then(retire, (err: unknown) => {
          resetRevisionCursor();
          // Refused in this session: the player is told («Level-up failed»).
          retire();
          throw err;
        });
    });
    // Warding Bond: a hit's share lands on the caster's sheet (loaded on demand, so the
    // campaign writer stays off first paint).
    useCharacterStore.getState().setDamageTransferSink((transfers) => {
      void import("@/features/campaigns/campaign-io").then(({ deliverDamageTransfers }) =>
        deliverDamageTransfers(transfers)
      );
    });
    // The combat-mutable slice persists to its own `combat/state` subdoc (not the
    // parent char doc), through the injected persistence seam below.
    const uid = user.uid;
    // Marked play writes are microtask-coalesced: a synchronous command that changes
    // HP + resources + concentration + log emits one complete child write, not one per
    // store mutator. Legacy combat-only writes retain their immediate behavior.
    const logWrite = (err: unknown): void => {
      console.error("Combat-state write failed", err);
    };
    // Play writes sent and not settled yet. A write can settle before an earlier one
    // (a patch with nothing to write resolves at once, offline too), so the trace is
    // retired only when none is left, never by the first answer.
    let playWritesInFlight = 0;
    let lastTracedAt: number | null = null;
    // At most one write per change (src/lib/combat-state-writer.ts): the asks of one
    // command coalesce, and a state the server holds or is about to hold is not resent.
    const writer = createCombatStateWriter({
      send: (state, base) => {
        // #1320 — the trace of a play write the server has not taken yet (the whole
        // sheet at this moment): if this tab closes and a newer shape refuses the
        // queued patch, it is the rescue copy.
        const shown = useCharacterStore.getState().character;
        const at = Date.now();
        if (shown && shown.id === characterId) {
          keepUnackedPlay(user.uid, characterId, {
            character: shown.character,
            session: shown.session,
            at,
          });
          lastTracedAt = at;
        }
        playWritesInFlight += 1;
        const sent = writeCombatState(uid, characterId, state, base);
        void sent.then(
          () => {
            playWritesInFlight -= 1;
            // All settled: retire the trace this tab wrote last (a trace written
            // elsewhere since is not this tab's to retire).
            if (
              playWritesInFlight === 0 &&
              lastTracedAt !== null &&
              readUnackedPlay(user.uid, characterId)?.at === lastTracedAt
            )
              dropUnackedPlay(user.uid, characterId);
          },
          () => {
            playWritesInFlight -= 1;
          }
        );
        return sent;
      },
      reconciler,
      onRejected: (err) => {
        publishResolvedPair();
        logWrite(err);
      },
    });
    const persistence: CombatPersistence = { write: (state) => writer.write(state) };
    useCharacterStore.getState().setCombatPersistence(persistence);
    // T4 — the lazy attached-campaign resolver for the DM-sheet fan-out (one
    // membership-scoped read on the first save; nothing until the owner edits).
    attachedCampaignsRef.current = createAttachedCampaignTracker(user.uid, characterId);

    let idbRestoreStarted = false;
    let quarantined = false;

    const quarantine = (message: string): void => {
      if (quarantined) return;
      diagnosticsLog("error", "character.quarantine", { message });
      quarantined = true;
      reconciler.reset();
      resetRevisionCursor();
      writer.stop();
      debouncedSaveRef.current?.cancel();
      debouncedSaveRef.current = null;
      attachedCampaignsRef.current = null;
      useCharacterStore.getState().setCombatPersistence(null);
      useCharacterStore.getState().setParentPersistenceFlush(null);
      useCharacterStore.getState().setWholeSheetWriter(null);
      setCharacter(null);
      setError(message);
      setLoading(false);
    };

    const restoreLocalLog = (loaded: CharacterDoc): void => {
      if (idbRestoreStarted || loaded.session.logEntries.length !== 0) return;
      idbRestoreStarted = true;
      void loadLogFromIDB(loaded.id).then((entries) => {
        if (quarantined || !entries || entries.length === 0) return;
        const current = useCharacterStore.getState().character;
        if (
          !current ||
          current.id !== loaded.id ||
          current.session.logEntries.length !== 0
        ) {
          return;
        }
        const logEntries = entries
          .map(normalizeLogEntry)
          .filter((entry): entry is LogEntry => entry !== null)
          .map(normalizeLogEntryConcentration);
        useCharacterStore.getState().updateSession({ logEntries });
      });
    };

    // The spends ledger (docs/architecture/2026-11-cross-device-hits.md): what hits
    // from other devices spent on this sheet. Folded once the sheet is loaded, then
    // removed from the ledger; an entry appended meanwhile stays for the next fold.
    let ledger: PeerSpend[] = [];
    const foldLedger = (): void => {
      if (quarantined || ledger.length === 0) return;
      const cur = useCharacterStore.getState().character;
      if (!cur || cur.id !== characterId) return;
      const folded = useCharacterStore.getState().foldPeerSpends(ledger);
      if (folded.length === 0) return;
      removeFoldedPeerSpends(user.uid, characterId, folded).catch((error: unknown) => {
        diagnosticsLog("warn", "combat.peer-spends-remove-failed", {
          message: String(error),
        });
      });
    };

    // A hit from another device writes this sheet's vitals and appends to the ledger in
    // one transaction, but the ledger listener can fall silent while the combat/state
    // one still delivers (rehearsal 2026-11-11: two open sheets missed a spent Uncanny
    // Dodge for 15 s+). So a remote change to the vitals reads the ledger once more.
    // What it finds joins the listener's entries rather than replacing them: an id
    // only one source has seen stays folded, so nothing is applied twice.
    const rereadLedger = (): void => {
      readPeerSpends(user.uid, characterId)
        .then((entries) => {
          if (quarantined) return;
          const known = new Set(ledger.map((entry) => entry.id));
          ledger = [...ledger, ...entries.filter((entry) => !known.has(entry.id))];
          foldLedger();
        })
        .catch((error: unknown) => {
          diagnosticsLog("warn", "combat.peer-spends-reread-failed", {
            message: String(error),
          });
        });
    };

    const publishResolvedPair = (): void => {
      if (quarantined) return;
      // The RESOLVED pair: each domain's unacknowledged local payload when it has one,
      // otherwise the last server value. Never a mix of one domain's local edit with
      // the other domain's stale remote.
      const {
        parent: resolvedParent,
        parentRemote,
        child: lastCombat,
      } = reconciler.current();
      // The store doc's `revision` ALWAYS means "the last generation the server
      // acknowledged", never the optimistic one riding an in-flight write. Every
      // whole-document ceremony (snapshot restore, level-up, sharing) reads its
      // compare-and-set base from this doc, so it must be a base the server holds. A
      // ceremony that races an already-sent autosave is denied by the CAS and surfaces
      // the ordinary save error — correct, and preferable to a silent overwrite.
      const lastParent =
        resolvedParent && parentRemote
          ? { ...resolvedParent, revision: parentRemote.revision }
          : resolvedParent;
      if (lastParent === undefined) return;
      if (lastParent === null) {
        quarantine("Character not found");
        return;
      }
      if (lastCombat === undefined) return;
      if (lastCombat === null) {
        quarantine("Invalid character document: missing-combat-state");
        return;
      }

      isFromServerRef.current = true;
      isFromCombatRef.current = true;
      let loaded: boolean;
      try {
        loaded = useCharacterStore
          .getState()
          .loadCharacterWithCombat(lastParent, lastCombat, false);
      } catch (error) {
        quarantine(error instanceof Error ? error.message : String(error));
        return;
      } finally {
        isFromCombatRef.current = false;
        isFromServerRef.current = false;
      }
      if (!loaded) {
        quarantine("Invalid character document");
        return;
      }
      // The next edit is built on this play state (the snapshot, or the sheet's own
      // unacknowledged write), so it is the base of that edit's write.
      writer.shown(lastCombat);
      const current = useCharacterStore.getState().character;
      if (current) restoreLocalLog(current);
      setLoading(false);
      foldLedger();
    };
    republishRef.current = publishResolvedPair;

    // REMOTE-CHANGE FENCE (§5.4) — what an incoming combat snapshot changed against
    // the OPEN character's live state. Compared against the current store so an
    // identical server confirm of our OWN edit is a no-op. "vitals" names the
    // remotely writable vitals a DM or another player changed (the peer-write fields);
    // "everything" means more than those changed (the owner's own other device).
    const remoteCombatChange = (
      combat: CombatState | null
    ):
      | { kind: "none" }
      | { kind: "vitals"; roots: string[] }
      | { kind: "everything" } => {
      const cur = useCharacterStore.getState().character;
      if (!cur || cur.id !== characterId || !combat) return { kind: "none" };
      const roots = combatTrioRootsChanged(cur.session, combat);
      if (
        !combat.playState ||
        JSON.stringify(canonicalJson(sessionToPlayStateV1(cur.session))) !==
          JSON.stringify(canonicalJson(combat.playState))
      )
        return { kind: "everything" };
      return roots.length > 0 ? { kind: "vitals", roots } : { kind: "none" };
    };

    // #1320 — a document on the server is in a newer shape than this client knows: stop
    // every write and keep this tab's unsaved edits as a rescue copy on the device.
    // Once per sheet, not once per gate: another reader (the party's play states) may
    // have closed the gate first, knowing of no unsaved edit; this sheet still keeps its own.
    let gateHandled = false;
    const tooNew = (): void => {
      if (gateHandled) return;
      gateHandled = true;
      const reconciliation = reconciler.current();
      const refused = refusedPayloadRef.current;
      const shown = useCharacterStore.getState().character;
      const storeDirty =
        reconciliation.parentPending ||
        reconciliation.childPending ||
        lastPendingRef.current.parent ||
        lastPendingRef.current.child;
      const unacked = readUnackedSave(user.uid, characterId);
      const unackedPlay = readUnackedPlay(user.uid, characterId);
      // Of the two traces, the later one holds the newer whole sheet.
      const trace =
        unackedPlay && (!unacked || (unacked.at ?? 0) <= unackedPlay.at)
          ? unackedPlay
          : unacked;
      const local =
        refused ??
        (storeDirty && shown && shown.id === characterId ? shown : null) ??
        pendingParentRef.current ??
        (trace
          ? ({ character: trace.character, session: trace.session } as CharacterDoc)
          : null);
      const dirty = refused !== null || storeDirty || trace !== null;
      // A copy already kept (an earlier pass, before a reload that still found a newer
      // shape) is never overwritten: it is the player's edit, and its date is theirs.
      if (readRescueCopy(user.uid, characterId, Date.now())) {
        dropUnackedSave(user.uid, characterId);
        dropUnackedPlay(user.uid, characterId);
        closeShapeGate({ rescue: "kept" });
        return;
      }
      if (!dirty || !local) {
        closeShapeGate({ rescue: "none" });
        return;
      }
      closeShapeGate({ rescue: "saving" });
      void import("@/lib/character-codec")
        .then(({ serializeCharacterEnvelope }) => {
          const envelope = serializeCharacterEnvelope(local);
          const kept = keepRescueCopy(user.uid, characterId, {
            // Unsaved play edits only exist when the play document had writes pending.
            part:
              reconciliation.childPending ||
              lastPendingRef.current.child ||
              unackedPlay !== null
                ? "all"
                : "build",
            savedAt: Date.now(),
            schema: CHARACTER_SCHEMA,
            playVersion: PLAY_STATE_VERSION,
            build: envelope.build,
            state: envelope.state,
          });
          // Kept: the trace has done its job (a later gate must not bring it back).
          if (kept) {
            dropUnackedSave(user.uid, characterId);
            dropUnackedPlay(user.uid, characterId);
          }
          settleShapeGateRescue(kept ? "kept" : "failed");
        })
        // A copy that cannot be built (an unreadable trace) or a chunk that cannot load:
        // say so, never leave the Reload button waiting on «saving».
        .catch(() => settleShapeGateRescue("failed"));
    };

    // #1276 — a save this device sent and never saw acknowledged, gone from the queue
    // (a reload or a closed tab before Firestore kept it, or a replay the server
    // refused): offer it back through the rescue banner instead of losing it silently.
    // A copy already kept is never overwritten (it is the player's older edit).
    // The trace stays until the copy is kept, so a shape gate closing meanwhile still
    // finds it.
    const rescueLostSave = (lost: UnackedSave): void => {
      const retire = (): void => {
        dropUnackedSave(user.uid, characterId);
        if (lost.whole) dropUnackedPlay(user.uid, characterId);
      };
      void import("@/lib/character-codec")
        .then(({ serializeCharacterEnvelope }) => {
          if (
            quarantined ||
            readUnackedSave(user.uid, characterId)?.revision !== lost.revision
          )
            return;
          if (readRescueCopy(user.uid, characterId, Date.now())) {
            retire();
            return;
          }
          const envelope = serializeCharacterEnvelope({
            character: lost.character,
            session: lost.session,
          } as CharacterDoc);
          const kept = keepRescueCopy(user.uid, characterId, {
            // A level-up rewrote the play state too; a build save did not.
            part: lost.whole ? "all" : "build",
            revision: lost.revision,
            ...(lost.writeId !== undefined ? { writeId: lost.writeId } : {}),
            savedAt: lost.at ?? Date.now(),
            schema: CHARACTER_SCHEMA,
            playVersion: PLAY_STATE_VERSION,
            build: envelope.build,
            state: envelope.state,
          });
          // Kept: the trace has done its job. Not kept (storage full): it stays.
          if (kept) retire();
        })
        // A trace this build cannot read (left by an older one) can never become a
        // copy: retire it, so it does not throw again on every load.
        .catch((err: unknown) => {
          diagnosticsLog("warn", "character.unreadable-trace", {
            message: err instanceof Error ? err.message : String(err),
          });
          if (readUnackedSave(user.uid, characterId)?.revision === lost.revision)
            retire();
        });
    };
    // Only the FIRST server-confirmed sheet of this load decides: while the reopened
    // tab's queue still holds the save, its snapshots carry `hasPendingWrites`, and a
    // queued save that lands clears the trace below. Later in the session a refusal is
    // told to the player where it happens.
    let loadChecked = false;
    sentSinceLoadRef.current = false;

    const unsubscribe = subscribeToCharacter(
      user.uid,
      characterId,
      (doc, meta) => {
        if (quarantined) return;
        lastPendingRef.current.parent = meta.hasPendingWrites;
        pendingParentRef.current = meta.hasPendingWrites ? doc : null;
        // A SERVER-confirmed sheet that shows the traced save landed retires its trace
        // (the tab's own optimistic echo proves nothing). #1414: a sheet that merely
        // reached the save's generation is no proof, since another device's save looks
        // the same; the save's own id is.
        const trace = readUnackedSave(user.uid, characterId);
        if (
          !meta.hasPendingWrites &&
          doc &&
          trace &&
          writeLanded(doc, meta.baseWriteId, trace)
        )
          dropUnackedSave(user.uid, characterId);
        if (!meta.hasPendingWrites && doc && !loadChecked) {
          loadChecked = true;
          if (trace && !writeLanded(doc, meta.baseWriteId, trace)) rescueLostSave(trace);
        }
        // The same proof for a copy kept from a lost save (another tab of this device
        // still had it in flight): it landed after all. Once this tab has sent its own
        // write, an older copy's generation proves nothing.
        const kept = doc ? readRescueCopy(user.uid, characterId, Date.now()) : null;
        if (
          !meta.hasPendingWrites &&
          !sentSinceLoadRef.current &&
          doc &&
          kept &&
          writeLanded(doc, meta.baseWriteId, kept)
        )
          dropRescueCopy(user.uid, characterId);
        // A server snapshot in a shape this client knows: a held refusal was an ordinary
        // conflict (#1203), not a newer shape. Whether it is kept is decided here (#1403).
        conflictRescueRef.current?.snapshot(doc, meta.hasPendingWrites);
        if (!meta.hasPendingWrites) refusedPayloadRef.current = null;
        // Whether this character is in a campaign (#1217): solo play never waits for a
        // campaigns read that keeps failing.
        if (typeof meta.attached === "boolean")
          useCampaignsReadStore.getState().setAttachment(characterId, meta.attached);
        reconciler.receiveParent(doc, meta);
        publishResolvedPair();
      },
      (err) => {
        if (quarantined) return;
        // A12 — surface subscription errors (permission denied, network) instead
        // of silently leaving the sheet stuck on "loading".
        console.error("Character subscription error", err);
        conflictRescueRef.current?.listenerFailed();
        quarantine(err.message);
      },
      tooNew
    );

    // Live listener on the `combat/state` subdoc — hydrate the trio into the
    // session on every snapshot (defaulting to full HP when the doc is absent).
    const unsubscribeCombat = subscribeCombatState(
      user.uid,
      characterId,
      (combat, meta) => {
        if (quarantined) return;
        lastPendingRef.current.child = meta.hasPendingWrites;
        // A SERVER play state equal to the traced one shows the traced write landed.
        if (!meta.hasPendingWrites && combat) {
          const trace = readUnackedPlay(user.uid, characterId);
          if (trace) {
            const traced = sessionToCombatState(trace.session as CharacterDoc["session"]);
            if (
              canonicalJsonEquals(traced.playState, combat.playState) &&
              canonicalJsonEquals(traced.hp, combat.hp)
            )
              dropUnackedPlay(user.uid, characterId);
          }
        }
        if (combat === null) {
          quarantine("Invalid character document: missing-combat-state");
          return;
        }
        // REMOTE-CHANGE FENCE (§5.4): a SERVER-originated combat update. When a DM or
        // another player changed only the remotely writable vitals, the history stays
        // (owner 2026-10-16): every entry remembers which vitals changed, and its undo
        // refuses rather than overwrite them. When more changed (the owner's own other
        // device), the stack is dropped as before. Our OWN optimistic echo carries
        // `hasPendingWrites`, so it never trips this. A character SWITCH is fenced
        // separately by the hydrate effect; this is only the same-character update.
        if (!meta.hasPendingWrites) {
          const change = remoteCombatChange(combat);
          if (change.kind === "everything") useUndoStore.getState().clear();
          else if (change.kind === "vitals") {
            useUndoStore.getState().markRemoteTouched(change.roots);
            rereadLedger();
          }
        }
        writer.observe(combat);
        reconciler.receiveChild(combat, meta);
        publishResolvedPair();
      },
      (err) => {
        if (quarantined) return;
        console.error("Combat-state subscription error", err);
        quarantine(err.message);
      },
      tooNew
    );

    const unsubscribeSpends = subscribePeerSpends(
      user.uid,
      characterId,
      (entries) => {
        ledger = entries;
        foldLedger();
      },
      (err) => {
        // A missing rules deploy reads as permission-denied: the ledger is simply
        // not there yet, and the sheet works as before.
        diagnosticsLog("warn", "combat.peer-spends-subscription", {
          message: err.message,
        });
      }
    );

    return () => {
      unsubscribe();
      unsubscribeCombat();
      unsubscribeSpends();
      // Flush any pending debounced save before tearing the handle down.
      // Without this, an edit made within the debounce window (~2s) is
      // silently lost when the user navigates away or closes the tab.
      const pending = debouncedSaveRef.current;
      if (pending) void pending.flush();
      debouncedSaveRef.current = null;
      // Clear the injected persistence so a later (uid/char)-less render never writes
      // to a stale subdoc; the trio mutators fall back to optimistic-only.
      useCharacterStore.getState().setCombatPersistence(null);
      useCharacterStore.getState().setParentPersistenceFlush(null);
      useCharacterStore.getState().setWholeSheetWriter(null);
      attachedCampaignsRef.current = null;
      reconciler.reset();
      reconcilerRef.current = null;
      republishRef.current = () => {};
      resetRevisionCursorRef.current = () => {};
      conflictRescueRef.current = null;
      setCharacter(null);
      setDiagnosticsContext({ characterId: undefined });
    };
  }, [user, characterId, setCharacter, setLoading, setError]);

  // Legacy parents retain their noncombat session save. A v1 parent persists only
  // build/cache/meta; every SessionState mutation is routed to the complete child.
  useEffect(() => {
    const unsubscribe = useCharacterStore.subscribe((state, prevState) => {
      // Ignore changes that originated from an incoming server / combat snapshot.
      if (isFromServerRef.current || isFromCombatRef.current) return;

      if (
        !state.character ||
        !prevState.character ||
        state.character.id !== prevState.character.id
      ) {
        return;
      }

      // A runtime overlay alone (the projected campaign clock, table rules, others'
      // effects) is no stored change: the clock re-set after every server echo used to
      // save the whole play state again, a write loop that also put a level-up's HP back
      // (rehearsal 2026-11-06; src/lib/session-overlays.ts).
      const sessionChanged = storedSessionChanged(
        prevState.character.session,
        state.character.session
      );
      const buildChanged = state.character.character !== prevState.character.character;
      // The parent's stored `cache` is derived from build + session, so a session edit
      // that moves a derived value still needs a parent write.
      const cacheChanged =
        sessionChanged &&
        (effectiveAC(prevState.character.character, prevState.character.session) !==
          effectiveAC(state.character.character, state.character.session) ||
          effectiveMaxHp(prevState.character.character, prevState.character.session) !==
            effectiveMaxHp(state.character.character, state.character.session));
      const parentChanged = buildChanged || cacheChanged;

      // In v1 every mutable SessionState field lives in the complete child. Explicit
      // combat mutators call the same seam; its microtask coalescer collapses both
      // routes into one write for a composite command.
      if (sessionChanged) state.persistPlayState();

      if (parentChanged) {
        if (devBypassEnabled()) {
          // Persist the same parent/non-combat projection production sends to Firestore.
          const uid = useAuthStore.getState().user?.uid ?? "mock-uid";
          writeDevDocument(
            DEV_CHARACTER_COLLECTION,
            devCharacterDocumentId(uid, state.character.id),
            projectDevCharacterParent(state.character)
          );
          // Simulate save status transitions in dev bypass mode.
          saveStatusCallbacks.onPending();
          setTimeout(() => {
            saveStatusCallbacks.onSaving();
            setTimeout(() => {
              saveStatusCallbacks.onSaved();
            }, 300);
          }, 500);
        } else if (debouncedSaveRef.current) {
          // Stamp the denormalized AC snapshot with the SAME grant-aware formula
          // the cockpit renders, so the roster glance reads a fresh, correct AC
          // WITHOUT importing the SRD engine. Computed only for the persisted
          // payload — the store keeps render-deriving AC live, so this never loops
          // (the snapshot value isn't read back into the store). One source: rule 6.
          const charData = state.character.character;
          const stampedAc = effectiveAC(charData, state.character.session);
          // Always save both together to prevent snapshot-overwrite races. The combat
          // combat slice (HP/conditions/held dice/initiative/death saves) is omitted from the parent doc at
          // the Firestore serialization boundary (`toStoredPayload`) — it lives ONLY in
          // the `combat/state` subdoc (the writer below).
          // COMPARE-AND-SET (design §5.3). The payload is QUEUED carrying the store
          // doc's acknowledged generation; the real one is allocated when the write
          // actually leaves (`onSend`), so a payload superseded inside the debounce
          // window burns no generation. `onSend` re-marks the SENT object pending so the
          // later acknowledge/reject still matches it by equality.
          const payload: CharacterDoc = {
            ...state.character,
            character:
              charData.ac === stampedAc ? charData : { ...charData, ac: stampedAc },
          };
          reconcilerRef.current?.markParentPending(payload);
          debouncedSaveRef.current.save(payload, {
            onSend: (sent) => {
              sentSinceLoadRef.current = true;
              reconcilerRef.current?.markParentPending(sent);
              conflictRescueRef.current?.sent(sent);
              // #1320 — the trace of a save the server has not taken yet: if this tab
              // closes and a newer shape refuses it, it is the rescue copy.
              const owner = useAuthStore.getState().user?.uid;
              if (owner)
                keepUnackedSave(owner, sent.id, {
                  character: sent.character,
                  session: sent.session,
                  revision: sent.revision,
                  ...(typeof sent.writeId === "string" ? { writeId: sent.writeId } : {}),
                  at: Date.now(),
                });
            },
            onResolved: (sent) => {
              reconcilerRef.current?.acknowledgeParentWrite(sent);
              conflictRescueRef.current?.landed(sent);
              const owner = useAuthStore.getState().user?.uid;
              const trace = owner ? readUnackedSave(owner, sent.id) : null;
              if (owner && trace && trace.revision <= sent.revision)
                dropUnackedSave(owner, sent.id);
            },
            onRejected: (sent, error) => {
              // A REJECTED write did not land — whatever the reason — so the generation
              // it claimed was never stored. Re-base the cursor on the server's own
              // acknowledged generation ALWAYS: keeping it would make the next write
              // claim `acknowledged + 2`, which the rules' compare-and-set denies, and
              // one transport hiccup would then cascade into a real conflict.
              resetRevisionCursorRef.current();
              // A NON-conflict failure (offline/`unavailable`, an internal error) says
              // nothing about who owns the document: dropping the payload here would
              // silently delete the user's edit. It stays PENDING, so the next store
              // change or the unmount flush resends it at `acknowledged + 1`. The save
              // store already carries the REAL error message from `runWrite`, so the
              // sheet stays in `SaveStatus="error"` meanwhile.
              if (!isCompareAndSetConflict(error)) return;
              // #1320 — hold the refused edit until the next snapshot says whether a
              // newer shape caused the refusal (then it is the rescue copy).
              refusedPayloadRef.current = sent;
              // The rules refused this generation (a revision conflict, a permission
              // change): drop the local payload and republish what the server holds.
              reconcilerRef.current?.rejectParentWrite(sent);
              republishRef.current();
              // Say it (#1203): the badge alone read as a stuck save. #1403 — and keep the
              // edit as a rescue copy when the server's sheet proves another device took
              // this generation; the notice says which.
              const rescue = conflictRescueRef.current;
              if (rescue) rescue.refused(sent);
              else
                useToastStore.getState().showToast({
                  intent: { kind: "edit-not-saved" },
                  duration: 8000,
                });
            },
            // Only the restore / level-up ceremony cancels a queued save. It publishes
            // its own whole-document state and its batch echoes back, so republishing the
            // PRE-ceremony remote here would briefly flash the superseded sheet.
            onCancelled: (queued) => reconcilerRef.current?.rejectParentWrite(queued),
          });
        }
      }

      // T4 fan-out reflects the complete live sheet and therefore follows any
      // session/build edit even when a play-only session edit correctly skips the parent.
      if (sessionChanged || buildChanged) {
        const owner = useAuthStore.getState().user?.uid;
        const tracker = attachedCampaignsRef.current;
        if (owner && tracker) {
          const charData = state.character.character;
          const stampedAc = effectiveAC(charData, state.character.session);
          const acStamped =
            charData.ac === stampedAc ? charData : { ...charData, ac: stampedAc };
          void refreshAttachedSheets(tracker, owner, {
            ...state.character,
            character: acStamped,
          });
        }
      }
    });

    return unsubscribe;
  }, []);

  // Explicit combat mutators and the v1 session subscriber share one microtask-coalesced
  // complete writer. Inbound snapshots stay behind the hydration guards and never echo.

  // Flush any pending debounced PARENT-doc save when the page is hidden, closed,
  // reloaded or navigated away from. Without this, an edit made within the debounce
  // window before the page goes away is silently lost — the in-memory store state is
  // correct but never persisted. A phone lock or an app switch fires
  // `visibilitychange → hidden`, often with no `pagehide` after it (the page is frozen,
  // then discarded), so `hidden` flushes too (#1275); the flush commits synchronously
  // once the codec is loaded. `pagehide` fires more reliably than `beforeunload` on
  // mobile Safari. (Combat-state writes are immediate, not debounced.)
  useEffect(() => {
    function flush() {
      const pending = debouncedSaveRef.current;
      if (pending) void pending.flush();
    }
    function flushWhenHidden() {
      if (document.visibilityState === "hidden") flush();
    }
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, []);
}
