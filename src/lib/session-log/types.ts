/**
 * The session log — one append-only record per play session, shared by every device at
 * the table. Every gesture becomes a {@link PlayEvent}; state and the per-round report are
 * derived from the log, never stored beside it.
 *
 * Minimal declaration: only `kind` (and the number or id that makes the event mean
 * something) is required. Who, on whom and from what are optional; the report says only
 * what it knows. Round and encounter are NOT stamped on events: they follow from the
 * event's position after `round-start` / `encounter-start` markers, so a player's device
 * never needs to know the fight's state to record a gesture. A device that does know it
 * stamps the line with {@link SeenRound}, which wins over the position: only the DM's page
 * writes markers, so a line recorded while that page was closed would otherwise land in
 * the last round it marked.
 *
 * Order is the log's array order. The Firestore adapter appends with `arrayUnion`, which
 * gives every client the same total order (offline writes land in send order), so no
 * clock is needed.
 */

import type { RiderEffect } from "@/lib/activities/riders";
import type { ActionType } from "@/data/types";
import type { LocText } from "@/lib/loc-text";
import type { ChangeableStat } from "@/types/combat-chronicle";
import type { RestRecovery, SaveResults } from "@/types/combat-log";
import type { ConcentrationRef } from "@/types/ids";
import type { DamageInstance } from "@/lib/damage-intake";

/** A creature at the table: `pc-<uid>` or `monster-<n>` (the encounter's ids). */
export type CombatantId = string;

/** Where a declared number came from. Players type every result today; digital dice
 *  would be a second provenance, never a different event. */
export type RollProvenance = "manual";

/** One thing that happened. Fields beyond the discriminant are optional by design. */
export type PlayEvent =
  | {
      kind: "action";
      actor?: CombatantId;
      /** The feature, spell, item or attack used. */
      source?: LocText;
      slot?: ActionType;
      targets?: CombatantId[];
      /** One result for every target ("critical" = a critical hit). Readers ignore a
       *  value they do not know. */
      outcome?: "hit" | "miss" | "critical" | "saved" | "failed";
      /** The damage dealt, typed by the player for an attack with no target in Folio. */
      amount?: number;
      /** The slot paid above the spell's own level (an upcast): «(slot di 4° livello)». */
      upcast?: { level: number; pactMagic?: true };
      /** Each target's save (an older reader shows the shared `outcome`, set when every
       *  target agrees), and whether nothing came of it. */
      saves?: SaveResults;
      noEffect?: true;
      /** The check entered with the use (Search: Perception 17 vs DC 15). */
      check?: { skill: string; total: number; dc?: number };
    }
  | {
      kind: "damage" | "heal" | "temp-hp";
      amount: number;
      target?: CombatantId;
      actor?: CombatantId;
      source?: LocText;
      provenance?: RollProvenance;
      /** The attack roll that dealt this damage: "Longsword → Goblin: critical, 14". */
      outcome?: "hit" | "miss" | "critical";
      /** "Who struck?" answered with "no one": the attacker is deliberately unknown. */
      unattributed?: true;
      /** A player's hit on a monster: each type before its defenses, for the DM's
       *  screen to apply (#1628). */
      parts?: DamageInstance[];
      /** Dealt to knock out, not kill: the DM's screen leaves it to the DM. */
      knockOut?: true;
      /** The DM's screen applies this hit on a monster by itself (#1628); absent on a
       *  line written before it did, which the DM typed by hand. */
      dmApplies?: true;
    }
  | {
      /** The Hit Point maximum is reduced by `reduction` in total (0 = restored). */
      kind: "max-hp";
      reduction: number;
      target?: CombatantId;
    }
  | {
      kind: "condition";
      conditionId: string;
      gained: boolean;
      target?: CombatantId;
      source?: LocText;
    }
  | {
      kind: "concentration";
      spell: ConcentrationRef;
      started: boolean;
      actor?: CombatantId;
    }
  /** A Concentration save entered on the sheet: kept or lost, its DC and total. An
   *  older reader shows a neutral line. */
  | {
      kind: "concentration-save";
      spell: ConcentrationRef;
      dc: number;
      total?: number;
      passed: boolean;
      actor?: CombatantId;
    }
  | {
      kind: "status";
      /** The feature, spell or item whose lasting effect started or ran out. */
      sourceId: string;
      started: boolean;
      /** A D20 Test penalty's amount where it now stands (Raise Dead: 3 after a rest). */
      amount?: number;
      actor?: CombatantId;
    }
  /** A generic rider landed (pushed, slowed, drained, swallowed). An older reader
   *  shows a neutral line. */
  | {
      kind: "rider";
      rider: RiderEffect;
      target?: CombatantId;
      actor?: CombatantId;
      source?: LocText;
    }
  | { kind: "down"; target: CombatantId }
  | { kind: "stabilized"; target: CombatantId; actor?: CombatantId; source?: LocText }
  | {
      kind: "resource-grant";
      resource: "bardic-inspiration-die" | "heroic-inspiration";
      value?: string;
      target: CombatantId;
      actor?: CombatantId;
      source?: LocText;
    }
  | {
      /** The DM changed a monster's stat in place: "Goblin: AC 15 → 13". */
      kind: "stat-change";
      stat: ChangeableStat;
      /** Absent when the value before was unknown. */
      from?: number;
      to: number;
      target: CombatantId;
    }
  /** The Exhaustion level changed (`to` 0 = it ended). An older reader shows a
   *  neutral line. */
  | {
      kind: "exhaustion";
      /** Absent when the level before was unknown. */
      from?: number;
      to: number;
      target?: CombatantId;
      source?: LocText;
    }
  /** `count` spell slots of `level` were spent or regained by hand. */
  | {
      kind: "spell-slot";
      level: number;
      count: number;
      spent: boolean;
      pactMagic?: true;
      actor?: CombatantId;
      source?: LocText;
    }
  /** Heroic Inspiration was gained or spent (given by someone else: `resource-grant`). */
  | { kind: "inspiration"; gained: boolean; target?: CombatantId; source?: LocText }
  /** A death-save mark; `rolledBy: "dm"` when the DM ticked it from the fight. */
  | {
      kind: "death-save";
      outcome: "success" | "failure";
      actor?: CombatantId;
      rolledBy?: "dm";
    }
  /** A class resource spent or regained (Bardic Inspiration, Rage, Second Wind…):
   *  `resource` is the feature's stable id, named at render. */
  | {
      kind: "resource";
      resource: string;
      count: number;
      spent: boolean;
      actor?: CombatantId;
    }
  /** A rest, with what it gave back (each field set only when something came back). */
  | ({ kind: "rest"; rest: "short" | "long"; actor?: CombatantId } & RestRecovery)
  /** A character went up a level in `classId` (the class's stable id, named at render). */
  | { kind: "level-up"; from: number; to: number; classId: string; actor?: CombatantId }
  /** Minutes pass outside the turn order; what runs out in them ends. */
  | { kind: "time-passes"; minutes: number; actor?: CombatantId }
  | {
      kind: "encounter-start";
      encounterId: string;
      /** Display names of the fight's non-PC creatures (typed by the DM), so the report
       *  can still name them after the encounter is gone. PCs resolve from the party. */
      names?: Record<CombatantId, string>;
    }
  | { kind: "encounter-end"; encounterId: string; outcome?: "victory" | "ended" }
  | { kind: "round-start"; round: number }
  /** A member started (or ended) a solo fight on their own sheet: no section of its
   *  own in a campaign report, a strong signal for the inferred fight
   *  (`inferFights`). Never rendered. */
  | { kind: "solo-fight"; started: boolean; actor: CombatantId }
  | {
      /** An initiative roll: the raw d20 and its total; `rolledBy: "dm"` when the DM
       *  rolled it for a player who had not (the DM's «Tira per chi manca»). */
      kind: "initiative";
      actor: CombatantId;
      roll: number;
      total: number;
      rolledBy?: "dm";
    }
  | { kind: "note"; text: string; actor?: CombatantId };

export type PlayEventKind = PlayEvent["kind"];

/** Envelope common to every log item. `by` is the uid of the device's user. */
interface LogItemBase {
  /** Unique across the session (client-generated). */
  id: string;
  by: string;
  /** Unix ms on the recording device — display only, never used for ordering. */
  at: number;
}

/** A gesture, a correction of an earlier gesture, or its retraction. Corrections are
 *  appended like everything else, so history is never rewritten.
 *
 *  The narrative overrides (owner, 2026-10-16) are items too: `hide` / `show` take a line
 *  out of the narrative and bring it back, `move` places it after another line (`null`:
 *  first). A reader older than them drops them, so it shows the narrative unedited. */
/** The fight and round the recording device saw when the line was written. Optional and
 *  additive: a v0.25.0 reader ignores it and places the line by position. */
export interface SeenRound {
  encounterId: string;
  round: number;
}

export type LogItem =
  | (LogItemBase & { type: "event"; event: PlayEvent; seen?: SeenRound })
  | (LogItemBase & { type: "correct"; target: string; event: PlayEvent })
  | (LogItemBase & { type: "retract"; target: string })
  | (LogItemBase & { type: "hide"; target: string })
  | (LogItemBase & { type: "show"; target: string })
  | (LogItemBase & { type: "move"; target: string; after: string | null });
