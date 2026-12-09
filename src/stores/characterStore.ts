/**
 * Character Store
 *
 * Manages the currently-active character document in memory.
 * Single source of truth for HP, spell slots, trackers, conditions, etc.
 * Shared across all pages (Combat, Spells, Features, Equipment).
 */

import { restRecovery, restResources } from "@/lib/play/rest-recovery";
import { docAtClock } from "@/lib/play/campaign-clock";
import { withCampaignClock, type ProjectedCampaignClock } from "@/lib/play/clock";
import type { TableRules } from "@/lib/table-rules";
import { applySpeciesChoices, pendingSpeciesChoices } from "@/lib/species-choices";
import { applyOwedClassPicks, type ClassPickAnswer } from "@/lib/owed-class-picks";
import { learnWildShapeForms } from "@/lib/wild-shape-forms";
import { resolveOwedSubclass, type SubclassAnswers } from "@/lib/subclass-pick";
import { markDiscoveries } from "@/lib/magical-discoveries";
import { reconcileBuildChoices } from "@/lib/reconcile-build";
import type { ChoicePicks } from "@/lib/feature-choices";
import type { AbilityCode } from "@/types/ability";
import { equipmentKeyMatches } from "@/lib/equipment-key";
import { highestSpellSlotLevel } from "@/lib/multiclass-slots";
import { causalPatch, undoPatch } from "@/lib/play/causal-patch";
import { create, type StateCreator } from "zustand";
import { noteHpClamp, setHpClampRestorer } from "@/stores/hp-clamp-ledger";
import { hpClampedToDroppedMax } from "@/lib/play/max-hp-drop";
import type {
  CharacterDoc,
  LogEntry,
  SessionDefenseKind,
  SessionState,
  TrackerState,
  ZeroHpConsequence,
} from "@/types/character";
import type { CombatEvent } from "@/types/combat-log";
import type {
  CombatState,
  CombatPersistence,
  PendingConcentrationSave,
} from "@/types/combat-state";
import { applyCombatToSession, sessionToCombatState } from "@/lib/combat-state";
import { changeConcentration } from "@/lib/play/concentration";
import {
  applySheetEvent,
  withEventConsequences,
  type SheetEvent,
} from "@/lib/play/sheet-events";
import {
  createPlayLogShadow,
  type PlayLogShadow,
  type ShadowStats,
} from "@/lib/play/play-log-shadow";
import {
  amendLogEntry as amendLogEntryEvent,
  appendLogEntry,
  MAX_LOG,
  removeLogEntry as removeLogEntryById,
} from "@/lib/play/log";
import { takeDamage } from "@/lib/play/damage";
import { resourceLogEvents } from "@/lib/play/resource-log";
import type { DamageTransfer } from "@/lib/combat-transition";
import { spendZeroHpSaver, type ZeroHpSaveResult } from "@/lib/play/zero-hp-savers";
import {
  foldPeerSpends as foldPeerSpendsInto,
  pendingPeerSpends,
  type PeerSpend,
} from "@/lib/play/peer-spends";
import { longRestFadeEvents, longRestFades, omitStateKeys } from "@/lib/play/rests";
import { topUpUsed } from "@/lib/play/tracker-rolls";
import { prepareStudy } from "@/lib/play/study-command";
import {
  advanceEffectTimers as advanceEffectTimersOf,
  expiredBoundaries,
} from "@/lib/play/effect-timers";
import { assumeBeastForm, dropBeastForm } from "@/lib/play/forms";
import {
  drinkPotion,
  endStatesOnAct,
  recoverPerTurnTrackers as recoverPerTurnTrackersOf,
  restoreStateKey,
  type StateEndingAct,
  type StateEndingActDetail,
} from "@/lib/play/states";
import { breathLogEvents } from "@/lib/play/suffocation";
import { riderTakenEvents, riderTakenLog } from "@/lib/play/rider-taken";
import type { RiderEffect } from "@/lib/activities";
import type { LocText } from "@/lib/loc-text";
import {
  unheldItemStateEvents,
  unheldItemStateLogEvents,
} from "@/lib/play/item-held-states";
import {
  recoverTrackerByAltCost as recoverByAltCost,
  recoverTrackerByMinSlot as recoverByMinSlot,
  recoverTrackerFromSpellSlot as recoverFromSpellSlot,
  restorePrior,
  restoreTrackerEntry,
  type PlayCommit,
} from "@/lib/play/recoveries";
import { removeCondition as removeConditionFrom } from "@/lib/play/conditions";
import {
  setDeathSaves as setDeathSavesTo,
  UNCONSCIOUS_CONDITION_ID,
  zeroHpDropOf,
} from "@/lib/play/vitals";
import {
  cellWith,
  commitWorldCondition,
  commitWorldVitals,
  drainedTemporary,
} from "@/lib/play/world-commit";
import type { StoredConcentration } from "@/types/ids";
import { saveLogToIDB, clearLogFromIDB } from "@/lib/log-persistence";
import {
  firedTriggerRestores,
  getInitiativeTrackerTopUps,
  resolveActiveStatesEndingOn,
  resolveActiveStatesEndingOnRest,
  resolveTrackers,
  potionTimerKey,
} from "@/lib/smart-tracker";
import { totalLevel, getClasses } from "@/lib/classes";
import { currentForm, formSourceKind, selfFormRule } from "@/lib/polymorph";
import type { BeastStatBlock } from "@/data/types";
import { getSpellById } from "@/data/spells";
import { getBeast } from "@/data/beasts";
import type { FamiliarCreatureType } from "@/lib/familiar-ids";
import { concentrationValue } from "@/lib/concentration";
import { concentrationSaveDc } from "@/lib/compute";
import {
  effectiveAC,
  effectiveMaxHp,
  maxHpBase,
  withEquipment,
} from "@/lib/aggregate-character";
import { baseBundleKey, resolveAllGrantSources } from "@/lib/resolve-grant-sources";
import { endsConcentration } from "@/lib/status";
import { conditionBreaksConcentration } from "@/lib/condition-effects";
import { evaluateGrants } from "@/lib/grants";
import { slotUsageKey } from "@/lib/cast-options";
import { applyHealing as healHp } from "@/lib/combat-hp";
import {
  allBundleSpellIds,
  getAlwaysPreparedFromGrants,
  injectExpandedSpells,
} from "@/lib/expanded-spells";
import { useToastStore } from "@/stores/toastStore";
import {
  registerUndoableToast,
  setRemoteUndoGuard,
  useUndoStore,
} from "@/stores/undoStore";
import { useCombatStore } from "@/stores/combatStore";
import type { ActiveCombatEffect, CombatantRef } from "@/types/combat-effect";
import {
  endedEffectSuccessor,
  isEffectActiveAtEncounterPosition,
  mergeActiveCombatEffects,
} from "@/lib/combat-effects";
import {
  applyResourceOperation,
  isValidItemInstanceId,
  type ItemResourceOperation,
  type ResourceApplyResult,
  type ResourceItemBinding,
  type ResourceItemSpec,
} from "@/lib/resources";
import {
  simulateItemResourceOperations,
  type ItemResourceOperationBatchResult,
  type ItemResourceOperationEntry,
} from "@/lib/item-resource-boundaries";
import {
  applyMechanicsPlanToCharacter,
  type MechanicsPlan,
  type MechanicsReceipt,
} from "@/lib/mechanics-command";
import {
  characterTrackerSeeds,
  characterWorldState,
  persistedWorldUid,
  zeroTrackFor,
  planSelfConditionApply,
  undoCharacterAction,
} from "@/lib/mechanics-world-store";
import {
  canCharacterRest,
  deathSaveLimits,
  isCharacterAlive,
  stabilisedInPlay,
} from "@/lib/character-status";
import {
  concentrationSaveD20Context,
  conditionEndsHeldConcentration,
  damageQueuesConcentrationSave,
  resolveCharacterConcentrationSave,
  type FailedSaveReroll,
  resolveCharacterDeathSave,
  BARDIC_INSPIRATION_DIE_SOURCE,
  type CharacterEnteredD20Result,
  type PostRollUse,
} from "@/lib/character-d20-tests";
import { parsePersistedPlayStateV1 } from "@/lib/session-state-codec";
import { createItemInstanceId } from "@/lib/item-resources";
import { itemCopies, itemCopyItemId } from "@/lib/homebrew-items";
import { exactItemCopy } from "@/lib/item-copies";

export type MechanicsPlanCommitResult =
  | { status: "applied"; receipt: MechanicsReceipt }
  | {
      status: "rejected";
      reason:
        | "readonly"
        | "character-missing"
        | "character-mismatch"
        | "owner-missing"
        | "stale-plan"
        | "invalid-plan";
    };

/** Result of one entered-D20 command. Its inverse is a whole-command CAS: it
 * restores exactly this command's state, or fails closed after any later edit. */
export interface D20TestCommitResult {
  result: CharacterEnteredD20Result;
  undo: () => boolean;
}

/** The persisted log cap lives with the log transitions; re-exported for callers. */
export { MAX_LOG } from "@/lib/play/log";

function trackerStateEquals(a: TrackerState | undefined, b: TrackerState): boolean {
  if (!a || a.used !== b.used) return false;
  const aRolls = a.rolls ?? [];
  const bRolls = b.rolls ?? [];
  return (
    aRolls.length === bRolls.length &&
    aRolls.every((roll, index) => roll === bRolls[index])
  );
}

/** A whole-sheet write: the sheet (build + session) and the metadata its public copy needs.
 *  Resolves when the server accepts it; rejects when the server refuses it. */
export type WholeSheetWriter = (
  sheet: { character: CharacterDoc["character"]; session: CharacterDoc["session"] },
  source: Pick<CharacterDoc, "shared" | "status" | "portraitUrl" | "portraitCrop">
) => Promise<void>;

interface CharacterState {
  /** The active character document (null if none loaded) */
  character: CharacterDoc | null;
  /** Whether the character is loading from Firestore */
  loading: boolean;
  /** Error message if loading failed */
  error: string | null;
  /**
   * T4 — read-only mode: the loaded sheet belongs to someone else (a DM viewing a
   * party member's character). EVERY mutation below short-circuits, and
   * `patchCharacter` no-ops, so there is no write path and no auto-save — a
   * defense-in-depth backstop behind the UI hiding its edit affordances. Set via
   * `loadReadonly()`; cleared by `setCharacter()` (the normal owner-edit path).
   */
  readonly: boolean;
  /**
   * The (uid, charId)-bound combat-state persistence seam, INJECTED by
   * `useCharacterSubscription` once a real subscription opens (`null` until then, and
   * `null` under DEV_BYPASS — optimistic-store-only, no network). Every combat-trio
   * mutator below applies its optimistic in-memory change AND, when set, persists the
   * WHOLE resulting {@link CombatState} through this seam (`writeCombatState` →
   * offline-queueable `setDoc(merge)`), so a damage / heal / condition / death-save taken
   * OFFLINE is durably queued and replayed on reconnect. Keeping it an injected interface
   * (not a direct `combat-state-io` import) is what lets the store stay Firebase-free and
   * unit-testable. See {@link CombatPersistence}.
   */
  combatPersistence: CombatPersistence | null;
  /** Flush the already-scheduled parent-character save after a play-resource mutation.
   * Injected by the subscription so this store remains Firebase-free. */
  parentPersistenceFlush: (() => void) | null;
  /** Send a whole-sheet write (a level-up, its undo) through the open sheet's ordered
   * save queue (#1276): it takes the next generation at send and never waits for the
   * server. Injected by the subscription; null when no sheet is subscribed. */
  wholeSheetWriter: WholeSheetWriter | null;
  /** Where a hit's shared damage goes (Warding Bond: the caster takes the same amount).
   * Injected by the campaign layer, which lands each share on the caster's sheet; with
   * none (no campaign) a share has nowhere to go. */
  damageTransferSink: ((transfers: DamageTransfer[]) => void) | null;
  /** Where an act goes beyond this sheet: the effects others left on the character
   * that end on it (an ally's Invisibility ends on its attack). Injected by the
   * campaign layer, which revokes them. */
  stateEndingActSink: ((act: StateEndingAct) => void) | null;
  /**
   * The SOLO combat `round` hydrated from the `combat/state` subdoc — the round's
   * in-store mirror (the parallel of {@link combatEpoch}). The SESSION no longer carries
   * round (it moved to the subdoc as its sole persisted home); the turn engine
   * (`combatStore.round`) is its live in-memory home, and this is the value a combat write
   * persists back. Kept in sync by `hydrateCombatState` (inbound) and `persistCombatTurnState`
   * (a local turn advance), so every whole-object combat write carries the current round.
   */
  combatRound: number;
  /** SOLO: a fight was started («Start combat»), mirrored like {@link combatRound}. */
  combatSoloFightStarted: boolean;
  /** Effective local effects consumed by the sheet: legacy occurrences plus the
   * authored ledger fold. This derived array is never persisted as a whole. */
  combatActiveEffects: ActiveCombatEffect[];
  /** Legacy source-owned occurrences persisted in `CombatState.activeEffects`. */
  combatLegacyActiveEffects: ActiveCombatEffect[];
  combatAppliedEncounterEffects: CombatState["appliedEncounterEffects"];
  combatTurnEconomy: CombatState["turnEconomy"];
  /** Durable FIFO of one unresolved save per landed damage packet. */
  combatPendingConcentrationSaves: PendingConcentrationSave[];
  /** Campaign-owned effects currently projected onto one character id. */
  encounterEffectProjection: {
    characterId: string;
    effects: ReadonlyArray<ActiveCombatEffect>;
  } | null;

  // Actions
  setCharacter: (doc: CharacterDoc | null) => void;
  /**
   * A sheet edit with ONE undo for the edit and every consequence it set off (an item
   * taken off ends the state it gave, the Ring of Invisibility's Invisible): the
   * whole prior state comes back, while nothing changed since. Null when the edit
   * changed nothing. The edit path for surfaces that offer an undo.
   */
  editCharacter: (doc: CharacterDoc) => (() => boolean) | null;
  /**
   * Study one copy of a manual or tome: its ability score rises in the stored sheet
   * and the copy spends its one use, turning nonmagical, so it can't be studied
   * twice. One undo puts both back; null when the copy can't be studied.
   */
  studyItem: (instanceId: string) => (() => boolean) | null;
  /** Project campaign-owned effects without adding them to character persistence. */
  setEncounterEffects: (
    characterId: string | null,
    effects?: ReadonlyArray<ActiveCombatEffect>
  ) => void;
  /** Project the campaign's table rules onto the open character (`null`: RAW). */
  setTableRules: (characterId: string, rules: TableRules | null) => void;
  /** Project the campaign's clock onto the open character (`null`: a solo sheet). */
  setCampaignClock: (characterId: string, clock: ProjectedCampaignClock | null) => void;
  /** Project a party paladin's Aura of Protection onto the open character (`null`: none). */
  setPartyAura: (
    characterId: string,
    aura: { from: string; name: string; bonus: number } | null
  ) => void;
  /** Inject (or clear) the combat-state persistence seam — the subscription lifecycle. */
  setCombatPersistence: (persistence: CombatPersistence | null) => void;
  /** Persist the current complete play owner through the injected seam. */
  persistPlayState: () => void;
  setParentPersistenceFlush: (flush: (() => void) | null) => void;
  setWholeSheetWriter: (writer: WholeSheetWriter | null) => void;
  setDamageTransferSink: (sink: ((transfers: DamageTransfer[]) => void) | null) => void;
  setStateEndingActSink: (sink: ((act: StateEndingAct) => void) | null) => void;
  /** T4 — load a sheet in read-only mode (DM viewing a member's character). */
  loadReadonly: (doc: CharacterDoc | null) => void;
  /** Atomically publish one parent + play-state pair. Marked v1 parents are never
   * exposed to consumers before their complete child has passed hydration. */
  loadCharacterWithCombat: (
    doc: CharacterDoc,
    combat: CombatState | null,
    readonly: boolean
  ) => boolean;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  /**
   * Hydrate the combat-mutable trio (HP / conditions / initiative / death saves)
   * from the `combat/state` subdoc into the in-memory session, so EVERY existing
   * reader (compute, use-hp-controls, rest, level-up) sees the live values without
   * changing. `combat === null` (subdoc ABSENT — a fresh / not-yet-migrated
   * character) defaults to FULL effective HP, no conditions, blank initiative, and
   * cleared death saves — never 0 HP. SRD-aware only for the effective-max clamp.
   *
   * This applies the trio WITHOUT touching any other session field and WITHOUT
   * side effects (no log, no toast) — the subscription hook wraps it behind a
   * from-combat guard so it never echoes back out as a save.
   */
  hydrateCombatState: (combat: CombatState | null) => void;
  /**
   * Fold the spends ledger (what hits from other devices spent on this sheet:
   * docs/architecture/2026-11-cross-device-hits.md) into the sheet, once per entry,
   * and persist it. Returns the entries now folded, for the caller to remove from
   * the ledger. Never on a read-only sheet, never undoable.
   */
  foldPeerSpends: (entries: ReadonlyArray<PeerSpend>) => PeerSpend[];
  // Session state mutations (immediate, used outside combat)
  updateSession: (partial: Partial<SessionState>) => void;
  /** Set the held Heroic Inspiration token in the combat-state SSOT. */
  setHeroicInspiration: (held: boolean) => void;
  /** Replace/clear the held Bardic Inspiration die in the combat-state SSOT. */
  setBardicInspirationDie: (die: string) => void;
  /**
   * Set current HP to an exact value (rest / undo / level-up / heal-from-0 reset).
   * `opts.persist: false` applies the optimistic in-memory change ONLY — used by
   * {@link applyHealing}, whose persistence must be the heal DELTA (composes with a
   * concurrent writer), not this ABSOLUTE write (which would clobber it). Defaults to
   * persisting via the absolute-HP combat-state write.
   */
  setHP: (current: number, opts?: { persist?: boolean }) => void;
  /**
   * Persist the in-memory `session.initiative` — the SOLO raw d20 roll — to the
   * `combat/state` subdoc (an ABSOLUTE last-writer-wins write). The cockpit keeps
   * initiative in `combatStore` and mirrors it onto the session via `updateSession`;
   * this routes that slice to the subdoc. SOLO ONLY: a campaign encounter's roll is a
   * campaign-doc write (`setEncounterInitiative`) the turn meter routes directly — it
   * never passes through here. A no-op without an injected persistence.
   */
  persistInitiative: () => void;
  /** Persist the current turn's spent economy together with its solo-round mirror. */
  persistCombatTurnState: (
    round: number,
    turnEconomy: NonNullable<CombatState["turnEconomy"]>,
    soloFightStarted: boolean
  ) => void;
  setTempHP: (temp: number) => void;
  /**
   * Apply incoming damage: temp HP absorbs first, then current HP. The
   * concentration-save DC is computed from the **total** incoming damage
   * (including the portion absorbed by temp), not just the current-HP
   * delta — RAW 2024 PHB.
   *
   * `amount` is the damage TAKEN (the caller resolves the character's own
   * defenses first — `lib/damage-intake.ts`). The 0-HP rules apply here
   * (SRD "Death Saving Throws" / "Instant Death" — RA-03/RA-10):
   *  - **Dropping to 0** resets the dying track to 0/0 (a fresh knockout),
   *    applies the Unconscious condition, and — when the remainder past 0
   *    reaches the effective max — is massive-damage instant death (3 fails).
   *  - **Damage while already at 0** never lowers HP further; it adds one
   *    death-save failure (`opts.crit` → two), ends a Stable state (the saves
   *    restart), and is instant death when it reaches the effective max.
   *    A no-op once dead (3 failures).
   *  - The explicit `setHP` override can clear the track and Unconscious condition;
   *    ordinary healing cannot revive a dead character.
   * Returns a causal whole-owner inverse when a positive safe-integer packet
   * commits; the inverse rejects any intervening character/combat-state change.
   */
  applyDamage: (
    amount: number,
    opts?: {
      crit?: boolean;
      hit?: { attacker: CombatantRef | null; attackMode?: "melee" | "ranged" };
      /** Damage known not to be an attack's hit (a fall): no Uncanny Dodge halving. */
      notAnAttack?: true;
      /** What dropping to 0 brings (Disintegrate), pending the zero-HP savers. */
      onZeroHp?: ZeroHpConsequence;
    }
  ) => (() => boolean) | null;
  /**
   * Apply healing: raise current HP by `amount` (clamped to max). The dedicated
   * healing seam (mirror of {@link applyDamage}) — used by the HP control's heal
   * action so the combat log gets ONE structured `hp-heal` event from the store,
   * not a low-level `setHP` (which also serves rest/undo/level-up and must stay
   * log-free). No-op for a non-positive amount or a dead character. */
  applyHealing: (amount: number) => (() => void) | null;
  /**
   * Gain temporary HP: set the temp pool to `max(current, amount)` (temp HP don't
   * stack) and log ONE structured `temp-hp-gain` event. The dedicated temp-gain
   * seam, so `setTempHP` (rest/undo/USE-APPLIES) stays log-free. No-op for a
   * non-positive amount. */
  gainTempHp: (amount: number) => (() => void) | null;
  /** Start (or restart) a fading D20 Test penalty (Raise Dead −4), logged; returns
   *  the undo, or null when nothing changed. */
  startFadingPenalty: (penaltyId: string) => (() => void) | null;
  /** End a fading D20 Test penalty early, logged; returns the undo. */
  endFadingPenalty: (penaltyId: string) => (() => void) | null;
  /**
   * Set the TOTAL Hit Point maximum reduction (`lib/play/vitals`), log it and
   * persist. Returns the undo (prior total, prior current HP, the log line), or
   * null when nothing changed. */
  setHpMaxReduction: (total: number) => (() => void) | null;
  /**
   * A rider lands on the character (Life Drain, a swallow, a shove): its sheet events
   * (`riderTakenEvents`), each through the play log, then its log line. Returns the
   * one undo (the log line first, so the campaign session log hears it), or null
   * when read-only or nothing was open. A timed rider (a Speed loss) ends at
   * `facts.boundary`, the owner-turn edge the caller reads off the fight.
   */
  takeRider: (
    effect: RiderEffect,
    facts: {
      damageTaken: number;
      rolled?: number;
      boundary?: { round: number; phase: "turn-start" | "turn-end" };
    },
    source?: LocText
  ) => (() => void) | null;
  /**
   * Expend one spell slot at `level`. `pactMagic` selects the Warlock Pact-Magic
   * pool (which can co-exist with a normal pool at the same level — Sorlock); it
   * defaults to the normal/shared pool. Both pools route through one
   * {@link slotUsageKey} so they NEVER share a usage counter (B3).
   */
  useSpellSlot: (level: number, pactMagic?: boolean) => void;
  restoreSpellSlot: (level: number, pactMagic?: boolean) => void;
  /** Font of Magic: one more normal slot, above the maximum if need be. */
  createSpellSlot: (level: number) => void;
  useTracker: (trackerId: string, amount?: number) => void;
  restoreTracker: (trackerId: string, amount?: number) => void;
  /** Commit one preflighted mechanics plan as a single whole-character CAS. */
  applyMechanicsPlan: (plan: MechanicsPlan) => MechanicsPlanCommitResult;
  /** Record or clear one table-rolled value in an available tracker slot. */
  setTrackerRoll: (trackerId: string, index: number, value: number | null) => void;
  /** Spend one exact recorded value and return an inverse restoring it. */
  spendTrackerRoll: (trackerId: string, index: number) => (() => void) | null;
  /** Restore a tracker to a remaining-use floor and return an exact, stale-safe undo. */
  topUpTracker: (trackerId: string, upTo: number | "full") => (() => void) | null;
  /** Refresh every pool scoped to a newly-started active state; returns exact undo. */
  refreshTrackersOnActivation: (activeKey: string) => (() => void) | null;
  /**
   * Apply one typed item-resource whole-state CAS. The caller supplies the exact
   * catalogue spec, physical binding, and planned operation; the store owns only
   * the resulting session state and never resolves mechanics from prose or ids.
   */
  applyItemResourceOperation: (
    item: ResourceItemSpec,
    binding: ResourceItemBinding,
    operation: ItemResourceOperation
  ) => ResourceApplyResult;
  /** Validate and commit a prepared item-resource batch as one whole-state CAS. */
  applyItemResourceOperations: (
    entries: readonly ItemResourceOperationEntry[]
  ) => ItemResourceOperationBatchResult;
  /** Remove one physical equipment ref and its whole resource state atomically. */
  removeItemResourceInstance: (instanceId: string) => boolean;
  /** Consume one stocked row; return its quantity-only, single-use inverse. */
  useEquipmentItem: (equipmentKey: string) => (() => boolean) | null;
  /**
   * RA-14 — adjust an SRD equipment row's quantity by `delta`, clamped at 0 and
   * KEEPING the row at 0 (ammunition semantics: an empty quiver stays visible —
   * distinct from `useEquipmentItem`'s drop-at-0 consumables). Returns whether a
   * row changed (false = no matching row / no stock to debit / readonly), so the
   * attack-commit seam can debit-if-tracked and register the exact inverse on
   * undo. Inverse-op by design — never a snapshot that could stomp later edits.
   */
  adjustEquipmentQuantity: (srdId: string, delta: number) => boolean;
  setConcentration: (
    spell: StoredConcentration,
    opts?: {
      undoable?: boolean;
      castLevel?: number;
      silent?: boolean;
      /** Internal damage path: a depleted form restores this resolved Temp HP. */
      retractedFormTempHp?: number;
      /** Compose the concentration inverse into the caller's resource undo. */
      captureUndo?: (undo: () => void) => void;
    }
  ) => string[];
  addCondition: (
    condition: string,
    opts?: {
      registerConcentrationUndo?: boolean;
      /** The combatant that caused it («Da chi?»). */
      sourceId?: string;
      /** The spell or feature that imposed it («From what?», #1333). */
      origin?: string;
    }
  ) => void;
  removeCondition: (condition: string) => void;
  /**
   * RA-19 — drop a condition WITHOUT its own toast, returning the EXACT reverse
   * applier (or `null` when nothing was removed / read-only), so a composite
   * caller (the movement-meter Stand action) bundles the clear with its other
   * effect under ONE undo. The shared mutation core `removeCondition` delegates
   * to (which wraps it in the standard `condition-removed` undo toast).
   */
  removeConditionSilent: (condition: string) => (() => void) | null;
  /**
   * RA-12 — apply a SUCCESSFUL Hide check's outcome in one undoable unit (SRD
   * 5.2.1 "Hide [Action]"): gain the Invisible condition and remember the check
   * TOTAL as `session.hiddenDc` (the DC for a creature to find you). Logs the
   * one `condition-gain` story beat. Returns the reverse applier (prior
   * conditions + prior find-DC + the log line restored) for the caller to
   * register on the session undo stack, or `null` when nothing changed
   * (readonly / no character). Override-first: the Invisible chip stays
   * hand-removable like any condition (`removeCondition` clears the find-DC).
   */
  applyHiddenState: (findDc: number) => (() => void) | null;
  /**
   * Restore the simple HP-mutation snapshot an undo captured — current/temp HP, the
   * dying track, and the conditions list — EXACTLY, in one set + one durable
   * combat-state write. Log-free by design (an undo must not mint story beats)
   * and clamp-free (the values came from this same store). The single reverse
   * seam for simple healing/override undo paths, closing the
   * persistence hole a raw `updateSession` restore left (the trio lives in the
   * `combat/state` subdoc, which `updateSession` never writes).
   */
  restoreHpSnapshot: (snap: {
    current: number;
    temp: number;
    deathSucc: number;
    deathFail: number;
    conditions: string[];
  }) => void;
  /**
   * Set the death-saving-throw track (successes + failures). The dedicated
   * death-save seam: when a NEW mark is added (a track count rises) it logs ONE
   * structured `death-save` story event with the resulting tally. Lowering a count
   * (clearing the top pip) or resetting both to 0 is bookkeeping — it never logs.
   * Replaces the raw `updateSession({ deathSucc/deathFail })` so the event has a
   * single emission point. */
  setDeathSaves: (successes: number, failures: number) => void;
  /**
   * Set the exhaustion level to EXACTLY `level` (0–6) — the ONE mutation seam
   * for the rail's exhaustion pips. WORLD-FIRST: the level moves on the
   * persisted engine world and the commit's mirror writes the legacy field in
   * the same value; a missing/rejecting world (including level 6, which the
   * world only expresses on a dead character) degrades to the legacy write.
   */
  setExhaustion: (level: number) => void;
  /** Commit a physical Death Save through the universal D20 kernel. Live rules
   * facts are resolved only after every eligibility check at this boundary. */
  /** A death save from its entered faces, with what the player added after the roll
   *  (`use`: a held Bardic Inspiration die, a paid Advantage) and that payment
   *  (`spend`: the paid Advantage's tracker), all in one undoable step. */
  commitDeathSave: (
    faces: ReadonlyArray<number>,
    use?: PostRollUse,
    spend?: { trackerId: string; amount: number }
  ) => D20TestCommitResult | null;
  /** Resolve the current FIFO Concentration prompt. A stale spell, queue head,
   * damage/DC pair, or character state is rejected without mutation. */
  commitPendingConcentrationSave: (
    pending: PendingConcentrationSave,
    faces: ReadonlyArray<number>,
    /** The failed save taken again (Indomitable): its bonus and Advantage. */
    reroll?: FailedSaveReroll,
    /** What the player added after the roll, and its payment (as `commitDeathSave`). */
    use?: PostRollUse,
    spend?: { trackerId: string; amount: number }
  ) => D20TestCommitResult | null;
  /**
   * Surface the RAW damage-while-concentrating consequence for damage the
   * DETERMINISTIC ENGINE already landed on this character (its journal commit
   * mirrored the HP itself, so this never touches HP): queue the entered-d20
   * Concentration save at the usual DC, or — when the commit left the
   * character at 0 HP — break concentration outright through the one
   * authoritative teardown. No-op when nothing is being concentrated on.
   */
  queueConcentrationSaveForDamage: (damage: number) => void;
  /**
   * PLAY-NO-EDIT — add a SESSION defense (a resistance/immunity/vulnerability/
   * condition-immunity gained in play: a potion, a spell, a curse). Layers over
   * the build's permanent defenses without touching them — the play-time mirror
   * of `addCondition`.
   */
  addSessionDefense: (kind: SessionDefenseKind, id: string) => void;
  /** Remove a session defense when its effect ends (immediate-commit + undo). */
  removeSessionDefense: (kind: SessionDefenseKind, id: string) => void;
  longRest: () => void;
  shortRest: () => void;
  togglePinnedAction: (actionId: string, defaultPinned?: boolean) => void;
  /** L11 — toggle an activatable feature (Bladesong, Innate Sorcery, Rage, …) on/off. */
  toggleActiveFeature: (key: string) => void;
  /**
   * Set an activatable feature's state EXPLICITLY (idempotent — a no-op when it
   * already matches). The combat commit loop uses this to auto-light a state
   * its action establishes (Rage → "barbarian-rage") and to clear it on undo
   * WITHOUT ever flipping a state the player set by hand.
   */
  setActiveFeature: (key: string, active: boolean) => void;
  setActiveSpellCastLevel: (key: string, level?: number) => void;
  /** Arm/replace one deterministic round timer and return its exact inverse. */
  armEffectTimer: (key: string, rounds: number) => (() => void) | null;
  /** Persist an exact future owner-turn boundary and return its surgical inverse. */
  armEffectBoundary: (
    key: string,
    boundary: { round: number; phase: "turn-start" | "turn-end" }
  ) => (() => void) | null;
  /** Drop every active state whose persisted boundary has been reached. */
  expireEffectBoundaries: (position: {
    round: number;
    phase: "turn-start" | "turn-end";
  }) => {
    expired: ReadonlyArray<{ activeKey: string; sourceId: string }>;
    restore: () => void;
  };
  /**
   * FRONTIER-S3 — reset every `recovery: "per-turn"` tracker with a spent use
   * (Sneak Attack) to full, run at the owner's turn start (the End-Turn seam).
   * Returns an undo applier restoring the exact prior tracker state (`null` when
   * nothing needed resetting — no toast). Override-first: the pip stays editable;
   * this only refills it once per turn.
   */
  recoverPerTurnTrackers: () => (() => void) | null;
  /**
   * The character attacked, dealt damage or cast a spell: every lit state that ends
   * early on that act ends (Potion of Invisibility), through the play log. Returns the
   * state keys it ended, for the caller's notice, and the undo; null when nothing
   * ended. The UI that knows an act happened calls it (the core has no act funnel).
   */
  performAct: (
    act: StateEndingAct,
    detail?: StateEndingActDetail
  ) => { ended: string[]; undo: () => void } | null;
  /**
   * The owner's turn ends while holding their breath (SRD Suffocation): one turn of
   * air goes, or, out of breath, 1 Exhaustion with its log line. Through the play
   * log; returns the undo, or null when the character is breathing. Called at End
   * Turn, next to `recoverPerTurnTrackers`.
   */
  passBreathTurn: () => (() => void) | null;
  /**
   * A resource the player changes by hand (a spell-slot pip, the Exhaustion track,
   * Heroic Inspiration): runs `change` (the existing store action, which persists as
   * it always does), writes the play-log lines the change makes (`resourceLogEvents`),
   * and returns an undo that removes those lines first, then runs `revert`. Only the
   * hand taps go through here: a cast pays its slot through the store action alone, so
   * it never writes a second line beside the cast's own.
   */
  changeResourceByHand: (change: () => void, revert: () => void) => () => void;
  /**
   * S9 — drinking a CONSUMED buff potion (Potion of Speed / Giant Strength / …)
   * arms its self-sustaining `potion:<itemId>` round countdown in
   * `session.effectTimers` (reusing the A2 cadence map), so its remaining
   * duration counts down at each End Turn and auto-expires. A no-op for an
   * instant potion (no `durationRounds`). Returns an undo applier restoring the
   * exact prior timers (folded into the drink action's undo), or `null` when
   * nothing was armed. Override-first — the engine never auto-drinks and never
   * auto-applies the buff's stats; the duration is informational + editable.
   */
  consumePotionBuff: (itemId: string) => (() => void) | null;
  /**
   * FRONTIER-S3 — the turn/round-engine countdown step, run at the End-Turn seam:
   * decrement every active `maxRounds` state's timer and AUTO-DROP the ones that
   * reach 0 (clear their `activeFeatures` toggle + log an `effect-expired` event).
   * Returns the dropped states + an undo applier restoring the prior timers,
   * toggles, and log lines, so Undo-End-Turn reverts the whole step atomically.
   */
  advanceEffectTimers: (forRound?: number) => {
    expired: ReadonlyArray<{ activeKey: string; sourceId: string }>;
    restore: () => void;
  };
  /**
   * L12 — pick an option for a single-select `choice-grant-bundle` (Circle of
   * the Land terrain). Reconciles always-prepared spells: strips the bundle's
   * previously-injected variant spells and injects the new selection's spells
   * up to the character's level.
   */
  setGrantBundleChoice: (bundleKey: string, optionId: string) => void;
  /**
   * The species' own picks a saved character still owes (Keen Senses, Skillful):
   * applied like any choice and recorded in `speciesChoices`. Writes nothing for
   * a pick that is not one of the species' pending slots.
   */
  resolveSpeciesChoices: (picks: ChoicePicks) => void;
  /**
   * The class picks the level table gives and the build lacks (invocations,
   * cantrips, Metamagic, maneuvers, Weapon Mastery), stored as a level-up stores
   * them, each cut to what is owed. Writes nothing for a pick that isn't owed.
   */
  resolveClassPicks: (answers: readonly ClassPickAnswer[]) => void;
  /**
   * The Druid's Wild Shape known forms picked in «Scelte da completare»: each eligible
   * form not yet known, never past the count. Writes nothing on a read-only sheet.
   */
  learnWildShapeForms: (ids: readonly string[]) => void;
  /**
   * The subclass a class past its subclass level never chose, picked on the sheet
   * with the choices its features ask (`resolveOwedSubclass`, the level-up's own
   * step). One undoable change; null when nothing was written (not owed, or a
   * choice unanswered).
   */
  resolveSubclass: (
    classId: string,
    subclassId: string,
    answers?: SubclassAnswers
  ) => (() => boolean) | null;
  /**
   * The player's confirm of a Lore Bard's Magical Discoveries: `spellIds` (from the
   * candidates the sheet flagged) get the always-prepared mark, freeing the Bard's
   * normal prepared places. One undoable change; null when nothing was written.
   */
  confirmDiscoveries: (spellIds: readonly string[]) => (() => boolean) | null;
  /** The INT/WIS/CHA its species spells use (Elf, Gnome, Tiefling). */
  setSpeciesSpellAbility: (ability: AbilityCode) => void;
  /** Record which ability `featId`'s increase raised (the +1 is already in the
   *  scores: only the answer is stored, on the feat ref). */
  setFeatAbility: (featId: string, ability: AbilityCode) => void;
  /**
   * The species' origin feat (a Human's Versatile) chosen on the sheet: the build
   * is reconciled in the same write, so the feat's grants derive at once.
   */
  setHumanOriginFeat: (featId: string) => void;
  /**
   * S7 — Polymorph SELF-transformation: assume a Beast `form` (`beastId`) cast via
   * `spellId` (`polymorph` / `true-polymorph`). Stamps the Beast's AC / speeds /
   * ability scores into the OVERRIDE fields (override-first — each stays
   * hand-editable), engages concentration by spell id, and applies Temporary HP =
   * the Beast's HP (max-wins). Stores the form + a snapshot of the caster's own
   * fields on the session so {@link dropPolymorphForm} restores the body exactly.
   * Returns an undo applier restoring the pre-form state, or `null` when the beast
   * id is unknown / already transformed. Override-first + fully undoable.
   *
   * `statBlock` is the picked bestiary form (Shapechange — the eager store cannot
   * read the bestiary). A spell that allows it (`selfFormRule().reshift`) shifts an
   * active form of the same spell instead of refusing.
   */
  assumePolymorphForm: (
    beastId: string,
    spellId?: string,
    statBlock?: BeastStatBlock
  ) => (() => void) | null;
  /**
   * S7 — drop the active Polymorph form: restore the caster's own AC / speeds /
   * scores / temp HP from the stored snapshot, clear the form's concentration, and
   * remove the session form field. Returns an undo applier re-assuming the form, or
   * `null` when not transformed.
   */
  dropPolymorphForm: () => (() => void) | null;
  /**
   * Apply one play event to the sheet (see `lib/play/events`). Returns the undo that
   * restores the prior character, or `null` when read-only or nothing changes.
   */
  dispatch: (event: SheetEvent) => (() => void) | null;
  /**
   * Hold (or drop, with undefined) the readied spell riding the current
   * concentration, persisted with it. Returns the exact inverse, or null when
   * nothing changed.
   */
  setReadiedSpell: (readied: SessionState["readiedSpell"]) => (() => void) | null;
  /** Set a summoned companion's current HP (Steel Defender / Eldritch Cannon). */
  setCompanionHp: (featureId: string, current: number) => void;
  /**
   * Pick a Beast Master companion's stat-block variant (Beast of the Land / Sea /
   * Sky), keyed by the granting feature id. Switching variants RESETS that
   * companion's `companionHp` entry — a different beast is a different HP pool, and
   * clamping the old current-HP would silently misreport (override-first). Returns
   * an undo restoring the prior variant + HP entry, or `null` (readonly / no char).
   */
  setCompanionVariant: (featureId: string, variantId: string) => (() => void) | null;
  /**
   * Summon a Find Familiar of `monsterId` as the chosen `creatureType` (the 2024
   * type swap). Seeds `companionHp["find-familiar"]` to `maxHp` (the CALLER resolves
   * the form's max HP from the corpus — the store stays corpus-free) and clears any
   * `dismissed` flag. Re-casting with a familiar active adopts the new form (RAW
   * "One Familiar Only"). Returns an undo restoring the prior familiar + HP entry,
   * or `null` (readonly / no character).
   */
  summonFamiliar: (
    monsterId: string,
    creatureType: FamiliarCreatureType,
    maxHp: number
  ) => (() => void) | null;
  /** Toggle the familiar's pocket-dimension chip (the Magic-action dismiss/recall
   *  pair — informational, no action-economy enforcement). No-op with no familiar. */
  setFamiliarDismissed: (dismissed: boolean) => void;
  /**
   * Dismiss the familiar forever: delete `session.familiar` AND its
   * `companionHp["find-familiar"]` entry. Returns an undo restoring both, or `null`
   * (readonly / no familiar). Used by "Dismiss forever" and the 0-HP "disappears"
   * affordance (the player confirms — the app never destroys unconfirmed state).
   */
  dismissFamiliar: () => (() => void) | null;
  /**
   * S4 — on rolling Initiative, apply every `initiative-tracker-topup`
   * (Persistent Rage, the maneuver subclass's Relentless, Superior Inspiration, Archdruid,
   * Perfect Focus). Sets each affected tracker's `used` to the consumer's target
   * and returns `{ sourceIds, restore }`: the provenance ids (for the toast) +
   * an undo applier that restores the exact prior tracker state. Empty
   * `sourceIds` ⇒ nothing was owed (no toast). Override-first — the player can
   * re-spend the tracker after, and `restore()` reverts it.
   */
  applyInitiativeTrackerTopUps: () => { sourceIds: string[]; restore: () => void };
  /**
   * S4 — Font of Inspiration: expend a spell slot to regain a tracker use
   * (Bard's Bardic Inspiration). Spends the lowest available slot and restores
   * `usesPerSlot` uses of the tracker, returning an undo applier. No-op (returns
   * `null`) when no conversion is available (no expended use, or no slot).
   */
  recoverTrackerFromSpellSlot: (trackerId: string) => (() => void) | null;
  /**
   * S6 — alternate recovery: restore ONE exhausted use of `trackerId` by paying
   * `amount` units from the funding pool `fromTracker` (a Sorcerer metamagic /
   * Fighter maneuver re-activated from Sorcery Points / the funding pool). Spends
   * the pool, restores one use of the target, and returns an undo applier
   * restoring both. No-op (returns `null`) when the pool can't afford the cost or
   * the target has uses left. Override-first — the tap IS the explicit commit.
   */
  recoverTrackerByAltCost: (
    trackerId: string,
    fromTracker: string,
    amount: number
  ) => (() => void) | null;
  /**
   * S6 (slot-funded) — alternate recovery: restore ONE exhausted use of
   * `trackerId` by EXPENDING a spell slot of level ≥ `minLevel` (Cleric Divine
   * Foreknowledge → 6, Ranger Persistent Wrath → 4). Spends the cheapest
   * eligible unspent slot, restores one use of the target, and returns an undo
   * applier restoring both. No-op (returns `null`) when no eligible slot exists
   * or the target has uses left. Override-first — the tap IS the explicit commit.
   */
  recoverTrackerByMinSlot: (trackerId: string, minLevel: number) => (() => void) | null;
  /**
   * Use a zero-HP saver (Relentless Endurance, Relentless Rage, Undying Sentinel):
   * a save-gated one takes the result the player rolled. Returns the use's undo, or
   * null when the saver is not on offer (see `zeroHpSavers`).
   */
  applyZeroHpSaver: (
    sourceId: string,
    result?: ZeroHpSaveResult
  ) => (() => boolean) | null;
  /**
   * S4 — Arcane Recovery: restore the chosen expended spell slots (validated by
   * the caller against the ⌈level/2⌉ cap) and debit the feature's 1/LR tracker.
   * Returns an undo applier restoring the prior slots + tracker.
   */
  applyArcaneRecovery: (
    slotLevels: ReadonlyArray<number>,
    trackerId: string
  ) => () => void;

  /**
   * Events-as-data combat log — append a STRUCTURED {@link CombatEvent} (ids +
   * numbers, never a localized line) to `session.logEntries`. Returns the new
   * entry's stable id so a caller (e.g. an undo closure) can later remove EXACTLY
   * this line via {@link CharacterState.removeLogEntry}. Caps the stored array at
   * {@link MAX_LOG} and mirrors to IndexedDB. Returns `null` (appends nothing)
   * when there is no active character. The SINGLE emission path: the store-side
   * state-seams (HP / condition / concentration / rest / death-save) and the
   * cockpit commit loop both append through here; the presenter localizes at
   * render. */
  logEvent: (event: CombatEvent) => string | null;
  /** Remove EXACTLY one log entry by its stable id (the inverse of one `logEvent`). */
  removeLogEntry: (id: string | null) => void;
  /** Complete or fix an own log line after the fact (e.g. the cast's target). Returns
   *  an inverse that restores the previous event. */
  amendLogEntry: (id: string, event: CombatEvent) => (() => void) | null;
  /** Clear all log entries (the manual trash button + log persistence reset). Returns
   *  an inverse that puts the cleared entries back, on this character only. */
  clearLog: () => (() => void) | null;
}

/**
 * Persist the WHOLE optimistically-computed combat state (offline-safe) after a trio
 * mutation. Projects the (already-updated) session trio onto the canonical CombatState.
 * ONE computation feeds both the UI (the session `set`) and the
 * durable write — no re-reduce, no double clamp (the session is already clamped; the read
 * boundary `applyCombatToSession` re-clamps). A no-op with no character / no seam.
 */
/** Stacking-normalized view of the persisted solo occurrence list. */
function effectiveCombatEffects(
  legacy: ReadonlyArray<ActiveCombatEffect>
): ActiveCombatEffect[] {
  return mergeActiveCombatEffects(legacy, []);
}

/** Run one fading-penalty event (`lib/play/fading-penalties`), log where it now
 *  stands and persist; the undo restores the prior amount and drops the line. */
function commitFadingPenalty(
  get: () => CharacterState,
  event: Extract<SheetEvent, { kind: "start-fading-penalty" | "set-fading-penalty" }>
): (() => void) | null {
  const prior = get().character?.session.fadingPenalties?.[event.penaltyId] ?? 0;
  if (!get().dispatch(event)) return null;
  const amount = get().character?.session.fadingPenalties?.[event.penaltyId] ?? 0;
  const logId = get().logEvent({
    kind: "fading-penalty",
    penaltyId: event.penaltyId,
    amount,
  });
  persistCombat(get);
  return () => {
    get().dispatch({
      kind: "set-fading-penalty",
      penaltyId: event.penaltyId,
      amount: prior,
    });
    get().removeLogEntry(logId);
    persistCombat(get);
  };
}

function persistCombat(get: () => CharacterState): void {
  const cur = get().character;
  if (!cur) return;
  get().combatPersistence?.write(
    sessionToCombatState(
      cur.session,
      get().combatRound,
      get().combatAppliedEncounterEffects,
      get().combatTurnEconomy,
      get().combatLegacyActiveEffects,
      get().combatPendingConcentrationSaves,
      get().combatSoloFightStarted
    )
  );
}

/** Resource mutations schedule the ordinary parent autosave synchronously through the
 * store subscriber. Flush it in a microtask so a composite cast can finish every
 * slot/tracker/concentration/log mutation first, then persist the final snapshot once. */
let parentFlushQueued = false;
function flushParentPersistence(get: () => CharacterState): void {
  if (parentFlushQueued) return;
  parentFlushQueued = true;
  queueMicrotask(() => {
    parentFlushQueued = false;
    get().parentPersistenceFlush?.();
  });
}

function attachEncounterEffects(
  character: CharacterDoc,
  projection: CharacterState["encounterEffectProjection"],
  localEffects: ReadonlyArray<ActiveCombatEffect>
): void {
  const effects = [
    ...localEffects,
    ...(projection && projection.characterId === character.id ? projection.effects : []),
  ];
  Object.defineProperty(character.session, "encounterEffects", {
    configurable: true,
    enumerable: false,
    writable: true,
    value: effects.length > 0 ? effects : undefined,
  });
}

type CombatHydrationPatch = Pick<
  CharacterState,
  | "character"
  | "combatRound"
  | "combatSoloFightStarted"
  | "combatActiveEffects"
  | "combatLegacyActiveEffects"
  | "combatAppliedEncounterEffects"
  | "combatTurnEconomy"
  | "combatPendingConcentrationSaves"
>;

/** Build one complete inbound play-state projection without publishing an
 * intermediate parent-only character. */
function projectCombatHydration(
  character: CharacterDoc,
  combat: CombatState | null,
  encounterEffectProjection: CharacterState["encounterEffectProjection"]
): CombatHydrationPatch | null {
  if (!combat) return null;
  const legacyActiveEffects = combat.activeEffects ?? [];
  const activeEffects = effectiveCombatEffects(legacyActiveEffects);
  const projected = { ...character, session: { ...character.session } };
  attachEncounterEffects(projected, encounterEffectProjection, activeEffects);
  const parsed = parsePersistedPlayStateV1(combat.playState);
  if (!parsed.ok) return null;
  const maxSession = parsed.session;
  if (projected.session.encounterEffects) {
    Object.defineProperty(maxSession, "encounterEffects", {
      configurable: true,
      enumerable: false,
      writable: true,
      value: projected.session.encounterEffects,
    });
  }
  const max = effectiveMaxHp(projected.character, maxSession);
  const hydration = applyCombatToSession(projected.session, combat, max);
  if (!hydration.ok) return null;
  const hydrated = {
    ...projected,
    character: {
      ...projected.character,
      ac: effectiveAC(projected.character, hydration.session),
    },
    session: hydration.session,
  };
  const hydratedConcentration = hydrated.session.concentration;
  const pendingConcentrationSaves =
    hydrated.session.hp.current > 0 &&
    isCharacterAlive(hydrated.status, hydrated.session) &&
    hydratedConcentration !== ""
      ? (combat.pendingConcentrationSaves ?? []).filter(
          (pending) => pending.spell === hydratedConcentration
        )
      : [];
  return {
    character: hydrated,
    combatRound: combat.round,
    combatSoloFightStarted: combat.soloFightStarted === true,
    combatActiveEffects: activeEffects,
    combatLegacyActiveEffects: legacyActiveEffects,
    combatAppliedEncounterEffects: combat.appliedEncounterEffects,
    combatTurnEconomy: combat.turnEconomy,
    combatPendingConcentrationSaves: pendingConcentrationSaves,
  };
}

interface D20CommandSnapshot {
  character: CharacterDoc;
  legacyActiveEffects: ActiveCombatEffect[];
  pendingConcentrationSaves: PendingConcentrationSave[];
  encounterEffectProjection: CharacterState["encounterEffectProjection"];
  damageTakenThisRound: boolean;
}

/**
 * Gaining a condition of the Incapacitated family ends the states that declare it
 * (Rage): a hand-applied chip, a fall to 0 HP from your own hit or someone else's.
 */
function endIncapacitatedStates(get: () => CharacterState): void {
  const current = get().character;
  if (!current) return;
  for (const key of resolveActiveStatesEndingOn(current, "incapacitated")) {
    get().setActiveFeature(key, false);
  }
}

/** Pay for what the player added after an entered save (a held Bardic Inspiration die
 *  is spent; a paid Advantage spends its tracker), inside the save's own command. */
function payPostRoll(
  get: () => CharacterState,
  use: PostRollUse | undefined,
  spend: { trackerId: string; amount: number } | undefined
): void {
  if (use?.enteredModifierFaces?.[BARDIC_INSPIRATION_DIE_SOURCE]?.length) {
    get().setBardicInspirationDie("");
  }
  if (spend) {
    get().dispatch({
      kind: "spend-tracker",
      trackerId: spend.trackerId,
      amount: spend.amount,
    });
  }
}

function captureD20Command(state: CharacterState): D20CommandSnapshot | null {
  if (!state.character) return null;
  return {
    character: structuredClone(state.character),
    legacyActiveEffects: structuredClone(state.combatLegacyActiveEffects),
    pendingConcentrationSaves: structuredClone(state.combatPendingConcentrationSaves),
    encounterEffectProjection: structuredClone(state.encounterEffectProjection),
    damageTakenThisRound: useCombatStore.getState().damageTakenThisRound,
  };
}

function sameD20CommandSnapshot(
  left: D20CommandSnapshot | null,
  right: D20CommandSnapshot
): boolean {
  return left !== null && JSON.stringify(left) === JSON.stringify(right);
}

/** Put an owner-combat snapshot back as the live state, and persist it. */
function restoreD20Command(
  snapshot: D20CommandSnapshot,
  get: () => CharacterState
): void {
  const restoredCharacter = structuredClone(snapshot.character);
  const restoredLegacyEffects = structuredClone(snapshot.legacyActiveEffects);
  const restoredEffects = effectiveCombatEffects(restoredLegacyEffects);
  const restoredProjection = structuredClone(snapshot.encounterEffectProjection);
  attachEncounterEffects(restoredCharacter, restoredProjection, restoredEffects);
  useCharacterStore.setState({
    character: restoredCharacter,
    combatActiveEffects: restoredEffects,
    combatLegacyActiveEffects: restoredLegacyEffects,
    combatPendingConcentrationSaves: structuredClone(snapshot.pendingConcentrationSaves),
    encounterEffectProjection: restoredProjection,
  });
  useCombatStore.setState({ damageTakenThisRound: snapshot.damageTakenThisRound });
  persistCombat(get);
  flushParentPersistence(get);
  void saveLogToIDB(restoredCharacter.id, restoredCharacter.session.logEntries);
}

/** Restore one exact owner-combat receipt only while its post-state is still current. */
function causalD20CommandUndo(
  before: D20CommandSnapshot,
  after: D20CommandSnapshot,
  get: () => CharacterState
): () => boolean {
  return () => {
    if (!sameD20CommandSnapshot(captureD20Command(get()), after)) return false;
    restoreD20Command(before, get);
    return true;
  };
}

/** Exactly reverse one committed table/engine world action (the undo pairing
 * of {@link commitWorldVitals} / the engine concentration end) through
 * the canonical journal reverse, whose mirror restores every world-owned
 * legacy field in the same motion; a conflicting or already-reversed action is
 * a silent no-op (never a partial rewind). */
function undoWorldAction(get: () => CharacterState, actionId: string): void {
  const doc = get().character;
  if (!doc || doc.session.world === undefined) return;
  const uid = persistedWorldUid(doc.session.world);
  if (uid === null) return;
  const world = characterWorldState(
    doc,
    uid,
    maxHpBase(doc.character, doc.session),
    {},
    characterTrackerSeeds(doc)
  );
  if (!world) return;
  const undone = undoCharacterAction(doc, uid, world, actionId);
  if (!undone) return;
  useCharacterStore.setState({ character: { ...doc, session: undone.session } });
}

/** Apply one pure play transition and return its undo: the exact journal reverse
 *  when the world committed it, otherwise the legacy prior values restored. */
function applyPlayCommit(
  get: () => CharacterState,
  character: CharacterDoc,
  commit: PlayCommit
): () => void {
  useCharacterStore.setState({ character: { ...character, session: commit.session } });
  const { worldActionId, prior } = commit;
  if (worldActionId) return () => undoWorldAction(get, worldActionId);
  return () => {
    const cur = get().character;
    if (!cur) return;
    useCharacterStore.setState({
      character: { ...cur, session: restorePrior(cur.session, prior) },
    });
  };
}

/**
 * Where the sheet's play-log appends and undos are forwarded beyond the character (the
 * campaign session log). Set by the owner's cockpit; never by a read-only view. A sink
 * failure is swallowed: the sheet never depends on it.
 */
export interface PlayLogSink {
  added(characterId: string, entry: LogEntry): void;
  removed(characterId: string, entryId: string): void;
  corrected(characterId: string, entry: LogEntry): void;
}

let playLogSink: PlayLogSink | null = null;

export function setPlayLogSink(sink: PlayLogSink | null): void {
  playLogSink = sink;
}

/**
 * The play log behind `dispatch` (docs/architecture/play-log.md, phase 3a): every
 * dispatched sheet event is recorded in the character's log and checked for parity
 * with the live character, so an undo goes through the log and takes back only that
 * event (owner 2026-11-02: on in production too). A mismatch is a development
 * warning; the undo then falls back to the sheet before the event.
 */
const playLogShadows = new Map<string, PlayLogShadow>();

function shadowRecord(
  before: CharacterDoc,
  event: SheetEvent,
  after: CharacterDoc
): string | null {
  let shadow = playLogShadows.get(before.id);
  if (!shadow) {
    shadow = createPlayLogShadow("owner");
    playLogShadows.set(before.id, shadow);
  }
  const { id, parity } = shadow.record(before, event, after);
  if (!parity && import.meta.env.DEV)
    console.warn(`[play-log shadow] parity mismatch after ${event.kind}`);
  return id;
}

function shadowUndo(restored: CharacterDoc, shadowId: string | null): void {
  if (!shadowId) return;
  const shadow = playLogShadows.get(restored.id);
  if (shadow && !shadow.undo(shadowId, restored).parity && import.meta.env.DEV)
    console.warn("[play-log shadow] parity mismatch after an undo");
}

function shadowUndoFrom(
  live: CharacterDoc | null,
  shadowId: string | null
): CharacterDoc | null {
  if (!live || !shadowId) return null;
  return playLogShadows.get(live.id)?.undoFrom(live, shadowId) ?? null;
}

/** The shadow log's counters for a character (development only; null when none). */
export function playLogShadowStats(characterId: string): ShadowStats | null {
  return playLogShadows.get(characterId)?.stats() ?? null;
}

function notifyPlayLog(send: (sink: PlayLogSink) => void): void {
  if (!playLogSink) return;
  try {
    send(playLogSink);
  } catch {
    // The session log is a record beside the sheet; it never blocks play.
  }
}

/**
 * Photograph the whole owner state before a multi-part commit (a rest). After the
 * commit, `seal()` returns its causal undo: the exact prior state comes back only
 * while the post-commit state is still current, and every log line the commit added
 * is also taken back out of the campaign session log. `seal()` returns null when
 * the commit changed nothing, so a refused commit gets no undo.
 */
export function beginWholeStateUndo(): (() => (() => boolean) | null) | null {
  const get = useCharacterStore.getState;
  const before = captureD20Command(get());
  if (!before) return null;
  return () => {
    const after = captureD20Command(get());
    if (!after || sameD20CommandSnapshot(before, after)) return null;
    const restore = causalD20CommandUndo(before, after, get);
    const characterId = after.character.id;
    const kept = new Set(before.character.session.logEntries.map((entry) => entry.id));
    const added = after.character.session.logEntries
      .map((entry) => entry.id)
      .filter((id) => !kept.has(id));
    return () => {
      if (!restore()) return false;
      for (const id of added) notifyPlayLog((sink) => sink.removed(characterId, id));
      return true;
    };
  };
}

/** The sheet and the turn a use may change: the owner-combat snapshot plus every data
 *  field of the turn store. */
interface UseSnapshot {
  d20: D20CommandSnapshot;
  turn: Record<string, unknown>;
}

function captureUse(state: CharacterState): UseSnapshot | null {
  const d20 = captureD20Command(state);
  if (!d20) return null;
  const turn = Object.fromEntries(
    Object.entries(useCombatStore.getState()).filter(([, v]) => typeof v !== "function")
  );
  return { d20, turn: structuredClone(turn) };
}

/**
 * Photograph the sheet and the turn before a use. After it, `seal()` returns the use's
 * causal undo: it takes back exactly the fields the use changed (a field someone else
 * changed meanwhile is kept), and refuses when someone changed one of those same fields
 * (docs/architecture/2026-11-simplify-core.md, item 4). Every log line the use added is
 * also taken back out of the campaign session log. `seal()` returns null when the use
 * changed nothing.
 */
export function beginCausalUndo(): (() => (() => boolean) | null) | null {
  const get = useCharacterStore.getState;
  const before = captureUse(get());
  if (!before) return null;
  return () => {
    const after = captureUse(get());
    if (!after) return null;
    const patch = causalPatch(before, after);
    if (patch.length === 0) return null;
    const characterId = after.d20.character.id;
    return () => {
      const current = captureUse(get());
      if (!current || current.d20.character.id !== characterId) return false;
      const restored = undoPatch(current, patch);
      if (!restored) return false;
      const linesBefore = new Set(
        current.d20.character.session.logEntries.map((e) => e.id)
      );
      restoreD20Command(restored.d20, get);
      useCombatStore.setState(restored.turn);
      const kept = new Set(restored.d20.character.session.logEntries.map((e) => e.id));
      for (const id of linesBefore) {
        if (!kept.has(id)) notifyPlayLog((sink) => sink.removed(characterId, id));
      }
      // A line the use took out (a hit counted again) comes back to the session log.
      for (const entry of restored.d20.character.session.logEntries) {
        if (!linesBefore.has(entry.id))
          notifyPlayLog((sink) => sink.added(characterId, entry));
      }
      return true;
    };
  };
}

/** The combat vitals another device may write (the campaign peer-write fields). */
function remoteWritableVitals(state: CharacterState): Record<string, unknown> | null {
  const session = state.character?.session;
  if (!session) return null;
  return {
    hp: session.hp,
    deathSaves: [session.deathSucc, session.deathFail],
    conditions: session.conditions,
    bardicInspirationDie: session.bardicInspirationDie ?? "",
    heroicInspiration: session.inspiration,
  };
}

/**
 * Run an undo whose entry another device touched since it was registered. The undo
 * runs; if it changed one of the vitals that were changed remotely, everything it
 * did is put back (state, persistence, and the session-log lines it removed or
 * added) and the undo reports a refusal, so a DM's later write is never overwritten.
 */
function guardedRemoteUndo(undo: () => unknown, touched: readonly string[]): unknown {
  const get = useCharacterStore.getState;
  const seal = beginWholeStateUndo();
  const before = remoteWritableVitals(get());
  const linesBefore = get().character?.session.logEntries ?? [];
  const result = undo();
  if (result === false) return false;
  const after = remoteWritableVitals(get());
  const overwrites = touched.some(
    (root) => JSON.stringify(before?.[root]) !== JSON.stringify(after?.[root])
  );
  if (!overwrites) return result;
  // The lines the undo took out: once it is put back they return, so the campaign
  // session log hears them again.
  const linesAfterUndo = new Set(
    (get().character?.session.logEntries ?? []).map((entry) => entry.id)
  );
  const removedByUndo = linesBefore.filter((entry) => !linesAfterUndo.has(entry.id));
  const putBack = seal?.();
  const characterId = get().character?.id;
  if (putBack && putBack() && characterId) {
    for (const entry of removedByUndo)
      notifyPlayLog((sink) => sink.added(characterId, entry));
  }
  return false;
}

setRemoteUndoGuard(guardedRemoteUndo);

/** The live encounter round of a character in a DM-run fight, or null when it is not
 *  in one. Registered by the combat status store (`global-combat-context`). */
let encounterRoundOf: (characterId: string) => number | null = () => null;

/** Register the live encounter round source (the combat status store does, at load). */
export function setEncounterRoundSource(
  source: (characterId: string) => number | null
): void {
  encounterRoundOf = source;
}

/** The round before the sheet's current round (the encounter's in a DM-run fight, else
 *  the solo turn engine's): a timer lit now must not have the current round counted
 *  against it again by a turn-boundary catch-up. */
function litRound(characterId: string): number {
  return (encounterRoundOf(characterId) ?? useCombatStore.getState().round) - 1;
}

/**
 * End every lit item state whose source copy is no longer held (the Ring of
 * Invisibility taken off, unattuned, out of the bag, or no longer magical), with the
 * conditions it gave: one play-log event per state, plus their log lines. Idempotent,
 * so every inventory change can call it; it does nothing when no state is stale.
 */
function endUnheldItemStates(get: () => CharacterState): void {
  const before = get().character;
  if (!before || get().readonly) return;
  const events = unheldItemStateEvents(before, litRound(before.id));
  if (events.length === 0) return;
  for (const event of events) get().dispatch(event);
  const after = get().character;
  if (!after) return;
  for (const line of unheldItemStateLogEvents(before, after)) get().logEvent(line);
  persistCombat(get);
}

/**
 * #1365 — every store write passes the one clamp of current HP when the max drops
 * ({@link hpClampedToDroppedMax}; a sheet event already applied it as a consequence).
 * Only an editable character clamps, so a read-only sheet is never touched. The clamp
 * is noted for the undo entry of the command that caused it (`hp-clamp-ledger`).
 */
export function clampHpOnMaxDrop(
  before: CharacterDoc | null,
  after: CharacterDoc | null,
  readonly: boolean
): CharacterDoc | null {
  if (!before || !after || readonly) return after;
  const clamped = hpClampedToDroppedMax(before, after);
  if (clamped !== after) {
    noteHpClamp({
      characterId: after.id,
      from: after.session.hp.current,
      to: clamped.session.hp.current,
    });
  }
  return clamped;
}

/** Every write of the store (its own `set` and `setState`) passes the clamp. */
function withHpClamp(config: StateCreator<CharacterState>): StateCreator<CharacterState> {
  return (set, get, api) => {
    const clampPatch = <P extends Partial<CharacterState>>(
      state: CharacterState,
      patch: P
    ): P => {
      if (!("character" in patch)) return patch;
      const readonly = "readonly" in patch ? (patch.readonly ?? false) : state.readonly;
      const character = clampHpOnMaxDrop(
        state.character,
        patch.character ?? null,
        readonly
      );
      return character === patch.character ? patch : { ...patch, character };
    };
    const clamped: typeof set = (partial, replace) => {
      const resolve = (state: CharacterState) =>
        typeof partial === "function" ? partial(state) : partial;
      if (replace === true) {
        set((state) => clampPatch(state, resolve(state) as CharacterState), true);
      } else {
        set((state) => clampPatch(state, resolve(state)));
      }
    };
    api.setState = clamped;
    return config(clamped, get, api);
  };
}

setHpClampRestorer((clamp) => {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly || doc.id !== clamp.characterId) return;
  // Only when nothing moved the HP since: a hit taken meanwhile stays.
  if (doc.session.hp.current !== clamp.to) return;
  const current = Math.min(clamp.from, effectiveMaxHp(doc.character, doc.session));
  if (current <= clamp.to) return;
  useCharacterStore.setState({
    character: {
      ...doc,
      session: { ...doc.session, hp: { ...doc.session.hp, current } },
    },
  });
});

const createCharacterState: StateCreator<CharacterState> = (set, get) => ({
  character: null,
  loading: false,
  error: null,
  readonly: false,
  combatPersistence: null,
  parentPersistenceFlush: null,
  wholeSheetWriter: null,
  damageTransferSink: null,
  stateEndingActSink: null,
  combatRound: 1,
  combatSoloFightStarted: false,
  combatActiveEffects: [],
  combatLegacyActiveEffects: [],
  combatAppliedEncounterEffects: undefined,
  combatTurnEconomy: undefined,
  combatPendingConcentrationSaves: [],
  encounterEffectProjection: null,

  // The normal owner-edit load path — always clears read-only (so re-entering a
  // sheet you own after viewing someone else's is fully editable again).
  studyItem: (instanceId) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const study = prepareStudy(character, instanceId, `study-${crypto.randomUUID()}`);
    if (!study) return null;
    const seal = beginWholeStateUndo();
    const { item, binding, operation } = study.spend;
    if (get().applyItemResourceOperation(item, binding, operation).status !== "applied")
      return null;
    const spent = get().character;
    if (!spent) return null;
    set({
      character: {
        ...spent,
        character: { ...spent.character, abilityScores: study.scores },
      },
    });
    flushParentPersistence(get);
    return seal?.() ?? null;
  },

  editCharacter: (doc) => {
    const seal = beginWholeStateUndo();
    get().setCharacter(doc);
    return seal?.() ?? null;
  },

  setCharacter: (doc) => {
    // `null` closes the sheet; a different id is a load. Only an edit is checked.
    const editing = doc !== null && get().character?.id === doc.id;
    set({
      character: doc,
      error: null,
      readonly: false,
      // An edit of the open sheet (coins, a prepared spell) keeps what the fight
      // holds: its standing effects and a Concentration save still to roll. Only a
      // load of another sheet, or closing it, starts them empty.
      ...(editing
        ? {}
        : {
            combatActiveEffects: [],
            combatLegacyActiveEffects: [],
            combatPendingConcentrationSaves: [],
          }),
    });
    // An edit (not a load) may have stopped an item being held.
    if (editing) endUnheldItemStates(get);
  },
  setTableRules: (characterId, rules) => {
    const { character } = get();
    if (!character || character.id !== characterId) return;
    // Idempotent: a listener re-sends the same rules; an unchanged write publishes
    // nothing (no re-render loop).
    if (JSON.stringify(character.session.tableRules ?? null) === JSON.stringify(rules)) {
      return;
    }
    const session = { ...character.session };
    if (rules) session.tableRules = rules;
    else delete session.tableRules;
    set({ character: { ...character, session } });
  },

  setPartyAura: (characterId, aura) => {
    const { character } = get();
    if (!character || character.id !== characterId) return;
    // Idempotent, as `setTableRules`: an unchanged aura publishes nothing.
    if (JSON.stringify(character.session.partyAura ?? null) === JSON.stringify(aura)) {
      return;
    }
    const session = { ...character.session };
    if (aura) session.partyAura = aura;
    else delete session.partyAura;
    set({ character: { ...character, session } });
  },

  setCampaignClock: (characterId, clock) => {
    const { character } = get();
    if (!character || character.id !== characterId) return;
    // Idempotent, as `setTableRules`: an unchanged clock publishes nothing.
    if (
      JSON.stringify(character.session.campaignClock ?? null) === JSON.stringify(clock)
    ) {
      return;
    }
    // A read-only view is read at the clock (Mage Armor already over for the DM); the
    // owner's own sheet stores its catch-up (`catchUpCampaignClock`).
    const projected = withCampaignClock(character, clock);
    set({ character: get().readonly ? docAtClock(projected) : projected });
  },

  setEncounterEffects: (characterId, effects = []) => {
    const projection = characterId ? { characterId, effects } : null;
    const { character, encounterEffectProjection } = get();
    // Idempotent: the listener rebuilds equal effects on every run, and a fresh
    // character on each write would re-render its subscribers in a loop.
    if (JSON.stringify(projection) === JSON.stringify(encounterEffectProjection)) return;
    set({
      encounterEffectProjection: projection,
      ...(character ? { character: { ...character } } : {}),
    });
  },
  loadReadonly: (doc) =>
    set({
      character: doc,
      error: null,
      readonly: true,
      combatActiveEffects: [],
      combatLegacyActiveEffects: [],
      combatPendingConcentrationSaves: [],
    }),
  loadCharacterWithCombat: (doc, combat, readonly) => {
    const projection = projectCombatHydration(
      doc,
      combat,
      get().encounterEffectProjection
    );
    if (!projection) {
      set({
        error: combat
          ? "Invalid character document: invalid-v1-play-state"
          : "Invalid character document: missing-combat-state",
      });
      return false;
    }
    set({ ...projection, error: null, readonly });
    return true;
  },
  setCombatPersistence: (persistence) => set({ combatPersistence: persistence }),
  persistPlayState: () => persistCombat(get),
  setParentPersistenceFlush: (flush) => set({ parentPersistenceFlush: flush }),
  setWholeSheetWriter: (writer) => set({ wholeSheetWriter: writer }),
  setDamageTransferSink: (sink) => set({ damageTransferSink: sink }),
  setStateEndingActSink: (sink) => set({ stateEndingActSink: sink }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  hydrateCombatState: (combat) => {
    const { character } = get();
    if (!character) return;
    // Clamp the hydrated HP against the EFFECTIVE max (stored base + hp-flat boons +
    // Aid), the same ceiling every write path uses (rule 6 — one source for max).
    // The trio-merge math itself lives ONCE in `applyCombatToSession` (reused by the
    // in-hub party/encounter live read).
    const projection = projectCombatHydration(
      character,
      combat,
      get().encounterEffectProjection
    );
    // The child is the sole play owner, so absence or a malformed play payload is an
    // integrity failure — not a fresh/full-HP character. Leave the last proven store
    // state untouched so auto-save cannot write a fabricated replacement.
    if (!projection) {
      set({
        error: combat
          ? "Invalid character document: invalid-v1-play-state"
          : "Invalid character document: missing-combat-state",
      });
      return;
    }
    set({ ...projection, error: null });
    // A hit from another device dropped this sheet to 0 HP (edge-case M7): record
    // the fall as the owner's own hit does (the states on as it fell, for the
    // zero-HP savers), then end what incapacitation ends (Rage).
    const landed = get().character;
    if (
      !get().readonly &&
      landed &&
      character.session.hp.current > 0 &&
      landed.session.hp.current === 0
    ) {
      set({
        character: {
          ...landed,
          session: { ...landed.session, zeroHpDrop: zeroHpDropOf(character) },
        },
      });
      endIncapacitatedStates(get);
    }
    // A hit from another device can leave this sheet at 0 HP while it still holds
    // Concentration, which only its owner may end (edge-case M1): 2024 RAW, dropping to
    // 0 HP ends it outright. The same teardown the owner's own hit runs (spell, keys,
    // timers, effects, the pending-save queue), with the same notice.
    const held = get().character?.session;
    if (!get().readonly && held && held.hp.current === 0 && held.concentration !== "") {
      const spell = held.concentration;
      get().setConcentration("", { undoable: false });
      useToastStore.getState().showToast({
        intent: { kind: "concentration-dropped", spell },
        duration: 5000,
      });
    }
  },

  foldPeerSpends: (entries) => {
    const character = get().character;
    if (!character || get().readonly || entries.length === 0) return [];
    const pending = pendingPeerSpends(character.session, entries);
    // A Concentration ended or brought back from another device goes through the
    // store's own teardown, so what it held ends with it (the world, the fight).
    for (const entry of pending) {
      const held = get().character?.session.concentration ?? "";
      if (entry.kind === "concentration-end" && held === entry.spell)
        get().setConcentration("", { undoable: false });
      else if (entry.kind === "concentration-restore" && held === "")
        get().setConcentration(entry.spell as StoredConcentration, { undoable: false });
    }
    const current = get().character ?? character;
    const session = foldPeerSpendsInto(current.session, entries);
    const before = character.session.foldedPeerSpends ?? [];
    const after = session.foldedPeerSpends ?? [];
    if (pending.length > 0 || before.join("\u0000") !== after.join("\u0000")) {
      set({ character: { ...character, session } });
      persistCombat(get);
    }
    const folded = new Set(after);
    return entries.filter((entry) => folded.has(entry.id));
  },

  updateSession: (partial) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    set({
      character: {
        ...character,
        session: { ...character.session, ...partial },
      },
    });
  },

  setHeroicInspiration: (held) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character || character.session.inspiration === held) return;
    set({
      character: {
        ...character,
        session: { ...character.session, inspiration: held },
      },
    });
    persistCombat(get);
  },

  setBardicInspirationDie: (die) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character || (character.session.bardicInspirationDie ?? "") === die) return;
    set({
      character: {
        ...character,
        session: { ...character.session, bardicInspirationDie: die },
      },
    });
    persistCombat(get);
  },

  setHP: (current, opts) => {
    // Note: callers applying *damage* must use `applyDamage(amount)` instead
    // — that path computes concentration-save DCs from the **total** incoming
    // damage (incl. the slice absorbed by temp HP). `setHP` is a low-level
    // setter used by rest / undo / level-up / heal where the change isn't a hit.
    if (!get().dispatch({ kind: "set-hp", current })) return;
    // Persist the whole resulting combat state (offline-safe). `persist: false` skips it
    // for `applyHealing`, which persists once after its own optimistic update.
    if (opts?.persist !== false) persistCombat(get);
  },

  setTempHP: (temp) => {
    if (!get().dispatch({ kind: "set-temp-hp", temp })) return;
    persistCombat(get);
  },

  applyDamage: (amount, opts) => {
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const before = captureD20Command(get());
    if (!before) return null;
    const finishDamage = (): (() => boolean) | null => {
      const after = captureD20Command(get());
      if (!after) return null;
      const restore = causalD20CommandUndo(before, after, get);
      // The hit's log lines leave the campaign session log with it.
      const kept = new Set(before.character.session.logEntries.map((e) => e.id));
      const added = after.character.session.logEntries.filter((e) => !kept.has(e.id));
      return () => {
        if (!restore()) return false;
        for (const { id } of added)
          notifyPlayLog((sink) => sink.removed(character.id, id));
        return true;
      };
    };
    const taken = takeDamage(character, amount, opts);
    if (!taken) return null;
    // Warding Bond's share leaves with the hit (the caster takes the same amount).
    if (taken.transition.transfers.length > 0) {
      get().damageTransferSink?.([...taken.transition.transfers]);
    }
    // What the hit brings with it: a pending zero-HP consequence (Disintegrate), and
    // the end of attunement if it kills (the same law as a sheet event).
    const damaged = withEventConsequences(character, {
      ...character,
      session: taken.session,
    });
    // The hit as an intention in the play log's shadow (its undo is the command undo).
    shadowRecord(character, { kind: "take-damage", amount, ...opts }, damaged);
    const { transition, consumedEffectIds } = taken;
    const current = character.session.hp.current;
    const nextLegacyEffects = get().combatLegacyActiveEffects.filter(
      (effect) => !consumedEffectIds.has(effect.id)
    );
    const nextLocalEffects = effectiveCombatEffects(nextLegacyEffects);
    const encounterProjection = get().encounterEffectProjection;
    const nextEncounterEffectProjection =
      consumedEffectIds.size > 0 && encounterProjection?.characterId === character.id
        ? {
            ...encounterProjection,
            effects: encounterProjection.effects.filter(
              (effect) => !consumedEffectIds.has(effect.id)
            ),
          }
        : encounterProjection;
    const logTransitionEvents = (): void => {
      for (const event of transition.events) {
        if (event.kind === "hp-damage") {
          get().logEvent({
            kind: event.kind,
            amount: event.incoming,
            current: event.current,
            max: event.max,
          });
        } else if (event.kind === "condition-gain" || event.kind === "condition-loss") {
          get().logEvent(event);
        } else if (event.kind === "death-save") {
          get().logEvent(event);
        }
      }
    };

    if (current === 0) {
      set({
        combatActiveEffects: nextLocalEffects,
        combatLegacyActiveEffects: nextLegacyEffects,
        // A creature taking damage at 0 cannot still maintain Concentration;
        // any legacy/stale queued prompts are therefore ineligible.
        combatPendingConcentrationSaves: [],
        encounterEffectProjection: nextEncounterEffectProjection,
        character: damaged,
      });
      logTransitionEvents();
      persistCombat(get);
      return finishDamage();
    }
    const fell = transition.events.some(
      (event) =>
        event.kind === "condition-gain" && conditionBreaksConcentration(event.conditionId)
    );

    // USE-APPLIES (Task 2, RAGE-MAINTAIN) — "taking damage" MAINTAINS a Rage-style
    // state for another round (2024 RAW). This is the real HP-reduction path (the
    // manual HP control delegates here), so flag it on the per-round combat state;
    // the End-Turn maintenance check then treats a hit round as maintained — no
    // banner, zero extra taps. Per-round flag resets in `combatStore.endTurn`.
    useCombatStore.getState().noteDamageTaken();
    const newCurrent = transition.state.hp.current;
    const newTemp = transition.state.hp.temp;

    // S7 — a Polymorph SELF-form ends the moment its Temporary Hit Points are
    // depleted (2024 RAW's PRIMARY end-trigger: "the spell ends early on the
    // target if it has no Temporary Hit Points left"). Because Temp HP absorbs
    // first, `newTemp === 0` SUBSUMES the caster-hits-0-HP case. When the form
    // ends this way the spell ends OUTRIGHT — no Concentration maintenance save
    // is offered (below), and the Beast build is retracted (further below).
    // Shapechange is the exception: its form outlasts its Temporary HP.
    const activeForm = currentForm(character.session);
    const formEnds =
      activeForm !== null &&
      newTemp === 0 &&
      selfFormRule(activeForm.sourceId).endsWithoutTempHp;

    // Concentration save uses the TOTAL damage taken — including the slice
    // absorbed by temp. 2024 PHB: "If you take damage while concentrating,
    // you make a Constitution save…" — the trigger is "take damage", not
    // "take damage to current HP". And per RAW: "If you drop to 0 Hit
    // Points, your Concentration is broken" — that's an automatic loss, no
    // save. Both rules surface as a single concentration state-clear when
    // current = 0.
    const concentrating = character.session.concentration;
    let nextPendingConcentrationSaves = get().combatPendingConcentrationSaves;
    // A form ends its Concentration only when that Concentration is what holds it.
    const formHeldByConcentration = formEnds && concentrating === activeForm.sourceId;
    const concentrationBreaks =
      concentrating !== "" && (newCurrent === 0 || formHeldByConcentration);
    if (concentrating !== "") {
      if (concentrationBreaks) {
        // Concentration ends OUTRIGHT — no maintenance save is offered — when the
        // caster drops to 0 HP (broken by RAW) OR when a Polymorph form's Temp HP
        // is depleted (S7: the spell ends, taking its Concentration with it). Both
        // surface as the single `concentration-dropped` beat.
        nextPendingConcentrationSaves = [];
        useToastStore.getState().showToast({
          intent: { kind: "concentration-dropped", spell: concentrating },
          duration: 5000,
        });
      } else if (taken.dealt > 0 && damageQueuesConcentrationSave(character)) {
        // Relentless Hunter: damage can't break Concentration on Hunter's Mark, so
        // that held spell asks no save (0 HP above still ends it outright).
        // The damage that reached the caster: an Arcane Ward's or Uncanny Dodge's
        // share was never taken.
        const dc = concentrationSaveDc(taken.dealt);
        const pending: PendingConcentrationSave = {
          id: crypto.randomUUID(),
          spell: concentrating,
          damage: taken.dealt,
          difficultyClass: dc,
        };
        nextPendingConcentrationSaves = [...nextPendingConcentrationSaves, pending];
        // Keep the shipped short notice, but the prompt is no longer ephemeral:
        // the durable FIFO above remains reachable until the entered roll commits.
        // Its display facts come from the same live kernel context as resolution.
        const context = concentrationSaveD20Context(character, pending);
        const saveBonus = context.modifierTerms.reduce(
          (sum, term) => sum + term.value,
          0
        );
        const advantage =
          context.advantageSourceIds.length > 0 &&
          context.disadvantageSourceIds.length === 0;
        useToastStore.getState().showToast({
          intent: {
            kind: "concentration-save",
            spell: concentrating,
            dc,
            saveBonus,
            advantage,
          },
          duration: 5000,
        });
      }
    }

    // A form no Concentration holds (Animal Shapes) ends here on its own, keeping
    // the depleted Temporary HP rather than restoring the caster's pool.
    const afterForm =
      formEnds && !formHeldByConcentration
        ? (dropBeastForm(damaged, newTemp) ?? damaged)
        : damaged;
    set({
      combatActiveEffects: nextLocalEffects,
      combatLegacyActiveEffects: nextLegacyEffects,
      combatPendingConcentrationSaves: nextPendingConcentrationSaves,
      encounterEffectProjection: nextEncounterEffectProjection,
      character: afterForm,
    });
    logTransitionEvents();
    // Falling unconscious ends what incapacitation ends (Rage); the fall recorded
    // them first, so a zero-HP saver they enable is still offered.
    if (fell) endIncapacitatedStates(get);
    if (concentrationBreaks) {
      // ONE authoritative teardown owns every concentration-bound fact. Keep the
      // already-resolved depleted-form Temp HP instead of restoring its prior pool.
      get().setConcentration("", {
        undoable: false,
        ...(formHeldByConcentration ? { retractedFormTempHp: newTemp } : {}),
      });
    } else {
      // Persist the whole resulting combat state (offline-safe, durably queued).
      persistCombat(get);
    }
    return finishDamage();
  },

  applyHealing: (amount) => {
    if (amount <= 0) return null;
    if (get().readonly) return null;
    const { character } = get();
    if (!character || !isCharacterAlive(character.status, character.session)) return null;
    // D1 — heal up to the effective max (stored base + hp-flat boons + Aid).
    const max = effectiveMaxHp(character.character, character.session);
    const prevCurrent = character.session.hp.current;
    const newCurrent = healHp(prevCurrent, amount, max);
    if (newCurrent === prevCurrent) return null;
    const { hp, deathSucc, deathFail, conditions } = character.session;
    const snapshot = {
      current: hp.current,
      temp: hp.temp,
      deathSucc,
      deathFail,
      conditions: [...conditions],
    };
    // The heal is an intention (`healBy`): it shares `setHp`'s heal-from-0 death-save
    // reset + Unconscious shed (RAW 2024), and we persist ONCE below.
    const wasUnconsciousAtZero =
      prevCurrent === 0 && conditions.includes(UNCONSCIOUS_CONDITION_ID);
    if (!get().dispatch({ kind: "heal", amount })) return null;
    // Log the HP that landed, not the request: the clamp at max eats any overheal.
    const logIds = [
      get().logEvent({
        kind: "hp-heal",
        amount: newCurrent - prevCurrent,
        current: newCurrent,
        max,
      }),
    ];
    // RA-10 — a real heal off 0 is the story beat that ends Unconscious (the
    // low-level `setHP` shed it silently above).
    if (wasUnconsciousAtZero) {
      logIds.push(
        get().logEvent({
          kind: "condition-loss",
          conditionId: UNCONSCIOUS_CONDITION_ID,
        })
      );
    }
    persistCombat(get);
    // Undo restores the exact prior slice AND takes the heal's lines back out, like
    // damage's undo does, so the log never tells of a heal that was taken back.
    return () => {
      get().restoreHpSnapshot(snapshot);
      logIds.forEach((id) => get().removeLogEntry(id));
    };
  },

  gainTempHp: (amount) => {
    if (amount <= 0) return null;
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const prevTemp = character.session.hp.temp;
    const newTemp = Math.max(prevTemp, amount); // temp HP don't stack
    if (!get().dispatch({ kind: "gain-temp-hp", amount })) return null;
    persistCombat(get);
    const logId = get().logEvent({ kind: "temp-hp-gain", amount: newTemp });
    // Undo restores the prior pool through the log-free setter and drops this line.
    return () => {
      get().setTempHP(prevTemp);
      get().removeLogEntry(logId);
    };
  },

  setHpMaxReduction: (total) => {
    const before = get().character;
    if (!before || !get().dispatch({ kind: "set-hp-max-reduction", total })) return null;
    const after = get().character;
    if (!after) return null;
    const logId = get().logEvent({
      kind: "hp-max-reduction",
      reduction: after.session.hpMaxReduction ?? 0,
      max: effectiveMaxHp(after.character, after.session),
    });
    persistCombat(get);
    return () => {
      get().dispatch({
        kind: "set-hp-max-reduction",
        total: before.session.hpMaxReduction ?? 0,
      });
      if (after.session.hp.current !== before.session.hp.current) {
        get().dispatch({ kind: "set-hp", current: before.session.hp.current });
      }
      get().removeLogEntry(logId);
      persistCombat(get);
    };
  },

  takeRider: (effect, facts, source) => {
    const before = get().character;
    if (!before || get().readonly) return null;
    const undos: Array<() => void> = [];
    for (const event of riderTakenEvents(before, effect, {
      ...facts,
      ...(source ? { source } : {}),
    })) {
      const undo = get().dispatch(event);
      if (undo) undos.push(undo);
    }
    const logId = get().logEvent(riderTakenLog(effect, source));
    persistCombat(get);
    return () => {
      get().removeLogEntry(logId);
      for (const undo of undos.reverse()) undo();
      persistCombat(get);
    };
  },

  startFadingPenalty: (penaltyId) =>
    commitFadingPenalty(get, { kind: "start-fading-penalty", penaltyId }),

  endFadingPenalty: (penaltyId) =>
    commitFadingPenalty(get, { kind: "set-fading-penalty", penaltyId, amount: 0 }),

  useSpellSlot: (level, pactMagic = false) => {
    if (get().dispatch({ kind: "spend-slot", level, pactMagic }))
      flushParentPersistence(get);
  },

  restoreSpellSlot: (level, pactMagic = false) => {
    if (get().dispatch({ kind: "restore-slot", level, pactMagic })) {
      flushParentPersistence(get);
    }
  },

  createSpellSlot: (level) => {
    if (get().dispatch({ kind: "create-slot", level })) flushParentPersistence(get);
  },

  useTracker: (trackerId, amount = 1) => {
    if (get().dispatch({ kind: "spend-tracker", trackerId, amount })) {
      flushParentPersistence(get);
    }
  },

  restoreTracker: (trackerId, amount = 1) => {
    if (get().dispatch({ kind: "restore-tracker", trackerId, amount })) {
      flushParentPersistence(get);
    }
  },

  applyMechanicsPlan: (plan) => {
    if (get().readonly) return { status: "rejected", reason: "readonly" };
    if (!get().character) {
      return { status: "rejected", reason: "character-missing" };
    }
    let receipt: MechanicsReceipt | undefined;
    let rejection: Extract<MechanicsPlanCommitResult, { status: "rejected" }>["reason"] =
      "invalid-plan";
    set((state) => {
      if (!state.character) {
        rejection = "character-missing";
        return state;
      }
      const applied = applyMechanicsPlanToCharacter(state.character, plan);
      if (applied.status === "rejected") {
        rejection =
          applied.reason === "source-unavailable" ? "stale-plan" : applied.reason;
        return state;
      }
      receipt = applied.receipt;
      // WORLD LEG (mirror completeness): the same owner operations move the
      // persisted world's cells in one journal action, so a CAS-committed
      // conversion (and its `planMechanicsRevert` inverse, which rides this
      // same seam) writes world + legacy together. The CAS-applied session
      // keeps the legacy shapes (used:0 normalized away); only its world value
      // is replaced by the committed one. Fail-closed: a missing/rejecting
      // world keeps the legacy-only CAS write.
      const worldLeg = commitWorldVitals(
        state.character,
        "resource-conversion",
        (worldState) => {
          for (const change of applied.receipt.changes) {
            const delta = change.afterUsed - change.beforeUsed;
            if (change.address.kind === "spell-slot") {
              const cell = change.address.pactMagic
                ? worldState.resources.pactSpellSlot
                : worldState.resources.standardSpellSlots[String(change.address.level)];
              if (!cell) return null;
              const next = cell.current - delta;
              if (next < 0 || next > change.total) return null;
              if (change.address.pactMagic) {
                worldState.resources.pactSpellSlot = cellWith(cell, next);
              } else {
                worldState.resources.standardSpellSlots[String(change.address.level)] =
                  cellWith(cell, next);
              }
            } else {
              const cell = worldState.resources.pools[change.address.trackerId];
              if (cell?.kind !== "count") return null;
              const capacity =
                cell.capacity.override ??
                (cell.capacity.base.kind === "derived" ? cell.capacity.base.value : null);
              const next = cell.current - delta;
              if (next < 0 || (capacity !== null && next > capacity)) return null;
              worldState.resources.pools[change.address.trackerId] = cellWith(cell, next);
            }
          }
          return worldState;
        }
      );
      return {
        ...state,
        character: worldLeg
          ? {
              ...applied.character,
              session: {
                ...worldLeg.session,
                spellSlots: applied.character.session.spellSlots,
                trackers: applied.character.session.trackers,
              },
            }
          : applied.character,
      };
    });
    if (!receipt) return { status: "rejected", reason: rejection };
    flushParentPersistence(get);
    return { status: "applied", receipt };
  },

  setTrackerRoll: (trackerId, index, value) => {
    if (!get().dispatch({ kind: "set-tracker-roll", trackerId, index, value })) return;
    flushParentPersistence(get);
  },

  spendTrackerRoll: (trackerId, index) => {
    const prior = get().character?.session.trackers[trackerId];
    // Forward through the play log; the undo below stays tracker-scoped and never
    // clobbers a later change to the same tracker.
    if (!get().dispatch({ kind: "spend-tracker-roll", trackerId, index })) return null;
    const next = get().character?.session.trackers[trackerId];
    flushParentPersistence(get);
    return () => {
      const live = get().character;
      if (!live || !next || !trackerStateEquals(live.session.trackers[trackerId], next))
        return;
      set({
        character: {
          ...live,
          session: {
            ...live.session,
            trackers: restoreTrackerEntry(live.session.trackers, trackerId, prior),
          },
        },
      });
      flushParentPersistence(get);
    };
  },

  topUpTracker: (trackerId, upTo) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const appliedUsed = topUpUsed(character, trackerId, upTo);
    if (appliedUsed === null) return null;
    const prior = character.session.trackers[trackerId];
    if ((prior?.used ?? 0) <= appliedUsed) return () => {};
    get().dispatch({ kind: "top-up-tracker", trackerId, upTo });
    flushParentPersistence(get);
    return () => {
      const live = get().character;
      if (!live || (live.session.trackers[trackerId]?.used ?? 0) !== appliedUsed) return;
      set({
        character: {
          ...live,
          session: {
            ...live.session,
            trackers: restoreTrackerEntry(live.session.trackers, trackerId, prior),
          },
        },
      });
      flushParentPersistence(get);
    };
  },

  refreshTrackersOnActivation: (activeKey) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const restores = resolveTrackers(character)
      .filter((tracker) => tracker.refreshOnActivationOf === activeKey)
      .map((tracker) => get().topUpTracker(tracker.id, "full"))
      .filter((restore): restore is () => void => restore != null);
    if (restores.length === 0) return null;
    return () => {
      for (const restore of restores.toReversed()) restore();
    };
  },

  applyItemResourceOperation: (item, binding, operation) => {
    const character = get().character;
    const instanceId = binding.instanceId;
    const current =
      typeof instanceId === "string"
        ? character?.session.itemResources?.[instanceId]
        : undefined;
    if (get().readonly || !character) {
      return {
        status: "rejected",
        ...(current ? { state: structuredClone(current) } : {}),
      };
    }
    // The one copy with this id, a carried weapon included (a homebrew weapon with
    // charges), never two sharing it.
    const owner =
      typeof instanceId === "string" && item.itemId === binding.srdId
        ? exactItemCopy(character, item.itemId, instanceId)
        : null;
    if (!owner) {
      return {
        status: "rejected",
        ...(current ? { state: structuredClone(current) } : {}),
      };
    }
    const result = applyResourceOperation(item, binding, current, operation);
    if (result.status !== "applied") return result;
    set({
      character: {
        ...character,
        session: {
          ...character.session,
          itemResources: {
            ...character.session.itemResources,
            [result.state.instanceId]: result.state,
          },
        },
      },
    });
    endUnheldItemStates(get);
    flushParentPersistence(get);
    return result;
  },

  applyItemResourceOperations: (entries) => {
    const character = get().character;
    if (get().readonly || !character) return { status: "rejected" };
    for (const entry of entries) {
      const instanceId = entry.binding.instanceId;
      if (typeof instanceId !== "string") return { status: "rejected" };
      // Every item copy, carried weapons included (a homebrew weapon's charges).
      const owners = itemCopies(character.character).filter(
        (ref) => ref.instanceId === instanceId && itemCopyItemId(ref) !== undefined
      );
      const owner = owners[0];
      if (
        owners.length !== 1 ||
        !owner ||
        itemCopyItemId(owner) !== entry.item.itemId ||
        entry.binding.srdId !== entry.item.itemId
      ) {
        return { status: "rejected" };
      }
    }
    const result = simulateItemResourceOperations(
      character.session.itemResources,
      entries
    );
    if (result.status !== "applied") return result;
    set({
      character: {
        ...character,
        session: { ...character.session, itemResources: result.itemResources },
      },
    });
    endUnheldItemStates(get);
    flushParentPersistence(get);
    return result;
  },

  removeItemResourceInstance: (instanceId) => {
    if (get().readonly || !isValidItemInstanceId(instanceId)) return false;
    const character = get().character;
    if (!character) return false;
    const matches = character.character.equipment.flatMap((ref, index) =>
      !("custom" in ref) && ref.instanceId === instanceId ? [index] : []
    );
    if (matches.length !== 1) return false;
    const removeIndex = matches[0];
    if (removeIndex === undefined) return false;
    const itemResources = omitStateKeys(
      character.session.itemResources,
      new Set([instanceId])
    );
    set({
      character: {
        ...character,
        // An attuned item can carry a per-level HP grant or set CON (#1318).
        character: withEquipment(
          character.character,
          character.character.equipment.filter((_ref, index) => index !== removeIndex)
        ),
        session: { ...character.session, itemResources },
      },
    });
    endUnheldItemStates(get);
    flushParentPersistence(get);
    return true;
  },

  useEquipmentItem: (equipmentKey) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const equipment = [...character.character.equipment];
    const index = equipment.findIndex(
      (ref) => equipmentKeyMatches(ref, equipmentKey) && (ref.quantity ?? 1) > 0
    );
    const original = equipment[index];
    if (!original) return null;
    // Legacy stacks may have no identity. Give only the consumed stack one so
    // an undo still finds it after reordering, editing or a persisted reload.
    const ref = {
      ...original,
      instanceId: original.instanceId ?? createItemInstanceId(),
    };
    const remaining = (ref.quantity ?? 1) - 1;
    if (remaining === 0) equipment.splice(index, 1);
    else equipment[index] = { ...ref, quantity: remaining };
    set({
      character: { ...character, character: { ...character.character, equipment } },
    });
    endUnheldItemStates(get);
    let restored = false;
    return () => {
      const live = get().character;
      if (restored || get().readonly || live?.id !== character.id) return false;
      const next = [...live.character.equipment];
      const currentIndex = next.findIndex((entry) => entry.instanceId === ref.instanceId);
      const current = next[currentIndex];
      if (current)
        next[currentIndex] = { ...current, quantity: (current.quantity ?? 1) + 1 };
      else next.splice(Math.min(index, next.length), 0, { ...ref, quantity: 1 });
      set({
        character: { ...live, character: { ...live.character, equipment: next } },
      });
      restored = true;
      return true;
    };
  },

  adjustEquipmentQuantity: (srdId, delta) => {
    if (get().readonly) return false;
    const { character } = get();
    if (!character) return false;
    // Debit targets the first row with stock; credit targets the first matching
    // row. The row is KEPT at 0 (unlike `useEquipmentItem`'s drop-at-0
    // consumables): an empty quiver stays visible in the inventory — "you're
    // out" is information, and refilling it is a quantity edit, not a re-add.
    const idx = character.character.equipment.findIndex(
      (ref) =>
        !("custom" in ref) &&
        ref.srdId === srdId &&
        (delta > 0 || (ref.quantity ?? 1) > 0)
    );
    if (idx === -1) return false;
    const equipment = [...character.character.equipment];
    const ref = equipment[idx];
    if (!ref || "custom" in ref) return false;
    equipment[idx] = { ...ref, quantity: Math.max(0, (ref.quantity ?? 1) + delta) };
    set({
      character: {
        ...character,
        character: { ...character.character, equipment },
      },
    });
    endUnheldItemStates(get);
    return true;
  },

  setConcentration: (
    spell,
    opts?: {
      undoable?: boolean;
      castLevel?: number;
      silent?: boolean;
      retractedFormTempHp?: number;
      /** Compose the concentration inverse into the caller's resource undo. */
      captureUndo?: (undo: () => void) => void;
    }
  ) => {
    if (get().readonly) return [];
    const { character } = get();
    if (!character) return [];
    const prev = character.session.concentration;
    // Retain the transformed body fields for a surgical concentration inverse.
    const before = character;
    // The next character (statuses the dropped spell held end with it; a self Beast
    // form sustained by it ends too) — see `changeConcentration` in lib/play.
    const change = changeConcentration(character, spell, {
      ...(opts?.castLevel !== undefined ? { castLevel: opts.castLevel } : {}),
      ...(opts?.retractedFormTempHp !== undefined
        ? { retractedFormTempHp: opts.retractedFormTempHp }
        : {}),
    });
    const form = character.session.polymorphForm;
    const layeredForm = character.session.activeForm;
    const { revertBuild, droppedActiveKeys } = change;
    const retractForm = revertBuild !== undefined;
    const retractLayeredForm =
      layeredForm !== undefined && change.doc.session.activeForm === undefined;
    const droppedActiveKeySet = new Set(droppedActiveKeys);
    const priorActive = character.session.activeFeatures ?? [];
    const priorActiveSpellCastLevels = character.session.activeSpellCastLevels;
    const priorEffectTimers = character.session.effectTimers;
    const priorEffectBoundaries = character.session.effectBoundaries;
    const priorConcentrationConditions = character.session.concentrationConditions;
    const priorPendingConcentrationSaves = get().combatPendingConcentrationSaves;
    const nextPendingConcentrationSaves =
      prev !== spell ? [] : priorPendingConcentrationSaves;
    const priorLocalEffects = get().combatLegacyActiveEffects;
    const endedLocalEffects =
      prev && prev !== spell
        ? priorLocalEffects.filter(
            (effect) =>
              effect.duration.kind === "concentration" && effect.source.id === prev
          )
        : [];
    const soloPosition = {
      round: get().combatRound,
      currentCombatantId: "self",
      phase: "turn-start" as const,
      order: ["self"],
    };
    const nextLegacyEffects = mergeActiveCombatEffects(
      priorLocalEffects.filter(
        (effect) => !endedLocalEffects.some((ended) => ended.id === effect.id)
      ),
      endedLocalEffects.flatMap((effect) => {
        const successor = endedEffectSuccessor(effect, soloPosition);
        return successor ? [successor] : [];
      })
    );
    const nextLocalEffects = effectiveCombatEffects(nextLegacyEffects);
    // RAW 2024 (PHB p.235): when you start casting another spell that
    // requires Concentration, your existing concentration ends. We
    // perform the swap silently in the store (the caller already knows
    // they're starting a new concentration spell) but surface a toast so
    // the player isn't blindsided by losing the previous one.
    if (prev && spell && prev !== spell && !opts?.silent) {
      useToastStore.getState().showToast({
        intent: { kind: "concentration-replaced", previous: prev, next: spell },
        duration: 5000,
      });
    }
    // Apply the concentration change (set / swap / clear) + its events-as-data story
    // beats: starting (or swapping into) a concentration spell, or ending one. A pure
    // swap (prev → spell) logs the END of the old + the START of the new. Wrapped so the
    // CLEAR case can run it inside an undo-stack `execute` (redo re-applies it).
    // When the dropped spell is ENGINE-held (an engine cast set it through the
    // world mirror), the same motion ends the world's concentration occurrence
    // through the canonical kernel end machinery — the failed-save, 0-HP-break,
    // manual-stop, and legacy-swap paths all converge here, so no path can
    // leave a world-side zombie whose standings keep buffing the sheet.
    let engineEndActionId: string | null = null;
    const applyChange = (): string[] => {
      set({
        combatActiveEffects: nextLocalEffects,
        combatLegacyActiveEffects: nextLegacyEffects,
        combatPendingConcentrationSaves: nextPendingConcentrationSaves,
      });
      // The sheet's teardown and the engine's twin, as one play-log event. The engine
      // end's journal id is minted here and travels in the event, so the log replays it
      // exactly and the undo below reverses that very action (a no-op when the dropped
      // spell wasn't engine-held).
      const engineActionId = `concentration-break-${crypto.randomUUID()}`;
      get().dispatch({
        kind: "set-concentration",
        spell,
        engineActionId,
        ...(opts?.castLevel !== undefined ? { castLevel: opts.castLevel } : {}),
        ...(opts?.retractedFormTempHp !== undefined
          ? { retractedFormTempHp: opts.retractedFormTempHp }
          : {}),
      });
      if (prev && prev !== spell) engineEndActionId = engineActionId;
      persistCombat(get);
      flushParentPersistence(get);
      if (opts?.silent) return [];
      const loggedIds: string[] = [];
      if (prev && prev !== spell) {
        const id = get().logEvent({ kind: "concentration-end", spell: prev });
        if (id) loggedIds.push(id);
      }
      if (spell && spell !== prev) {
        const id = get().logEvent({ kind: "concentration-start", spell });
        if (id) loggedIds.push(id);
      }
      return loggedIds;
    };
    function restoreDroppedKeys<T>(
      live: Record<string, T> | undefined,
      previous: Record<string, T> | undefined
    ): Record<string, T> | undefined {
      const restored = {
        ...live,
        ...Object.fromEntries(
          Object.entries(previous ?? {}).filter(([key]) => droppedActiveKeySet.has(key))
        ),
      };
      return Object.keys(restored).length > 0 ? restored : undefined;
    }
    const restore = () => {
      // Reverse the ENGINE end first (the exact journal reverse restores
      // the world occurrence and re-mirrors the spell), so the legacy
      // field restores below compose onto the already-restored world.
      if (engineEndActionId !== null) {
        undoWorldAction(get, engineEndActionId);
      }
      const cur = get().character;
      if (!cur) return;
      set({
        combatActiveEffects: effectiveCombatEffects(priorLocalEffects),
        combatLegacyActiveEffects: priorLocalEffects,
        combatPendingConcentrationSaves: priorPendingConcentrationSaves,
        character: {
          ...cur,
          ...(revertBuild
            ? {
                character: {
                  ...cur.character,
                  ...Object.fromEntries(
                    Object.keys(revertBuild).map((key) => [
                      key,
                      before.character[key as keyof typeof before.character],
                    ])
                  ),
                },
              }
            : {}),
          session: {
            ...cur.session,
            ...(retractForm && form
              ? {
                  polymorphForm: form,
                  hp: { ...cur.session.hp, temp: before.session.hp.temp },
                }
              : {}),
            ...(retractLayeredForm
              ? {
                  activeForm: layeredForm,
                  hp: { ...cur.session.hp, temp: before.session.hp.temp },
                }
              : {}),
            concentration: prev,
            concentrationCastLevel: character.session.concentrationCastLevel,
            ...(character.session.readiedSpell
              ? { readiedSpell: character.session.readiedSpell }
              : {}),
            // Restore the EXACT prior active toggles alongside concentration,
            // so the chip re-lights atomically with the spell (mirrors the
            // cast-undo + `advanceEffectTimers` revert).
            activeFeatures: [
              ...new Set([
                ...(cur.session.activeFeatures ?? []),
                ...droppedActiveKeys.filter((key) => priorActive.includes(key)),
              ]),
            ],
            activeSpellCastLevels: restoreDroppedKeys(
              cur.session.activeSpellCastLevels,
              priorActiveSpellCastLevels
            ),
            effectTimers: restoreDroppedKeys(cur.session.effectTimers, priorEffectTimers),
            effectBoundaries: restoreDroppedKeys(
              cur.session.effectBoundaries,
              priorEffectBoundaries
            ),
            concentrationConditions: priorConcentrationConditions,
          },
        },
      });
      persistCombat(get);
      flushParentPersistence(get);
    };
    // CLEARING concentration (empty spell) is destructive — a mis-tap silently ends an
    // in-combat spell. Route it onto the session undo stack (mirrors the tracker/HP/cast
    // pattern) so every caller — rail, combat, mobile drawer — inherits recovery + redo
    // for free, generalising the undo contract to ALL destructive actions.
    if (prev && !spell && opts?.undoable !== false && !opts?.silent) {
      let loggedIds: string[] = [];
      registerUndoableToast(
        { intent: { kind: "stopped-concentrating", spell: prev } },
        () => {
          loggedIds = applyChange();
          return restore;
        },
        { turnScoped: false }
      );
      return loggedIds;
    } else {
      const loggedIds = applyChange();
      opts?.captureUndo?.(restore);
      return loggedIds;
    }
  },

  addCondition: (condition, opts) => {
    // WORLD-FIRST: a manual chip commits as a real world condition occurrence
    // (the manual-condition seam program); see `addCondition` in lib/play.
    const worldActionId = `condition-apply-${crypto.randomUUID()}`;
    const sourceId = opts?.sourceId;
    const origin = opts?.origin;
    if (
      !get().dispatch({
        kind: "add-condition",
        condition,
        worldActionId,
        ...(sourceId ? { sourceId } : {}),
        ...(origin ? { origin } : {}),
      })
    )
      return;
    // Events-as-data: a gained condition is a story beat (the condition id is
    // stable; the presenter resolves its localized name).
    get().logEvent({ kind: "condition-gain", conditionId: condition });
    // RA-06 — SRD 5.2.1 "Concentration": Concentration ends when you gain the
    // Incapacitated condition (the Incapacitated family: Incapacitated / Stunned /
    // Paralyzed / Petrified / Unconscious). If this new condition breaks
    // concentration and one is held, drop it through the EXISTING
    // `setConcentration("")` beat — which registers the standard undoable toast
    // (the reversal contract: undo restores the spell AND its while-active chips),
    // so a mis-tapped condition is recoverable. Runs AFTER the condition is set so
    // `setConcentration` reads the post-add character. A condition with no held
    // concentration, or a non-incapacitating one, drops nothing.
    const afterAdd = get().character;
    if (
      afterAdd &&
      conditionEndsHeldConcentration(
        afterAdd,
        conditionBreaksConcentration(condition),
        condition
      )
    ) {
      get().setConcentration("", {
        undoable: opts?.registerConcentrationUndo !== false,
      });
    }
    // Active states use the same data-owned immediate-drop vocabulary. The
    // Incapacitated family ends Rage (and any future state declaring the same
    // trigger) at the condition mutation seam — never in a feature-id branch.
    if (conditionBreaksConcentration(condition)) endIncapacitatedStates(get);
    // Persist the whole resulting combat state (offline-safe).
    persistCombat(get);
  },

  applyHiddenState: (findDc) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const prevConditions = character.session.conditions;
    const prevHiddenDc = character.session.hiddenDc;
    const alreadyInvisible = prevConditions.includes("invisible");
    // WORLD-FIRST (the conditions family): a fresh Hide books the Invisible
    // condition as a real world occurrence; re-hiding while already Invisible
    // only moves the find-DC (a session-only fact). Fail-closed to the legacy
    // chip write.
    const engine = alreadyInvisible
      ? null
      : commitWorldCondition(character, "condition-apply", (uid, world, id) =>
          planSelfConditionApply(character, uid, world, "invisible", id)
        );
    const base = engine ? engine.session : character.session;
    set({
      character: {
        ...character,
        session: {
          ...base,
          conditions: base.conditions.includes("invisible")
            ? base.conditions
            : [...base.conditions, "invisible"],
          hiddenDc: findDc,
        },
      },
    });
    // One story beat for the gained condition (skipped when re-hiding while
    // already Invisible — only the find-DC moved, no new state).
    const gainLogId = alreadyInvisible
      ? null
      : get().logEvent({ kind: "condition-gain", conditionId: "invisible" });
    persistCombat(get);
    return () => {
      // Journal reverse first (the world occurrence ends and its mirror strips
      // the chip), then the surgical legacy restore composes on top.
      if (engine) undoWorldAction(get, engine.actionId);
      const cur = get().character;
      if (!cur) return;
      set({
        character: {
          ...cur,
          session: {
            ...cur.session,
            conditions: prevConditions,
            hiddenDc: prevHiddenDc,
          },
        },
      });
      if (gainLogId != null) get().removeLogEntry(gainLogId);
      persistCombat(get);
    };
  },

  removeConditionSilent: (condition) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    if (!removeConditionFrom(character, condition)) return null;
    const prevLocalEffects = get().combatLegacyActiveEffects;
    const nextLegacyEffects = prevLocalEffects.filter(
      (effect) =>
        effect.payload.kind !== "condition" || effect.payload.conditionId !== condition
    );
    // The engine end, the chip and (RA-12) an Invisible's remembered find-DC all go
    // through the play log; its undo brings every one of them back.
    const undoRemoval = get().dispatch({
      kind: "remove-condition",
      condition,
      worldActionId: `condition-end-${crypto.randomUUID()}`,
    });
    if (!undoRemoval) return null;
    set({
      combatActiveEffects: effectiveCombatEffects(nextLegacyEffects),
      combatLegacyActiveEffects: nextLegacyEffects,
    });
    // Events-as-data: a lost condition is a story beat. Capture the id so the
    // reverse removes EXACTLY this line (a mis-tapped removal restores both the
    // condition AND the log).
    const lossLogId = get().logEvent({
      kind: "condition-loss",
      conditionId: condition,
    });
    // Persist the whole resulting combat state (offline-safe).
    persistCombat(get);
    flushParentPersistence(get);
    return () => {
      // The line goes first, while it is still there: removing it tells the campaign's
      // session log too (after the undo it would already be gone).
      get().removeLogEntry(lossLogId);
      // The effects first: the session the undo then restores is projected with
      // them (a condition held by a solo effect alone comes back, #1333).
      set({
        combatActiveEffects: effectiveCombatEffects(prevLocalEffects),
        combatLegacyActiveEffects: prevLocalEffects,
      });
      undoRemoval();
      // Re-persist the restored trio so the subdoc converges with the undo.
      persistCombat(get);
      flushParentPersistence(get);
    };
  },

  removeCondition: (condition) => {
    // Immediate-commit WITH 5s undo, routed onto the session undo stack — removing
    // a condition is destructive (a mis-tap wipes a high-stakes state with no
    // recovery). The store emits the condition ID only; the view resolves its
    // localized name (toasts-as-data, §3.2). The drop runs INSIDE `execute`
    // (`removeConditionSilent`) so redo re-applies it; when nothing is removed
    // (absent / read-only) the silent core returns null → registerUndoableToast
    // bails with no toast, exactly like the old presence + readonly guards.
    registerUndoableToast(
      { intent: { kind: "condition-removed", conditionId: condition } },
      () => get().removeConditionSilent(condition),
      { turnScoped: false }
    );
  },

  restoreHpSnapshot: (snap) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    // WORLD-FIRST: the snapshot's hp + death track re-assert on the persisted
    // world too (one journal action), so an undo restore is a world fact and
    // never re-opens legacy-only drift. The conditions revert stays a legacy
    // overlay re-asserted on top (session wins on drift by arbitration).
    const engine = commitWorldVitals(character, "hp-restore", (state) => {
      state.vitals = {
        hitPoints: {
          current: snap.current,
          temporary: drainedTemporary(state.vitals.hitPoints.temporary, snap.temp),
        },
        zeroHitPoints:
          snap.current > 0
            ? null
            : zeroTrackFor(
                snap.deathSucc,
                snap.deathFail,
                deathSaveLimits(character.session)
              ),
      };
      return state;
    });
    set({
      character: {
        ...character,
        session: {
          ...(engine ? engine.session : character.session),
          hp: { ...character.session.hp, current: snap.current, temp: snap.temp },
          deathSucc: snap.deathSucc,
          deathFail: snap.deathFail,
          conditions: snap.conditions,
        },
      },
    });
    persistCombat(get);
  },

  setDeathSaves: (successes, failures) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const next = setDeathSavesTo(character, successes, failures);
    // Through the sheet event (the same transition), so the track enters the play log.
    if (!next || !get().dispatch({ kind: "set-death-saves", successes, failures }))
      return;
    // Events-as-data: log ONLY when a NEW mark was added (a count rose) — clearing
    // a pip or resetting the track is bookkeeping, not a story beat.
    if (next.newMark) {
      get().logEvent({
        kind: "death-save",
        outcome: next.newMark,
        successes: next.session.deathSucc,
        failures: next.session.deathFail,
      });
    }
    // Persist the whole resulting combat state (offline-safe, whole-object LWW).
    persistCombat(get);
  },

  setExhaustion: (level) => {
    get().dispatch({ kind: "set-exhaustion", level });
  },

  commitDeathSave: (faces, use, spend) => {
    if (get().readonly) return null;
    const live = get().character;
    if (
      !live ||
      live.session.hp.current !== 0 ||
      !isCharacterAlive(live.status, live.session) ||
      stabilisedInPlay(live.session)
    ) {
      return null;
    }
    const before = captureD20Command(get());
    if (!before) return null;
    let result: CharacterEnteredD20Result;
    try {
      // The builder reads the live aggregate here, at the mutation boundary:
      // all-save bonuses, Exhaustion, threshold, and net roll mode cannot stale.
      result = resolveCharacterDeathSave(live, faces, [], use);
    } catch {
      return null;
    }
    const outcome = result.reviewedOutcome.deathSave;
    if (!outcome) return null;
    if (outcome.hitPointsRegained > 0) {
      get().applyHealing(outcome.hitPointsRegained);
    } else {
      get().setDeathSaves(
        Math.min(
          deathSaveLimits(live.session).successes,
          live.session.deathSucc + outcome.successes
        ),
        Math.min(
          deathSaveLimits(live.session).failures,
          live.session.deathFail + outcome.failures
        )
      );
    }
    // The payment rides the same step, so one undo takes the save and it back.
    payPostRoll(get, use, spend);
    const after = captureD20Command(get());
    if (!after) return null;
    return {
      result,
      undo: causalD20CommandUndo(before, after, get),
    };
  },

  commitPendingConcentrationSave: (pending, faces, reroll, use, spend) => {
    if (get().readonly) return null;
    const live = get().character;
    const head = get().combatPendingConcentrationSaves[0];
    if (
      !live ||
      !head ||
      head.id !== pending.id ||
      head.spell !== pending.spell ||
      head.damage !== pending.damage ||
      head.difficultyClass !== pending.difficultyClass ||
      live.session.hp.current <= 0 ||
      !isCharacterAlive(live.status, live.session) ||
      live.session.concentration !== pending.spell
    ) {
      return null;
    }
    const before = captureD20Command(get());
    if (!before) return null;
    let result: CharacterEnteredD20Result;
    try {
      result = resolveCharacterConcentrationSave(live, pending, faces, [], reroll, use);
    } catch {
      return null;
    }
    const status = result.reviewedOutcome.status;
    if (status === "success" || status === "failure") {
      // The save is a line whichever way it goes (the session report's Concentration).
      get().logEvent({
        kind: "concentration-save",
        spell: pending.spell,
        dc: pending.difficultyClass,
        ...(result.total !== null ? { total: result.total } : {}),
        passed: status === "success",
      });
    }
    if (status === "success") {
      set({
        combatPendingConcentrationSaves: get().combatPendingConcentrationSaves.slice(1),
      });
      persistCombat(get);
    } else if (status === "failure") {
      // The authoritative teardown owns the spell, active keys, timers,
      // Polymorph body, target conditions, effects, event log, and queue clear.
      get().setConcentration("", { undoable: false });
    } else {
      return null;
    }
    payPostRoll(get, use, spend);
    const after = captureD20Command(get());
    if (!after) return null;
    return {
      result,
      undo: causalD20CommandUndo(before, after, get),
    };
  },

  queueConcentrationSaveForDamage: (damage) => {
    if (get().readonly || !Number.isSafeInteger(damage) || damage <= 0) return;
    const { character } = get();
    const concentrating = character?.session.concentration ?? "";
    if (!character || concentrating === "") return;
    // 2024 RAW: dropping to 0 HP breaks Concentration outright — no save. The
    // authoritative teardown owns the spell, active keys, timers, target
    // conditions, effects, event log, and the pending-save queue clear.
    if (character.session.hp.current === 0) {
      get().setConcentration("", { undoable: false });
      useToastStore.getState().showToast({
        intent: { kind: "concentration-dropped", spell: concentrating },
        duration: 5000,
      });
      return;
    }
    // Relentless Hunter: damage can't break Concentration on Hunter's Mark.
    if (!damageQueuesConcentrationSave(character)) return;
    const dc = concentrationSaveDc(damage);
    const pending: PendingConcentrationSave = {
      id: crypto.randomUUID(),
      spell: concentrating,
      damage,
      difficultyClass: dc,
    };
    set({
      combatPendingConcentrationSaves: [
        ...get().combatPendingConcentrationSaves,
        pending,
      ],
    });
    // The same durable prompt + short notice the legacy damage seam surfaces
    // (one semantic unit, one intent — the banner carries the entered roll).
    const context = concentrationSaveD20Context(character, pending);
    const saveBonus = context.modifierTerms.reduce((sum, term) => sum + term.value, 0);
    const advantage =
      context.advantageSourceIds.length > 0 && context.disadvantageSourceIds.length === 0;
    useToastStore.getState().showToast({
      intent: {
        kind: "concentration-save",
        spell: concentrating,
        dc,
        saveBonus,
        advantage,
      },
      duration: 5000,
    });
    persistCombat(get);
  },

  persistInitiative: () => {
    if (get().readonly) return;
    const { character, combatPersistence } = get();
    if (!character || !combatPersistence) return;
    // `session.initiative` is the SOLO raw d20 ROLL (never the total).
    persistCombat(get);
  },

  persistCombatTurnState: (round, turnEconomy, soloFightStarted) => {
    if (get().readonly || !get().character) return;
    set({
      combatRound: round,
      combatTurnEconomy: turnEconomy,
      combatSoloFightStarted: soloFightStarted,
    });
    // The play owner is written as ONE complete, coalesced child write; the turn
    // economy rides it like every other play fact.
    persistCombat(get);
  },

  // COMBAT-DUP — dedicated setRound / setInitiative remain absent on this
  // store; round + initiative live in `combatStore` (in-memory). The Combat
  // page now (1) hydrates the combat store from the `combat/state` subdoc's round +
  // the reconciled `session.initiative` on mount and (2) persists changes back via
  // `persistCombatTurnState` / `persistInitiative`. So those live values ARE used — they
  // just don't need a parallel mutator here.

  addSessionDefense: (kind, id) => {
    get().dispatch({ kind: "add-session-defense", defense: kind, id });
  },

  removeSessionDefense: (kind, id) => {
    if (get().readonly) return;
    const current = get().character?.session.sessionDefenses?.[kind] ?? [];
    if (!current.includes(id)) return;
    // Immediate-commit WITH 5s undo (mirrors removeCondition), routed onto the session
    // undo stack: a mis-tap would silently drop an active magical protection. The
    // store emits stable ids only; the view localizes (toasts-as-data, §3.2). The
    // removal goes through the play log INSIDE `execute`, so redo re-applies it and
    // the reverse is the log's own undo.
    registerUndoableToast(
      { intent: { kind: "defense-removed", defenseKind: kind, defenseId: id } },
      () => {
        const undo = get().dispatch({
          kind: "remove-session-defense",
          defense: kind,
          id,
        });
        return () => undo?.();
      },
      { turnScoped: false }
    );
  },

  longRest: () => {
    if (get().readonly) return;
    const beforeRest = get().character;
    if (!beforeRest || !canCharacterRest(beforeRest.status, beforeRest.session)) return;
    // Sleep ends Concentration. Route through the ONE concentration teardown so
    // its active grants, cast-level provenance, target conditions, and a possible
    // self-Polymorph form are retracted atomically before the rest baseline is
    // rebuilt. Silent + non-undoable because the rest itself is the undo fence.
    if (get().character?.session.concentration) {
      get().setConcentration("", { undoable: false, silent: true });
    }
    const { character } = get();
    if (!character) return;
    const fades = longRestFadeEvents(longRestFades(character));
    set({ combatPendingConcentrationSaves: [] });
    get().dispatch({ kind: "long-rest" });
    // Events-as-data: a Long Rest is a story beat (the log survives the rest —
    // `logEntries` is untouched above). Logged AFTER the set so it lands on the
    // post-rest character, with what it faded (a penalty step, a restored maximum).
    const rested = get().character;
    get().logEvent({
      kind: "rest",
      restKind: "long",
      ...(rested
        ? restRecovery(
            beforeRest.session,
            rested.session,
            restResources(resolveTrackers(beforeRest))
          )
        : {}),
    });
    for (const event of fades) get().logEvent(event);
    // Wholesale trio replacement (HP → full, death saves → 0): persist the whole
    // resulting combat state (offline-safe, last-write-wins).
    persistCombat(get);
    // Undo-stack FENCE (§5.4 case 9): a rest rewrites the whole resource baseline
    // (slots/trackers/HP/death saves), so a pre-rest reverse-applier would restore a
    // stale spend against the new baseline. Drop the stack (dismissing its toasts).
    useUndoStore.getState().clear();
  },

  shortRest: () => {
    if (get().readonly) return;
    const beforeRest = get().character;
    if (!beforeRest || !canCharacterRest(beforeRest.status, beforeRest.session)) return;
    const initiallyEndedKeys = new Set(
      resolveActiveStatesEndingOnRest(beforeRest, "short")
    );
    if (
      endsConcentration(
        beforeRest.session.concentration,
        initiallyEndedKeys,
        beforeRest.character.spells
      )
    ) {
      get().setConcentration("", { undoable: false, silent: true });
    }
    if (!get().character) return;

    get().dispatch({ kind: "short-rest" });
    // Events-as-data: a Short Rest is a story beat.
    const rested = get().character;
    get().logEvent({
      kind: "rest",
      restKind: "short",
      ...(rested
        ? restRecovery(
            beforeRest.session,
            rested.session,
            restResources(resolveTrackers(beforeRest))
          )
        : {}),
    });
    persistCombat(get);
    // Undo-stack FENCE (§5.4 case 9): a rest rewrites the resource baseline (pact
    // slots + short-rest trackers + exhaustion), so a pre-rest reverse-applier would
    // restore a stale spend against the new baseline. Drop the stack.
    useUndoStore.getState().clear();
  },

  togglePinnedAction: (actionId, defaultPinned = false) => {
    get().dispatch({ kind: "toggle-pin", actionId, defaultPinned });
  },

  toggleActiveFeature: (key) => {
    const active = get().character?.session.activeFeatures ?? [];
    get().setActiveFeature(key, !active.includes(key));
  },

  setActiveFeature: (key, isActive) => {
    const character = get().character;
    if (!character) return;
    get().dispatch({
      kind: "set-active-state",
      key,
      isActive,
      litRound: litRound(character.id),
    });
  },

  setActiveSpellCastLevel: (key, level) => {
    get().dispatch({ kind: "set-active-cast-level", key, level });
  },

  performAct: (act, detail) => {
    const character = get().character;
    if (!character || get().readonly) return null;
    // What others left on this character that ends on the act ends too (their side).
    get().stateEndingActSink?.(act);
    const ended = endStatesOnAct(character, act, detail)?.ended;
    if (!ended) return null;
    const undo = get().dispatch({
      kind: "perform-act",
      act,
      ...(detail ? { detail } : {}),
    });
    if (!undo) return null;
    persistCombat(get);
    return {
      ended,
      undo: () => {
        undo();
        persistCombat(get);
      },
    };
  },

  changeResourceByHand: (change, revert) => {
    const before = get().character;
    change();
    const after = get().character;
    const logged =
      before && after && !get().readonly
        ? resourceLogEvents(before, after).flatMap((event) => {
            const id = get().logEvent(event);
            return id ? [id] : [];
          })
        : [];
    return () => {
      // The lines go first, while they are still there (the passBreathTurn pattern).
      for (const id of logged) get().removeLogEntry(id);
      revert();
    };
  },

  passBreathTurn: () => {
    const before = get().character;
    if (!before) return null;
    const undo = get().dispatch({ kind: "breath-turn-end" });
    const after = get().character;
    if (!undo || !after) return null;
    const logged = breathLogEvents(before, after).flatMap((event) => {
      const id = get().logEvent(event);
      return id ? [id] : [];
    });
    persistCombat(get);
    return () => {
      // The lines go first, while they are still there: removing one tells the
      // campaign's session log too (after the undo it would already be gone).
      for (const id of logged) get().removeLogEntry(id);
      undo();
      persistCombat(get);
    };
  },

  recoverPerTurnTrackers: () => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const recovered = recoverPerTurnTrackersOf(character);
    if (!recovered) return null;
    const { prior } = recovered;
    // Forward through the sheet event (the same transition) so it enters the play log;
    // the undo below stays tracker-scoped, because it composes inside End Turn's undo.
    if (!get().dispatch({ kind: "recover-per-turn-trackers" })) return null;
    return () => {
      const cur = get().character;
      if (!cur) return;
      let reverted = cur.session.trackers;
      for (const [id, prev] of prior) {
        reverted = restoreTrackerEntry(reverted, id, prev);
      }
      set({
        character: {
          ...cur,
          session: { ...cur.session, trackers: reverted },
        },
      });
    };
  },

  armEffectTimer: (key: string, rounds: number) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    if (!Number.isFinite(rounds) || rounds <= 0) return null;
    const previousTimer = character.session.effectTimers?.[key];
    get().dispatch({
      kind: "arm-effect-timer",
      key,
      rounds,
      tickedRound: litRound(character.id),
    });
    // Restore only this key so undo cannot overwrite another effect started in
    // the meantime.
    return () => {
      const cur = get().character;
      if (!cur) return;
      const timers = previousTimer
        ? { ...(cur.session.effectTimers ?? {}), [key]: previousTimer }
        : Object.fromEntries(
            Object.entries(cur.session.effectTimers ?? {}).filter(
              ([timerKey]) => timerKey !== key
            )
          );
      set({
        character: {
          ...cur,
          session: {
            ...cur.session,
            effectTimers: Object.keys(timers).length > 0 ? timers : undefined,
          },
        },
      });
    };
  },

  armEffectBoundary: (key, boundary) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character || !Number.isFinite(boundary.round) || boundary.round < 1) return null;
    const previous = character.session.effectBoundaries?.[key];
    get().dispatch({
      kind: "arm-effect-boundary",
      key,
      round: boundary.round,
      phase: boundary.phase,
    });
    return () => {
      const current = get().character;
      if (!current) return;
      const boundaries = previous
        ? { ...(current.session.effectBoundaries ?? {}), [key]: previous }
        : Object.fromEntries(
            Object.entries(current.session.effectBoundaries ?? {}).filter(
              ([boundaryKey]) => boundaryKey !== key
            )
          );
      set({
        character: {
          ...current,
          session: {
            ...current.session,
            effectBoundaries: Object.keys(boundaries).length > 0 ? boundaries : undefined,
          },
        },
      });
    };
  },

  expireEffectBoundaries: (position) => {
    const noop = { expired: [] as ReadonlyArray<never>, restore: () => {} };
    if (get().readonly) return noop;
    const character = get().character;
    if (!character) return noop;
    const priorBoundaries = character.session.effectBoundaries;
    const priorLocalEffects = get().combatLegacyActiveEffects;
    const localPosition = {
      ...position,
      currentCombatantId: "self",
      order: ["self"],
    };
    const expiredLocalEffects = priorLocalEffects.filter(
      (effect) => !isEffectActiveAtEncounterPosition(effect, localPosition)
    );
    const survivingLocalEffects = priorLocalEffects.filter((effect) =>
      isEffectActiveAtEncounterPosition(effect, localPosition)
    );
    const nextLegacyEffects = mergeActiveCombatEffects(
      survivingLocalEffects,
      expiredLocalEffects.flatMap((effect) => {
        const successor = endedEffectSuccessor(effect, localPosition);
        return successor ? [successor] : [];
      })
    );
    const nextLocalEffects = effectiveCombatEffects(nextLegacyEffects);
    const expired = expiredBoundaries(character, position);
    if (expired.length === 0 && expiredLocalEffects.length === 0) return noop;
    const expiredKeys = new Set(expired.map((effect) => effect.activeKey));
    const priorActive = character.session.activeFeatures ?? [];
    const priorCastLevels = character.session.activeSpellCastLevels;
    const priorConcentration = character.session.concentration;
    const priorConcentrationCastLevel = character.session.concentrationCastLevel;
    const priorConcentrationConditions = character.session.concentrationConditions;
    const concentrationExpired = endsConcentration(
      priorConcentration,
      expiredKeys,
      character.character.spells
    );
    set({
      combatActiveEffects: nextLocalEffects,
      combatLegacyActiveEffects: nextLegacyEffects,
    });
    if (expired.length > 0) {
      get().dispatch({
        kind: "expire-effect-boundaries",
        round: position.round,
        phase: position.phase,
      });
    }
    const concentrationLogIds = concentrationExpired
      ? get().setConcentration("", { undoable: false })
      : [];
    const logIds = expired.map((effect) =>
      get().logEvent({ kind: "effect-expired", sourceId: effect.sourceId })
    );
    const localLogIds = expiredLocalEffects.map((effect) =>
      get().logEvent({ kind: "effect-expired", sourceId: effect.source.id })
    );
    persistCombat(get);
    return {
      expired: [
        ...expired,
        ...expiredLocalEffects.map((effect) => ({
          activeKey:
            effect.payload.kind === "condition"
              ? `condition:${effect.payload.conditionId}`
              : effect.payload.kind === "zone"
                ? `zone:${effect.payload.spellId}`
                : effect.payload.activeKey,
          sourceId: effect.source.id,
        })),
      ],
      restore: () => {
        concentrationLogIds.forEach((id) => get().removeLogEntry(id));
        logIds.forEach((id) => get().removeLogEntry(id));
        localLogIds.forEach((id) => get().removeLogEntry(id));
        const current = get().character;
        if (!current) return;
        set({
          combatActiveEffects: effectiveCombatEffects(priorLocalEffects),
          combatLegacyActiveEffects: priorLocalEffects,
          character: {
            ...current,
            session: {
              ...current.session,
              activeFeatures: priorActive,
              activeSpellCastLevels: priorCastLevels,
              effectBoundaries: priorBoundaries,
              concentration: priorConcentration,
              concentrationCastLevel: priorConcentrationCastLevel,
              concentrationConditions: priorConcentrationConditions,
            },
          },
        });
        persistCombat(get);
      },
    };
  },

  consumePotionBuff: (itemId: string) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const session = drinkPotion(character, itemId, litRound(character.id));
    if (!session) return null; // instant potion — nothing to arm
    set({ character: { ...character, session } });
    return () => {
      const cur = get().character;
      if (!cur) return;
      const key = potionTimerKey(itemId);
      set({
        character: {
          ...cur,
          session: restoreStateKey(cur.session, character.session, key),
        },
      });
    };
  },

  advanceEffectTimers: (forRound) => {
    const noop = { expired: [] as ReadonlyArray<never>, restore: () => {} };
    if (get().readonly) return noop;
    const character = get().character;
    if (!character) return noop;
    const { expired } = advanceEffectTimersOf(character, forRound);
    // Snapshot for undo BEFORE mutating: prior timers + active toggles/cast levels
    // + the log entries the expiry appends, so Undo-End-Turn reverts the whole step.
    const priorTimers = character.session.effectTimers;
    const priorActive = character.session.activeFeatures ?? [];
    const priorCastLevels = character.session.activeSpellCastLevels;
    const priorConcentration = character.session.concentration;
    const priorConcentrationCastLevel = character.session.concentrationCastLevel;
    const priorConcentrationConditions = character.session.concentrationConditions;
    const concentrationExpired = endsConcentration(
      priorConcentration,
      expired.map((effect) => effect.activeKey),
      character.character.spells
    );
    // Drop each expired state's toggle (every while-active grant retracts) and
    // emit its expiry log line.
    get().dispatch({
      kind: "advance-effect-timers",
      ...(forRound !== undefined ? { forRound } : {}),
    });
    const concentrationLogIds = concentrationExpired
      ? get().setConcentration("", { undoable: false })
      : [];
    const logIds: (string | null)[] = expired.map((e) =>
      get().logEvent({ kind: "effect-expired", sourceId: e.sourceId })
    );
    const restore = () => {
      // Remove the expiry log lines FIRST (each its own `set`), THEN read fresh
      // state for the timer/toggle restore — reading `cur` before `removeLogEntry`
      // and setting after would re-write the just-removed log line back.
      concentrationLogIds.forEach((id) => get().removeLogEntry(id));
      logIds.forEach((id) => get().removeLogEntry(id));
      const cur = get().character;
      if (!cur) return;
      set({
        character: {
          ...cur,
          session: {
            ...cur.session,
            // Restore the EXACT prior timers (undefined → drop the field), toggles,
            // and cast levels so the round-counter + state return identically.
            ...(priorTimers === undefined
              ? { effectTimers: undefined }
              : { effectTimers: priorTimers }),
            activeFeatures: priorActive,
            activeSpellCastLevels: priorCastLevels,
            concentration: priorConcentration,
            concentrationCastLevel: priorConcentrationCastLevel,
            concentrationConditions: priorConcentrationConditions,
          },
        },
      });
    };
    return { expired, restore };
  },

  resolveSpeciesChoices: (picks) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const charData = character.character;
    const { slots } = pendingSpeciesChoices(charData, character.session);
    const next = applySpeciesChoices(charData, slots, picks);
    if (next === charData) return;
    set({ character: { ...character, character: next } });
  },

  resolveClassPicks: (answers) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const charData = character.character;
    const next = applyOwedClassPicks(
      charData,
      answers,
      character.session.grantBundleChoices
    );
    if (next === charData) return;
    set({ character: { ...character, character: next } });
  },

  learnWildShapeForms: (ids) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const next = learnWildShapeForms(character, ids);
    if (next !== character) set({ character: next });
  },

  resolveSubclass: (classId, subclassId, answers) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const next = resolveOwedSubclass(character, classId, subclassId, answers);
    if (next === character) return null;
    return get().editCharacter(next);
  },

  confirmDiscoveries: (spellIds) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const next = markDiscoveries(character.character, spellIds);
    if (next === character.character) return null;
    return get().editCharacter({ ...character, character: next });
  },

  setSpeciesSpellAbility: (ability) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character || character.character.speciesSpellAbility === ability) return;
    set({
      character: {
        ...character,
        character: { ...character.character, speciesSpellAbility: ability },
      },
    });
  },

  setFeatAbility: (featId, ability) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const features = character.character.features;
    // A feat taken twice: answer the copy still unanswered, the one the banner lists.
    const copies = features.flatMap((f, i) =>
      !("custom" in f) && f.srdId === featId ? [i] : []
    );
    const index =
      copies.find((i) => {
        const f = features[i];
        return f !== undefined && !("custom" in f) && !f.featAbility;
      }) ??
      copies[0] ??
      -1;
    const feat = features[index];
    if (!feat || "custom" in feat || feat.featAbility === ability) return;
    const next = [...features];
    next[index] = { ...feat, featAbility: ability };
    set({
      character: {
        ...character,
        character: { ...character.character, features: next },
      },
    });
  },

  setHumanOriginFeat: (featId) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character || character.character.humanOriginFeat === featId) return;
    const charData = character.character;
    set({
      character: {
        ...character,
        character: reconcileBuildChoices(charData, {
          ...charData,
          humanOriginFeat: featId,
        }),
      },
    });
  },

  setGrantBundleChoice: (bundleKey, optionId) => {
    if (get().readonly) return;
    const { character } = get();
    if (!character) return;
    const charData = character.character;
    const sources = resolveAllGrantSources(charData, character.session.itemResources);
    // 1. Strip every variant spell this bundle could grant (any prior pick),
    //    keeping custom spells and any non-bundle / non-always-prepared refs.
    const bundleIds = allBundleSpellIds(sources, bundleKey);
    const kept = charData.spells.filter(
      (s) => "custom" in s || !(s.alwaysPrepared === true && bundleIds.has(s.srdId))
    );
    // A pick on a landed occurrence (an ally's Enlarge/Reduce) replaces the pick of
    // any earlier occurrence of the same option, so stale picks never pile up.
    const base = baseBundleKey(bundleKey);
    const keptChoices = Object.entries(character.session.grantBundleChoices ?? {}).filter(
      ([key]) => bundleKey === base || key === base || baseBundleKey(key) !== base
    );
    const choices = { ...Object.fromEntries(keptChoices), [bundleKey]: optionId };
    // 2. Inject the newly-selected option's spells (gated to the character's
    //    level). Other always-prepared spells already in `kept` are skipped by
    //    injectExpandedSpells' dedup.
    const addEntries = getAlwaysPreparedFromGrants(sources, {
      level: totalLevel(charData),
      maxSlotLevel: highestSpellSlotLevel(getClasses(charData)),
      bundleChoices: new Map(Object.entries(choices)),
    });
    const spells = injectExpandedSpells(kept, addEntries);
    set({
      character: {
        ...character,
        character: { ...charData, spells },
        session: { ...character.session, grantBundleChoices: choices },
      },
    });
  },

  assumePolymorphForm: (beastId, spellId = "polymorph", statBlock) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const active = currentForm(character.session);
    const reshift = active?.sourceId === spellId && selfFormRule(spellId).reshift;
    // Using a transforming feature again (Wild Shape) takes a new form in place.
    const again =
      active?.sourceId === spellId && formSourceKind(spellId) === "class-feature";
    if (active && !reshift && !again) return null; // already transformed
    const beast = statBlock?.id === beastId ? statBlock : getBeast(beastId);
    if (!beast) return null;

    // The WHOLE prior doc is the atomic undo target (nothing below mutates it).
    const before = character;

    // Engage concentration by spell id THROUGH the store seam (clears any prior
    // spell's while-active chips + fires the swap toast, exactly like any cast).
    // A reshift is still the same spell: its Concentration simply continues. A
    // spell without Concentration (Animal Shapes, 24 hours) leaves it untouched, and
    // so does a class feature (Wild Shape), which is no spell at all.
    const spell = getSpellById(spellId);
    if (!reshift && spell?.concentration) {
      get().setConcentration(concentrationValue(spellId));
    }

    const cur = get().character;
    if (!cur) return null;
    // Apply the Beast (AC/speeds/scores, Temp HP = the Beast's HP, max-wins, the
    // active form + snapshot); the whole-doc undo below restores the prior world
    // value by construction (the world rides the session).
    const assumed = assumeBeastForm(cur, beast, spellId);
    set({ character: assumed.doc });
    if (!assumed.reshift)
      get().logEvent({ kind: "temp-hp-gain", amount: assumed.tempHp });

    return () => set({ character: before });
  },

  dropPolymorphForm: () => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const form = currentForm(character.session);
    if (!form) return null;

    const before = character; // undo = re-assume the exact same form
    const pendingConcentrationSavesBefore = get().combatPendingConcentrationSaves;
    const legacyEffectsBefore = get().combatLegacyActiveEffects;
    // Restore the body, retract the Beast Temp HP, drop the form. The form's
    // concentration (only if it is still the form's spell — a prior swap would
    // already have retracted the form) then ends through the ONE concentration
    // teardown, so its held statuses, engine occurrence and log line end with it.
    const clearConc = character.session.concentration === form.sourceId;
    const dropped = dropBeastForm(character);
    if (!dropped) return null;
    set({ character: dropped });
    const concentrationLogIds = clearConc
      ? get().setConcentration("", { undoable: false })
      : [];

    return () => {
      concentrationLogIds.forEach((id) => get().removeLogEntry(id));
      set({
        character: before,
        combatPendingConcentrationSaves: pendingConcentrationSavesBefore,
        combatLegacyActiveEffects: legacyEffectsBefore,
        combatActiveEffects: effectiveCombatEffects(legacyEffectsBefore),
      });
      persistCombat(get);
    };
  },

  dispatch: (event) => {
    if (get().readonly) return null;
    const { character } = get();
    if (!character) return null;
    const next = applySheetEvent(character, event);
    if (!next) return null;
    set({ character: next });
    const shadowId = shadowRecord(character, event, next);
    return () => {
      // Through the log when it reproduces the live sheet (development, phase 3a
      // step 4): only this event goes and every later one stays. Otherwise today's
      // snapshot of the sheet before it.
      const viaLog = shadowUndoFrom(get().character, shadowId);
      set({ character: viaLog ?? character });
      if (!viaLog) shadowUndo(character, shadowId);
    };
  },

  setCompanionHp: (featureId, current) => {
    get().dispatch({ kind: "set-companion-hp", featureId, current });
  },

  setReadiedSpell: (readied) => {
    const prior = get().character?.session.readiedSpell;
    if (!get().dispatch({ kind: "set-readied-spell", readied })) return null;
    persistCombat(get);
    flushParentPersistence(get);
    return () => {
      if (!get().dispatch({ kind: "set-readied-spell", readied: prior })) return;
      persistCombat(get);
      flushParentPersistence(get);
    };
  },

  // Undo = restore the prior variant pick + HP pool.
  setCompanionVariant: (featureId, variantId) =>
    get().dispatch({ kind: "set-companion-variant", featureId, variantId }),

  // Undo = restore the exact prior familiar + HP entry.
  summonFamiliar: (monsterId, creatureType, maxHp) =>
    get().dispatch({ kind: "summon-familiar", monsterId, creatureType, maxHp }),

  setFamiliarDismissed: (dismissed) => {
    get().dispatch({ kind: "set-familiar-dismissed", dismissed });
  },

  // Undo = re-summon the exact prior familiar + HP.
  dismissFamiliar: () => get().dispatch({ kind: "dismiss-familiar" }),

  applyInitiativeTrackerTopUps: () => {
    const noop = { sourceIds: [], restore: () => {} };
    if (get().readonly) return noop;
    const character = get().character;
    if (!character) return noop;
    const topUps = getInitiativeTrackerTopUps(character);
    if (topUps.size === 0) return noop;
    // Snapshot the affected trackers' prior state for undo, then set each to its
    // new `used` count. The consumer already clamped to the resolved total + only
    // returned trackers that were genuinely below the floor.
    const prior = new Map<string, { used: number } | undefined>();
    const nextTrackers = { ...character.session.trackers };
    const sourceIds: string[] = [];
    for (const [trackerId, newUsed] of topUps) {
      prior.set(trackerId, character.session.trackers[trackerId]);
      nextTrackers[trackerId] = { used: newUsed };
    }
    // A limited trigger (Persistent Rage, once per Long Rest) spends its counter.
    const { limited } = firedTriggerRestores(character, "initiative");
    for (const source of limited) {
      prior.set(source, character.session.trackers[source]);
      nextTrackers[source] = {
        used: (character.session.trackers[source]?.used ?? 0) + 1,
      };
      if (!sourceIds.includes(source)) sourceIds.push(source);
    }
    // Provenance for the toast: the source feature(s) granting the top-up.
    for (const c of evaluateGrants(
      resolveAllGrantSources(character.character, character.session.itemResources),
      new Set(character.session.activeFeatures ?? []),
      new Map(Object.entries(character.session.grantBundleChoices ?? {}))
    ).initiativeTrackerTopUps) {
      if (topUps.has(c.trackerId) && !sourceIds.includes(c.sourceId)) {
        sourceIds.push(c.sourceId);
      }
    }
    set({
      character: {
        ...character,
        session: { ...character.session, trackers: nextTrackers },
      },
    });
    const restore = () => {
      const cur = get().character;
      if (!cur) return;
      let reverted = cur.session.trackers;
      for (const [trackerId, prev] of prior) {
        reverted = restoreTrackerEntry(reverted, trackerId, prev);
      }
      set({
        character: { ...cur, session: { ...cur.session, trackers: reverted } },
      });
    };
    return { sourceIds, restore };
  },

  recoverTrackerFromSpellSlot: (trackerId) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const commit = recoverFromSpellSlot(character, trackerId);
    return commit ? applyPlayCommit(get, character, commit) : null;
  },

  recoverTrackerByAltCost: (trackerId, fromTracker, amount) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const commit = recoverByAltCost(character, trackerId, fromTracker, amount);
    return commit ? applyPlayCommit(get, character, commit) : null;
  },

  recoverTrackerByMinSlot: (trackerId, minLevel) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const commit = recoverByMinSlot(character, trackerId, minLevel);
    return commit ? applyPlayCommit(get, character, commit) : null;
  },

  applyZeroHpSaver: (sourceId, result) => {
    if (get().readonly) return null;
    const character = get().character;
    if (!character) return null;
    const use = spendZeroHpSaver(character, sourceId, result);
    if (!use) return null;
    const seal = beginCausalUndo();
    const { trackerId } = use.saver;
    // WORLD-FIRST: the HP it leaves, the cleared zero-HP track and the spent use move
    // in ONE journal action (a pool the world cannot debit fails the whole engine leg
    // closed to the legacy write).
    const engine =
      use.hitPoints !== null || trackerId !== undefined
        ? commitWorldVitals(character, "zero-hp-interrupt", (state) => {
            if (trackerId !== undefined) {
              const cell = state.resources.pools[trackerId];
              if (cell?.kind !== "count" || cell.current < 1) return null;
              state.resources.pools[trackerId] = cellWith(cell, cell.current - 1);
            }
            if (use.hitPoints !== null) {
              state.vitals = {
                hitPoints: {
                  current: use.hitPoints,
                  temporary: state.vitals.hitPoints.temporary,
                },
                zeroHitPoints: null,
              };
            }
            return state;
          })
        : null;
    const next = use.session;
    set({
      character: {
        ...character,
        session: {
          ...(engine ? engine.session : next),
          hp: next.hp,
          deathSucc: next.deathSucc,
          deathFail: next.deathFail,
          conditions: next.conditions,
          zeroHpSaverUses: next.zeroHpSaverUses,
          zeroHpDrop: next.zeroHpDrop,
        },
      },
    });
    // A pending zero-HP consequence settles with the saver: cancelled when it kept the
    // character up, applied when it failed and none is left (Disintegrate's dust).
    const settled = get().character;
    if (settled) set({ character: withEventConsequences(character, settled) });
    // The saver worked "instead": the character never stayed down, so what the fall
    // ended comes back (Rage).
    for (const key of use.restoredStates) get().setActiveFeature(key, true);
    persistCombat(get);
    return seal?.() ?? null;
  },

  applyArcaneRecovery: (slotLevels, trackerId) => {
    if (get().readonly) return () => {};
    const character = get().character;
    if (!character) return () => {};
    const priorSlots = character.session.spellSlots;
    const priorTracker = character.session.trackers[trackerId];
    // WORLD-FIRST: every chosen slot restore and the 1/LR feature debit
    // commit as ONE journal action; the undo is the exact journal reverse.
    const engine = commitWorldVitals(character, "arcane-recovery", (state) => {
      const pool = state.resources.pools[trackerId];
      if (pool?.kind !== "count" || pool.current < 1) return null;
      state.resources.pools[trackerId] = cellWith(pool, pool.current - 1);
      for (const lv of slotLevels) {
        const cell = state.resources.standardSpellSlots[String(lv)];
        const total = character.character.spellSlots.find(
          (slot) => slot.level === lv && !slot.pactMagic
        )?.total;
        if (!cell || total === undefined) return null;
        state.resources.standardSpellSlots[String(lv)] = cellWith(
          cell,
          Math.min(total, cell.current + 1)
        );
      }
      return state;
    });
    if (engine) {
      set({ character: { ...character, session: engine.session } });
      return () => undoWorldAction(get, engine.actionId);
    }
    // Restore one expended slot per chosen level (never below 0 used). Arcane
    // Recovery only ever restores NORMAL (non-pact) slots — the picker offers
    // `!pactMagic` levels — so each key is the normal-pool key.
    const nextSlots = { ...priorSlots };
    for (const lv of slotLevels) {
      const key = slotUsageKey({ level: lv });
      const used = nextSlots[key]?.used ?? 0;
      nextSlots[key] = { used: Math.max(0, used - 1) };
    }
    set({
      character: {
        ...character,
        session: {
          ...character.session,
          spellSlots: nextSlots,
          trackers: {
            ...character.session.trackers,
            [trackerId]: { used: (priorTracker?.used ?? 0) + 1 },
          },
        },
      },
    });
    return () => {
      const cur = get().character;
      if (!cur) return;
      const reverted = restoreTrackerEntry(cur.session.trackers, trackerId, priorTracker);
      set({
        character: {
          ...cur,
          session: { ...cur.session, spellSlots: priorSlots, trackers: reverted },
        },
      });
    };
  },

  logEvent: (event) => {
    // The log records play history even from a read-only sheet's own mutations —
    // but every mutator above short-circuits under readonly, so nothing CALLS
    // logEvent there. Guard anyway: no character ⇒ nothing to append.
    const { character } = get();
    if (!character) return null;
    const id = crypto.randomUUID();
    const entry: LogEntry = { event, ts: Date.now(), id };
    // Cap at write time so the stored/synced array stays bounded (see MAX_LOG).
    const next = appendLogEntry(character.session.logEntries, entry);
    set({
      character: { ...character, session: { ...character.session, logEntries: next } },
    });
    void saveLogToIDB(character.id, next);
    if (!get().readonly) notifyPlayLog((sink) => sink.added(character.id, entry));
    return id;
  },

  removeLogEntry: (id) => {
    if (!id) return;
    const { character } = get();
    if (!character) return;
    const next = removeLogEntryById(character.session.logEntries, id);
    if (!next) return;
    set({
      character: { ...character, session: { ...character.session, logEntries: next } },
    });
    void saveLogToIDB(character.id, next);
    if (!get().readonly) notifyPlayLog((sink) => sink.removed(character.id, id));
  },

  amendLogEntry: (id, event) => {
    const { character, readonly } = get();
    if (!character || readonly) return null;
    const previous = character.session.logEntries.find((e) => e.id === id);
    if (!previous) return null;
    const write = (next: CombatEvent): void => {
      const cur = get().character;
      if (!cur) return;
      const entries = amendLogEntryEvent(cur.session.logEntries, id, next);
      set({ character: { ...cur, session: { ...cur.session, logEntries: entries } } });
      void saveLogToIDB(cur.id, entries);
      const entry = entries.find((e) => e.id === id);
      if (entry) notifyPlayLog((sink) => sink.corrected(cur.id, entry));
    };
    write(event);
    return () => write(previous.event);
  },

  clearLog: () => {
    const { character } = get();
    if (!character) return null;
    const { id, session } = character;
    const cleared = session.logEntries;
    set({
      character: { ...character, session: { ...session, logEntries: [] } },
    });
    void clearLogFromIDB(id);
    return () => {
      // Only the same character gets its lines back: after a switch the inverse is stale.
      const cur = get().character;
      if (!cur || cur.id !== id) return;
      // The entry outlives its toast (⌘Z later): keep any line logged since the
      // clear, after the restored ones, under the usual cap.
      const restored = [...cleared, ...cur.session.logEntries].slice(-MAX_LOG);
      set({ character: { ...cur, session: { ...cur.session, logEntries: restored } } });
      // IndexedDB serialises readwrite transactions on one store in the order they
      // were opened, so this put lands after the clear's delete.
      void saveLogToIDB(id, restored);
    };
  },
});
export const useCharacterStore = create<CharacterState>()(
  withHpClamp(createCharacterState)
);

// Registered before UI/auto-save subscribers: every immutable session replacement is
// decorated for render without becoming enumerable/persistable. This also reattaches a
// projection after a same-character Firestore hydration.
useCharacterStore.subscribe((state, previous) => {
  if (
    state.character &&
    (state.character !== previous.character ||
      state.encounterEffectProjection !== previous.encounterEffectProjection)
  ) {
    attachEncounterEffects(
      state.character,
      state.encounterEffectProjection,
      state.combatActiveEffects
    );
  }
});
