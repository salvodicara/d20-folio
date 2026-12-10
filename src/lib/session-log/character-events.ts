/**
 * The player side of the session log: a sheet's own play-log lines (`CombatEvent`s the
 * owner's gestures produce — manual HP, heals, temp HP, conditions, concentration, death
 * saves, rests, actions) recorded into the campaign session. None of these produce a
 * Combat Chronicle beat, so nothing here duplicates the DM mirror.
 */

import type { LogEntry } from "@/types/character";
import type { CombatEvent } from "@/types/combat-log";
import { srdText } from "@/lib/loc-text";
import { TIME_STOP_ID } from "@/lib/play/extra-turns";

import type { SessionRecorder } from "./recorder";
import type { CombatantId, PlayEvent } from "./types";

/** What the tray declared on a use: the attack's shared result, or the targets' saves
 *  with the one result they share (an older reader shows that one). */
function declaredResults(
  event: Extract<CombatEvent, { kind: "action-use" | "reaction-use" }>
): Pick<Extract<PlayEvent, { kind: "action" }>, "outcome" | "saves" | "noEffect"> {
  if (event.outcome) return { outcome: event.outcome };
  if (!event.saves) return {};
  const results = Object.values(event.saves);
  const first = results[0];
  const shared = first && results.every((result) => result === first) ? first : undefined;
  return {
    ...(shared ? { outcome: shared } : {}),
    saves: event.saves,
    ...(event.noEffect ? { noEffect: true as const } : {}),
  };
}

/** The slot a cast paid when it is above the spell's own level (an upcast). */
function upcastOf(
  event: Extract<CombatEvent, { kind: "action-use" }>
): Pick<Extract<PlayEvent, { kind: "action" }>, "upcast"> {
  const paid = event.paidSlot;
  if (!paid || event.spellLevel === undefined || paid.level <= event.spellLevel)
    return {};
  return {
    upcast: { level: paid.level, ...(paid.pactMagic ? { pactMagic: true } : {}) },
  };
}

/** Sheet line → play event, with the character as actor (or target of what it took);
 *  `null` for what the session already knows (turn ends) or cannot express yet. */
/** What a player's hit tells the record beyond its amount: the outcome, and for the
 *  DM's screen to apply it (#1628) each type, «Non letale» and the mark that it does. */
function damageFacts(event: Extract<CombatEvent, { kind: "effect-given" }>) {
  return {
    ...(event.outcome ? { outcome: event.outcome } : {}),
    ...(event.parts ? { parts: event.parts } : {}),
    ...(event.knockOut ? { knockOut: true as const } : {}),
    ...(event.dmApplies ? { dmApplies: true as const } : {}),
  };
}

export function combatEventToPlayEvent(
  event: CombatEvent,
  me: CombatantId
): PlayEvent | null {
  switch (event.kind) {
    case "action-use":
      return {
        kind: "action",
        actor: me,
        source: event.action,
        slot: event.slot,
        ...(event.targets?.length ? { targets: event.targets } : {}),
        ...declaredResults(event),
        ...(event.amount !== undefined ? { amount: event.amount } : {}),
        ...upcastOf(event),
        ...(event.check ? { check: event.check } : {}),
      };
    case "reaction-use":
      return {
        kind: "action",
        actor: me,
        source: event.action,
        slot: "reaction",
        ...(event.targets?.length ? { targets: event.targets } : {}),
        ...declaredResults(event),
      };
    case "rider-use":
      return { kind: "action", actor: me, source: event.rider };
    case "hp-damage":
    case "hp-heal":
    case "temp-hp-gain":
      return {
        kind:
          event.kind === "hp-damage"
            ? "damage"
            : event.kind === "hp-heal"
              ? "heal"
              : "temp-hp",
        amount: event.amount,
        target: me,
        // The damage tray on myself: my own action did it.
        ...(event.source
          ? { actor: me, source: event.source, provenance: "manual" as const }
          : {}),
      };
    case "hp-max-reduction":
      return { kind: "max-hp", reduction: event.reduction, target: me };
    case "rider-taken":
      return {
        kind: "rider",
        rider: event.rider,
        target: me,
        ...(event.source ? { source: event.source } : {}),
      };
    case "condition-gain":
    case "condition-loss":
      return {
        kind: "condition",
        conditionId: event.conditionId,
        gained: event.kind === "condition-gain",
        target: me,
        ...(event.kind === "condition-gain" && event.source
          ? { source: event.source }
          : {}),
      };
    case "effect-given":
      if (event.killed) return { kind: "down", target: event.target };
      return event.effect === "condition"
        ? {
            kind: "condition",
            conditionId: event.conditionId ?? "",
            gained: true,
            target: event.target,
            ...(event.source ? { source: event.source } : {}),
          }
        : {
            kind: event.effect,
            amount: event.amount ?? 0,
            target: event.target,
            actor: me,
            ...(event.source ? { source: event.source } : {}),
            provenance: "manual",
            ...(event.effect === "damage" ? damageFacts(event) : {}),
          };
    case "concentration-save":
      return {
        kind: "concentration-save",
        actor: me,
        spell: event.spell,
        dc: event.dc,
        ...(event.total !== undefined ? { total: event.total } : {}),
        passed: event.passed,
      };
    case "concentration-start":
    case "concentration-end":
      return {
        kind: "concentration",
        spell: event.spell,
        started: event.kind === "concentration-start",
        actor: me,
      };
    case "death-save":
      return { kind: "death-save", outcome: event.outcome, actor: me };
    case "fight-start":
    case "fight-end":
      // A solo fight's bounds. In a campaign session, a signal for the inferred fight
      // (several members' solo fights read as one); the sheet's own report reads the
      // sheet lines themselves (`sheetSessionEntries`).
      return { kind: "solo-fight", started: event.kind === "fight-start", actor: me };
    case "rest":
      return {
        kind: "rest",
        rest: event.restKind,
        ...(event.hpRegained ? { hpRegained: event.hpRegained } : {}),
        ...(event.hitDiceSpent ? { hitDiceSpent: event.hitDiceSpent } : {}),
        ...(event.hitDiceRegained ? { hitDiceRegained: event.hitDiceRegained } : {}),
        ...(event.recovered?.length ? { recovered: event.recovered } : {}),
        actor: me,
      };
    case "level-up":
      return {
        kind: "level-up",
        from: event.from,
        to: event.to,
        classId: event.classId,
        actor: me,
      };
    case "time-passes":
      return { kind: "time-passes", minutes: event.minutes, actor: me };
    case "fading-penalty":
      return {
        kind: "status",
        sourceId: event.penaltyId,
        started: event.amount > 0,
        ...(event.amount > 0 ? { amount: event.amount } : {}),
        actor: me,
      };
    case "effect-expired":
      return { kind: "status", sourceId: event.sourceId, started: false, actor: me };
    case "turn-end":
      // A round advance is known from the encounter; an EXTRA turn is not, so it is
      // recorded as a use of the feature or spell that granted it.
      return event.extraTurn
        ? {
            kind: "action",
            actor: me,
            source: srdText(
              event.extraTurn.source === TIME_STOP_ID ? "spell" : "class-feature",
              event.extraTurn.source,
              "name"
            ),
          }
        : null;
    case "exhaustion-change":
      return {
        kind: "exhaustion",
        from: event.from,
        to: event.to,
        target: me,
        ...(event.source ? { source: event.source } : {}),
      };
    case "slot-spent":
    case "slot-restored":
      return {
        kind: "spell-slot",
        level: event.level,
        count: event.count,
        spent: event.kind === "slot-spent",
        ...(event.pactMagic ? { pactMagic: true as const } : {}),
        actor: me,
        ...(event.source ? { source: event.source } : {}),
      };
    case "spell-countered":
      // The countered cast keeps its slot: the slot comes back, Counterspell the cause.
      return {
        kind: "spell-slot",
        level: event.level,
        count: 1,
        spent: false,
        ...(event.pactMagic ? { pactMagic: true as const } : {}),
        actor: me,
        source: { srd: { kind: "spell", key: "counterspell", field: "name" } },
      };
    case "inspiration-change":
      return {
        kind: "inspiration",
        gained: event.gained,
        target: me,
        ...(event.source ? { source: event.source } : {}),
      };
    // The Action spent on the save; a success's end of the condition comes from the
    // encounter, so the session hears the attempt only.
    case "repeat-save":
      return {
        kind: "action",
        actor: me,
        source: { srd: { kind: "condition", key: event.conditionId, field: "name" } },
        slot: "action",
        outcome: event.passed ? "saved" : "failed",
      };
    case "tracker-spent":
    case "tracker-regain":
      return {
        kind: "resource",
        resource: event.trackerId,
        count: event.amount,
        spent: event.kind === "tracker-spent",
        actor: me,
      };
    // A mixing roll is the sheet's own note for the DM; the session reads it there.
    case "potion-mixing":
    case "slot-regain":
    case "item-trade":
    case "legacy":
      return null;
  }
}

/**
 * Forward one character's sheet lines into the session: each new line once (its id is
 * derived from the character and line, so a second open device dedupes in the fold), and
 * an undo as a retraction of the line it recorded.
 */
export function createCharacterLogMirror(deps: {
  recorder: SessionRecorder;
  characterId: string;
  actor: CombatantId;
}): {
  added(entry: LogEntry): Promise<void>;
  removed(entryId: string): Promise<void>;
  corrected(entry: LogEntry): Promise<void>;
} {
  const recorded = new Set<string>();
  const idOf = (entryId: string): string => `pc:${deps.characterId}:${entryId}`;
  return {
    async added(entry) {
      const event = combatEventToPlayEvent(entry.event, deps.actor);
      if (!event) return;
      const id = idOf(entry.id);
      recorded.add(id);
      await deps.recorder.record(event, { id });
    },
    async corrected(entry) {
      const id = idOf(entry.id);
      const event = combatEventToPlayEvent(entry.event, deps.actor);
      if (!event || !recorded.has(id)) return;
      await deps.recorder.correct(id, event);
    },
    async removed(entryId) {
      const id = idOf(entryId);
      if (!recorded.delete(id)) return;
      await deps.recorder.retract(id, { id: `${id}:x` });
    },
  };
}
