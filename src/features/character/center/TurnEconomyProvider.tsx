/**
 * TurnEconomyProvider — the SINGLE owner of the cockpit's action-economy commit
 * loop.
 *
 * The action economy is shipped engine behaviour (immediate-commit-per-action
 * with 5s undo; `combatStore` + `characterStore` own every rule). Phase 4 only
 * PROMOTES the turn meter out of the Play tab into the persistent center
 * `ThisTurnTracker`, so the meter (End Turn) and the Play-tab action cards
 * (commit) now live in two different components. To keep ONE source of the
 * per-slot undo refs + ONE End-Turn that finalizes them (no split-brain undo),
 * the commit/undo/End-Turn orchestration is lifted — verbatim — out of `PlayTab`
 * into this provider, which both surfaces consume via `useTurnEconomy()`.
 *
 * It is presentation orchestration only: it READS resolved actions/trackers/
 * conditions from the engine and DISPATCHES the existing store actions
 * (`selectAction` / `useSpellSlot` / `useTracker` / `setConcentration` / …). It
 * never re-derives a D&D rule the engine already computes. The cast-level /
 * variable-spend modals render here once (shared), not per consumer.
 *
 * Render isolation (§7.2): the cockpit mounts this provider as a STABLE memoized
 * region element, so a tab switch never re-renders it; it subscribes only to the
 * character + locale (the values its handlers close over), never to the reactive
 * combat slices — those are read with `getState()` at click time and subscribed
 * by the leaf surfaces (`ThisTurnTracker`, the Play-tab cards).
 */

import { unreadNotice } from "@/features/campaigns/campaigns-read";
import { castTriggerFacts, firedCastTriggers } from "@/lib/smart-tracker";
import { localizeText } from "@/lib/views/srd-i18n";
import { featureNameLoc } from "@/lib/srd-feature-lookup";
import {
  hitDiceLabel,
  hitDiceLeft,
  hitDicePool,
  hitDiceTotalRange,
} from "@/lib/play/hit-dice";
import { slotRecoveryRuleForCast, type SlotRecoveryRule } from "@/lib/play/slot-recovery";
import { standingAtCommit, standingEffectsForTargets } from "@/lib/play/standing-effects";
import { standingOnClock } from "@/lib/play/campaign-effects";
import { concentrationBudgetRounds } from "@/lib/spell-duration";
import { END_TURN_WAITING, usePartyRosterStore } from "@/features/campaigns/party-roster";
import { recoverSlots } from "@/features/character/center/slot-recovery-commit";
import { dispelSpell } from "@/features/character/center/dispel-commit";
import { dispelOptions, type DispelOption } from "@/lib/play/dispel";
import {
  hitPointDiceGain,
  hitPointDiceContext,
  hitPointDiceSpend,
  type HitPointDiceOffer,
} from "@/lib/play/hit-point-dice";
import { speechBlocksCast } from "@/lib/play/speech";
import { selfMoveFeet } from "@/lib/play/self-move";
import { localeDistance } from "@/lib/utils";
import { sheetNumbers } from "@/lib/views/sheet-numbers";
import { RAW_TABLE_RULES } from "@/lib/table-rules";
import {
  combineWriters,
  hitStateWriter,
  saveFailedWriter,
  saveSuccessWriter,
  standingOutcomeWriter,
  targetRef,
  vexWriter,
} from "./outcome-offer";
import { sheetConditionEffects } from "@/lib/condition-sources";
import { liveConditionEncounter } from "@/features/character/condition-encounter";
import { mixingOutcome, potionMixingOffer } from "@/lib/play/potion-mixing";
import { customText, srdText, type LocText } from "@/lib/loc-text";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import {
  endMaintainedState,
  endTurnWithStores,
  expireReadiedHold,
} from "./end-turn-wiring";
import { effectiveSessionConditions } from "@/lib/effective-conditions";
import { actsOfUse } from "@/lib/play/states";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { validateArcaneRecoveryPlan } from "@/lib/arcane-recovery";
import { beginCausalUndo, useCharacterStore } from "@/stores/characterStore";
import { halvedHit } from "@/lib/play/hit-reaction-offer";
import {
  closeHitReactionOffer,
  setHitReactionOffer,
  useHitReactionOfferStore,
  type HitReactionSettle,
} from "@/features/character/hit-reaction-offer-store";
import { useCombatStore } from "@/stores/combatStore";
import type { EconomySlot, SelectedAction } from "@/types/selected-action";
import {
  restoreCurrentTurn,
  snapshotTurnEconomy,
  syncCombatFromSession,
  syncCombatTurnContext,
  turnEconomyKey,
  turnIsBaseline,
} from "@/features/character/center/combat-hydration";
import {
  carrySoloRoll,
  soloRollToCarry,
} from "@/features/character/center/solo-roll-carry";
import { useToastStore } from "@/stores/toastStore";
import {
  useUndoStore,
  registerUndoableToast,
  registerUndoableResult,
  type UndoApplier,
} from "@/stores/undoStore";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import { fightContext, fightSettledSoon } from "@/features/campaigns/context-settled";
import { defaultSpared, zoneEffectForCast } from "@/lib/zones";
import { useAuthStore } from "@/stores/authStore";
import { TargetPickerModal } from "@/components/sheet/TargetPickerModal";
import {
  noLegalTargetTypes,
  targetStepFor,
  type TargetRoster,
  withSelfRecipient,
  type TargetStep,
} from "@/features/character/center/target-step";
import { HELP_ACTION_ID, helpBenefit } from "@/lib/play/help";
import { giveInspiration } from "./give-inspiration";
import {
  featureUsedThisTurn,
  oncePerTurnEntry,
  riderClaimedTurnFor,
  riderFeatureKey,
} from "@/lib/play/once-per-turn";
import { rollPlanCopy, type RollReactionPlan } from "@/lib/play/roll-reactions";
import { checkSucceeded, type CheckResult } from "@/lib/play/checks";
import { sheetEncounter } from "@/features/character/center/turn-state";
import { useDamageTrayStore } from "@/features/character/center/damage-tray-store";
import { offerMaterialCost } from "@/features/character/center/material-cost-offer";
import { DamageTray } from "@/features/character/center/DamageTray";
import {
  damageTrayPlan,
  rollsToHit,
  saveAloneOnTheLine,
  savesOnTheLine,
} from "@/lib/play/damage-tray";
import { useAttackOutcomeStore } from "./attack-outcome-store";
import { useSaveOutcomeStore } from "./save-outcome-store";
import { useLocale } from "@/hooks/useLocale";
import {
  resolveTrackers,
  getActionCostOptions,
  extraActionsThisTurn,
  extraActionRulesThisTurn,
  isTurnEconomyBlocked,
  attacksPerActionForCharacter,
  resolveReplaceAttackWithCast,
  resolveFreeCastFromList,
  castSourceActiveKey,
  isSpellcastingBlocked,
  resolveItemResourceAvailability,
  resolveActiveStateBlocker,
  type ResolvedAction,
  type ActiveMaintainedEffect,
  type ActionCostOption,
  type FreeCastFromListPool,
} from "@/lib/smart-tracker";
import {
  canAssignActionClaims,
  economyActionCategory,
  economyClaimsForTurn,
} from "@/lib/combat-economy";
import type { CombatOutcomeReceipt } from "@/types/combat-outcome";
import type { RiderVM } from "@/lib/views/rider-view";
import type { CunningStrikeVM } from "@/lib/views/cunning-strike-view";
import { grantSourceLabel } from "@/lib/views/tracker-view";
import { concentrationLabel } from "@/lib/views/concentration-label";
import { confirmConcentrationSwap } from "@/features/character/confirm-concentration";
import { isCharacterAlive } from "@/lib/character-status";
import { observedOwnerBoundary } from "./turn-state";
import {
  localizeActions,
  logTypeForAction,
  maxReplaceAttackSpellLevel,
  isPipAttackAction,
} from "@/lib/views/combat-action-view";
import { remainingSorceryPoints } from "@/lib/views/spell-cast-sources";
import { PoolSpendModal, type PoolSpendRequest } from "@/components/sheet/PoolSpendModal";
import {
  CastLevelModal,
  type CastLevelOption,
  type MetamagicCastRow,
} from "@/components/sheet/CastLevelModal";
import { castEconomySlot, withMetamagicDuration } from "@/lib/play/metamagic";
import { activateActionState, applyActionConcentration } from "./action-state-commit";
import { sheetInEncounter } from "./sheet-in-encounter";
import {
  asRitualAction,
  executionFor,
  spendsOncePerTurnUse,
  TURN_EXECUTION,
  type ActionExecution,
} from "@/lib/play/cast-execution";
import {
  actionPaymentAffordable as actionPaymentAffordableFor,
  actionWithCost,
  bareActionSpend,
  castItemPayment,
  castOptionAffordable as castOptionAffordableFor,
  paymentShortfall,
  castOptionSpends,
  castOptionExpendsSpellSlot,
  metamagicAffordable as metamagicAffordableFor,
  paymentAffordable as paymentAffordableFor,
  trackerAffordable,
  type CastCommitOption,
  type CastSpend,
} from "@/lib/play/cast-payment";
import { expendedSlotLevel, onCastRegains } from "@/lib/play/on-cast";
import {
  castReadiesSpell,
  READIED_SPELL_REACTION_ID,
  readiedHold,
  readiedTargets,
  releaseKeepsConcentration,
} from "@/lib/play/ready";
import { getSpellById } from "@/data/spells";
import { slotUsageKey } from "@/lib/cast-options";
import { castPlan } from "@/lib/views/cast-plan";
import { spellDataOf } from "@/lib/play/spell-identity";
import { itemResourceSpend } from "@/lib/item-resource-commands";
import { actionAtCastLevel } from "@/lib/cast-resolution";
import { applyCastSourceOverridesToAction } from "@/lib/cast-source-profile";
import { PaymentPickerModal } from "@/components/sheet/PaymentPickerModal";
import { weaponPickStep, type WeaponPick } from "@/domains/play/weapon-pick-view";
import {
  ArcaneRecoveryModal,
  type ArcaneRecoveryRequest,
} from "@/components/sheet/ArcaneRecoveryModal";
import { DivineInterventionModal } from "@/components/sheet/DivineInterventionModal";
import {
  usePublishPlayPrompt,
  type PlayPrompts,
} from "@/features/character/center/playPromptStore";
import { localizeSrd } from "@/i18n/resolver";
import { classEntryLevel } from "@/lib/classes";
import {
  TurnEconomyContext,
  getEconomySlot,
  type TurnEconomyApi,
  type PreparedCommit,
  type ExecuteActionIntent,
} from "./useTurnEconomy";
import {
  createItemResourcePaymentCycle,
  useOptionalItemResourceCommands,
} from "./useItemResourceCommands";
import { isCustomSpell, type SrdSpellRef } from "@/types/character";
import { WISH_ID, wishDuplicatePool, wishStressDice } from "@/lib/play/wish";
import { isWishStressed } from "@/lib/wish-state";
import { opensSelfFormPicker } from "@/lib/polymorph";
import { useActionRequestStore } from "./action-request-store";

/** The Wizard Arcane Recovery feature's stable srdId (its tracker id too). */
const ARCANE_RECOVERY_FEATURE_ID = "wizard-arcane-recovery";

/** Turn facts whose mutation must survive a route change. Derived budgets/initiative are
 * intentionally excluded. Reference equality is sufficient because every store mutation
 * replaces the touched array. */
function durableTurnChanged(
  state: ReturnType<typeof useCombatStore.getState>,
  prev: ReturnType<typeof useCombatStore.getState>
): boolean {
  return (
    state.selected !== prev.selected ||
    state.attacksUsed !== prev.attacksUsed ||
    state.attackSwings !== prev.attackSwings ||
    state.outcomeReceipts !== prev.outcomeReceipts ||
    state.outcomeOrdinal !== prev.outcomeOrdinal ||
    state.reactionUsed !== prev.reactionUsed ||
    state.reactionUsedId !== prev.reactionUsedId ||
    state.reactionOutcomeOccurrenceId !== prev.reactionOutcomeOccurrenceId ||
    state.movementUsedFt !== prev.movementUsedFt ||
    state.dashesThisTurn !== prev.dashesThisTurn ||
    state.extraMovementFt !== prev.extraMovementFt ||
    state.spellSlotCastsThisTurn !== prev.spellSlotCastsThisTurn ||
    state.spellSlotCastTurnKey !== prev.spellSlotCastTurnKey ||
    state.damageTakenThisRound !== prev.damageTakenThisRound ||
    state.nextAttackAdvantage !== prev.nextAttackAdvantage ||
    state.movementLocked !== prev.movementLocked
  );
}

/** The Rogue Sneak Attack feature's stable srdId — its once-per-turn use tracker
 *  is the resource a Cunning Strike option debits (golden rule 7 — a stable id). */
const SNEAK_ATTACK_TRACKER_ID = "rogue-sneak-attack";

// The self-transformation form picker a Polymorph-family cast opens; a lazy leaf,
// so the cockpit pays for it only when such a spell is cast.
const TransformFormPicker = lazy(() =>
  import("./tabs/spells/TransformFormPicker").then((m) => ({
    default: m.TransformFormPicker,
  }))
);

export function TurnEconomyProvider({
  children,
  renderPrompts = true,
}: {
  children: ReactNode;
  /** Draw the old sheet's dialogs; false when the screen draws its own (playPromptStore). */
  renderPrompts?: boolean;
}) {
  const { t } = useTranslation();
  const { language: locale } = useLocale();
  const itemResourceCommands = useOptionalItemResourceCommands();
  const character = useCharacterStore((s) => s.character);
  const appendSelectedAction = useCombatStore((s) => s.selectAction);
  const setBudget = useCombatStore((s) => s.setBudget);
  const setAttackBudget = useCombatStore((s) => s.setAttackBudget);
  const markReactionUsed = useCombatStore((s) => s.useReaction);
  const resetReaction = useCombatStore((s) => s.resetReaction);
  const showToast = useToastStore((s) => s.showToast);

  /** A delayed picker/target review is only a proposal. Re-read the canonical
   * lifecycle immediately before every mutation so dying between review and
   * Apply cannot spend resources or claim economy. */
  function lifeStateBlockMessage(): string | null {
    const live = useCharacterStore.getState().character;
    return live && !isCharacterAlive(live.status, live.session)
      ? t("combat.blockedReasonDead")
      : null;
  }

  function guardLifeState(): boolean {
    const message = lifeStateBlockMessage();
    if (!message) return true;
    showToast({ message, duration: 2500 });
    return false;
  }

  /** Shared live-state gate for deterministic action restrictions. Cards render
   * the same reason, while every commit entry point repeats the guard so stale
   * UI and prepared target flows cannot bypass it. */
  function actionStateBlockMessage(action: ResolvedAction): string | null {
    const lifecycleBlock = lifeStateBlockMessage();
    if (lifecycleBlock) return lifecycleBlock;
    const committed = Object.values(useCombatStore.getState().selected).flat();
    if (
      action.requiresActionThisTurn &&
      !committed.some((entry) => entry.id === action.requiresActionThisTurn)
    ) {
      return t("combat.blockedReasonPrerequisiteAction");
    }
    if (
      action.requiresActionCategoryThisTurn &&
      !committed.some(
        (entry) => entry.economyCategory === action.requiresActionCategoryThisTurn
      )
    ) {
      return t("combat.blockedReasonPrerequisiteCategory");
    }
    if (
      action.maxUsesPerTurn !== undefined &&
      committed.filter((entry) => entry.id === action.id).length >= action.maxUsesPerTurn
    ) {
      return t("combat.blockedReasonPerTurnLimit");
    }
    const live = useCharacterStore.getState().character;
    if (!live) return null;
    const slot = getEconomySlot(action);
    if (
      slot !== "free" &&
      sheetConditionEffects(live, liveConditionEncounter(live.id)).blockedSlots.has(slot)
    ) {
      return t("combat.slotBlockedByCondition");
    }
    if (action.locksMovement && useCombatStore.getState().movementUsedFt > 0) {
      return t("combat.blockedReasonAlreadyMoved");
    }
    if (action.source === "spell" && isSpellcastingBlocked(live, action.spellId)) {
      return t("combat.blockedReasonSpellcasting");
    }
    switch (resolveActiveStateBlocker(live, action)) {
      case "heavy-armor":
        return t("combat.blockedReasonHeavyArmor");
      case "incapacitated":
        return t("combat.blockedReasonIncapacitated");
      default:
        return null;
    }
  }

  function canUseCharacter(characterId: string | undefined): boolean {
    const live = useCharacterStore.getState();
    return live.character !== null && live.character.id === characterId && !live.readonly;
  }

  function guardActionState(action: ResolvedAction): boolean {
    if (!canUseCharacter(character?.id)) return false;
    if (action.source === "spell" || action.castPoolSourceId)
      return useCharacterStore.getState().character !== null;
    const message = actionStateBlockMessage(action);
    if (!message) return true;
    showToast({ message, duration: 2500 });
    return false;
  }

  function currentTurnKey(): string | null {
    const doc = useCharacterStore.getState().character;
    if (!doc) return null;
    const combat = useCombatStore.getState();
    return turnEconomyKey(useCombatStatusStore.getState().status, doc.id, combat.round);
  }

  function spellSlotExpenditureCount(): number {
    const key = currentTurnKey();
    if (!key) return 0;
    const combat = useCombatStore.getState();
    return combat.spellSlotCastTurnKey === key ? combat.spellSlotCastsThisTurn : 0;
  }

  /** Whether a fight is on for the open sheet; outside one the economy only logs. */
  const inEncounter = sheetInEncounter;

  /** The recovery cadence of a live tracker (`"per-turn"` for Sneak Attack). */
  function trackerRecovery(trackerId: string): string | undefined {
    const live = useCharacterStore.getState().character;
    return live
      ? resolveTrackers(live).find((entry) => entry.id === trackerId)?.recovery
      : undefined;
  }

  function spellSlotExpenditureAvailable(): boolean {
    return !inEncounter() || spellSlotExpenditureCount() < 1;
  }

  function commitSpellSlotExpenditure(): (() => boolean) | null {
    // Outside a fight there is no turn to hold the one-slot-per-turn count.
    if (!inEncounter()) return () => true;
    const key = currentTurnKey();
    return key ? useCombatStore.getState().commitSpellSlotCast(key) : null;
  }

  function showSpellSlotExpenditureLimit(): void {
    showToast({
      message: t("combat.limiterSpellSlotLimit", {
        n: spellSlotExpenditureCount(),
      }),
      duration: 2500,
    });
  }

  // Pool-spend prompt state. Ordinary variable-cost actions commit after the
  // amount; dice-healing pools configure their concrete roll first, then rejoin
  // the shared target resolver before any resource is spent.
  const [poolSpendRequest, setPoolSpendRequest] = useState<PoolSpendRequest | null>(null);
  const [pendingPoolSpend, setPendingPoolSpend] = useState<
    | {
        kind: "commit";
        characterId: string | undefined;
        action: ResolvedAction;
        slot: EconomySlot;
        execution: ActionExecution;
      }
    | {
        kind: "prepare";
        characterId: string | undefined;
        action: ResolvedAction;
        onPrepared: (action: ResolvedAction, commit: PreparedCommit) => void;
      }
    | null
  >(null);
  // Per-COMMIT reverse-appliers live on the session UNDO STACK (`undoStore`) —
  // one entry per act (a slot commit, an attack swing, a reaction), each
  // individually undoable via the toast / the topbar control / ⌘Z. An entry
  // survives its 5s toast (the stack is its durable home) and is fenced on End
  // Turn / turn-start / character switch (§1.4). ONE reverse-applier per act,
  // referenced by every surface — no private ref map (golden rule 6).
  // Rich in-combat casting: a spell with >1 cast option (upcast / free-cast)
  // opens this picker (the same CastLevelModal the Spells page uses), then
  // commits the chosen option immediately.
  const [targetRequest, setTargetRequest] = useState<{
    characterId: string | undefined;
    action: ResolvedAction;
    step: TargetStep;
    commit: PreparedCommit;
  } | null>(null);
  const [castRequest, setCastRequest] = useState<{
    characterId: string;
    action: ResolvedAction;
    slot: EconomySlot;
    baseLevel: number;
    options: CastLevelOption[];
    metamagic?: MetamagicCastRow[];
    sorceryRemaining?: number;
    /** Metamagic options this spell may carry (Sorcery Incarnate: 2). */
    metamagicPerSpell?: number;
    execution: ActionExecution;
    // ATTACK-PIPS — this cast REPLACES one attack of the in-progress Attack action
    // (War Magic): the confirmed option consumes an attack pip instead of a fresh
    // Action slot. The picker itself is the SAME modal (rule 6 — Metamagic/upcast
    // choices surface on a pip swing exactly as on any other cast).
    ridesPip?: boolean;
    // S12c — the spell's structured damage facts so each slot row previews the
    // dice it deals at that level (Fireball L5 → "10d6").
    upcast?: {
      level: number;
      damageDice?: string;
      damageDicePerUpcast?: string;
      healDice?: string;
      healDicePerUpcast?: string;
      instances?: number;
      instancesPerUpcast?: number;
      secondaryDamage?: {
        dice: string;
        damageType: string;
        dicePerUpcast?: string;
        resolution?: "attack" | "save" | "automatic";
        area?: boolean;
        damageOnSave?: "half";
        damageOnMiss?: "half";
      };
    };
    /** Target resolution requested this configuration first. When present, choosing
     * a row prepares the final action instead of spending it immediately. */
    onConfigured?: (
      action: ResolvedAction,
      option: CastCommitOption,
      metamagicIds: ReadonlyArray<string>
    ) => void;
  } | null>(null);

  // S4 — Arcane Recovery: tapping the 1/LR action opens a guided cap-enforcing
  // picker (instead of committing a bare tracker spend), then restores the chosen
  // slots + debits the use in one undoable flow.
  const [arcaneRecoveryRequest, setArcaneRecoveryRequest] = useState<
    (ArcaneRecoveryRequest & { characterId: string }) | null
  >(null);

  // S6 — alternate-payment: an action with MORE THAN ONE legal way to pay (a
  // declared `alternateCost`) opens this picker (the same `.cl-opts` recipe), then
  // commits the chosen payment immediately with undo. The engine
  // (`getActionCostOptions`) enumerates every payment; the player picks.
  // «Su quale arma?» on the classic sheet: an action that binds one weapon (Basic
  // Poison's coat, Brew Poison, Magic Weapon, Shillelagh) with two or more eligible
  // weapons asks first; cancelling spends nothing.
  const [weaponPickRequest, setWeaponPickRequest] = useState<{
    action: ResolvedAction;
    intent: ExecuteActionIntent | undefined;
    picks: WeaponPick[];
  } | null>(null);
  const [paymentRequest, setPaymentRequest] = useState<{
    characterId: string | undefined;
    execution: ActionExecution;
    action: ResolvedAction;
    slot: EconomySlot;
    options: ActionCostOption[];
  } | null>(null);

  // D4 — Cleric Divine Intervention: tapping the 1/LR action opens a guided picker
  // over the Cleric spell list ≤ 5th (the engine-resolved pool); choosing a spell
  // casts it without a slot and debits the 1/LR tracker (immediate-commit-with-undo).
  // A cast of Polymorph, True Polymorph, Shapechange or Animal Shapes opens its form
  // picker (the one the Spells tab's Transform opens). Skippable; spends nothing.
  const [formPickerSpellId, setFormPickerSpellId] = useState<string | null>(null);
  // Mixing potions (M18): the potions a drink mixes, while the d100 is offered.
  const [mixing, setMixing] = useState<LocText[] | null>(null);
  // Dispel Magic cast on a creature in the fight (M17): its spells, asked after.
  const [dispel, setDispel] = useState<{
    campaignId: string;
    source: LocText;
    targetName: string;
    options: DispelOption[];
  } | null>(null);
  // Expended slots a cast lets the player recover (M12), asked after the cast.
  const [slotRecovery, setSlotRecovery] = useState<{
    source: LocText;
    rule: SlotRecoveryRule;
  } | null>(null);
  // Hit Point Dice a cast lets the player spend (Necromancy Adept), asked in turn.
  const [hitDiceOffers, setHitDiceOffers] = useState<
    Array<{ source: LocText; offer: HitPointDiceOffer; limitedBy?: string }>
  >([]);

  const [freeCastFromListRequest, setFreeCastFromListRequest] = useState<{
    characterId: string;
    pool: FreeCastFromListPool;
    opener: ResolvedAction;
    onPrepared: (action: ResolvedAction, commit: PreparedCommit) => void;
  } | null>(null);

  // USE-APPLIES (Task 2) — active `maintained` states (Rage) flagged at End Turn
  // because their maintenance condition wasn't met this round. Rendered as a
  // keep/end banner on the turn meter; default is to STAY active (override-first).
  const [maintenancePrompts, setMaintenancePrompts] = useState<ActiveMaintainedEffect[]>(
    []
  );

  // COMBAT-DUP — the turn meter (`ThisTurnTracker`) now lives INSIDE the Play
  // tab, which unmounts on a tab switch, so the combat bookkeeping it used to own
  // is lifted HERE, to the PERSISTENT economy provider that wraps the whole tabs
  // region and never unmounts mid-session. That move is what lets the in-progress
  // turn survive leaving and returning to Play: the hydrate-once guard lives on a
  // component that doesn't remount, so coming back to Play re-reads the still-
  // intact combatStore instead of re-hydrating (and resetting) it. The character
  // binding itself lives in combatStore, so the same guarantee also survives leaving
  // the cockpit route for the campaign hub and returning before End Turn.
  //
  // Sync combatStore from the persisted session on every snapshot (the payload
  // arrives async from Firestore, so this keys on the character — not the mount).
  // A FRESH character resets + seeds round/initiative hydrate-once; a LATER snapshot
  // of the SAME character reconciles the cross-client INITIATIVE (issue #41 — a
  // remotely-edited roll must re-sync onto the open sheet, never stay stale until
  // reload) while the solo round bookkeeping stays put. Both cases route through the
  // one shared policy (`syncCombatFromSession`); no extra listener (golden rule 24).
  // The target resolver can finish before an upcast/payment picker. Hold its reviewed
  // consequences until the action truly commits; cancelling a later picker therefore
  // spends and applies nothing. Only one modal flow can be active at a time.
  type ResolutionUndo = () => void;
  type ResolutionApply = () => ResolutionUndo | undefined;
  type PendingResolution = {
    actionId: string;
    apply: ResolutionApply;
    occurrenceId?: string;
    outcomes: ReadonlyArray<CombatOutcomeReceipt>;
    targets?: ReadonlyArray<string>;
  };
  const pendingResolutionRef = useRef<PendingResolution | null>(null);
  // An action asked for by an offer outside the sheet (Uncanny Metabolism at the first
  // initiative roll) runs as a tap on its row would.
  const handleSelectRef = useRef<(action: ResolvedAction) => void>(() => undefined);
  useEffect(() => {
    handleSelectRef.current = (action) => handleSelect(action);
  });
  useEffect(
    () =>
      useActionRequestStore.subscribe((state, prev) => {
        if (!state.request || state.request === prev.request) return;
        const doc = useCharacterStore.getState().character;
        const action = doc
          ? localizeActions(doc, locale).find((a) => a.id === state.request?.actionId)
          : undefined;
        if (action) handleSelectRef.current(action);
      }),
    [locale]
  );

  // The offer after a hit (#1330) is settled here, through the one reaction path; the
  // banner that draws it lives outside this provider, so it reaches it via its store.
  const hitSettleRef = useRef<HitReactionSettle | null>(null);
  useEffect(() => {
    hitSettleRef.current = { react: reactToHit, attackMisses };
  });
  useEffect(() => {
    useHitReactionOfferStore.setState({
      settle: {
        react: (actionId) => hitSettleRef.current?.react(actionId),
        attackMisses: () => hitSettleRef.current?.attackMisses(),
      },
    });
    return () => useHitReactionOfferStore.setState({ settle: null });
  }, []);

  const pendingResolutionFor = (action: ResolvedAction): PendingResolution | null => {
    const pending = pendingResolutionRef.current;
    return pending?.actionId === action.id ? pending : null;
  };
  const clearPendingResolution = (action: ResolvedAction): void => {
    const pending = pendingResolutionRef.current;
    if (!pending || pending.actionId !== action.id) return;
    pendingResolutionRef.current = null;
  };
  const withResolutionUndo = (
    undoAction: () => void,
    pendingResolution: PendingResolution | null,
    beforeUndo?: () => boolean
  ): (() => boolean) => {
    const undoResolution = pendingResolution?.apply();
    return () => {
      if (beforeUndo && !beforeUndo()) return false;
      undoResolution?.();
      undoAction();
      return true;
    };
  };
  useEffect(() => {
    if (!character) return;
    const characterStore = useCharacterStore.getState();
    const key = turnEconomyKey(
      useCombatStatusStore.getState().status,
      character.id,
      characterStore.combatRound
    );
    const fresh = syncCombatFromSession(
      character.id,
      // The SOLO round now lives in the `combat/state` subdoc, mirrored onto the character
      // store as `combatRound` (the session no longer carries it); initiative reconciles
      // from the same subdoc via `session.initiative`.
      characterStore.combatRound,
      character.session.initiative,
      characterStore.combatTurnEconomy,
      key,
      locale,
      characterStore.combatSoloFightStarted
    );
    if (fresh) {
      // Switching characters finalizes the previous character's turn: clear the
      // undo stack (dismissing its live toasts) and REBIND it to the new character,
      // so a stale reverse-applier from character A can never fire against character
      // B (whose resources/log it would corrupt) — the §1.4 character-switch fence.
      useUndoStore.getState().clear(character.id);
    }
  }, [character, locale]);

  // COMBAT-DUP — persist round / initiative back to the `combat/state` subdoc whenever
  // combat advances. A NON-reactive store subscription (not a selector) so this provider
  // never re-renders on a combat tick: §7.2 render-isolation holds (the meter + the Play
  // cards own their own combat subscriptions; the HUDs are untouched). Both round and
  // initiative now share the subdoc as their sole persisted home (round moved off the
  // parent doc), so each persists through its dedicated combat-state write.
  useEffect(() => {
    return useCombatStore.subscribe((state, prev) => {
      const turnChanged = durableTurnChanged(state, prev);
      if (
        state.round === prev.round &&
        state.fightStarted === prev.fightStarted &&
        state.initiative === prev.initiative &&
        !turnChanged
      )
        return;
      const cs = useCharacterStore.getState();
      if (!cs.character) return;
      // Round + current-turn economy share one write. The exact turn key fences the
      // snapshot from every later actor/round while keeping group↔sheet navigation stable.
      if (
        state.round !== prev.round ||
        state.fightStarted !== prev.fightStarted ||
        turnChanged
      ) {
        const key = turnEconomyKey(
          useCombatStatusStore.getState().status,
          cs.character.id,
          state.round
        );
        cs.persistCombatTurnState(
          state.round,
          snapshotTurnEconomy(state, key),
          state.fightStarted
        );
      }
      // Initiative: mirror onto the session (its in-memory home) + persist op-wise to the
      // subdoc (only when it actually changed, so a round-only step costs no init write).
      if (state.initiative !== prev.initiative) {
        cs.updateSession({ initiative: state.initiative });
        cs.persistInitiative();
      }
    });
  }, []);

  // C5 — reconcile the ledger's ENCOUNTER + OWN-TURN identity at mount and on every
  // shared-status update. The identity lives in combatStore, so a provider remount can
  // distinguish "returned during the same turn" (preserve) from "a whole turn cycle /
  // encounter end happened while away" (reset). This one subscription replaces the old
  // component-local turn-start and encounter-end detectors. On a detected boundary it
  // also finalizes the just-ended turn's undo machinery: PURGE the turn-scoped entries
  // (dismissing their lingering toasts) — the economy they reversed was reset by the
  // DM-driven turn cycle, so un-committing a last-turn action would refund resources
  // while its slot-legs no-op (an asymmetric half-undo). Character-state entries (HP,
  // conditions) SURVIVE: their reverse-appliers don't touch the per-turn economy
  // (§1.4 encounter turn-start / encounter end).
  useEffect(() => {
    const initialStatus = sheetEncounter(
      useCombatStatusStore.getState().status,
      useCharacterStore.getState().character?.id ?? null
    );
    if (initialStatus) {
      // Hydration/reload may happen after the shared pointer already crossed the
      // boundary. The persisted round+phase makes this idempotent and prevents a
      // missed offline turn-start from leaving a stale Shield active.
      useCharacterStore
        .getState()
        .expireEffectBoundaries(observedOwnerBoundary(initialStatus));
    } else {
      useCharacterStore.getState().expireEffectBoundaries({
        round: useCombatStore.getState().round,
        phase: "turn-start",
      });
    }
    const announceLostHold = (round: number): void => {
      const lost = expireReadiedHold(round);
      if (!lost) return;
      showToast({
        message: t("combat.readiedSpellLostToast", {
          name: concentrationLabel(lost.spell, locale),
        }),
        duration: 4000,
      });
    };
    // A hold whose turn start passed while the sheet was closed is already lost.
    if (!initialStatus) announceLostHold(useCombatStore.getState().round);
    const reconcile = (
      status: ReturnType<typeof useCombatStatusStore.getState>["status"]
    ): void => {
      const openId = useCharacterStore.getState().character?.id ?? null;
      const scoped = sheetEncounter(status, openId);
      // A sheet roll made seconds before this fight arrived started a solo fight: it
      // moves into the fight while the solo turn is still untouched (#1525). Read
      // before the context sync, whose reset would hide a spent solo turn.
      const combat = useCombatStore.getState();
      const carry = soloRollToCarry({
        status: scoped,
        soloInitiative: combat.initiative,
        soloRound: combat.round,
        turnUntouched: turnIsBaseline(),
        log: useCharacterStore.getState().character?.session.logEntries ?? [],
        now: Date.now(),
      });
      if (carry)
        void carrySoloRoll(carry).catch((e: unknown) =>
          console.error("Carrying the initiative roll into the fight failed", e)
        );
      // Read before the context sync: its reset is written back as the stored turn.
      const stored = useCharacterStore.getState().combatTurnEconomy;
      const result = syncCombatTurnContext(scoped);
      // A reload in a campaign fight: the fight's first status reads as a fight this
      // sheet had not seen and resets the turn. When the stored turn is THIS turn (its
      // key names the fight, the round and whose turn it is), bring it back; any other
      // stored turn never matches (the rules lane's cast-reload rehearsal, 2026-11-13).
      if (scoped && openId) {
        restoreCurrentTurn(stored, turnEconomyKey(scoped, openId, 0), locale);
      }
      if (result === null) return;
      useUndoStore.getState().purgeTurnScoped();
      if (result === "encounter-ended") {
        // The fight is over: every "until your next turn" state (Shield) ends with it.
        // Its turn edge was counted in the encounter's rounds, and the solo engine
        // restarts at round 1, so it would otherwise linger for the fight's length.
        const { expired } = useCharacterStore.getState().expireEffectBoundaries({
          round: Number.MAX_SAFE_INTEGER,
          phase: "turn-end",
        });
        for (const effect of expired) {
          showToast({
            message: t("combatLog.effectExpired", {
              name: grantSourceLabel(effect.sourceId, locale),
            }),
            duration: 4000,
          });
        }
        // Surprise, Underwater and Mounted belong to the fight that just ended.
        useCharacterStore
          .getState()
          .dispatch({ kind: "set-surprised", surprised: false });
        useCharacterStore.getState().dispatch({ kind: "end-fight-situations" });
        return;
      }
      // A turn start inside the fight.
      if (scoped) {
        // Engine effect spans: a boundary crossing expires until-your-next-turn
        // effects (Shield's AC bonus, …) and surfaces each expiry as a toast.
        const boundaryExpiry = useCharacterStore.getState().expireEffectBoundaries({
          round: scoped.round,
          phase: "turn-start",
        });
        // A readied spell is lost at the start of your next turn.
        announceLostHold(scoped.round);
        // Round countdowns (Rage, 1-minute spells) count the turn that just ended even
        // when the DM advanced past it: catch the previous round up, once — a round
        // already counted by the owner's End Turn is left alone.
        const timerExpiry =
          scoped.round > 1
            ? useCharacterStore.getState().advanceEffectTimers(scoped.round - 1).expired
            : [];
        for (const effect of [...boundaryExpiry.expired, ...timerExpiry]) {
          showToast({
            message: t("combatLog.effectExpired", {
              name: grantSourceLabel(effect.sourceId, locale),
            }),
            duration: 4000,
          });
        }
      }
    };
    reconcile(useCombatStatusStore.getState().status);
    return useCombatStatusStore.subscribe((s) => reconcile(s.status));
  }, [character?.id, locale, showToast, t]);

  // B6 — derive the per-turn ACTION/BONUS budget from the active extra-action
  // sources (Fighter Action Surge → +1 action; Haste → +1 limited action) and
  // push it into the combatStore, so the meter shows "Action 1/2" and a 2nd
  // commit succeeds while budget remains. DERIVED (never persisted): it re-runs
  // when the active-feature set changes (committing Action Surge lights its
  // while-active toggle; the End-Turn timer expiry drops it). `setBudget` no-ops
  // when unchanged, so this never churns the store.
  useEffect(() => {
    if (!character) {
      setBudget({ action: 1, bonus: 1 });
      setAttackBudget(1);
      return;
    }
    if (isTurnEconomyBlocked(character)) {
      setBudget({ action: 0, bonus: 0 });
      setAttackBudget(0);
      return;
    }
    const extra = extraActionsThisTurn(character);
    setBudget({ action: 1 + extra.action, bonus: 1 + extra.bonus });
    // EXTRA ATTACK — the same provider seam pushes the attacks-per-Attack-action
    // budget so a weapon/War-Magic swing rides the open Attack action (BG3 grammar:
    // the live attack CTAs turn struck gold while swings remain, the coin spends
    // plainly). ONE derivation (`attacksPerActionForCharacter`).
    setAttackBudget(attacksPerActionForCharacter(character));
  }, [character, setBudget, setAttackBudget]);

  const trackerMap = useMemo(() => {
    if (!character)
      return new Map<
        string,
        { total: number; used: number; isPool?: boolean; unit?: string }
      >();
    // Only id/total/used/isPool/unit are read here (no label) — the locale-free
    // engine output is enough; no localization needed.
    return new Map(resolveTrackers(character).map((tr) => [tr.id, tr]));
  }, [character]);

  /**
   * Guard: if the character is already concentrating on a DIFFERENT spell and
   * the incoming action also requires concentration, ask for confirmation before
   * proceeding — via the ONE shared gate (`confirmConcentrationSwap`) the Spells
   * tab's cast CTAs also route through (golden rule 6).
   */
  function confirmConcentrationBreak(action: ResolvedAction): Promise<boolean> {
    return confirmConcentrationSwap(
      {
        concentration: action.concentration,
        ...(action.spellId ? { spellId: action.spellId } : {}),
        ...(action.customSpellInstanceId
          ? { customSpellInstanceId: action.customSpellInstanceId }
          : {}),
        name: action.name,
      },
      t,
      locale
    );
  }

  // Commit a single action's resource cost IMMEDIATELY (immediate-commit
  // model), returning a reverse-applier that restores it. `attackOf` (attack-pips)
  // stamps the action-log line with the swing count ("… — attack 2 of 2").
  function commitAction(
    action: ResolvedAction,
    trackerAmount?: number,
    attackOf?: { n: number; total: number },
    targets: ReadonlyArray<string> = [],
    occurrenceId?: string
  ): () => void {
    // One causal undo for the whole use (simplify-core item 4): it takes back exactly what
    // the use changes on the sheet and the turn, and keeps anyone else's change.
    const seal = beginCausalUndo();
    const loggedId = applyUse(action, trackerAmount, attackOf, targets, occurrenceId);
    const undo = seal?.() ?? null;
    const undoStandings = leaveStandings(action, action.slotLevel, targets);
    offerUseHitPointDice(action, action.slotLevel);
    return () => {
      if (useCharacterStore.getState().readonly || !undo?.()) return;
      undoStandings?.();
      useDamageTrayStore.getState().withdraw(loggedId);
      if (action.assumesForm) setFormPickerSpellId(null);
    };
  }

  /** The steps of a use on the sheet and the turn, unsealed (the caller seals them);
   *  returns the use's log line id. */
  // What a use does ends what its acts end: an attack roll or a Verbal spell ends a
  // Hide, Invisibility ends on an attack, damage or a spell. Each condition an act
  // took away (a Hide's or Invisibility's Invisible) is logged. Called inside the
  // use's or the cast's own undo, BEFORE the use lights its own state (casting
  // Invisibility must not end itself).
  function endStatesOnActsOf(action: ResolvedAction): void {
    for (const act of actsOfUse(action)) {
      const held = (): string[] => {
        const session = useCharacterStore.getState().character?.session;
        return session ? effectiveSessionConditions(session) : [];
      };
      const before = held();
      if (!useCharacterStore.getState().performAct(act)) continue;
      const after = new Set(held());
      for (const conditionId of before) {
        if (after.has(conditionId)) continue;
        useCharacterStore.getState().logEvent({ kind: "condition-loss", conditionId });
      }
    }
  }

  function applyUse(
    action: ResolvedAction,
    trackerAmount?: number,
    attackOf?: { n: number; total: number },
    targets: ReadonlyArray<string> = [],
    occurrenceId?: string,
    /** The weapon a weapon-binding cast names (Shillelagh). */
    weaponBinding?: ActionExecution["weaponBinding"]
  ): string | null {
    action = withSelfRecipient(action, targets, selfCombatantId());
    const cs = useCharacterStore.getState();
    // A bare slot cost (no cast-option pool pick — a feature/custom-spell commit)
    // resolves its pool ONCE.
    const bareSpend = bareActionSpend(
      cs.character?.character.spellSlots ?? [],
      action,
      trackerAmount
    );
    paySpends(bareSpend ? [bareSpend] : []);
    // S9 — a CONSUMED buff potion arms its round countdown when drunk (before the bottle
    // is used: a homebrew potion reads its mechanics from its own row).
    // A potion drunk while another one still runs: offer the DM's mixing roll.
    const mix =
      action.costEquipment && cs.character
        ? potionMixingOffer(cs.character, action.costEquipment)
        : null;
    if (mix && cs.character) setMixing(mixedPotionNames(cs.character, mix));
    if (action.costEquipment) cs.consumePotionBuff(action.costEquipment);
    if (!bareSpend && action.costEquipment) cs.useEquipmentItem(action.costEquipment);
    // RA-14 — a ranged attack with TRACKED ammunition debits one unit, only while stock
    // remains (no row / empty quiver = nothing spent, never a block).
    const ammoItemId =
      action.source === "weapon" ? action.summary.ammo?.itemId : undefined;
    // The piece spent is counted, so half can be recovered after the fight (SRD).
    if (ammoItemId != null && cs.adjustEquipmentQuantity(ammoItemId, -1)) {
      cs.dispatch({ kind: "ammo-spent", itemId: ammoItemId });
    }
    // RA-09 — Dash extends the turn's movement budget by one Speed.
    if (economyActionCategory(action) === "dash") useCombatStore.getState().commitDash();
    // Tactical Shift, Instinctive Pounce: up to half your Speed more this turn.
    if (action.selfMove && cs.character) {
      useCombatStore
        .getState()
        .grantMovement(
          selfMoveFeet(action.selfMove.fraction, sheetNumbers(cs.character).speed.total)
        );
    }
    const combat = useCombatStore.getState();
    // An attack consumes the pending Advantage exactly once.
    if (action.source === "weapon" || action.summary.attackBonus !== undefined)
      combat.consumeNextAttackAdvantage();
    if (action.grantsNextAttackAdvantage) combat.grantNextAttackAdvantage();
    if (action.locksMovement) combat.lockMovement();
    // Concentration stores the spell's STABLE id (custom spells: `custom:` + name).
    applyActionConcentration(action, action.slotLevel ?? action.spellLevel ?? undefined);
    // An action that ESTABLISHES a while-active state (Rage, Bladesong) lights it now,
    // binding the weapon a cantrip like Shillelagh names.
    activateActionState(
      action,
      action.slotLevel ?? action.spellLevel ?? undefined,
      weaponBinding
    );
    // USE-APPLIES — the action's dice-free temp HP, through the one max-wins seam.
    for (const eff of action.useEffects ?? []) cs.gainTempHp(eff.amount);
    if (action.summary.trackerTopUp) {
      cs.topUpTracker(
        action.summary.trackerTopUp.trackerId,
        action.summary.trackerTopUp.upTo
      );
    }
    // What the use does ends what those acts end: an attack roll or a Verbal spell
    // ends a Hide, a potion's Invisibility ends on an attack or a spell. Inside the
    // use's own undo, so undoing the use brings them back.
    // Each condition an act took away (a Hide's or Invisibility's Invisible) is logged.
    endStatesOnActsOf(action);
    // A STRUCTURED action-use line (no localized text): effect → glyph, slot → colour.
    const loggedId = cs.logEvent({
      kind: "action-use",
      action: action.nameLoc,
      effect: logTypeForAction(action),
      slot: action.type,
      ...(attackOf ? { attackOf } : {}),
      ...(targets.length > 0 ? { targets: [...targets] } : {}),
      ...(action.checkResult ? { check: action.checkResult } : {}),
    });
    // An attack with no target in Folio asks its result on its own row (no modal):
    // the newest use takes the chips, anything else retires them.
    offerAttackOutcome(action, targets, loggedId);
    offerSaveOutcome(action, targets, loggedId);
    offerFollowUps(action, targets, loggedId, occurrenceId);
    // A use that makes a form (Wild Shape) asks which one next.
    if (action.assumesForm) setFormPickerSpellId(action.assumesForm);
    return loggedId;
  }

  /** "Search: Perception 17 vs DC 15, success": the toast of a use with its check. */
  function localizeCheckToast(name: string, check: CheckResult): string {
    const skill = t(`skills.${check.skill}`);
    // The table may rule that a natural 1 fails a check (M16).
    const succeeded = checkSucceeded(
      check,
      useCharacterStore.getState().character?.session.tableRules ?? RAW_TABLE_RULES
    );
    return succeeded === undefined
      ? t("combat.checkToast", { name, skill, total: check.total })
      : t("combat.checkDcToast", {
          name,
          skill,
          total: check.total,
          dc: check.dc,
          verdict: t(succeeded ? "combatLog.checkSuccess" : "combatLog.checkFailure"),
        });
  }

  /** A save spell with nothing to apply (Command) asks each creature's save on the
   *  row just used; any other use takes the chips away. */
  function offerSaveOutcome(
    action: ResolvedAction,
    targets: ReadonlyArray<string>,
    loggedId: string | null
  ): void {
    const store = useSaveOutcomeStore.getState();
    const asked = loggedId ? savesOnTheLine(action, targets, selfCombatantId()) : [];
    // Cast with nobody named (solo): its one save, and the damage when it deals some.
    const alone =
      loggedId && asked.length === 0 ? saveAloneOnTheLine(action, targets) : null;
    if (loggedId && alone) {
      store.offer({ logId: loggedId, actionId: action.id, targets: [], alone });
      return;
    }
    if (!loggedId || asked.length === 0) {
      store.clear();
      return;
    }
    const rows = targetRoster().rows;
    store.offer({
      logId: loggedId,
      actionId: action.id,
      targets: asked.map((id) => ({
        id,
        name: rows.find((row) => row.id === id)?.name ?? id,
      })),
    });
  }

  /** Open the damage tray when the use has something to apply to its targets. */
  function offerAttackOutcome(
    action: ResolvedAction,
    targets: ReadonlyArray<string>,
    loggedId: string | null
  ): void {
    const outcome = useAttackOutcomeStore.getState();
    if (loggedId && targets.length === 0 && rollsToHit(action))
      outcome.offer({ logId: loggedId, actionId: action.id });
    else outcome.clear();
  }

  function offerFollowUps(
    action: ResolvedAction,
    targets: ReadonlyArray<string>,
    castLogId: string | null,
    occurrenceId?: string
  ): void {
    const characterId = useCharacterStore.getState().character?.id;
    if (!characterId) return;
    const plan = damageTrayPlan(action, targets, selfCombatantId());
    if (!plan) return;
    const onSaved = saveSuccessWriter(action, characterId);
    const doc = useCharacterStore.getState().character;
    // A failed save's state (Bane, and one that holds whatever the save) and a hit's:
    // the action's own (Guiding Bolt, Ray of Frost's), and its weapon's Vex.
    const onFailed = combineWriters(
      saveFailedWriter(action, characterId),
      doc ? standingOutcomeWriter(action, doc, "failed-save") : undefined
    );
    const onHit = combineWriters(
      hitStateWriter(action, characterId),
      vexWriter(action, characterId),
      doc ? standingOutcomeWriter(action, doc, "hit") : undefined
    );
    useDamageTrayStore.getState().show({
      characterId,
      actionName: action.name,
      source: action.nameLoc,
      castLogId,
      actionId: action.id,
      ...(occurrenceId ? { occurrenceId } : {}),
      ...(action.weaponAddress ? { weaponAddress: action.weaponAddress } : {}),
      plan,
      ...(onSaved ? { onSaved } : {}),
      ...(onFailed ? { onFailed } : {}),
      ...(onHit ? { onHit } : {}),
      ...(action.summary.conditionSource
        ? { conditionSource: action.summary.conditionSource }
        : {}),
    });
  }

  /** An attack at picked targets gets its turn occurrence now, so the Hit / Miss /
   *  Critical the tray records afterwards binds to this exact use. */
  function attackOccurrenceId(
    action: ResolvedAction,
    targets: ReadonlyArray<string>
  ): string | undefined {
    const turnKey = currentTurnKey();
    if (!turnKey || targets.length === 0 || !rollsToHit(action)) return undefined;
    return useCombatStore.getState().allocateOutcomeOccurrenceId(turnKey, action.id);
  }

  // Display record for the economy slot.
  function toSelectedAction(
    action: ResolvedAction,
    slot: EconomySlot,
    castOption?: CastCommitOption,
    outcomeOccurrenceId?: string
  ): SelectedAction {
    const economyCategory = economyActionCategory(action);
    const cost: SelectedAction["cost"] = castOption
      ? castOption.kind === "free-cast"
        ? {
            type: "tracker",
            key: castOption.sourceId,
            trackerAmount: castOption.cost,
            isPool: action.costTrackerIsPool,
            poolUnit: action.costTrackerUnit,
          }
        : !castOption.kind || castOption.kind === "slot"
          ? { type: "spell-slot", key: castOption.level }
          : undefined
      : action.costsSlot
        ? { type: "spell-slot", key: action.slotLevel }
        : action.costTracker
          ? {
              type: "tracker",
              key: action.costTracker,
              trackerAmount: action.trackerCost,
              isPool: action.costTrackerIsPool,
              poolUnit: action.costTrackerUnit,
            }
          : action.costEquipment
            ? { type: "equipment", key: action.costEquipment }
            : undefined;
    return {
      id: action.id,
      name: action.name,
      nameLoc: action.nameLoc,
      slot,
      ...(economyCategory ? { economyCategory } : {}),
      // Entering a maintained state is this turn's upkeep too: SRD 5.2.1 Rage lasts
      // until the end of your NEXT turn, so the turn it starts never asks to keep it.
      ...(action.maintainsActiveKey || action.activatesKey
        ? { triggerEvents: ["bonus-extend"] as const }
        : action.summary.attackBonus != null || action.summary.saveAbility != null
          ? { triggerEvents: ["attack"] as const }
          : {}),
      ...(outcomeOccurrenceId ? { outcomeOccurrenceId } : {}),
      cost,
    };
  }

  /** Allocate a proposed Action against the live mix of ordinary and restricted
   * slots. The assignment is order-independent: a Haste-legal Dash taken first
   * cannot accidentally consume the only unrestricted Action needed by a spell. */
  function appendWithinActionRules(
    action: SelectedAction,
    outcomes?: ReadonlyArray<CombatOutcomeReceipt>
  ): boolean {
    if (action.slot !== "action") return appendSelectedAction(action, outcomes);
    const doc = useCharacterStore.getState().character;
    if (!doc) return false;
    const state = useCombatStore.getState();
    const claims = economyClaimsForTurn(
      state.selected.action,
      state.attacksUsed,
      state.attackBudget
    );
    const proposed = {
      category: action.economyCategory ?? null,
      ...(action.economyCategory === "attack" ? { attackCount: 1 } : {}),
    };
    if (!canAssignActionClaims([...claims, proposed], extraActionRulesThisTurn(doc))) {
      return false;
    }
    return appendSelectedAction(action, outcomes);
  }

  // ATTACK-PIPS — the highest spell level the character may replace an attack with
  // (Eldritch Knight War Magic → 0 = cantrip only; Improved War Magic → higher).
  // −1 when the character has no replace-attack rider at all. One lookup reused by
  // the routing predicate + the commit flow (golden rule 6).
  function warMagicMaxSpellLevel(): number {
    if (!character) return -1;
    return maxReplaceAttackSpellLevel(resolveReplaceAttackWithCast(character));
  }

  // ATTACK-PIPS — whether this commit is a SWING that rides the Attack action's
  // pips: a weapon attack taken AS the Attack action, or a War-Magic spell that
  // replaces one attack. Only ever true when `attackBudget > 1` (Extra Attack) —
  // at 1 the ordinary single-slot economy owns every attack (zero delta). The pure
  // predicate is the SAME one PlayTab reads for the card marker (golden rule 6).
  function isPipAttack(action: ResolvedAction): boolean {
    if (useCombatStore.getState().attackBudget <= 1) return false;
    return isPipAttackAction(action, warMagicMaxSpellLevel());
  }

  // ATTACK-PIPS — is there room to take one more swing right now? Either mid-Attack-
  // action (a pip remains in the open action) or an Action slot is free to START a
  // fresh Attack action. Mirrors `commitAttackSwing`'s own guard so we never run an
  // action's side-effects only to have the swing rejected.
  function canOpenAttackSwing(): boolean {
    const s = useCombatStore.getState();
    if (s.attackBudget <= 1) return false;
    const midAction = s.attacksUsed % s.attackBudget !== 0;
    if (!midAction && s.selected.action.length >= s.budget.action) return false;
    const doc = useCharacterStore.getState().character;
    if (!doc) return false;
    const actions = midAction
      ? s.selected.action
      : [
          ...s.selected.action,
          { isAttackGroup: true, economyCategory: "attack" as const },
        ];
    const claims = economyClaimsForTurn(actions, s.attacksUsed + 1, s.attackBudget);
    return canAssignActionClaims(claims, extraActionRulesThisTurn(doc));
  }

  // ATTACK-PIPS — commit ONE WEAPON attack swing: log it via the shared
  // `commitAction` (stamped with the count), claim/ride an Attack action in the
  // store, then surface a counted 5s undo toast ("Longsword: attack 2 of 2").
  // A War-Magic SPELL swing routes through `commitCastOption(…, ridesPip)` instead
  // (the rich-cast seam — Metamagic/upcast choices must surface there, rule 6).
  // Async — awaits the concentration-break gate (D24) before any mutation.
  // Accepted cosmetic: an out-of-order per-swing undo doesn't renumber the
  // already-written "attack N of M" log lines (5s window — accepted).
  async function commitAttackSwing(action: ResolvedAction) {
    if (!guardActionState(action)) return;
    if (!(await confirmConcentrationBreak(action))) return;
    const store = useCombatStore.getState();
    const total = store.attackBudget;
    const n = (store.attacksUsed % total) + 1;
    const message = t("combat.attackSwingToast", { name: action.name, n, total });
    const applyResolution = pendingResolutionFor(action);
    const outcomeOccurrenceId = applyResolution?.occurrenceId;
    // Register on the undo stack: `execute` logs the swing (via the shared
    // `commitAction`, stamped with the count) + claims/rides an Attack action; it
    // bails (null) when no Attack slot is free (nothing spent). Redo re-runs it.
    if (
      registerUndoableToast(
        { message },
        () => {
          if (!guardActionState(action)) return null;
          // The swing's own effects (log line stamped with the count;
          // concentration/buff for a War-Magic cantrip; weapons carry none).
          const undoEffects = commitAction(
            action,
            undefined,
            { n, total },
            applyResolution?.targets,
            outcomeOccurrenceId
          );
          const groupEntry: SelectedAction = {
            id: "attack-group",
            name: t("combat.attackAction"),
            nameLoc: { ui: "combat.attackAction" },
            slot: "action",
            isAttackGroup: true,
            economyCategory: "attack",
            triggerEvents: ["attack"],
          };
          if (
            useCombatStore
              .getState()
              .commitAttackSwing(
                groupEntry,
                action.id,
                outcomeOccurrenceId,
                applyResolution?.outcomes
              ) === null
          ) {
            // No Attack action slot free — nothing spent; undo the log and bail.
            undoEffects();
            return null;
          }
          return withResolutionUndo(() => {
            useCombatStore.getState().undoAttackSwing();
            undoEffects();
          }, applyResolution);
        },
        // The one-snackbar rule (toastStore) gives the whole Attack action ONE
        // evolving toast: each swing replaces the previous announcement in place,
        // its text + undo pointing at the LAST swing (BG3 grammar, 2026-07-09).
        { turnScoped: true }
      ) === null
    ) {
      return;
    }
    clearPendingResolution(action);
  }

  // Commit a (resolved-amount) action into its slot: deduct now, remember the
  // reverse, surface a 5s undo toast. Async — the concentration-break gate is a
  // promise-based confirm dialog (D24); we await it before deducting anything.
  async function commitIntoSlot(
    action: ResolvedAction,
    slot: EconomySlot,
    trackerAmount?: number,
    execution: ActionExecution = TURN_EXECUTION
  ) {
    if (!guardActionState(action)) return;
    // A once-per-turn feature whose rider already claimed the turn (Hand of Harm).
    if (inEncounter() && riderClaimedTurnFor(turnEntryIds(), action.id)) {
      showToast({
        message: t("combat.oncePerTurnTaken", { name: action.name }),
        duration: 2000,
      });
      return;
    }
    const expendsSpellSlot = action.source === "spell" && action.costsSlot;
    if (expendsSpellSlot && !spellSlotExpenditureAvailable()) {
      showSpellSlotExpenditureLimit();
      return;
    }
    if (!(await confirmConcentrationBreak(action))) return;
    if (expendsSpellSlot && !spellSlotExpenditureAvailable()) {
      showSpellSlotExpenditureLimit();
      return;
    }
    const preparedResource = action.resourcePayment
      ? await itemResourceCommands?.prepare(
          itemResourceSpend(
            action.resourcePayment,
            trackerAmount ?? action.resourceCost ?? 1
          ),
          action.name
        )
      : undefined;
    if (action.resourcePayment && (!itemResourceCommands || !preparedResource)) return;
    const resourceCycle =
      itemResourceCommands && preparedResource
        ? createItemResourcePaymentCycle(itemResourceCommands, preparedResource)
        : null;
    const applyResolution = pendingResolutionFor(action);
    const outcomeOccurrenceId = applyResolution?.occurrenceId;
    // USE-APPLIES — when the action auto-applied temp HP, the toast SAYS so (the
    // player sees the deterministic effect was taken care of), else the plain "X
    // used" line. The gain is the resolved number (temp HP don't stack — what's
    // applied is max(prev, granted), but the toast reports the grant).
    const tempGain = (action.useEffects ?? [])[0];
    // Help says what the pick gets: the ally's check, or the allies' attack on the enemy.
    const helped =
      action.id === HELP_ACTION_ID
        ? helpBenefit(applyResolution?.targets ?? [], targetRoster().rows)
        : null;
    const check = action.checkResult;
    const message = tempGain
      ? t("combat.useGainedTempHp", { name: action.name, amount: tempGain.amount })
      : helped
        ? t(
            helped.kind === "check" ? "combat.helpCheckToast" : "combat.helpAttackToast",
            {
              name: helped.name,
            }
          )
        : check
          ? localizeCheckToast(action.name, check)
          : t("combat.actionUsedToast", { name: action.name });
    // Register on the undo stack: `execute` deducts the cost + appends into the
    // slot, bailing (null) if the budget is already full (the card guard should
    // prevent this, but never trust the view — nothing spent then). Redo re-runs it.
    if (
      registerUndoableToast(
        { message },
        () => {
          if (!guardActionState(action)) return null;
          if (expendsSpellSlot && !spellSlotExpenditureAvailable()) return null;
          if (refusedSpeech(action)) return null;
          if (!actionPaymentAffordable(action)) {
            refusedPayment(action);
            return null;
          }
          if (action.costTracker && action.costTrackerIsPool) {
            const cost = trackerAmount ?? action.trackerCost ?? 1;
            const live = useCharacterStore.getState().character;
            const tracker = live
              ? resolveTrackers(live).find((entry) => entry.id === action.costTracker)
              : undefined;
            if (!tracker || tracker.total - tracker.used < cost) return null;
          }
          // One causal undo for the whole commit (item 4): the payment, the slot-cast
          // count, the use itself and its place in the turn's economy slot.
          const seal = beginCausalUndo();
          const rollback = (): null => {
            seal?.()?.();
            return null;
          };
          const resourceCommit = resourceCycle?.apply() ?? null;
          if (resourceCycle && !resourceCommit) return rollback();
          if (expendsSpellSlot && !commitSpellSlotExpenditure()) return rollback();
          const loggedId = applyUse(
            action,
            trackerAmount,
            undefined,
            applyResolution?.targets,
            outcomeOccurrenceId,
            execution.weaponBinding
          );
          if (
            execution.consumesTurnEconomy &&
            !appendWithinActionRules(
              toSelectedAction(action, slot, undefined, outcomeOccurrenceId),
              applyResolution?.outcomes
            )
          ) {
            useDamageTrayStore.getState().withdraw(loggedId);
            return rollback();
          }
          const undo = seal?.() ?? null;
          const undoStandings = leaveStandings(
            action,
            action.slotLevel,
            applyResolution?.targets ?? []
          );
          offerUseHitPointDice(action, action.slotLevel);
          return withResolutionUndo(
            () => {
              undoStandings?.();
              useDamageTrayStore.getState().withdraw(loggedId);
              if (action.assumesForm) setFormPickerSpellId(null);
            },
            applyResolution,
            () => (undo ? undo() : true)
          );
        },
        { turnScoped: execution.turnScoped }
      ) === null
    )
      return;
    clearPendingResolution(action);
  }

  // ponytail: casting records the payment and concentration; the table resolves effects.
  async function commitCastOption(
    action: ResolvedAction,
    _slot: EconomySlot,
    opt: CastCommitOption,
    metamagicIds: ReadonlyArray<string> = [],
    ridesPip?: boolean,
    execution: ActionExecution = TURN_EXECUTION
  ) {
    const characterId = character?.id;
    const canCommit = () => {
      const live = useCharacterStore.getState();
      return !!characterId && live.character?.id === characterId && !live.readonly;
    };
    // After Ready, the turn's action-time spell is readied: held with Concentration.
    const liveSession = useCharacterStore.getState().character?.session;
    const readies =
      !execution.ritual &&
      !!liveSession &&
      castReadiesSpell(action, useCombatStore.getState().selected.action, liveSession);
    const heldAction = readies ? { ...action, concentration: true } : action;
    // In a fight a cast spends the slot its casting time names, like any other row: an
    // Action spell takes the Action (Quickened: the Bonus Action). Not a readied
    // release (Ready took the Action), a ritual, or a cast riding an attack swing.
    const economySlot = castEconomySlot(action.type, metamagicIds);
    // A cantrip that replaces one attack of an Attack action already open (War
    // Magic) rides that action: it takes no Action of its own.
    const combat = useCombatStore.getState();
    const ridesOpenAttack =
      isPipAttack(action) && combat.attacksUsed % combat.attackBudget !== 0;
    const occupiesSlot =
      inEncounter() &&
      !readies &&
      !execution.ritual &&
      !ridesPip &&
      !ridesOpenAttack &&
      (economySlot === "action" || economySlot === "bonus");
    if (!canCommit() || !(await confirmConcentrationBreak(heldAction)) || !canCommit())
      return;
    const itemPayment = castItemPayment(action, opt);
    const preparedResource = itemPayment
      ? await itemResourceCommands?.prepare(
          itemResourceSpend(itemPayment.payment, itemPayment.amount),
          itemPayment.label
        )
      : undefined;
    if (!canCommit() || (itemPayment && (!itemResourceCommands || !preparedResource)))
      return;
    const resourceCycle =
      itemResourceCommands && preparedResource
        ? createItemResourcePaymentCycle(itemResourceCommands, preparedResource)
        : null;
    const targets = pendingResolutionFor(action)?.targets ?? [];
    const castAction = withMetamagicDuration(
      withSelfRecipient(action, targets, selfCombatantId()),
      metamagicIds
    );
    const message = execution.ritual
      ? t("combat.castRitualToast", { name: action.name })
      : readies
        ? t("combat.readiedSpellToast", { name: action.name })
        : t("combat.actionUsedToast", { name: action.name });
    // Wish Stress: each spell cast before a Long Rest costs 1d10 Necrotic per level.
    const stressDice =
      action.source === "spell" &&
      liveSession &&
      isWishStressed(liveSession) &&
      !execution.ritual
        ? wishStressDice(opt.level)
        : 0;
    const castMessage =
      stressDice > 0
        ? t("combat.wishStressCastToast", { used: message, n: stressDice })
        : message;
    registerUndoableToast(
      { message: castMessage },
      () => {
        if (!canCommit()) return null;
        if (refusedSpeech(action, metamagicIds)) return null;
        if (!castOptionAffordable(opt) || !metamagicAffordable(metamagicIds)) {
          // Never vanish: say the cast couldn't be paid, and that nothing was spent.
          showToast({ message: t("combat.shortfall.cast"), duration: 4000 });
          return null;
        }
        // One causal undo for the cast (item 4): it takes back what the steps below change
        // on the sheet and the turn, the item's charge included.
        const seal = beginCausalUndo();
        const resourceCommit = resourceCycle?.apply() ?? null;
        if (resourceCycle && !resourceCommit) return null;
        const cs = useCharacterStore.getState();
        if (
          occupiesSlot &&
          !appendWithinActionRules(toSelectedAction(action, economySlot, opt))
        ) {
          seal?.()?.();
          return null;
        }
        const spends = castOptionSpends(opt, metamagicIds);
        paySpends(spends);
        // Casting is an act: it ends a Hide (Verbal) and an Invisibility held now.
        if (!readies) endStatesOnActsOf(castAction);
        applyActionConcentration(heldAction, opt.level);
        // A self buff establishes its standing state on cast (owner 2026-10-08: states
        // activate with one tap and expire by themselves); a readied spell has no effect
        // until its release.
        if (!readies) activateActionState(castAction, opt.level, execution.weaponBinding);
        // A summon that isn't held by Concentration (Find Steed) comes onto the field
        // at the level it was cast with (M6); a Concentration one shows while held.
        const summoned = action.spellId ? getSpellById(action.spellId) : undefined;
        if (!readies && summoned?.companion && !summoned.concentration) {
          cs.dispatch({
            kind: "summon-companion",
            sourceId: summoned.id,
            castLevel: opt.level,
          });
        }
        const loggedId = cs.logEvent({
          kind: "action-use",
          action: action.nameLoc,
          effect: logTypeForAction(action),
          slot: castEconomySlot(action.type, metamagicIds),
          ...(targets.length > 0 ? { targets: [...targets] } : {}),
          ...(readies ? { readied: true as const } : {}),
          ...paidSlotOf(spends),
          ...(typeof action.spellLevel === "number"
            ? { spellLevel: action.spellLevel }
            : {}),
          ...(metamagicIds.length > 0 ? { metamagic: [...metamagicIds] } : {}),
        });
        applyOnCastRegains(action.spellId, expendedSlotLevel(opt, spends));
        if (readies) {
          useCharacterStore
            .getState()
            .setReadiedSpell(readiedHold(currentRound(), loggedId || null));
        }
        const undo = seal?.() ?? null;
        if (!readies) offerAttackOutcome(action, targets, loggedId);
        if (!readies) offerSaveOutcome(action, targets, loggedId);
        if (!readies) offerFollowUps(action, targets, loggedId);
        if (!readies) offerDispel(action.spellId, opt.level, targets);
        // A spell that leaves an area (Spirit Guardians, Moonbeam) puts it on the fight.
        const undoZone = readies ? null : leaveZone(action, opt.level, execution.spared);
        const undoStandings = readies ? null : leaveStandings(action, opt.level, targets);
        if (!readies) offerUseHitPointDice(action, opt.level);
        const picksForm =
          !readies &&
          !execution.ritual &&
          !!action.spellId &&
          opensSelfFormPicker(action.spellId, targets, selfCombatantId());
        if (picksForm) setFormPickerSpellId(action.spellId ?? null);
        // A priced material component: "−300 mo" when consumed, else a reminder.
        const materialToastId = execution.withoutComponents
          ? null
          : offerMaterialCost(action, t, locale);
        return () => {
          if (!canCommit() || (undo && !undo())) return false;
          if (materialToastId) useToastStore.getState().dismissToast(materialToastId);
          if (picksForm) setFormPickerSpellId(null);
          undoZone?.();
          undoStandings?.();
          useDamageTrayStore.getState().withdraw(loggedId);
          return true;
        };
      },
      { turnScoped: occupiesSlot }
    );
    clearPendingResolution(action);
  }

  /**
   * The Hit Point Dice a use lets its user spend (Arcane Vigor, Durable's Speedy
   * Recovery): asked on a screen that draws its questions, a notice on the old
   * sheet. One the target spends (Battle Medic) is that creature's own to roll.
   */
  function offerUseHitPointDice(action: ResolvedAction, castLevel?: number) {
    const rule = action.summary.hitPointDice;
    const doc = useCharacterStore.getState().character;
    if (!rule || rule.spender === "target" || !doc) return;
    const spellLevel = action.spellLevel ?? undefined;
    const ctx = hitPointDiceContext(
      doc,
      castLevel !== undefined
        ? { slotLevel: castLevel, spellLevel: spellLevel ?? castLevel }
        : undefined
    );
    const offer = hitPointDiceSpend(rule, ctx);
    if (!offer) return;
    if (!renderPrompts) {
      setHitDiceOffers((now) => [...now, { source: action.nameLoc, offer }]);
      return;
    }
    showToast({
      message: t("combat.useHitPointDice", { source: action.name, max: offer.max }),
      duration: 8000,
    });
  }

  /**
   * What an automatic use (no attack, no save) leaves standing on its targets in the
   * live fight: a buff on its chosen recipient (Warding Bond) or a mark on its target
   * (Hunter's Mark), each an
   * encounter effect with the caster's spellcasting modifier frozen on it. The
   * caster's own state is lit on the sheet (`withSelfRecipient`), never written here.
   * Returns the undo that takes them back; null when there is nothing to leave.
   */
  /** What a use leaves on the PCs it named: its standing states (Bless) and the
   *  inspiration it gives (Musician, Bardic Inspiration), with one undo. */
  function leaveStandings(
    action: ResolvedAction,
    castLevel: number | undefined,
    targets: ReadonlyArray<string>
  ): (() => void) | null {
    const undoStates = leaveStandingStates(action, castLevel, targets);
    const undoInspiration = giveInspiration(
      action,
      targets,
      t("campaignHub.combatWriteFailed")
    );
    if (!undoStates && !undoInspiration) return null;
    return () => {
      undoStates?.();
      undoInspiration?.();
    };
  }

  function leaveStandingStates(
    action: ResolvedAction,
    castLevel: number | undefined,
    targets: ReadonlyArray<string>
  ): (() => void) | null {
    const status = useCombatStatusStore.getState().status;
    const uid = useAuthStore.getState().user?.uid;
    const doc = useCharacterStore.getState().character;
    if (!status) return leaveStandingsOnClock(action, castLevel, targets);
    if (!uid || !doc || status.characterId !== doc.id) return null;
    const spec = standingAtCommit(action, castLevel);
    if (!spec) return null;
    const others = targets.filter((id) => id !== status.myId);
    if (others.length === 0) return null;
    const effects = standingEffectsForTargets({
      spec,
      caster: {
        kind: "pc",
        combatantId: status.myId,
        memberUid: uid,
        characterId: status.characterId,
      },
      targets: others.map((id) => targetRef(status, id)),
      position: {
        round: status.round,
        currentCombatantId: status.encounter.currentCombatantId,
        phase: "turn-start",
        order: status.encounter.order ?? status.view.turnOrderIds,
      },
      spellcastingModifier: hitPointDiceContext(doc).spellcastingMod,
      newId: () => crypto.randomUUID(),
    });
    const io = import("@/features/campaigns/campaign-io");
    const written = io
      .then(({ appendPersistentCombatEffect }) =>
        Promise.all(
          effects.map((effect) => appendPersistentCombatEffect(status.campaignId, effect))
        )
      )
      .then(() => true)
      .catch(() => {
        showToast({ message: t("combat.declareApplyFailed"), duration: 6000 });
        return false;
      });
    return () => {
      void written.then((ok) =>
        ok
          ? io.then(({ revokePersistentCombatEffect }) =>
              Promise.all(
                effects.map((effect) =>
                  revokePersistentCombatEffect(status.campaignId, effect.id)
                )
              )
            )
          : undefined
      );
    };
  }

  /**
   * Out of a fight in a campaign: the state a cast leaves on the party members it
   * names lands on the campaign clock (`campaigns/{id}/effects`), for its countdown or,
   * held by Concentration, its budget. Returns the undo, which ends the same effects.
   */
  function leaveStandingsOnClock(
    action: ResolvedAction,
    castLevel: number | undefined,
    targets: ReadonlyArray<string>
  ): (() => void) | null {
    const party = usePartyRosterStore.getState().party;
    const uid = useAuthStore.getState().user?.uid;
    const doc = useCharacterStore.getState().character;
    if (!party || !uid || !doc || party.characterId !== doc.id) return null;
    const spec = standingAtCommit(action, castLevel);
    if (!spec) return null;
    const named = party.members.filter(({ ref }) => targets.includes(ref.combatantId));
    if (named.length === 0) return null;
    const effects = standingOnClock({
      spec,
      caster: {
        kind: "pc",
        combatantId: party.selfId,
        memberUid: uid,
        characterId: doc.id,
      },
      targets: named.map(({ ref }) => ref),
      minute: party.minute,
      concentrationRounds:
        spec.source.kind === "spell"
          ? concentrationBudgetRounds(spec.source.id, castLevel)
          : null,
      spellcastingModifier: hitPointDiceContext(doc).spellcastingMod,
      newId: () => crypto.randomUUID(),
    });
    if (effects.length === 0) return null;
    const failed = () =>
      showToast({ message: t("combat.declareApplyFailed"), duration: 6000 });
    const io = import("@/features/campaigns/campaign-effects-io");
    const written = io
      .then(({ writeCampaignEffects }) => writeCampaignEffects(party.campaignId, effects))
      .then(() => true)
      .catch(() => {
        failed();
        return false;
      });
    return () => {
      void written.then((ok) =>
        ok
          ? io
              .then(({ setCampaignEffectsEnded }) =>
                setCampaignEffectsEnded(
                  party.campaignId,
                  effects.map((effect) => effect.id),
                  "revoked"
                )
              )
              .catch(failed)
          : undefined
      );
    };
  }

  /**
   * Put the area a cast leaves on the live encounter (edge-case M9), when the open
   * sheet is this player's PC in it; returns the undo that takes it back. Outside a
   * fight there is no encounter to hold it.
   */
  function leaveZone(
    action: ResolvedAction,
    castLevel: number,
    chosenSpared?: ReadonlyArray<string>
  ): (() => void) | null {
    const spell = action.spellId ? getSpellById(action.spellId) : undefined;
    const status = useCombatStatusStore.getState().status;
    const uid = useAuthStore.getState().user?.uid;
    if (!spell?.zone || !status || !uid || status.characterId !== character?.id) {
      return null;
    }
    const effect = zoneEffectForCast({
      effectId: crypto.randomUUID(),
      spellId: spell.id,
      actionId: action.id,
      castLevel,
      caster: {
        kind: "pc",
        combatantId: status.myId,
        memberUid: uid,
        characterId: status.characterId,
      },
      concentration: spell.concentration,
      // Whom it spares: the caster's pick, else every ally (never none).
      spared: chosenSpared ?? defaultSpared(spell.zone, status.view.rows, status.myId),
    });
    const failed = () =>
      showToast({ message: t("combat.declareApplyFailed"), duration: 6000 });
    const written = import("@/features/campaigns/campaign-io")
      .then(({ appendPersistentCombatEffect }) =>
        appendPersistentCombatEffect(status.campaignId, effect)
      )
      .then(() => true)
      .catch(() => {
        failed();
        return false;
      });
    return () => {
      void written.then((ok) =>
        ok
          ? import("@/features/campaigns/campaign-io")
              .then(({ revokePersistentCombatEffect }) =>
                revokePersistentCombatEffect(status.campaignId, effect.id)
              )
              .catch(failed)
          : undefined
      );
    };
  }

  // S6 — the picker disables the payments the character cannot afford right now.
  function paymentAffordable(cost: ActionCostOption["cost"]): boolean {
    return character ? paymentAffordableFor(character, trackerMap, cost) : false;
  }

  function paymentOptionLabel(cost: ActionCostOption["cost"]): string {
    if (cost.kind === "spell-slot") {
      return t("combat.paymentSpellSlot", { level: cost.minLevel });
    }
    if (cost.kind === "tracker") return grantSourceLabel(cost.trackerId, locale);
    if (cost.kind === "item-resource") {
      return localizeSrd("magic-item", cost.itemId, "name", locale);
    }
    return t("combat.paymentNoCost");
  }

  function paymentOptionRemaining(cost: ActionCostOption["cost"]): string | null {
    if (cost.kind === "tracker") {
      const tracker = trackerMap.get(cost.trackerId);
      return tracker ? `${tracker.total - tracker.used}/${tracker.total}` : null;
    }
    if (cost.kind === "item-resource" && character) {
      const availability = resolveItemResourceAvailability(character, cost);
      return availability ? `${availability.current}/${availability.capacity}` : null;
    }
    return null;
  }

  /** After a Dispel Magic on a creature in the fight, ask which of its spells to
   *  end (the new Play screen); nothing to ask when it holds none. */
  function offerDispel(
    spellId: string | undefined,
    castLevel: number,
    targets: ReadonlyArray<string>
  ) {
    const spell = spellId ? getSpellById(spellId) : undefined;
    const rule = spell?.effects?.find((e) => e.kind === "dispel");
    const status = useCombatStatusStore.getState().status;
    const [targetId] = targets;
    if (rule?.kind !== "dispel" || !spell || !status || !targetId || renderPrompts)
      return;
    const options = dispelOptions(status.encounter.effectOps, targetId, rule, castLevel);
    if (options.length === 0) return;
    setDispel({
      campaignId: status.campaignId,
      source: srdText("spell", spell.id, "name"),
      targetName: status.view.rows.find((r) => r.id === targetId)?.name ?? "",
      options,
    });
  }

  function recoverOfferedSlots(
    { source, rule }: { source: LocText; rule: SlotRecoveryRule },
    slotLevels: number[]
  ) {
    recoverSlots(rule, slotLevels, (count) =>
      t("combat.slotsRecovered", { source: localizeText(source, locale), count })
    );
  }

  /**
   * Spend the Hit Point Dice the player chose and gain what they give: healing or
   * temporary HP on the sheet; extra damage or a save bonus told to the player.
   * Checked against the live pool, so a redo can't overspend; one undo.
   */
  function spendOfferedHitDice(
    {
      source,
      offer,
      limitedBy,
    }: { source: LocText; offer: HitPointDiceOffer; limitedBy?: string },
    count: number,
    rolled: number
  ) {
    if (count <= 0) return;
    const { amount, into } = hitPointDiceGain(offer, count, rolled);
    const name = localizeText(source, locale);
    registerUndoableToast(
      {
        message: t(`combat.hitPointDiceSpent_${into}`, {
          count,
          amount,
          source: name,
        }),
      },
      () => {
        const cs = useCharacterStore.getState();
        const doc = cs.character;
        if (!doc || hitPointDiceContext(doc).available < count) return null;
        const used = doc.session.hitDice.used;
        cs.updateSession({ hitDice: { used: used + count } });
        // A rule with a limit (once per turn) counts this use on its source.
        if (limitedBy) cs.useTracker(limitedBy, 1);
        const undoGain =
          into === "healing"
            ? cs.applyHealing(amount)
            : into === "temp-hp"
              ? cs.gainTempHp(amount)
              : null;
        return () => {
          undoGain?.();
          const live = useCharacterStore.getState();
          if (limitedBy) live.restoreTracker(limitedBy, 1);
          live.updateSession({ hitDice: { used } });
        };
      },
      { turnScoped: false }
    );
  }

  /**
   * What the cast gives back (Arcane Ward, Expert Divination): refunded and logged
   * after the cast's own line; the returned undo pays it again and drops the lines.
   */
  function applyOnCastRegains(
    spellId: string | undefined,
    slotLevel: number | null
  ): () => void {
    const cs = useCharacterStore.getState();
    if (!cs.character) return () => {};
    // A cast trigger that lets the caster spend Hit Point Dice (Necromancy Adept):
    // a screen that draws its own questions asks how many and the rolled total;
    // the old sheet shows a notice.
    const spell = spellId ? getSpellById(spellId) : undefined;
    const ctx = hitPointDiceContext(
      cs.character,
      slotLevel !== null
        ? { slotLevel, spellLevel: spell?.level ?? slotLevel }
        : undefined
    );
    const facts = castTriggerFacts(spellId, slotLevel, cs.character);
    const castFired = firedCastTriggers(cs.character, facts);
    // What a rule gives scaled by the slot (Abjuration Adept's temporary Hit Points,
    // Transmutation Adept's Speed this turn): applied now, inside the cast's own undo.
    for (const gain of castFired.gains) {
      const source = localizeText(featureNameLoc(gain.sourceId), locale);
      if (gain.limited) cs.useTracker(gain.sourceId, 1);
      if (gain.kind === "temp-hp") {
        cs.gainTempHp(gain.amount);
        showToast({
          message: t("combat.castGainTempHp", { source, amount: gain.amount }),
          duration: 6000,
        });
      } else {
        useCombatStore.getState().grantMovement(gain.amount);
        showToast({
          message: t("combat.castGainSpeed", {
            source,
            feet: localeDistance(gain.amount, locale),
          }),
          duration: 6000,
        });
      }
    }
    for (const fired of castFired.hitPointDice) {
      const source = featureNameLoc(fired.sourceId);
      const offer = hitPointDiceSpend(
        fired.rule,
        fired.casterSpellcastingMod !== undefined
          ? { ...ctx, spellcastingMod: fired.casterSpellcastingMod }
          : ctx
      );
      if (!offer) continue;
      if (!renderPrompts) {
        const limitedBy = fired.limited ? fired.sourceId : undefined;
        setHitDiceOffers((now) => [...now, { source, offer, limitedBy }]);
        continue;
      }
      showToast({
        message: t("combat.castHitPointDice", {
          source: localizeText(source, locale),
          max: offer.max,
        }),
        duration: 8000,
      });
    }
    // A spell that recovers expended slots (M12): the player picks which.
    const recovery = spell?.effects?.find((e) => e.kind === "recover-slots");
    if (recovery?.kind === "recover-slots" && spell) {
      const rule = slotRecoveryRuleForCast(
        recovery,
        slotLevel ?? spell.level,
        spell.level
      );
      const source = srdText("spell", spell.id, "name");
      if (!renderPrompts) setSlotRecovery({ source, rule });
      else
        showToast({
          message: t(
            rule.count !== undefined
              ? "combat.castSlotRecovery_slots"
              : "combat.castSlotRecovery_levels",
            {
              source: localizeText(source, locale),
              cap: rule.count ?? rule.totalLevels ?? 0,
              max: rule.maxSlotLevel,
            }
          ),
          duration: 8000,
        });
    }
    const regains = onCastRegains(cs.character, spellId, slotLevel);
    const refunds = regains.map((regain) => regain.refund);
    refundSpends(refunds);
    const logIds = regains.map((regain) => cs.logEvent(regain.event));
    return () => {
      paySpends(refunds);
      const live = useCharacterStore.getState();
      for (const id of logIds) live.removeLogEntry(id);
    };
  }

  /** The slot a cast paid, for its log line (a Counterspell gives it back). */
  function paidSlotOf(spends: ReadonlyArray<CastSpend>): {
    paidSlot?: { level: number; pactMagic?: true };
  } {
    const slot = spends.find((spend) => spend.kind === "slot");
    if (slot?.kind !== "slot") return {};
    return {
      paidSlot: { level: slot.level, ...(slot.pactMagic ? { pactMagic: true } : {}) },
    };
  }

  /** Pay a use's sheet spends, and refund exactly them on undo (the same counters). */
  function paySpends(spends: ReadonlyArray<CastSpend>): void {
    const cs = useCharacterStore.getState();
    for (const spend of spends) {
      if (spend.kind === "slot") cs.useSpellSlot(spend.level, spend.pactMagic);
      else cs.useTracker(spend.trackerId, spend.amount);
    }
  }

  function refundSpends(spends: ReadonlyArray<CastSpend>): void {
    const cs = useCharacterStore.getState();
    for (const spend of spends) {
      if (spend.kind === "slot") cs.restoreSpellSlot(spend.level, spend.pactMagic);
      else cs.restoreTracker(spend.trackerId, spend.amount);
    }
  }

  // The commit revalidates against the LIVE character, never the render snapshot.
  function liveTrackerAffordable(trackerId: string, amount: number): boolean {
    const doc = useCharacterStore.getState().character;
    return doc ? trackerAffordable(doc, trackerId, amount) : false;
  }

  function metamagicAffordable(metamagicIds: ReadonlyArray<string>): boolean {
    const doc = useCharacterStore.getState().character;
    return doc ? metamagicAffordableFor(doc, metamagicIds) : false;
  }

  function actionPaymentAffordable(action: ResolvedAction): boolean {
    const doc = useCharacterStore.getState().character;
    return doc ? actionPaymentAffordableFor(doc, action) : false;
  }

  /** A cast the caster can't voice (Silence, Incapacitated) is refused, and says so:
   *  a Verbal component is impossible there. Nothing is spent. */
  function refusedSpeech(
    action: ResolvedAction,
    metamagicIds: ReadonlyArray<string> = []
  ): boolean {
    const doc = useCharacterStore.getState().character;
    if (!doc || !speechBlocksCast(doc, action, metamagicIds)) return false;
    showToast({ message: t("combat.shortfall.speech"), duration: 4000 });
    return true;
  }

  /** A use refused at payment says why (a cast never vanishes silently). */
  function refusedPayment(action: ResolvedAction): void {
    const doc = useCharacterStore.getState().character;
    const why = doc ? paymentShortfall(doc, action) : null;
    showToast({ message: t(`combat.shortfall.${why ?? "cast"}`), duration: 4000 });
  }

  function castOptionAffordable(opt: CastCommitOption): boolean {
    const doc = useCharacterStore.getState().character;
    return doc ? castOptionAffordableFor(doc, opt) : false;
  }

  /**
   * One shared spell-configuration seam for both ordinary card commits and the
   * encounter resolver. `onConfigured` changes only the final destination: the
   * same option rows and Metamagic rules are used either way.
   */
  function actionForCastOption(
    action: ResolvedAction,
    option: CastCommitOption,
    castLevel: number
  ): ResolvedAction {
    const scaledAction = actionAtCastLevel(action, spellDataOf(action), castLevel);
    if (option.kind !== "free-cast" || !action.spellId) return scaledAction;
    return applyCastSourceOverridesToAction(
      scaledAction,
      option.castOverrides,
      option.castOverrides?.maxRounds !== undefined
        ? castSourceActiveKey(
            option.attributionSourceId ?? option.sourceId,
            action.spellId
          )
        : undefined
    );
  }

  function configureSpellCast(
    action: ResolvedAction,
    slot: EconomySlot,
    ridesPip: boolean,
    onConfigured?: (
      action: ResolvedAction,
      option: CastCommitOption,
      metamagicIds: ReadonlyArray<string>
    ) => void,
    execution: ActionExecution = TURN_EXECUTION
  ): boolean {
    if (!character) return false;
    const plan = castPlan(character, action, execution, locale, {
      mastery: t("spellPrep.spellMasteryBadge"),
      signature: t("spellPrep.signatureSpellBadge"),
    });
    if (plan.kind === "none") return false;
    if (plan.kind === "no-slots") {
      showToast({ message: t("combat.noSlotsRemaining"), duration: 2000 });
      return true;
    }
    const spellData = spellDataOf(action);
    const finish = (
      option: CastCommitOption,
      metamagicIds: ReadonlyArray<string>
    ): void => {
      const finalAction = actionForCastOption(action, option, option.level);
      if (onConfigured) onConfigured(finalAction, option, metamagicIds);
      else
        void commitCastOption(
          finalAction,
          slot,
          option,
          metamagicIds,
          ridesPip,
          execution
        );
    };

    if (plan.kind === "commit") {
      finish(plan.option, []);
      return true;
    }

    const { baseLevel, options } = plan;
    const metamagic: MetamagicCastRow[] = plan.metamagic.map((m) => ({
      id: m.id,
      name: localizeSrd("metamagic", m.id, "name", locale),
      cost: m.cost,
      affordable: m.affordable,
      appliesToSpell: m.appliesToSpell,
      stacksWithPrimary: m.stacksWithPrimary,
    }));
    setCastRequest({
      characterId: character.id,
      action,
      slot,
      baseLevel,
      options,
      metamagic: metamagic.length > 0 ? metamagic : undefined,
      sorceryRemaining: remainingSorceryPoints(character),
      metamagicPerSpell: aggregateCharacterGrants(character.character, character.session)
        .metamagicPerSpell,
      execution,
      ...(ridesPip ? { ridesPip } : {}),
      ...(onConfigured ? { onConfigured } : {}),
      upcast: spellData
        ? {
            level: spellData.level,
            damageDice: spellData.damageDice,
            damageDicePerUpcast: spellData.damageDicePerUpcast,
            healDice: spellData.healDice,
            healDicePerUpcast: spellData.healDicePerUpcast,
            instances: spellData.instances,
            instancesPerUpcast: spellData.instancesPerUpcast,
            secondaryDamage: spellData.secondaryDamage,
          }
        : undefined,
    });
    return true;
  }

  // Handle card tap: commit immediately (deduct now). Reversal is EXCLUSIVELY
  // the session undo system (the 5s toast · the masthead Undo/Redo · ⌘Z) — the
  // CTA grammar: a card never carries an inline cancel.
  function handleSelect(
    action: ResolvedAction,
    onCommitted?: ResolutionApply,
    execution: ActionExecution = TURN_EXECUTION
  ) {
    if (!guardActionState(action)) return;
    const stagedResolution = pendingResolutionRef.current;
    pendingResolutionRef.current = onCommitted
      ? {
          actionId: action.id,
          apply: onCommitted,
          outcomes:
            stagedResolution?.actionId === action.id ? stagedResolution.outcomes : [],
          ...(stagedResolution?.actionId === action.id && stagedResolution.occurrenceId
            ? { occurrenceId: stagedResolution.occurrenceId }
            : {}),
          ...(stagedResolution?.actionId === action.id && stagedResolution.targets
            ? { targets: stagedResolution.targets }
            : {}),
        }
      : null;
    const slot = getEconomySlot(action);

    // Already the committed occupant → the card's CTA is disabled ("Used"), so
    // this is unreachable from the UI — kept as a silent defensive bail ("never
    // trust the view"): a stale tap must never double-commit or open a picker.
    if (
      execution.consumesTurnEconomy &&
      useCombatStore.getState().selected[slot].some((a) => a.id === action.id)
    ) {
      return;
    }

    const costOptions = getActionCostOptions(action);

    // A depleted PRIMARY resource does not make an alternate payment illegal.
    // Check the complete declarative payment set before bailing so Wild Companion
    // and item-backed actions can still use an affordable alternate.
    if (
      action.summary.uses &&
      action.summary.uses.current <= 0 &&
      !costOptions.some(({ cost }) => paymentAffordable(cost))
    ) {
      showToast({ message: t("combat.noUsesRemaining"), duration: 2000 });
      return;
    }

    // ATTACK-PIPS — an Extra-Attack character's weapon attack (or a War-Magic cast
    // replacing an attack) rides ONE pip of the Attack action instead of claiming a
    // fresh economy slot per swing. Only fires when `attackBudget > 1`; otherwise
    // the ordinary paths below own the commit (guard case — zero behavioural delta).
    // A WEAPON swing — or a CUSTOM/homebrew cantrip (no spellId ⇒ no Metamagic /
    // upcast to offer, and the rich-cast seam below is spellId-gated) — commits
    // directly here; an SRD SPELL swing FALLS THROUGH into the shared rich-cast
    // seam below with `ridesPip` set, so Metamagic/upcast choices surface on a pip
    // swing exactly as on any other cast (golden rule 6) — the picker runs first,
    // and the confirmed cast then consumes the pip.
    const ridesPip = execution.consumesTurnEconomy && isPipAttack(action);
    if (ridesPip) {
      // A fully-spent Attack action now DISABLES the card's CTA (see PlayTab
      // `ctaDisabled`), so this is unreachable from the UI — kept as a silent
      // defensive bail ("never trust the view"), no longer a redundant "already
      // used" toast (owner 2026-07-11).
      if (!canOpenAttackSwing()) return;
      if (action.source === "weapon" || !action.spellId) {
        void commitAttackSwing(action);
        return;
      }
    }

    // S4 — Arcane Recovery opens its guided picker instead of a bare commit. The
    // feature is identified by its stable tracker srdId (golden rule 7 — never a
    // display string). The picker enforces the ⌈level/2⌉ cap and applies the
    // recovery + use debit on confirm.
    if (action.costTracker === ARCANE_RECOVERY_FEATURE_ID && character) {
      const wizardLevel = classEntryLevel(character.character, "wizard");
      // RAW: Arcane Recovery restores expended NORMAL slots only — Pact-Magic
      // slots aren't Wizard slots. The `!pactMagic` filter is genuine RAW domain
      // logic (not a key-collision workaround — pact and normal now key distinctly
      // via slotUsageKey, so each non-pact slot reads its OWN counter unambiguously).
      const expended = character.character.spellSlots
        .filter((s) => !s.pactMagic)
        .map((s) => ({
          level: s.level,
          expended: character.session.spellSlots[slotUsageKey(s)]?.used ?? 0,
        }));
      setArcaneRecoveryRequest({ characterId: character.id, wizardLevel, expended });
      return;
    }

    // B6 — a commit APPENDS into the slot while budget remains ("Action 1/2");
    // a FULL slot disables every card that needs it (the CTA grammar's spent
    // state), so no commit ever reaches a full slot from the UI — the
    // `selectAction` bail inside each execute stays the defensive backstop.

    // Rich in-combat casting — any spell action (a slot-costing LEVELED spell OR
    // a slotless CANTRIP) flows through the SAME shared cast seam, so the Combat
    // page offers per-cast Metamagic exactly where the Spells page does (golden
    // rule 6 — no cross-surface drift). A LEVELED spell still requires a slot:
    // `resolveSpellCastOptions` returns its upcast/free-cast rows (empty ⇒ no
    // castable slot). A CANTRIP (`spellLevel 0`) is slotless — that helper
    // legitimately returns `[]` for it (G6/W3), and the modal/commit route it as a
    // `kind:"cantrip"` option (spends NO slot, only the selected Metamagic SP).
    if (configureSpellCast(action, slot, ridesPip, undefined, execution)) return;

    // Variable-cost (pool) action → prompt for the amount, THEN commit.
    if (action.costTracker && action.costTrackerIsPool && !action.trackerCost) {
      const tracker = trackerMap.get(action.costTracker);
      if (tracker) {
        setPendingPoolSpend({
          kind: "commit",
          characterId: character?.id,
          action,
          slot,
          execution,
        });
        setPoolSpendRequest({
          featureName: action.name,
          unit: action.costTrackerUnit ?? "uses",
          max: Math.max(1, tracker.total - tracker.used),
        });
        return;
      }
    }

    // S6 — alternate payment: when the action declares more than one legal way to
    // pay (a primary cost PLUS an `alternateCost`), open the payment picker so the
    // tap offers EVERY legal payment (Wild Companion: a Wild Shape use OR a slot;
    // a Psi Warrior maneuver: its tracker OR a Psionic Energy Die). One option →
    // skip the picker and commit it directly.
    if (costOptions.length > 1) {
      setPaymentRequest({
        characterId: character?.id,
        action,
        slot,
        options: costOptions,
        execution,
      });
      return;
    }

    void commitIntoSlot(action, slot, undefined, execution);
  }

  // S6 — commit a chosen alternate payment: remap the action's cost fields to the
  // picked payment, then route through the ONE `commitIntoSlot` (deduct + undo +
  // toast + concentration). Fire-and-forget — `commitIntoSlot` awaits the
  // concentration-break gate internally.
  function commitPayment(
    action: ResolvedAction,
    slot: EconomySlot,
    cost: ActionCostOption["cost"],
    execution: ActionExecution
  ) {
    void commitIntoSlot(actionWithCost(action, cost), slot, undefined, execution);
  }

  // Handle reaction use (immediate commit, not part of turn queue). Async — the
  // concentration-break gate (D24) is a promise-based confirm dialog.
  async function handleUseReaction(
    action: ResolvedAction,
    onCommitted?: ResolutionApply,
    cast?: {
      option: CastCommitOption;
      metamagicIds: ReadonlyArray<string>;
    },
    /** A use on a roll already rolled (Cutting Words), as the dialog planned it. */
    rollPlan?: RollReactionPlan
  ) {
    if (!guardActionState(action)) return;
    const expendsSpellSlot =
      action.source === "spell" &&
      (cast ? castOptionExpendsSpellSlot(cast.option) : action.costsSlot);
    if (expendsSpellSlot && !spellSlotExpenditureAvailable()) {
      showSpellSlotExpenditureLimit();
      return;
    }
    const stagedResolution = pendingResolutionRef.current;
    pendingResolutionRef.current = onCommitted
      ? {
          actionId: action.id,
          apply: onCommitted,
          outcomes:
            stagedResolution?.actionId === action.id ? stagedResolution.outcomes : [],
          ...(stagedResolution?.actionId === action.id && stagedResolution.occurrenceId
            ? { occurrenceId: stagedResolution.occurrenceId }
            : {}),
          ...(stagedResolution?.actionId === action.id && stagedResolution.targets
            ? { targets: stagedResolution.targets }
            : {}),
        }
      : null;
    // A spent reaction DISABLES every reaction CTA ("Used" — the CTA grammar),
    // so this is unreachable from the UI — a silent defensive bail ("never
    // trust the view"), not a redundant "already used" toast. Outside a fight the
    // reaction is only logged: it never spends, so it never waits for End Turn.
    const fight = inEncounter();
    if (fight && useCombatStore.getState().reactionUsed) return;
    if (!(await confirmConcentrationBreak(action))) return;
    if (expendsSpellSlot && !spellSlotExpenditureAvailable()) {
      showSpellSlotExpenditureLimit();
      return;
    }
    const reactionItemPayment = castItemPayment(action, cast?.option);
    const preparedResource = reactionItemPayment
      ? await itemResourceCommands?.prepare(
          itemResourceSpend(reactionItemPayment.payment, reactionItemPayment.amount),
          reactionItemPayment.label
        )
      : undefined;
    if (reactionItemPayment && (!itemResourceCommands || !preparedResource)) return;
    const resourceCycle =
      itemResourceCommands && preparedResource
        ? createItemResourcePaymentCycle(itemResourceCommands, preparedResource)
        : null;
    const applyResolution = pendingResolutionFor(action);
    // A use on a roll already rolled says the die to roll at the table.
    const rollCopy = rollPlanCopy(rollPlan);
    const message = rollCopy
      ? t(rollCopy.key, {
          ...rollCopy.values,
          name: action.name,
          roll: t(rollCopy.rollKey).toLowerCase(),
        })
      : t("combat.reactionToast", { name: action.name });
    const rollTarget = rollPlan?.target?.id;
    // Register on the undo stack: `execute` marks the reaction used, deducts the
    // resource, applies concentration + any while-active buff, and logs the row,
    // returning the combined reverse. Redo re-runs the SAME resolved reaction.
    if (
      registerUndoableToast(
        { message },
        reactionCommit(action, {
          cast,
          fight,
          expendsSpellSlot,
          resourceCycle,
          applyResolution,
          rollTarget,
        }),
        { turnScoped: fight }
      ) === null
    )
      return;
    clearPendingResolution(action);
  }

  /**
   * One reaction use, as an undo entry's `execute`: it marks the Reaction used (in a
   * fight), pays, lights the reaction's state and logs it, and returns the combined
   * reverse (null when a guard refuses, with nothing spent). The reaction list's
   * `handleUseReaction` registers it after its own questions; the offer after a hit
   * (`reactToHit`) runs it inside its own single undo.
   */
  function reactionCommit(
    action: ResolvedAction,
    ctx: {
      cast: { option: CastCommitOption; metamagicIds: ReadonlyArray<string> } | undefined;
      fight: boolean;
      expendsSpellSlot: boolean;
      resourceCycle: ReturnType<typeof createItemResourcePaymentCycle> | null;
      applyResolution: ReturnType<typeof pendingResolutionFor>;
      rollTarget: string | undefined;
    }
  ): () => UndoApplier | null {
    const { cast, fight, expendsSpellSlot, resourceCycle, applyResolution, rollTarget } =
      ctx;
    const outcomeOccurrenceId = applyResolution?.occurrenceId;
    return () => {
      if (!guardActionState(action)) return null;
      if (expendsSpellSlot && !spellSlotExpenditureAvailable()) return null;
      if (refusedSpeech(action, cast?.metamagicIds)) return null;
      if (
        cast
          ? !castOptionAffordable(cast.option) || !metamagicAffordable(cast.metamagicIds)
          : !actionPaymentAffordable(action)
      ) {
        return null;
      }
      // One causal undo for the reaction (item 4): payment, slot-cast count, the
      // spent reaction, concentration, the lit state and the log line. A step that
      // refuses half-way rolls back through the same seal.
      const seal = beginCausalUndo();
      const rollback = (): null => {
        seal?.()?.();
        return null;
      };
      const resourceCommit = resourceCycle?.apply() ?? null;
      if (resourceCycle && !resourceCommit) return rollback();
      if (expendsSpellSlot && !commitSpellSlotExpenditure()) return rollback();
      if (
        fight &&
        !markReactionUsed(action.id, outcomeOccurrenceId, applyResolution?.outcomes)
      ) {
        return rollback();
      }
      const characterStore = useCharacterStore.getState();
      // Resolve the slot pool once (normal vs Pact for a pure Warlock). A bare
      // tracker cost an item resource already pays is not spent twice.
      const bareSpend = cast
        ? null
        : bareActionSpend(characterStore.character?.character.spellSlots ?? [], action);
      const spends = cast
        ? castOptionSpends(cast.option, cast.metamagicIds)
        : bareSpend && !(bareSpend.kind === "tracker" && action.resourcePayment)
          ? [bareSpend]
          : [];
      paySpends(spends);
      // Store the spell's STABLE id (golden rule 7); a custom spell stamps its
      // name behind the `custom:` marker, never a bare SRD name.
      const castLevel =
        cast?.option.level ?? action.slotLevel ?? action.spellLevel ?? undefined;
      // Casting is an act, a reaction spell too (Shield from hiding is Verbal).
      endStatesOnActsOf(action);
      applyActionConcentration(action, castLevel);
      // S1 — a REACTION-cast while-active BUFF spell (Shield's +5 AC) ESTABLISHES
      // its standing state on use.
      const targets = applyResolution?.targets ?? (rollTarget ? [rollTarget] : []);
      activateActionState(
        withMetamagicDuration(
          withSelfRecipient(action, targets, selfCombatantId()),
          cast?.metamagicIds ?? []
        ),
        castLevel
      );
      // A STRUCTURED reaction-use line (always the reaction slot → red row).
      characterStore.logEvent({
        kind: "reaction-use",
        action: action.nameLoc,
        effect: logTypeForAction(action),
        ...(targets.length > 0 ? { targets: [...targets] } : {}),
      });
      applyOnCastRegains(action.spellId, expendedSlotLevel(cast?.option, spends));
      const undo = seal?.() ?? null;
      const undoStandings = leaveStandings(action, castLevel, targets);
      return withResolutionUndo(
        () => {},
        applyResolution,
        () => {
          const done = undo ? undo() : true;
          if (done) undoStandings?.();
          return done;
        }
      );
    };
  }

  /**
   * A reaction picked on the offer after a hit (#1330), as ONE undo step. The hit is
   * taken back, the reaction is used as from the reaction list (`reactionCommit`), and
   * the same hit is entered again: a lit Uncanny Dodge halves it as it lands, and a
   * Shield then asks whether the attack still hits. Everything the hit brought (its
   * Concentration save, temporary HP spent, a fall to 0) follows the paths that made it.
   */
  function reactToHit(actionId: string): void {
    const offer = useHitReactionOfferStore.getState().offer;
    const doc = useCharacterStore.getState().character;
    if (!offer || offer.shield || !doc || offer.characterId !== doc.id) return;
    const choice = offer.choices.find((c) => c.actionId === actionId);
    const action = localizeActions(doc, locale).find((a) => a.id === actionId);
    if (!choice || !action) return;
    const fight = inEncounter();
    if (fight && useCombatStore.getState().reactionUsed) return;
    const expendsSpellSlot = action.source === "spell" && action.costsSlot;
    const seal = beginCausalUndo();
    const rollback = (): void => {
      seal?.()?.();
    };
    if (!offer.undoHit()) {
      staleHitOffer(offer.id);
      return;
    }
    if (expendsSpellSlot && !spellSlotExpenditureAvailable()) {
      rollback();
      showSpellSlotExpenditureLimit();
      return;
    }
    const reacted = reactionCommit(action, {
      cast: undefined,
      fight,
      expendsSpellSlot,
      resourceCycle: null,
      applyResolution: null,
      rollTarget: undefined,
    })();
    const undoHit = reacted ? offer.replayHit() : null;
    const restore = undoHit ? (seal?.() ?? null) : null;
    if (!undoHit || !restore) {
      rollback();
      staleHitOffer(offer.id);
      return;
    }
    const live = useCharacterStore.getState().character;
    const shield =
      choice.kind === "raise-ac" && live
        ? { ac: sheetNumbers(live).ac.total, name: action.name }
        : null;
    setHitReactionOffer(shield ? { ...offer, undoHit, shield } : null);
    const message = shield
      ? t("combat.hitReaction.shieldToast", { name: action.name, ac: shield.ac })
      : t("combat.hitReaction.halvedToast", {
          name: action.name,
          taken: halvedHit(offer.amount).taken,
          amount: offer.amount,
        });
    registerUndoableResult(
      { message },
      () => {
        const ok = restore();
        if (ok) setHitReactionOffer(offer);
        return ok;
      },
      () => reactToHit(actionId),
      { turnScoped: fight }
    );
  }

  /** «It misses» after Shield: the whole hit comes back, with what it brought. One undo. */
  function attackMisses(): void {
    const offer = useHitReactionOfferStore.getState().offer;
    if (!offer?.shield) return;
    const seal = beginCausalUndo();
    const restore = offer.undoHit() ? (seal?.() ?? null) : null;
    if (!restore) {
      staleHitOffer(offer.id);
      return;
    }
    setHitReactionOffer(null);
    registerUndoableResult(
      {
        message: t("combat.hitReaction.missToast", {
          name: offer.shield.name,
          amount: offer.amount,
        }),
      },
      () => {
        const ok = restore();
        if (ok) setHitReactionOffer(offer);
        return ok;
      },
      attackMisses,
      { turnScoped: inEncounter() }
    );
  }

  /** The sheet changed since the hit (a save rolled, a heal): the offer can't settle it. */
  function staleHitOffer(offerId: string): void {
    closeHitReactionOffer(offerId);
    showToast({ message: t("combat.hitReaction.staleToast"), duration: 4000 });
  }

  // Spend a CONSUMABLE on-hit rider on an attack — debit its backing resource
  // ONCE, log the spend, surface a 5s undo toast (the same immediate-commit-with-
  // undo model an action commit uses). Display-only riders (no `spend`) never
  // reach here (the card renders them static); the engine never auto-spends
  // (override-first) — this tap IS the explicit commit. The debit is the inverse-
  // applier's exact partner, so undo restores precisely what was spent.
  function spendRider(action: ResolvedAction, rider: RiderVM) {
    const spend = rider.spend;
    if (!spend) return;
    // The rider's semantic effect → the log glyph (extra damage → red Sword,
    // on-hit heal → green Heart). No economy slot — a rider rides a committed
    // attack, so the log row takes its semantic hue.
    const effect = rider.kind === "heal" ? "heal" : "damage";
    const message = t("combatLog.riderUse", {
      rider: rider.source,
      name: action.name,
    });
    // The availability guard lives INSIDE `execute` (returning null on a legal
    // bail), so redo re-validates it too — never trusting the history (§1.1). The
    // bail reason travels out on a holder object (a captured `let` would be narrowed
    // to its initial value by the closure-blind flow analysis).
    const bail: { message: string | null } = { message: null };
    const fight = inEncounter();
    if (
      registerUndoableToast(
        { message },
        () => {
          if (!guardLifeState()) return null;
          const cs = useCharacterStore.getState();
          // A once-per-turn rider claims the turn for its feature (Hand of Harm): a
          // second tap, or after the feature's own card, spends nothing.
          const onceKey =
            rider.oncePerTurn && fight ? riderFeatureKey(rider.sourceLoc) : undefined;
          if (onceKey && featureUsedThisTurn(turnEntryIds(), onceKey)) {
            bail.message = t("combat.oncePerTurnTaken", { name: rider.source });
            return null;
          }
          const claim = onceKey
            ? useCombatStore.getState().selectAction({
                id: oncePerTurnEntry(onceKey),
                name: rider.source,
                slot: "free",
              })
            : false;
          let undoDebit: () => void;
          if (
            spend.kind === "tracker" &&
            !spendsOncePerTurnUse(trackerRecovery(spend.trackerId), fight)
          ) {
            // A once-per-turn use outside a fight: logged, not spent.
            undoDebit = () => {};
          } else if (spend.kind === "tracker") {
            const trackerId = spend.trackerId;
            if (!liveTrackerAffordable(trackerId, 1)) {
              bail.message = t("combat.noUsesRemaining");
              return null;
            }
            cs.useTracker(trackerId, 1);
            undoDebit = () => useCharacterStore.getState().restoreTracker(trackerId, 1);
          } else {
            // Hit-die spend (Lifedrinker) — clamp to the live Hit-Die pool.
            const doc = cs.character;
            if (!doc) return null;
            const prevUsed = doc.session.hitDice.used;
            if (hitDiceLeft(doc.character, doc.session) === 0) {
              bail.message = t("combat.noHitDiceRemaining");
              return null;
            }
            cs.updateSession({ hitDice: { used: prevUsed + 1 } });
            undoDebit = () =>
              useCharacterStore.getState().updateSession({ hitDice: { used: prevUsed } });
          }
          // Log the rider spend as a STRUCTURED event — capture the id so the reverse
          // removes EXACTLY this line.
          const loggedId = cs.logEvent({
            kind: "rider-use",
            action: action.nameLoc,
            rider: rider.sourceLoc,
            effect,
          });
          return () => {
            undoDebit();
            useCharacterStore.getState().removeLogEntry(loggedId);
            if (claim && onceKey)
              useCombatStore.getState().deselectAction(oncePerTurnEntry(onceKey));
          };
        },
        { turnScoped: fight }
      ) === null
    ) {
      if (bail.message) showToast({ message: bail.message, duration: 2000 });
      return;
    }
  }

  /** Every entry the turn holds, in any slot. */
  function turnEntryIds(): string[] {
    const { selected } = useCombatStore.getState();
    return [...selected.action, ...selected.bonus, ...selected.free].map((a) => a.id);
  }

  // S6 — apply a Rogue Cunning Strike option on an attack: debit the once-per-turn
  // Sneak Attack USE (the `rogue-sneak-attack` tracker, total 1) ONCE, log the
  // choice as a STRUCTURED rider-use event, and surface a 5s undo toast (the same
  // immediate-commit-with-undo model). The dice "cost" is the price the player
  // applies when rolling (no dice, ever) — the engine spends only the use. The
  // card disables an illegal option, but never trust the view: guard the live use.
  function applyCunningStrike(action: ResolvedAction, option: CunningStrikeVM) {
    const message = t("combat.cunningStrikeAppliedToast", {
      option: option.name,
      name: action.name,
    });
    // Outside a fight the once-per-turn use is only logged, never spent.
    const fight = inEncounter();
    const spends = spendsOncePerTurnUse(trackerRecovery(SNEAK_ATTACK_TRACKER_ID), fight);
    if (
      registerUndoableToast(
        { message },
        () => {
          if (!guardLifeState()) return null;
          const cs = useCharacterStore.getState();
          // The once-per-turn use is the ONLY bail reason — a depleted tracker.
          if (spends && !liveTrackerAffordable(SNEAK_ATTACK_TRACKER_ID, 1)) return null;
          if (spends) cs.useTracker(SNEAK_ATTACK_TRACKER_ID, 1);
          const loggedId = cs.logEvent({
            kind: "rider-use",
            action: action.nameLoc,
            rider: option.nameLoc,
            effect: "damage",
          });
          return () => {
            if (spends)
              useCharacterStore.getState().restoreTracker(SNEAK_ATTACK_TRACKER_ID, 1);
            useCharacterStore.getState().removeLogEntry(loggedId);
          };
        },
        { turnScoped: fight }
      ) === null
    ) {
      showToast({ message: t("combat.noUsesRemaining"), duration: 2000 });
      return;
    }
  }

  // End Turn — PURE BOOKKEEPING (immediate-commit model). Resources were already
  // deducted when each action was used. SOLO it advances the local round (endTurn
  // folds round++ WITH the economy reset) and finalizes this turn's per-slot undos,
  // surfacing a 5s undo toast so a mis-tap restores the round + spent economy in one
  // go. ENCOUNTER (C5) it ADVANCES the shared turn pointer ONLY — the per-turn
  // economy resets at the START of your NEXT turn (when the shared pointer lands back
  // on your PC; the `useCombatStatusStore` subscription above), not here, so it is
  // robust even if you never formally End Turn (the DM advances you, you go AFK).
  // End Turn: the sequence is `runEndTurn` (lib/play/end-turn); this wires its
  // ports to the stores, the shared turn and this provider's toasts and prompt.
  function handleEndTurn() {
    // End Turn in the moments before this character's fight reaches the sheet would end
    // a solo turn the fight doesn't have (the round goes up, the solo turn's ends fire).
    // It waits for the fight like any turn action; still pending, nothing ends.
    const doc = useCharacterStore.getState().character;
    if (doc && fightContext(doc.id) === "pending") {
      usePartyRosterStore.setState({ castWaiting: END_TURN_WAITING });
      void fightSettledSoon(doc.id).then((known) => {
        usePartyRosterStore.setState({ castWaiting: null });
        if (!known) {
          showToast(unreadNotice(t));
          return;
        }
        endTurnSettled();
      });
      return;
    }
    endTurnSettled();
  }

  function endTurnSettled() {
    endTurnWithStores({
      setMaintenancePrompts,
      announce: (sourceIds) => {
        for (const sourceId of sourceIds) {
          showToast({
            message: t("combatLog.effectExpired", {
              name: grantSourceLabel(sourceId, locale),
            }),
            duration: 4000,
          });
        }
      },
      readiedSpellLost: announceReadiedSpellLost,
      registerUndo: (round, reverse, replay) =>
        registerUndoableResult(
          { message: t("combat.endTurnToast", { round }) },
          reverse,
          replay,
          { turnScoped: true }
        ),
    });
  }

  // Pool-spend confirm. A plain pool commits now; a dice-healing pool turns the
  // selected dice into a concrete roll formula and continues to target review.
  function commitPreparedAction(
    defaultAction: ResolvedAction,
    execution: ActionExecution = TURN_EXECUTION
  ): PreparedCommit {
    return (afterCommit, artifact) => {
      const action = artifact?.action ?? defaultAction;
      pendingResolutionRef.current = {
        actionId: action.id,
        apply: afterCommit,
        ...(artifact?.outcomeOccurrenceId
          ? { occurrenceId: artifact.outcomeOccurrenceId }
          : {}),
        outcomes: artifact?.outcomes ?? [],
        ...(artifact?.targets ? { targets: artifact.targets } : {}),
      };
      return action.type === "reaction"
        ? void handleUseReaction(action, afterCommit)
        : handleSelect(action, afterCommit, execution);
    };
  }

  function handlePoolSpendConfirm(amount: number) {
    const pending = pendingPoolSpend;
    setPendingPoolSpend(null);
    setPoolSpendRequest(null);
    if (!pending || !canUseCharacter(pending.characterId)) return;
    if (pending.kind === "commit") {
      void commitIntoSlot(pending.action, pending.slot, amount, pending.execution);
      return;
    }
    const die = pending.action.summary.die;
    if (!die) return;
    const prepared: ResolvedAction = {
      ...pending.action,
      trackerCost: amount,
      summary: {
        ...pending.action.summary,
        healApply: { dice: `${amount}${die}`, bonus: 0 },
      },
    };
    pending.onPrepared(prepared, commitPreparedAction(prepared));
  }

  // Pool spend cancel — dismiss the prompt; nothing was committed.
  function handlePoolSpendCancel() {
    setPendingPoolSpend(null);
    setPoolSpendRequest(null);
  }

  // S4 — Arcane Recovery confirm: restore the chosen slots + debit the use in one
  // undoable flow (the picker already enforced the ⌈level/2⌉ cap).
  function handleArcaneRecoveryConfirm(slotLevels: number[]) {
    const characterId = arcaneRecoveryRequest?.characterId;
    setArcaneRecoveryRequest(null);
    if (!canUseCharacter(characterId) || slotLevels.length === 0) return;
    const count = slotLevels.length;
    const totalLevels = slotLevels.reduce((a, b) => a + b, 0);
    const message = t("combat.arcaneRecoveryToast", { count, levels: totalLevels });
    // `applyArcaneRecovery` mutates and returns its exact restore closure — the
    // `execute` the stack re-runs on redo (same chosen slots, deterministic).
    if (
      registerUndoableToast(
        { message },
        () => {
          if (!canUseCharacter(characterId) || !guardLifeState()) return null;
          const live = useCharacterStore.getState().character;
          if (!live || !liveTrackerAffordable(ARCANE_RECOVERY_FEATURE_ID, 1)) return null;
          if (
            !validateArcaneRecoveryPlan(
              classEntryLevel(live.character, "wizard"),
              slotLevels
            ).ok
          )
            return null;
          const remaining = new Map(
            live.character.spellSlots
              .filter((row) => !row.pactMagic)
              .map((row) => [
                row.level,
                live.session.spellSlots[slotUsageKey(row)]?.used ?? 0,
              ])
          );
          for (const level of slotLevels) {
            const used = remaining.get(level) ?? 0;
            if (used < 1) return null;
            remaining.set(level, used - 1);
          }
          return useCharacterStore
            .getState()
            .applyArcaneRecovery(slotLevels, ARCANE_RECOVERY_FEATURE_ID);
        },
        { turnScoped: true }
      ) === null
    )
      return;
  }

  // D4/S9 — resolve a spell chosen from a feature/item pool into the SAME
  // full-fidelity spell action every ordinary cast uses. The projection only
  // marks the chosen spell prepared in memory; it never mutates the build. Target
  // review then runs before the shared cast commit atomically claims economy,
  // spends the exact pool cost, records concentration/log state, applies effects,
  // and returns one undo for the whole act.
  function handleDivineInterventionCast(spellId: string) {
    const request = freeCastFromListRequest;
    if (
      request?.characterId !== useCharacterStore.getState().character?.id ||
      useCharacterStore.getState().readonly
    ) {
      setFreeCastFromListRequest(null);
      return;
    }
    setFreeCastFromListRequest(null);
    if (!request || !character) return;
    const { pool: requestedPool, opener, onPrepared } = request;
    const liveCharacter = useCharacterStore.getState().character;
    if (!liveCharacter) return;
    // Wish duplicates a spell for nothing more than the Wish cast already spent.
    const wish = requestedPool.sourceId === WISH_ID;
    const pool = wish
      ? wishDuplicatePool()
      : resolveFreeCastFromList(liveCharacter).find(
          (entry) => entry.sourceId === requestedPool.sourceId
        );
    if (!pool || !pool.spellIds.includes(spellId)) return;
    const cost = pool.costBySpell[spellId];
    if (cost === undefined) return;
    if (cost > pool.remaining) {
      showToast({ message: t("combat.noUsesRemaining"), duration: 2000 });
      return;
    }

    const existingSpell = liveCharacter.character.spells.find(
      (spell): spell is SrdSpellRef => !isCustomSpell(spell) && spell.srdId === spellId
    );
    const preparedSpell = {
      ...(existingSpell ?? { srdId: spellId }),
      prepared: true,
      ...(pool.casterAbility ? { spellAbilityOverride: pool.casterAbility } : {}),
    };
    const projectedSpells = existingSpell
      ? liveCharacter.character.spells.map((spell) =>
          spell === existingSpell ? preparedSpell : spell
        )
      : [...liveCharacter.character.spells, preparedSpell];
    const projected: typeof liveCharacter = {
      ...liveCharacter,
      character: { ...liveCharacter.character, spells: projectedSpells },
    };
    const baseAction = localizeActions(projected, locale).find(
      (action) => action.spellId === spellId && !action.summary.recurringUse
    );
    const spell = getSpellById(spellId);
    if (!baseAction || !spell) return;

    if (wish) {
      const option: CastLevelOption = {
        kind: "mastery",
        sourceName: localizeSrd("spell", WISH_ID, "name", locale),
        level: spell.level,
      };
      const action = actionForCastOption(
        { ...baseAction, costsSlot: false, slotLevel: undefined },
        option,
        spell.level
      );
      onPrepared(action, (afterCommit, artifact) => {
        const committedAction = artifact?.action ?? action;
        pendingResolutionRef.current = {
          actionId: committedAction.id,
          apply: afterCommit,
          ...(artifact?.outcomeOccurrenceId
            ? { occurrenceId: artifact.outcomeOccurrenceId }
            : {}),
          outcomes: artifact?.outcomes ?? [],
          ...(artifact?.targets ? { targets: artifact.targets } : {}),
        };
        void commitCastOption(
          committedAction,
          getEconomySlot(committedAction),
          option,
          [],
          false,
          { ...TURN_EXECUTION, withoutComponents: true }
        );
      });
      return;
    }
    const option: CastLevelOption = {
      kind: "free-cast",
      sourceId: pool.payment?.kind === "tracker" ? pool.payment.trackerId : pool.sourceId,
      ...(pool.payment ? { payment: pool.payment } : {}),
      attributionSourceId: pool.sourceId,
      sourceName: pool.itemId
        ? localizeSrd("magic-item", pool.itemId, "name", locale)
        : grantSourceLabel(pool.sourceId, locale),
      level: spell.level,
      remaining: pool.remaining,
      total: pool.charges,
      recovery: pool.recovery,
      cost,
      ...(cost !== 1 ? { explicitCost: true as const } : {}),
      ...(pool.castOverrides ? { castOverrides: pool.castOverrides } : {}),
    };
    const action = actionForCastOption(
      {
        ...baseAction,
        type: opener.type,
        costsSlot: false,
        costTracker:
          pool.payment?.kind === "item-resource"
            ? undefined
            : pool.payment?.kind === "tracker"
              ? pool.payment.trackerId
              : pool.trackerId,
        ...(pool.payment?.kind === "item-resource"
          ? { resourcePayment: pool.payment, resourceCost: cost }
          : {}),
        costTrackerIsPool: true,
        trackerCost: cost,
      },
      option,
      spell.level
    );
    onPrepared(action, (afterCommit, artifact) => {
      const committedAction = artifact?.action ?? action;
      pendingResolutionRef.current = {
        actionId: committedAction.id,
        apply: afterCommit,
        ...(artifact?.outcomeOccurrenceId
          ? { occurrenceId: artifact.outcomeOccurrenceId }
          : {}),
        outcomes: artifact?.outcomes ?? [],
        ...(artifact?.targets ? { targets: artifact.targets } : {}),
      };
      void commitCastOption(committedAction, getEconomySlot(opener), option);
    });
  }

  // USE-APPLIES (Task 2) — keep an unmaintained state active (dismiss its
  // prompt); the override-first default that honors off-app maintenance.
  function keepMaintainedEffect(activeKey: string) {
    setMaintenancePrompts((prev) => prev.filter((e) => e.activeKey !== activeKey));
  }

  // End an unmaintained state now: clear its `activeFeatures` toggle (so every
  // while-active grant drops) and dismiss the prompt. Undoable via toast.
  function endMaintainedEffect(activeKey: string) {
    setMaintenancePrompts((prev) => prev.filter((e) => e.activeKey !== activeKey));
    endMaintainedState(activeKey, t);
  }

  function prepareResolution(
    action: ResolvedAction,
    onPrepared: (action: ResolvedAction, commit: PreparedCommit) => void,
    execution: ActionExecution = TURN_EXECUTION
  ): void {
    if (!guardActionState(action)) return;
    const slot = getEconomySlot(action);
    const ridesPip = execution.consumesTurnEconomy && isPipAttack(action);
    if (action.castPoolSourceId && character) {
      const pool = resolveFreeCastFromList(character).find(
        (entry) => entry.sourceId === action.castPoolSourceId
      );
      if (pool) {
        setFreeCastFromListRequest({
          characterId: character.id,
          pool,
          opener: action,
          onPrepared,
        });
        return;
      }
    }
    if (
      action.summary.poolSpendEffect === "healing" &&
      action.costTracker &&
      action.costTrackerIsPool &&
      action.costTrackerUnit === "dice" &&
      !action.trackerCost &&
      action.summary.die
    ) {
      const tracker = trackerMap.get(action.costTracker);
      if (tracker) {
        setPendingPoolSpend({
          kind: "prepare",
          characterId: character?.id,
          action,
          onPrepared,
        });
        setPoolSpendRequest({
          featureName: action.name,
          unit: action.costTrackerUnit,
          max: Math.max(1, tracker.total - tracker.used),
        });
        return;
      }
    }
    if (
      configureSpellCast(
        action,
        slot,
        ridesPip,
        (finalAction, option, metamagicIds) =>
          onPrepared(finalAction, (afterCommit, artifact) => {
            const committedAction = artifact?.action ?? finalAction;
            pendingResolutionRef.current = {
              actionId: committedAction.id,
              apply: afterCommit,
              ...(artifact?.outcomeOccurrenceId
                ? { occurrenceId: artifact.outcomeOccurrenceId }
                : {}),
              outcomes: artifact?.outcomes ?? [],
              ...(artifact?.targets ? { targets: artifact.targets } : {}),
            };
            void commitCastOption(
              committedAction,
              slot,
              option,
              metamagicIds,
              ridesPip,
              execution
            );
          }),
        execution
      )
    )
      return;

    onPrepared(action, commitPreparedAction(action, execution));
  }

  /** After a Wish cast: pick any spell of level 8 or lower and cast it, no slot. */
  function duplicateWithWish(): void {
    const live = useCharacterStore.getState();
    if (!character || live.readonly || live.character?.id !== character.id) return;
    const opener = localizeActions(live.character, locale).find(
      (action) => action.spellId === WISH_ID
    );
    if (!opener) return;
    setFreeCastFromListRequest({
      characterId: character.id,
      pool: wishDuplicatePool(),
      opener,
      onPrepared: askTargetsThenCommit,
    });
  }

  /** A type-limited spell with no such creature in the fight: say why nobody is
   *  offered (the cast still goes on, its save asked on the row). */
  function sayNoLegalTarget(action: ResolvedAction, roster: TargetRoster): void {
    const types = noLegalTargetTypes(action, roster);
    if (!types) return;
    showToast({
      message: t("combat.noLegalTarget", {
        types: types.map((type) => t(`srd.creatureType_${type}`)).join(" / "),
      }),
      duration: 4000,
    });
  }

  function executeAction(action: ResolvedAction, intent?: ExecuteActionIntent): void {
    const doc = useCharacterStore.getState().character;
    // Every turn action enters here. While this character's fight context is pending
    // (the shell hasn't read the campaigns yet, or the pip lists its fight whose live
    // status hasn't arrived), an action would count on a no-fight turn and land where no
    // fight is (a buff on the campaign clock); the fight's arrival would then reset the
    // turn, and the Action comes back (classic rehearsal, 2026-11-13). So it waits, its
    // row busy; still pending after the one wait, nothing is spent and a toast says why.
    if (doc && fightContext(doc.id) === "pending") {
      usePartyRosterStore.setState({ castWaiting: action.id });
      void fightSettledSoon(doc.id).then((known) => {
        usePartyRosterStore.setState({ castWaiting: null });
        if (!known) {
          showToast(unreadNotice(t));
          return;
        }
        executeSettled(action, intent);
      });
      return;
    }
    executeSettled(action, intent);
  }

  function executeSettled(action: ResolvedAction, intent?: ExecuteActionIntent): void {
    const doc = useCharacterStore.getState().character;
    // The classic sheet asks which weapon a binding names (a screen that draws its
    // own prompts asks before calling, and passes the weapon).
    if (renderPrompts && !intent?.weapon && doc) {
      const step = weaponPickStep(doc, action, locale);
      if (step.kind === "bind") {
        executeSettled(action, { ...intent, weapon: step.weapon });
        return;
      }
      if (step.kind === "ask") {
        setWeaponPickRequest({ action, intent, picks: step.picks });
        return;
      }
    }
    const base = executionFor(action, intent?.ritual === true, inEncounter());
    if (!base) return;
    // The weapon the cast names, and whom its area spares, ride the execution down.
    const execution = {
      ...base,
      ...(intent?.weapon
        ? {
            weaponBinding: {
              weapon: intent.weapon,
              ...(intent.damageType ? { damageType: intent.damageType } : {}),
            },
          }
        : {}),
      ...(intent?.spared ? { spared: intent.spared } : {}),
    };
    const executable = execution.ritual ? asRitualAction(action) : action;
    prepareResolution(executable, askTargetsThenCommit, execution);
  }

  /** The «Su chi?» step, then the commit. Out of a fight, a state left on its recipient
   *  offers the party (read before the action ran, `executeAction`'s wait). */
  function askTargetsThenCommit(prepared: ResolvedAction, commit: PreparedCommit): void {
    // The party and the fight are already read: `executeAction` waited for them.
    const roster = targetRoster();
    const step = targetStepFor(prepared, roster);
    if (!step) {
      sayNoLegalTarget(prepared, roster);
      commit(() => undefined, { action: prepared });
      return;
    }
    setTargetRequest({ characterId: character?.id, action: prepared, step, commit });
  }

  /** This player's combatant id: the live encounter's, else the uid-derived one. */
  /** The round this sheet is in: the shared encounter's, else the solo counter. */
  function currentRound(): number {
    const status = sheetEncounter(
      useCombatStatusStore.getState().status,
      useCharacterStore.getState().character?.id ?? null
    );
    return status?.round ?? useCombatStore.getState().round;
  }

  /** The readied spell as a castable action at the level it was cast with. */
  function readiedAction(): ResolvedAction | null {
    const doc = useCharacterStore.getState().character;
    const spellId = doc?.session.concentration;
    if (!doc?.session.readiedSpell || !spellId) return null;
    const spell = getSpellById(spellId);
    const base = spell
      ? localizeActions(doc, locale).find(
          (action) => action.spellId === spellId && !action.summary.recurringUse
        )
      : undefined;
    if (!spell || !base) return null;
    return actionAtCastLevel(
      base,
      spell,
      doc.session.concentrationCastLevel ?? spell.level
    );
  }

  /**
   * Release the readied spell with the Reaction (2024 Ready): the Reaction is spent,
   * the release is logged, a spell that needs no Concentration lets it go, and the
   * spell's follow-ups (the damage tray) open on the targets the cast picked. One undo.
   */
  function releaseReadiedSpell(): void {
    const doc = useCharacterStore.getState().character;
    const action = readiedAction();
    if (!doc || !action || useCombatStore.getState().reactionUsed) return;
    const targets = readiedTargets(doc);
    registerUndoableToast(
      { message: t("combat.readiedSpellReleasedToast", { name: action.name }) },
      () => {
        const live = useCharacterStore.getState();
        if (!live.character?.session.readiedSpell || live.readonly) return null;
        if (!markReactionUsed(READIED_SPELL_REACTION_ID)) return null;
        const loggedId = live.logEvent({
          kind: "reaction-use",
          action: action.nameLoc,
          effect: logTypeForAction(action),
          ...(targets.length > 0 ? { targets } : {}),
          released: true,
        });
        let restoreConcentration: (() => void) | undefined;
        const concentrationLogIds = releaseKeepsConcentration(live.character.session)
          ? []
          : live.setConcentration("", {
              undoable: false,
              captureUndo: (undo) => {
                restoreConcentration = undo;
              },
            });
        const undoDrop = restoreConcentration
          ? null
          : useCharacterStore.getState().setReadiedSpell(undefined);
        offerFollowUps(action, targets, loggedId);
        return () => {
          undoDrop?.();
          restoreConcentration?.();
          const current = useCharacterStore.getState();
          for (const id of [loggedId, ...concentrationLogIds]) current.removeLogEntry(id);
          useDamageTrayStore.getState().withdraw(loggedId);
          resetReaction();
        };
      },
      { turnScoped: false }
    );
  }

  /** A readied spell lost at the next turn's start, announced. */
  function announceReadiedSpellLost(spell: string): void {
    showToast({
      message: t("combat.readiedSpellLostToast", {
        name: concentrationLabel(spell, locale),
      }),
      duration: 4000,
    });
  }

  function selfCombatantId(): string {
    const status = useCombatStatusStore.getState().status;
    const uid = useAuthStore.getState().user?.uid;
    return status?.myId ?? (uid ? `pc-${uid}` : "self");
  }

  function targetRoster(): TargetRoster {
    const status = useCombatStatusStore.getState().status;
    const doc = useCharacterStore.getState().character;
    const selfName = doc?.character.name ?? "";
    const selfPortrait = {
      selfPortraitUrl: doc?.portraitUrl ?? null,
      selfPortraitCrop: doc?.portraitCrop ?? null,
    };
    // Out of a fight in a campaign: the party, for a state left on its recipient.
    const party = !status ? usePartyRosterStore.getState().party : null;
    if (party && doc && party.characterId === doc.id) {
      return {
        selfId: party.selfId,
        selfName,
        ...selfPortrait,
        party: true,
        rows: party.members.map(({ ref, name, portraitUrl, portraitCrop }) => ({
          id: ref.combatantId,
          kind: "pc" as const,
          side: "ally" as const,
          name,
          portraitUrl: portraitUrl ?? null,
          portraitCrop: portraitCrop ?? null,
        })),
      };
    }
    return {
      selfId: selfCombatantId(),
      selfName,
      ...selfPortrait,
      rows: status?.view.rows ?? [],
    };
  }

  // The async reaction handler is exposed as a fire-and-forget `() => void` on
  // the API (its concentration-break confirm runs internally); `void` keeps the
  // promise from leaking through the void-typed contract.
  const api: TurnEconomyApi = {
    executeAction,
    prepareResolution,
    handleSelect,
    handleUseReaction: (action) => void handleUseReaction(action),
    commitRollReaction: (action, plan) =>
      void handleUseReaction(action, undefined, undefined, plan),
    spendRider,
    applyCunningStrike,
    handleEndTurn,
    maintenancePrompts,
    keepMaintainedEffect,
    endMaintainedEffect,
    releaseReadiedSpell,
    duplicateWithWish,
  };

  // Each open question, published for any screen to draw (src/features/character/center/playPromptStore).
  const castLevelRequest = castRequest
    ? {
        spellName: castRequest.action.name,
        ...(castRequest.action.spellId ? { spellId: castRequest.action.spellId } : {}),
        baseLevel: castRequest.baseLevel,
        options: castRequest.options,
        metamagic: castRequest.metamagic,
        sorceryRemaining: castRequest.sorceryRemaining,
        metamagicPerSpell: castRequest.metamagicPerSpell,
        upcast: castRequest.upcast,
      }
    : null;
  const confirmCastLevel: PlayPrompts["cast-level"]["onConfirm"] = (
    level,
    opt,
    metamagicIds
  ) => {
    if (
      castRequest &&
      castRequest.characterId === useCharacterStore.getState().character?.id &&
      !useCharacterStore.getState().readonly
    ) {
      const finalAction = actionForCastOption(castRequest.action, opt, level);
      if (castRequest.onConfigured)
        castRequest.onConfigured(finalAction, opt, metamagicIds);
      else
        void commitCastOption(
          finalAction,
          castRequest.slot,
          opt,
          metamagicIds,
          castRequest.ridesPip ?? false,
          castRequest.execution
        );
    }
    setCastRequest(null);
  };
  const targetPickRequest = targetRequest
    ? {
        actionName: targetRequest.action.name,
        isSpell: targetRequest.action.source === "spell",
        step: targetRequest.step,
        ...(targetRequest.action.spellId
          ? { spellId: targetRequest.action.spellId }
          : {}),
      }
    : null;
  const confirmTarget: PlayPrompts["target"]["onConfirm"] = (targets) => {
    const request = targetRequest;
    setTargetRequest(null);
    if (!request || !canUseCharacter(request.characterId)) return;
    const outcomeOccurrenceId = attackOccurrenceId(request.action, targets);
    request.commit(() => undefined, {
      action: request.action,
      targets,
      ...(outcomeOccurrenceId ? { outcomeOccurrenceId } : {}),
    });
  };
  const paymentPickRequest = paymentRequest
    ? {
        actionName: paymentRequest.action.name,
        rows: paymentRequest.options.map((opt, index) => ({
          index,
          label: paymentOptionLabel(opt.cost),
          remaining: paymentOptionRemaining(opt.cost),
          affordable: paymentAffordable(opt.cost),
          primary: opt.kind === "primary",
        })),
      }
    : null;
  const confirmPayment: PlayPrompts["payment"]["onConfirm"] = (index) => {
    const opt = paymentRequest?.options[index];
    if (paymentRequest && opt && canUseCharacter(paymentRequest.characterId)) {
      commitPayment(
        paymentRequest.action,
        paymentRequest.slot,
        opt.cost,
        paymentRequest.execution
      );
    }
    setPaymentRequest(null);
  };
  const castLevelPrompt: PlayPrompts["cast-level"] | null = castLevelRequest
    ? {
        request: castLevelRequest,
        onConfirm: confirmCastLevel,
        onCancel: () => setCastRequest(null),
      }
    : null;
  const poolSpendPrompt: PlayPrompts["pool-spend"] | null = poolSpendRequest
    ? {
        request: poolSpendRequest,
        onConfirm: handlePoolSpendConfirm,
        onCancel: handlePoolSpendCancel,
      }
    : null;
  const targetPrompt: PlayPrompts["target"] | null = targetPickRequest
    ? {
        request: targetPickRequest,
        onConfirm: confirmTarget,
        onCancel: () => setTargetRequest(null),
      }
    : null;
  const paymentPrompt: PlayPrompts["payment"] | null = paymentPickRequest
    ? {
        request: paymentPickRequest,
        onConfirm: confirmPayment,
        onCancel: () => setPaymentRequest(null),
      }
    : null;
  const arcaneRecoveryPrompt: PlayPrompts["arcane-recovery"] | null =
    arcaneRecoveryRequest
      ? {
          request: arcaneRecoveryRequest,
          onConfirm: handleArcaneRecoveryConfirm,
          onCancel: () => setArcaneRecoveryRequest(null),
        }
      : null;
  const divineInterventionPrompt: PlayPrompts["divine-intervention"] | null =
    freeCastFromListRequest
      ? {
          pool: freeCastFromListRequest.pool,
          locale,
          onCast: handleDivineInterventionCast,
          onCancel: () => setFreeCastFromListRequest(null),
        }
      : null;
  const formPickerPrompt: PlayPrompts["form-picker"] | null =
    formPickerSpellId !== null
      ? { spellId: formPickerSpellId, onClose: () => setFormPickerSpellId(null) }
      : null;
  usePublishPlayPrompt("cast-level", castLevelPrompt);
  usePublishPlayPrompt("pool-spend", poolSpendPrompt);
  usePublishPlayPrompt("target", targetPrompt);
  usePublishPlayPrompt("payment", paymentPrompt);
  usePublishPlayPrompt("arcane-recovery", arcaneRecoveryPrompt);
  usePublishPlayPrompt("divine-intervention", divineInterventionPrompt);
  usePublishPlayPrompt("form-picker", formPickerPrompt);
  const mixingPrompt = useMemo<PlayPrompts["potion-mixing"] | null>(
    () =>
      mixing
        ? {
            potions: mixing,
            onConfirm: (roll) => {
              setMixing(null);
              if (roll === null) return;
              const outcome = mixingOutcome(roll, undefined);
              registerUndoableToast(
                { message: t("combat.potionMixingLogged", { roll }) },
                () => {
                  const id = useCharacterStore.getState().logEvent({
                    kind: "potion-mixing",
                    roll,
                    potions: mixing,
                    ...(outcome ? { outcome } : {}),
                  });
                  return () => useCharacterStore.getState().removeLogEntry(id);
                },
                { turnScoped: false }
              );
            },
          }
        : null,
    [mixing, t]
  );
  usePublishPlayPrompt("potion-mixing", mixingPrompt);
  const [hitDiceOffer] = hitDiceOffers;
  const hitDicePrompt = ((): PlayPrompts["hit-point-dice"] | null => {
    if (!hitDiceOffer || !character) return null;
    const pool = hitDicePool(character.character);
    const next = () => setHitDiceOffers((now) => now.slice(1));
    return {
      ...hitDiceOffer,
      sizes: hitDiceLabel(pool).sizes,
      range: (count) => hitDiceTotalRange(pool, count),
      ...((floor) => (floor ? { floor } : {}))(
        aggregateCharacterGrants(character.character, character.session).hitDieFloor
      ),
      onCancel: next,
      onConfirm: (count, rolled) => {
        next();
        spendOfferedHitDice(hitDiceOffer, count, rolled);
      },
    };
  })();
  usePublishPlayPrompt("hit-point-dice", hitDicePrompt);
  const slotRecoveryPrompt = ((): PlayPrompts["slot-recovery"] | null => {
    if (!slotRecovery || !character) return null;
    return {
      ...slotRecovery,
      expended: character.character.spellSlots
        .filter((s) => !s.pactMagic)
        .map((s) => ({
          level: s.level,
          expended: character.session.spellSlots[slotUsageKey(s)]?.used ?? 0,
        })),
      onCancel: () => setSlotRecovery(null),
      onConfirm: (slotLevels) => {
        const offered = slotRecovery;
        setSlotRecovery(null);
        recoverOfferedSlots(offered, slotLevels);
      },
    };
  })();
  usePublishPlayPrompt("slot-recovery", slotRecoveryPrompt);
  const dispelPrompt = ((): PlayPrompts["dispel"] | null => {
    if (!dispel) return null;
    return {
      source: dispel.source,
      targetName: dispel.targetName,
      options: dispel.options,
      onCancel: () => setDispel(null),
      onConfirm: (option) => {
        setDispel(null);
        dispelSpell(
          dispel.campaignId,
          option.effectIds,
          t("combat.dispelEnded", {
            spell: localizeSrd("spell", option.spellId, "name", locale),
            target: dispel.targetName,
          })
        );
      },
    };
  })();
  usePublishPlayPrompt("dispel", dispelPrompt);

  return (
    <TurnEconomyContext.Provider value={api}>
      {children}

      {/* The old sheet's dialogs. A screen that draws its own passes
          renderPrompts={false} and reads the questions from usePlayPromptStore. */}
      {renderPrompts && (
        <>
          {poolSpendRequest && (
            <PoolSpendModal
              request={poolSpendRequest}
              onConfirm={handlePoolSpendConfirm}
              onCancel={handlePoolSpendCancel}
            />
          )}
          <CastLevelModal
            request={castLevelRequest}
            onConfirm={confirmCastLevel}
            onCancel={() => setCastRequest(null)}
          />
          <TargetPickerModal
            request={targetPickRequest}
            onConfirm={confirmTarget}
            onCancel={() => setTargetRequest(null)}
          />
          {formPickerSpellId !== null && (
            <Suspense fallback={null}>
              <TransformFormPicker
                spellId={formPickerSpellId}
                onClose={() => setFormPickerSpellId(null)}
              />
            </Suspense>
          )}
          {/* The damage tray right after the use: one rolled total, one row per target. */}
          <DamageTray />
          {arcaneRecoveryRequest && (
            <ArcaneRecoveryModal
              request={arcaneRecoveryRequest}
              onConfirm={handleArcaneRecoveryConfirm}
              onCancel={() => setArcaneRecoveryRequest(null)}
            />
          )}
          <PaymentPickerModal
            request={paymentPickRequest}
            onConfirm={confirmPayment}
            onCancel={() => setPaymentRequest(null)}
          />
          <PaymentPickerModal
            request={
              weaponPickRequest && {
                actionName: weaponPickRequest.action.name,
                title: t("play.weapon.which"),
                rows: weaponPickRequest.picks.map((pick, index) => ({
                  index,
                  label: pick.name,
                  remaining: null,
                  affordable: true,
                  primary: false,
                  tag:
                    pick.wielded === undefined
                      ? ""
                      : t(pick.wielded ? "play.weapon.wielded" : "play.weapon.packed"),
                })),
              }
            }
            onConfirm={(index) => {
              const request = weaponPickRequest;
              const pick = request?.picks[index];
              setWeaponPickRequest(null);
              if (request && pick)
                executeAction(request.action, {
                  ...request.intent,
                  weapon: pick.address,
                });
            }}
            onCancel={() => setWeaponPickRequest(null)}
          />
          <DivineInterventionModal
            pool={freeCastFromListRequest?.pool ?? null}
            locale={locale}
            onCast={handleDivineInterventionCast}
            onCancel={() => setFreeCastFromListRequest(null)}
          />
        </>
      )}
    </TurnEconomyContext.Provider>
  );
}

/** The names of the potions a drink mixes: the one drunk first, then those running.
 *  A homebrew potion is named by its own copy. */
function mixedPotionNames(
  doc: NonNullable<ReturnType<typeof useCharacterStore.getState>["character"]>,
  mix: { drinking: string; running: string[] }
): LocText[] {
  const name = (id: string): LocText => {
    const custom = doc.character.equipment.find(
      (e) => "custom" in e && e.instanceId === id
    );
    return custom && "custom" in custom
      ? customText(custom.name)
      : srdText("magic-item", id, "name");
  };
  return [mix.drinking, ...mix.running].map(name);
}
