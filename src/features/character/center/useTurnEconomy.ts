/**
 * useTurnEconomy — the context seam for the cockpit's shared action-economy
 * commit loop. The single owner (`TurnEconomyProvider`) holds the per-slot undo
 * refs + the one End-Turn that finalizes them; both the persistent center
 * `ThisTurnTracker` (End Turn) and the Play-tab action cards (commit) consume
 * the same instance through `useTurnEconomy()`, so there is no split-brain undo.
 *
 * Pure (non-component) module — the context, its hook, and the slot helper live
 * here so `TurnEconomyProvider.tsx` can stay a components-only file (React
 * Fast-Refresh), mirroring the `use-hp-controls` / `HpBar` split.
 */

import type { WeaponAddress } from "@/lib/weapon-binding";
import { createContext, useContext } from "react";
import type { EconomySlot } from "@/types/selected-action";
import type { ResolvedAction, ActiveMaintainedEffect } from "@/lib/smart-tracker";
import type { RiderVM } from "@/lib/views/rider-view";
import type { CunningStrikeVM } from "@/lib/views/cunning-strike-view";
import type { CombatOutcomeReceipt } from "@/types/combat-outcome";
import type { RollReactionPlan } from "@/lib/play/roll-reactions";

type CommitEffect = () => (() => void) | undefined;
export interface PreparedCommitArtifact {
  /** Cost/pool adjustments resolved after target review. */
  action?: ResolvedAction;
  /** Stable identity of this reviewed use, including receipt-free resolutions. */
  outcomeOccurrenceId?: string;
  /** Reviewed table facts, kept separate from the reusable action definition. */
  outcomes?: ReadonlyArray<CombatOutcomeReceipt>;
  /** Combatant ids picked in the optional "On whom?" step; tags the log line. */
  targets?: ReadonlyArray<string>;
}
export type PreparedCommit = (
  afterCommit: CommitEffect,
  artifact?: PreparedCommitArtifact
) => void;

export interface ExecuteActionIntent {
  /** Cast this eligible spell as a ritual: no slot/source payment and no turn slot. */
  ritual?: true;
  /** The weapon a weapon-binding cast names (Magic Weapon, Shillelagh), from
   *  `bindingWeaponChoices`, and the damage type picked when the spell offers one. */
  weapon?: WeaponAddress;
  damageType?: string;
  /** The creatures a "designate creatures" zone spares (Spirit Guardians), as the
   *  caster edited them; absent, every ally (`defaultSpared`). */
  spared?: ReadonlyArray<string>;
}

/** The economy commit surface shared by the center meter + the Play-tab cards. */
export interface TurnEconomyApi {
  /** Resolve choices/targets, then atomically commit every consequence and cost. */
  executeAction: (action: ResolvedAction, intent?: ExecuteActionIntent) => void;
  /**
   * Resolve every pre-target choice (currently slot level / free-cast source /
   * Metamagic) without spending it. The returned commit closes over those exact
   * choices, so cancelling the target review spends nothing.
   */
  prepareResolution: (
    action: ResolvedAction,
    onPrepared: (action: ResolvedAction, commit: PreparedCommit) => void
  ) => void;
  /** Tap an action card: commit its cost immediately (reversal lives on the
   *  session undo system — 5s toast · masthead · ⌘Z; the CTA grammar). */
  handleSelect: (action: ResolvedAction, onCommitted?: CommitEffect) => void;
  /** Use a reaction (immediate-commit on another creature's turn). */
  handleUseReaction: (action: ResolvedAction, onCommitted?: CommitEffect) => void;
  /** Use a reaction on a roll already rolled (Cutting Words): the toast names the
   *  die, what it does, the roll and the target; the log line names the target. */
  commitRollReaction: (action: ResolvedAction, plan: RollReactionPlan) => void;
  /**
   * Spend a CONSUMABLE on-hit rider on an attack card (Psi Warrior Psionic
   * Strike → a Psionic Energy Die; Lifedrinker → a Hit Point Die). Debits the
   * backing resource ONCE, logs the spend, and surfaces a 5s undo toast — the
   * SAME immediate-commit-with-undo model an action commit uses. NEVER auto-
   * spent (override-first): the tap IS the explicit commit. `action` names the
   * attack the rider rode (the log + toast); `rider` carries the spend target.
   */
  spendRider: (action: ResolvedAction, rider: RiderVM) => void;
  /**
   * S6 — apply a Rogue **Cunning Strike** option on an attack card: debit the
   * once-per-turn Sneak Attack use (the `rogue-sneak-attack` tracker), log the
   * choice, and surface a 5s undo toast — the SAME immediate-commit-with-undo
   * model. NEVER auto-applied (override-first): the tap IS the explicit commit.
   * `action` names the attack the option rode (log + toast); `option` carries the
   * chosen effect.
   */
  applyCunningStrike: (action: ResolvedAction, option: CunningStrikeVM) => void;
  /** End Turn — pure bookkeeping; ALSO finalizes this turn's per-slot undos. */
  handleEndTurn: () => void;
  /**
   * USE-APPLIES (Task 2) — active `maintained` states (Rage) whose maintenance
   * condition WASN'T met on the turn that just ended, surfaced as a dismissible
   * keep/end prompt on the turn meter. Minimum-interaction default = the state
   * stays ACTIVE (the player may maintain off-app — took damage outside tracked
   * combat); the banner offers one-tap `End` (drop it) or `Keep` (dismiss). The
   * engine never silently kills the state.
   */
  maintenancePrompts: ActiveMaintainedEffect[];
  /** Keep an unmaintained state active (dismiss its prompt). */
  keepMaintainedEffect: (activeKey: string) => void;
  /** End an unmaintained state now (clears its `activeFeatures` toggle). */
  endMaintainedEffect: (activeKey: string) => void;
  /** Release the readied spell with the Reaction (2024 Ready): one tap, one undo. */
  releaseReadiedSpell: () => void;
  /** After a Wish cast: the picker over every spell of level 8 or lower, no slot. */
  duplicateWithWish: () => void;
}

export const TurnEconomyContext = createContext<TurnEconomyApi | null>(null);

/** Economy slot for a resolved action (free actions consume neither A nor B). */
export function getEconomySlot(action: ResolvedAction): EconomySlot {
  if (action.type === "action") return "action";
  if (action.type === "bonus") return "bonus";
  return "free";
}

/** Consume the shared turn-economy API. Throws if no provider is mounted. */
export function useTurnEconomy(): TurnEconomyApi {
  const ctx = useContext(TurnEconomyContext);
  if (!ctx) {
    throw new Error("useTurnEconomy must be used within a <TurnEconomyProvider>");
  }
  return ctx;
}
