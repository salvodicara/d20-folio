/**
 * Where an applied damage-tray row lands (the tray's "Apply"), shared by every screen
 * that draws the tray:
 *  - me → the sheet's own store seams (heal / temp HP / damage / condition), tagged
 *    with the action as source; undoable as ONE step with the monsters' lines;
 *  - another PC in the live encounter → the same peer combat write the campaign PC card
 *    uses, then an `effect-given` log line (its own undo reverts the write);
 *  - a monster → only the `effect-given` log line (players cannot write monster HP;
 *    the DM's screen applies it, `player-hit-apply`).
 * An attack's shared result goes onto the use's own log line, and the turn keeps one
 * outcome receipt per target.
 */
import type { DamageInstance } from "@/lib/damage-intake";
import { fightSideOf } from "./outcome-offer";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import type { TFunction } from "i18next";

import type { TrayTarget } from "@/components/shared/damage-tray-target";
import { effectiveMaxHp } from "@/lib/aggregate-character";
import type { LocText } from "@/lib/loc-text";
import { revivalHitPoints } from "@/lib/play/spell-outcomes";
import {
  rowConditions,
  sharedAttackOutcome,
  traySaveResults,
  trayOutcomeReceipts,
  type AttackOutcome,
  type TrayEffect,
  type TrayRow,
} from "@/lib/play/damage-tray";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";
import { useToastStore } from "@/stores/toastStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CombatEvent, SaveResults } from "@/types/combat-log";
import type {
  ActiveCombatEffect,
  CombatantRef,
  EncounterPosition,
} from "@/types/combat-effect";
import type { CombatConditionLifetime } from "@/data/types";
import { useAuthStore } from "@/stores/authStore";
import {
  effectIdsConsumedByAttack,
  nextAttackModes,
  foldCombatEffectOps,
  turnBoundaryAfter,
} from "@/lib/combat-effects";
import { budgetSpent } from "@/lib/zones";
import { concentrationBreaks } from "@/lib/play/concentration-ends";

import type { DamageTrayOffer } from "./damage-tray-store";

type T = TFunction;

// ── Apply ──────────────────────────────────────────────────────────────────────

type SelfKind = "hp-heal" | "hp-damage" | "temp-hp-gain" | "condition-gain";

function logIds(): Set<string> {
  return new Set(
    useCharacterStore.getState().character?.session.logEntries.map((e) => e.id) ?? []
  );
}

/** Tag the line a self seam just logged with the action that caused it, so the
 *  session gets ONE line carrying target, amount and source. */
function tagNewLine(before: ReadonlySet<string>, kind: SelfKind, source: LocText): void {
  const store = useCharacterStore.getState();
  const entry = store.character?.session.logEntries.findLast(
    (e) => !before.has(e.id) && e.event.kind === kind
  );
  if (entry) store.amendLogEntry(entry.id, { ...entry.event, source } as CombatEvent);
}

interface AppliedRow {
  target: TrayTarget;
  amount: number;
  conditions: string[];
  outcome?: AttackOutcome;
  knockOut?: true;
  /** The target made its save. */
  saved?: true;
  /** The target failed a save whose state the use leaves (Bane). */
  failed?: true;
  /** The damage before defenses, for another PC's write to resolve (`rowDamageParts`). */
  parts?: ReadonlyArray<DamageInstance>;
}

/** Write what the tray declared (the attack's one shared result, the targets' saves)
 *  onto the use's own log line; the returned undo puts the line back as it was. */
function stampOutcome(
  castLogId: string | null,
  declared: { outcome?: AttackOutcome; saves?: SaveResults; noEffect?: true }
): () => void {
  const store = useCharacterStore.getState();
  const entry = store.character?.session.logEntries.find((e) => e.id === castLogId);
  if (
    !entry ||
    (entry.event.kind !== "action-use" && entry.event.kind !== "reaction-use")
  )
    return () => {};
  return store.amendLogEntry(entry.id, { ...entry.event, ...declared }) ?? (() => {});
}

let campaignIoModule: Promise<typeof import("@/features/campaigns/campaign-io")> | null =
  null;

/** The campaign IO module, loaded once on first use (it stays out of the tray's
 *  chunk until a fight write needs it). */
function campaignIo(): Promise<typeof import("@/features/campaigns/campaign-io")> {
  campaignIoModule ??= import("@/features/campaigns/campaign-io");
  return campaignIoModule;
}

/** A fight-effect write in the background: a refusal says so, and never escapes as
 *  an unhandled rejection. */
function writeFightEffect(
  campaignId: string,
  op: { append: ActiveCombatEffect } | { revoke: string } | { reinstate: string },
  t: T
): void {
  void campaignIo()
    .then((io) =>
      "append" in op
        ? io.appendPersistentCombatEffect(campaignId, op.append)
        : "revoke" in op
          ? io.revokePersistentCombatEffect(campaignId, op.revoke)
          : io.reinstatePersistentCombatEffect(campaignId, op.reinstate)
    )
    .catch(() =>
      useToastStore
        .getState()
        .showToast({ message: t("combat.declareApplyFailed"), duration: 6000 })
    );
}

/** The fight's effects the tray's attacks spend: on each target the attack rolled
 *  against (a Hit, a Miss or a Critical), those consumed by the next attack. */
function consumedByAttacks(
  targets: ReadonlyArray<TrayTarget>,
  rows: ReadonlyArray<TrayRow>
): ActiveCombatEffect[] {
  const status = useCombatStatusStore.getState().status;
  if (!status) return [];
  const live = foldCombatEffectOps(status.encounter.effectOps);
  const attacked = targets.some((_, index) => rows[index]?.attack);
  const ids = new Set([
    ...targets.flatMap((target, index) =>
      rows[index]?.attack
        ? effectIdsConsumedByAttack(
            status.encounter.effectOps,
            target.id,
            status.myId,
            fightSideOf(status.view.rows)
          )
        : []
    ),
    // And my own next attack roll's state (Sap, Ray of Enfeeblement's success).
    ...(attacked
      ? nextAttackModes(status.encounter.effectOps, status.myId).map((m) => m.effect.id)
      : []),
  ]);
  return live.filter((effect) => ids.has(effect.id));
}

/** Undo a revoke: the same occurrence back (`reinstate`, same id). */
function undoRevoke(campaignId: string, effect: ActiveCombatEffect, t: T): void {
  writeFightEffect(campaignId, { reinstate: effect.id }, t);
}

/** The sourced condition effects a tray apply writes in a fight: each condition on
 *  another creature, from a source whose conditions can end early. */
function sourcedConditionEffects(
  offer: DamageTrayOffer,
  applied: ReadonlyArray<AppliedRow>
): ActiveCombatEffect[] {
  const status = useCombatStatusStore.getState().status;
  // A hit-gated rider's condition names its feature (Brew Poison's Poisoned).
  const source = offer.conditionSource ?? offer.plan.conditions?.source;
  if (!status || !source) return [];
  const dc = offer.plan.conditions?.save?.dc ?? offer.plan.save?.dc;
  const lifetimes = offer.plan.conditions?.lifetimes;
  const position: EncounterPosition = {
    round: status.round,
    currentCombatantId: status.encounter.currentCombatantId,
    phase: "turn-start",
    order: status.encounter.order ?? status.view.turnOrderIds,
  };
  const actor: CombatantRef = {
    kind: "pc",
    combatantId: status.myId,
    memberUid: useAuthStore.getState().user?.uid ?? "",
    characterId: status.characterId,
  };
  return applied.flatMap(({ target, conditions }) => {
    if (target.kind === "self") return [];
    const row = status.view.rows.find((r) => r.id === target.id);
    const ref: CombatantRef =
      row?.kind === "pc" && row.memberUid && row.characterId
        ? {
            kind: "pc",
            combatantId: row.id,
            memberUid: row.memberUid,
            characterId: row.characterId,
          }
        : { kind: "monster", combatantId: target.id };
    return conditions.map(
      (conditionId): ActiveCombatEffect => ({
        id: crypto.randomUUID(),
        actor,
        target: ref,
        source: { kind: source.kind, id: source.id, actionId: offer.actionId },
        payload: { kind: "condition", conditionId },
        // The repeat save's DC.
        ...(dc !== undefined ? { bindings: { saveDc: dc } } : {}),
        duration: conditionDuration(lifetimes?.[conditionId], status.myId, position),
      })
    );
  });
}

/**
 * The fight duration of a condition with a turn-edge lifetime, counted on the
 * attacker's turns. "Your next turn" is never the one under way: on the attacker's
 * own turn, the end of the next turn is the following round's.
 */
function conditionDuration(
  lifetime: CombatConditionLifetime | undefined,
  actorId: string,
  position: EncounterPosition
): ActiveCombatEffect["duration"] {
  if (lifetime?.kind !== "turn-boundary") return { kind: "encounter" };
  const boundary = turnBoundaryAfter(actorId, lifetime.turns, lifetime.phase, position);
  if (!boundary) return { kind: "encounter" };
  const underWay =
    position.currentCombatantId === actorId &&
    lifetime.phase === "turn-end" &&
    boundary.round === position.round;
  return underWay ? { ...boundary, round: boundary.round + 1 } : boundary;
}

export function applyTray(
  offer: DamageTrayOffer,
  targets: ReadonlyArray<TrayTarget>,
  rows: ReadonlyArray<TrayRow>,
  /** What each row applies, worked out by the tray (`rowAmount` / `rowAmountByType`). */
  amounts: ReadonlyArray<number>,
  t: T,
  /** Each row's damage before defenses (`rowDamageParts`): another PC's write resolves
   *  them from its sheet as it stands then; the row's amount is the preview. */
  parts: ReadonlyArray<ReadonlyArray<DamageInstance> | null> = []
): void {
  const { plan, source } = offer;
  const effect = plan.effect;
  const applied: AppliedRow[] = targets
    .map((target, index) => {
      const row = rows[index];
      return {
        target,
        amount: effect && row ? (amounts[index] ?? 0) : 0,
        ...(effect === "damage" && parts[index] ? { parts: parts[index] } : {}),
        conditions: row ? rowConditions(row, plan) : [],
        ...(row?.attack ? { outcome: row.attack } : {}),
        ...(row?.knockOut ? { knockOut: true as const } : {}),
        ...(row?.saved && offer.onSaved ? { saved: true as const } : {}),
        // A failed save that leaves a state (Bane) applies even with nothing else.
        ...(row && plan.save && !row.saved && offer.onFailed
          ? { failed: true as const }
          : {}),
      };
    })
    .filter(
      (row) =>
        row.amount > 0 ||
        row.parts !== undefined ||
        row.conditions.length > 0 ||
        row.saved ||
        row.failed ||
        // A hit that leaves a state applies even when it deals nothing.
        (offer.onHit !== undefined &&
          (row.outcome === "hit" || row.outcome === "critical"))
    );
  // Killed outright (Power Word Kill, its answer "100 HP or fewer"): each such target.
  const killed = targets.filter((_, index) => {
    const outcome = rows[index]?.outcome;
    return outcome?.kind === "threshold" && outcome.branch === "dies";
  });
  // A reviving spell (Revivify): each dead target the tray marked comes back.
  const revive = plan.revive;
  const revived = revive
    ? targets.filter((_, index) => rows[index]?.outcome?.kind === "revive")
    : [];
  // Hit / Miss / Critical: the use's line says the shared result, and the turn keeps
  // one receipt per target (a miss applies nothing, yet it is still recorded).
  const shared = plan.attack ? sharedAttackOutcome(rows) : undefined;
  // A save spell: the line says each target's save, even when nobody failed and the
  // use leaves nothing (Faerie Fire, all saved: the slot is still spent).
  const saves = traySaveResults(plan, rows);
  const receipts =
    plan.attack && offer.occurrenceId
      ? trayOutcomeReceipts(offer.occurrenceId, offer.actionId, rows)
      : [];
  // The effects each attack spends (Guiding Bolt's "next attack roll"), hit or miss.
  const consumed = consumedByAttacks(targets, rows);
  const noEffect =
    saves !== undefined &&
    applied.length === 0 &&
    killed.length === 0 &&
    revived.length === 0 &&
    Object.values(saves).every((result) => result === "saved");
  const declares =
    shared !== undefined ||
    saves !== undefined ||
    receipts.length > 0 ||
    consumed.length > 0;
  if (applied.length === 0 && killed.length === 0 && revived.length === 0 && !declares)
    return;

  const local = applied.filter((row) => row.target.kind !== "pc");
  const peers = applied.filter((row) => row.target.kind === "pc");
  const label = {
    message: t("combat.damageTray.appliedToast", { name: offer.actionName }),
  };

  if (
    local.length > 0 ||
    declares ||
    peers.length > 0 ||
    killed.length > 0 ||
    revived.length > 0
  ) {
    registerUndoableToast(
      label,
      () => {
        const store = useCharacterStore.getState();
        if (store.readonly || !store.character) return null;
        const before = logIds();
        const reversals: Array<() => void> = [];
        if (shared || saves)
          reversals.push(
            stampOutcome(offer.castLogId, {
              ...(shared ? { outcome: shared } : {}),
              ...(saves ? { saves } : {}),
              ...(noEffect ? { noEffect: true as const } : {}),
            })
          );
        const receiptIds = useCombatStore.getState().recordOutcomes(receipts);
        reversals.push(() => useCombatStore.getState().withdrawOutcomes(receiptIds));
        for (const { target, amount, conditions, outcome, knockOut, parts } of local) {
          if (target.kind === "self") {
            if (effect && amount > 0)
              applySelf(effect, amount, source, reversals, plan.onZeroHp);
            for (const conditionId of conditions) {
              if (
                useCharacterStore
                  .getState()
                  .character?.session.conditions.includes(conditionId)
              )
                continue;
              const ids = logIds();
              useCharacterStore.getState().addCondition(conditionId);
              tagNewLine(ids, "condition-gain", source);
              reversals.push(() => {
                useCharacterStore.getState().removeConditionSilent(conditionId);
              });
            }
            continue;
          }
          // A monster: the line is the record (players cannot write monster HP).
          const given = { target: target.id, targetName: target.name, source };
          if (effect && amount > 0)
            store.logEvent({
              kind: "effect-given",
              effect,
              amount,
              ...given,
              ...(outcome && effect === "damage" ? { outcome } : {}),
              // «Non letale»: the DM's apply leaves it at 1 HP if it would drop to 0.
              ...(knockOut && effect === "damage" ? { knockOut } : {}),
              // Each type before the monster's defenses: the DM's screen applies them
              // through its stat block (#1628).
              ...(parts && effect === "damage" ? { parts: [...parts] } : {}),
              ...(effect === "damage" ? { dmApplies: true as const } : {}),
            });
          for (const conditionId of conditions)
            store.logEvent({
              kind: "effect-given",
              effect: "condition",
              conditionId,
              ...given,
            });
        }
        // Another PC: their sheet is written through the campaign, and the write's
        // own undo restores it (and drops its line) when the apply is taken back.
        const peerUndos: Array<Promise<() => void>> = [];
        for (const target of killed) {
          if (target.kind === "self") {
            const undo = useCharacterStore.getState().dispatch({ kind: "die" });
            if (undo) reversals.push(undo);
          } else if (target.kind === "pc") {
            peerUndos.push(givePeer(target, "die", 0, undefined, source, t));
          } else {
            // A monster: the line is the record, for the DM to apply.
            store.logEvent({
              kind: "effect-given",
              effect: "damage",
              target: target.id,
              targetName: target.name,
              source,
              killed: true,
            });
          }
        }
        for (const target of revive ? revived : []) {
          if (!revive) break;
          if (target.kind === "self") {
            const self = useCharacterStore.getState().character;
            const max = self ? effectiveMaxHp(self.character, self.session) : 1;
            const undo = useCharacterStore
              .getState()
              .dispatch({ kind: "revive", hitPoints: revivalHitPoints(revive, max) });
            if (undo) reversals.push(undo);
          } else if (target.kind === "pc") {
            const max = target.row?.maxHp ?? 1;
            peerUndos.push(
              givePeer(
                target,
                "revive",
                revivalHitPoints(revive, max),
                undefined,
                source,
                t
              )
            );
          }
        }
        // The attack spends what it used: revoked now, back (as new occurrences) on undo.
        const spentIn = useCombatStatusStore.getState().status?.campaignId;
        if (consumed.length > 0 && spentIn) {
          for (const spent of consumed)
            writeFightEffect(spentIn, { revoke: spent.id }, t);
          reversals.push(() => {
            for (const spent of consumed) undoRevoke(spentIn, spent, t);
          });
        }
        // Damage dealt to another creature ends what ends on dealing damage (your
        // Invisibility, Sanctuary); the apply's undo brings it back.
        if (
          effect === "damage" &&
          applied.some((row) => row.target.kind !== "self" && row.amount > 0)
        ) {
          const act = useCharacterStore
            .getState()
            .performAct(
              "deal-damage",
              offer.weaponAddress ? { weapon: offer.weaponAddress } : undefined
            );
          if (act) reversals.push(act.undo);
        }
        // A budgeted zone (Guardian of Faith) counts the damage it dealt, and its
        // effect ends once the total reaches the budget.
        const zone = offer.zone;
        if (zone?.budget && effect === "damage") {
          const taken = applied.reduce((sum, row) => sum + row.amount, 0);
          const before = store.character.session.zoneSpent?.[zone.effectId] ?? 0;
          const result = budgetSpent(zone.budget, before, taken);
          const undoSpent = store.dispatch({
            kind: "set-zone-spent",
            effectId: zone.effectId,
            spent: result.spent,
          });
          if (undoSpent) reversals.push(undoSpent);
          const status = useCombatStatusStore.getState().status;
          const held = status
            ? foldCombatEffectOps(status.encounter.effectOps).find(
                (e) => e.id === zone.effectId
              )
            : undefined;
          if (result.ends && status && held) {
            writeFightEffect(status.campaignId, { revoke: held.id }, t);
            useToastStore.getState().showToast({
              message: t("combat.zoneBudgetSpent", { name: offer.actionName }),
              duration: 6000,
            });
            reversals.push(() => {
              undoRevoke(status.campaignId, held, t);
            });
          }
        }
        // A condition that can end early (Abjure Foes) lands in the fight as a
        // sourced effect, so the fight ends it by itself (`fightConditionEnds`).
        const sourced = sourcedConditionEffects(offer, applied);
        const fightId = useCombatStatusStore.getState().status?.campaignId;
        if (sourced.length > 0 && fightId) {
          for (const condition of sourced)
            writeFightEffect(fightId, { append: condition }, t);
          reversals.push(() => {
            for (const condition of sourced)
              writeFightEffect(fightId, { revoke: condition.id }, t);
          });
        }
        // What a hit (a companion's Web Bolt) or a successful save (Stunning Strike)
        // puts on its target beyond damage.
        if (offer.onHit || offer.onSaved || offer.onFailed) {
          const campaignId = useCombatStatusStore.getState().status?.campaignId;
          const effects = campaignId
            ? [
                ...applied
                  .filter((row) => row.outcome === "hit" || row.outcome === "critical")
                  .flatMap((row) => offer.onHit?.(row.target.id) ?? []),
                ...applied
                  .filter((row) => row.saved)
                  .flatMap((row) => offer.onSaved?.(row.target.id) ?? []),
                ...applied
                  .filter((row) => row.failed)
                  .flatMap((row) => offer.onFailed?.(row.target.id) ?? []),
              ]
            : [];
          if (campaignId && effects.length > 0) {
            for (const added of effects)
              writeFightEffect(campaignId, { append: added }, t);
            reversals.push(() => {
              for (const added of effects)
                writeFightEffect(campaignId, { revoke: added.id }, t);
            });
            reversals.push(endConcentrationOf(campaignId, effects, t));
          }
        }
        for (const { target, amount, conditions, outcome, knockOut, parts } of peers) {
          if (effect && (amount > 0 || parts))
            peerUndos.push(
              givePeer(
                target,
                effect,
                amount,
                undefined,
                source,
                t,
                outcome,
                knockOut,
                parts
              )
            );
          // A sourced condition reaches them as a fight effect instead (above).
          if (sourced.length === 0)
            for (const conditionId of conditions)
              peerUndos.push(givePeer(target, "condition", 0, conditionId, source, t));
        }
        return () => {
          for (const reverse of reversals.reverse()) reverse();
          // Every line this apply wrote (and any its reversal wrote) goes with it.
          const live = useCharacterStore.getState();
          for (const entry of live.character?.session.logEntries ?? [])
            if (!before.has(entry.id)) live.removeLogEntry(entry.id);
          for (const undo of peerUndos.reverse()) void undo.then((run) => run());
        };
      },
      { turnScoped: false }
    );
  } else {
    useToastStore.getState().showToast({ ...label, duration: 4000 });
  }
}

/**
 * The states a use wrote that end their target's Concentration (`ends-concentration`):
 * mine ends on this sheet, another PC's through its spends ledger, a monster's
 * Concentration effects are revoked. Returns the undo: each comes back.
 */
function endConcentrationOf(
  campaignId: string,
  written: ReadonlyArray<ActiveCombatEffect>,
  t: T
): () => void {
  const status = useCombatStatusStore.getState().status;
  if (!status) return () => {};
  const breaks = concentrationBreaks(written, status.encounter.effectOps, status.myId);
  const store = useCharacterStore.getState();
  const held = breaks.self ? (store.character?.session.concentration ?? "") : "";
  if (held) store.setConcentration("", { undoable: false });
  for (const id of breaks.monsterEffectIds)
    writeFightEffect(campaignId, { revoke: id }, t);
  const failed = () =>
    useToastStore
      .getState()
      .showToast({ message: t("combat.declareApplyFailed"), duration: 6000 });
  const ledgers = breaks.pcs.flatMap((pc) =>
    pc.kind === "pc"
      ? [
          {
            pc,
            spends: campaignIo()
              .then((io) => io.endPeerConcentration(pc.memberUid, pc.characterId))
              .catch(() => {
                failed();
                return [];
              }),
          },
        ]
      : []
  );
  return () => {
    const live = useCharacterStore.getState();
    if (held && !live.character?.session.concentration)
      live.setConcentration(held, { undoable: false });
    for (const id of breaks.monsterEffectIds)
      writeFightEffect(campaignId, { reinstate: id }, t);
    for (const { pc, spends } of ledgers)
      void spends
        .then((written) =>
          campaignIo().then((io) =>
            io.appendPeerSpendsInverse(pc.memberUid, pc.characterId, written)
          )
        )
        .catch(failed);
  };
}

/** Me: the store's own heal / temp-HP / damage seams, the line they log tagged. */
function applySelf(
  effect: TrayEffect,
  amount: number,
  source: LocText,
  reversals: Array<() => void>,
  /** What dropping to 0 brings (Disintegrate), past the savers. */
  onZeroHp?: "dies" | "disintegrated"
): void {
  const store = useCharacterStore.getState();
  const character = store.character;
  if (!character) return;
  const ids = logIds();
  if (effect === "heal") {
    const undo = store.applyHealing(amount);
    if (undo) reversals.push(undo);
    tagNewLine(ids, "hp-heal", source);
  } else if (effect === "temp-hp") {
    const undo = store.gainTempHp(amount);
    if (undo) reversals.push(undo);
    tagNewLine(ids, "temp-hp-gain", source);
  } else {
    const undo = store.applyDamage(
      amount,
      onZeroHp ? { onZeroHp: { kind: onZeroHp, sourceId: sourceKey(source) } } : undefined
    );
    if (undo) reversals.push(() => void undo());
    tagNewLine(ids, "hp-damage", source);
  }
}

/** Another PC in the live encounter: the campaign PC card's peer write, then a line.
 *  Resolves with its undo: the same peer write reverted, and its line removed. */
function givePeer(
  target: TrayTarget,
  effect: TrayEffect | "condition" | "die" | "revive",
  amount: number,
  conditionId: string | undefined,
  source: LocText,
  t: T,
  outcome?: AttackOutcome,
  knockOut?: true,
  parts?: ReadonlyArray<DamageInstance>
): Promise<() => void> {
  const row = target.row;
  // Missing = unknown, never 0 (#1306): a row still loading holds a placeholder max HP
  // of 0, and the shared write caps a heal at the max it is given. Write nothing yet.
  if (row?.liveUnknown) {
    useToastStore
      .getState()
      .showToast({ message: t("combat.targetStillLoading"), duration: 6000 });
    return Promise.resolve(() => undefined);
  }
  const memberUid = row?.memberUid;
  const characterId = row?.characterId;
  const log = () =>
    useCharacterStore.getState().logEvent({
      kind: "effect-given",
      // A death reads as damage; a revival as the Hit Points it gives back.
      effect: effect === "die" ? "damage" : effect === "revive" ? "heal" : effect,
      target: target.id,
      targetName: target.name,
      source,
      ...(effect === "die" ? { killed: true as const } : {}),
      ...(effect === "condition" ? { conditionId } : effect === "die" ? {} : { amount }),
      ...(outcome && effect === "damage" ? { outcome } : {}),
    });
  const unlog = (ids: ReadonlySet<string>) => () => {
    const live = useCharacterStore.getState();
    for (const entry of live.character?.session.logEntries ?? [])
      if (!ids.has(entry.id)) live.removeLogEntry(entry.id);
  };
  if (!row || !memberUid || !characterId) {
    const ids = logIds();
    log();
    return Promise.resolve(unlog(ids));
  }
  const mutation =
    effect === "die"
      ? { kind: "die" as const }
      : effect === "revive"
        ? { kind: "revive" as const, hitPoints: amount }
        : effect === "condition"
          ? {
              kind: "condition" as const,
              operation: { kind: "add" as const, conditionId: conditionId ?? "" },
            }
          : effect === "temp-hp"
            ? { kind: "temp-hp" as const, value: Math.max(row.tempHp, amount) }
            : {
                kind: "hp" as const,
                operation: {
                  kind: effect === "heal" ? ("heal" as const) : ("damage" as const),
                  amount,
                  ...(knockOut && effect === "damage" ? { knockOut } : {}),
                  ...(parts && effect === "damage" ? { parts } : {}),
                },
              };
  const failed = (error: unknown): void => {
    console.error("Combat write failed", error);
    useToastStore
      .getState()
      .showToast({ message: t("campaignHub.combatWriteFailed"), duration: 6000 });
  };
  return import("@/features/campaigns/campaign-io")
    .then(async ({ writeCampaignCombatEffect }) => {
      const { before, after, spends } = await writeCampaignCombatEffect(
        memberUid,
        characterId,
        null,
        row.maxHp,
        mutation
      );
      const ids = logIds();
      log();
      const dropLine = unlog(ids);
      return () => {
        dropLine();
        void writeCampaignCombatEffect(memberUid, characterId, null, row.maxHp, {
          kind: "revert",
          written: after,
          previous: before,
          spends,
        }).catch(failed);
      };
    })
    .catch((error: unknown) => {
      failed(error);
      return () => {};
    });
}

/** The catalogue key of a source, when it is one ("disintegrate"). */
function sourceKey(source: LocText): string | undefined {
  return "srd" in source ? source.srd.key : undefined;
}
