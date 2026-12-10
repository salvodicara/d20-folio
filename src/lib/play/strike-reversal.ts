/**
 * What striking a damage line from the record gives the hero back (#1631, VISION
 * «Correzioni»: every correction recomputes state). It works from what the hit itself
 * recorded it took (`applied`, `tempAbsorbed`, `downed`), not from a snapshot, so a heal
 * or another hit since stays: the hero gets back the Hit Points this hit removed, capped
 * at the maximum, and loses the Unconscious it caused once they stand again.
 *
 * Only a hit that started above 0 Hit Points records what it took; a hit at 0 (a
 * death-save failure, instant death) and a line from before this existed are a record
 * only, so nothing is ever guessed back.
 *
 * A struck heal takes back the Hit Points it gave, but never to 0: a correction does
 * not knock a hero out (the DM's hit does), nor raise one who is down again. A heal
 * from 0 is a record only, since it also reset the death saves. Temporary Hit Points
 * are a record only: the pool they replaced is not in the line. Conditions:
 * {@link struckCondition}.
 */
import type { PcDamageTransitionResult } from "@/lib/combat-transition";
import { nextSessionId, type SessionLogStore } from "@/lib/session-log/recorder";
import type { LogItem } from "@/lib/session-log/types";
import type { CombatEvent } from "@/types/combat-log";

const UNCONSCIOUS = "unconscious";

/** The hero's vitals now, and what the reversal writes back. */
export interface HeroVitals {
  current: number;
  temp: number;
  max: number;
  deathSucc: number;
  deathFail: number;
  conditions: readonly string[];
}

export type RestoredVitals = Omit<HeroVitals, "max" | "conditions"> & {
  conditions: string[];
};

export function strikeReversal(
  now: HeroVitals,
  event: CombatEvent
): RestoredVitals | null {
  // Everything as it is now, but what the struck line changed.
  const keep = (over: Partial<RestoredVitals>): RestoredVitals => ({
    current: now.current,
    temp: now.temp,
    deathSucc: now.deathSucc,
    deathFail: now.deathFail,
    conditions: [...now.conditions],
    ...over,
  });
  switch (event.kind) {
    case "hp-damage":
      return damageBack(now, event);
    case "hp-heal": {
      // A heal from 0 also reset the death saves and shed Unconscious: not exact.
      if (event.current - event.amount <= 0) return null;
      // A hero down again since: taking a heal back never raises them.
      if (now.current <= 0) return null;
      // A correction never knocks the hero out: a hit since keeps them at 1 at least.
      return keep({ current: Math.max(1, now.current - event.amount) });
    }
    default:
      return null;
  }
}

/**
 * What a struck condition line changes: a gain comes off, a loss comes back. The
 * store applies it through its own condition paths (sources, effects, Hide's find-DC).
 * Unconscious follows the Hit Points, never a line; a condition already as the
 * strike would leave it changes nothing.
 */
export function struckCondition(
  event: CombatEvent,
  conditions: readonly string[]
): { remove: string } | { add: string } | null {
  if (event.kind !== "condition-gain" && event.kind !== "condition-loss") return null;
  const id = event.conditionId;
  if (id === UNCONSCIOUS) return null;
  const has = conditions.includes(id);
  if (event.kind === "condition-gain") return has ? { remove: id } : null;
  return has ? null : { add: id };
}

/** A hit gives back what it recorded it took; a line without the record gives nothing. */
function damageBack(
  now: HeroVitals,
  event: Extract<CombatEvent, { kind: "hp-damage" }>
): RestoredVitals | null {
  if (event.applied === undefined) return null;
  const temp = event.tempAbsorbed ?? 0;
  const current = Math.min(now.max, now.current + event.applied - temp);
  const standing = current > 0;
  return {
    current,
    temp: now.temp + temp,
    deathSucc: standing ? 0 : now.deathSucc,
    deathFail: standing ? 0 : now.deathFail,
    conditions:
      standing && event.downed
        ? now.conditions.filter((c) => c !== UNCONSCIOUS)
        : [...now.conditions],
  };
}

/** What a hit's log line records so that striking it can give it back: nothing for a
 *  hit taken at 0 Hit Points or one that killed outright. */
export function strikeRecord(
  transition: Pick<PcDamageTransitionResult, "events" | "instantDeath">,
  currentBefore: number
): { applied?: number; tempAbsorbed?: number; downed?: true } {
  const hit = transition.events.find((e) => e.kind === "hp-damage");
  if (!hit || currentBefore <= 0 || transition.instantDeath) return {};
  const downed = transition.events.some(
    (e) => e.kind === "condition-gain" && e.conditionId === UNCONSCIOUS
  );
  return {
    applied: hit.applied,
    ...(hit.tempAbsorbed ? { tempAbsorbed: hit.tempAbsorbed } : {}),
    ...(downed ? { downed: true as const } : {}),
  };
}

type HitEvent = Extract<
  PcDamageTransitionResult["events"][number],
  { kind: "hp-damage" }
>;

/** A hit's log line: the damage taken, and what striking it would give back. */
export function hitLogEvent(
  hit: HitEvent,
  transition: Pick<PcDamageTransitionResult, "events" | "instantDeath">,
  currentBefore: number
): CombatEvent {
  return {
    kind: "hp-damage",
    amount: hit.incoming,
    current: hit.current,
    max: hit.max,
    ...strikeRecord(transition, currentBefore),
  };
}

/** This sheet's lines someone struck from the session's record that the sheet still
 *  holds: the sheet removing its line is the mark that each is reversed once. */
export function struckOwnEntries(
  items: readonly LogItem[],
  characterId: string,
  held: ReadonlySet<string>
): string[] {
  const prefix = `pc:${characterId}:`;
  return items.flatMap((item) => {
    // Only a strike from the record (`<line>:struck`): the player's own take-back
    // (`<line>:x`) was already undone by their sheet, and reaches any other open
    // sheet of the same hero with the character itself.
    if (item.type !== "retract" || !item.target.startsWith(prefix)) return [];
    if (item.id !== `${item.target}:struck`) return [];
    const entryId = item.target.slice(prefix.length);
    return held.has(entryId) ? [entryId] : [];
  });
}

/**
 * Watch tonight's session for retractions of this sheet's lines, from the moment the
 * sheet opens: a strike made while it was closed is in the first snapshot, so it lands
 * then. `held` is read on every snapshot, and `reverse` drops the line, so a line is
 * reversed once however many snapshots name it.
 */
export function watchStruckLines(
  store: Pick<SessionLogStore, "latest" | "subscribe">,
  characterId: string,
  sheet: {
    held: () => ReadonlySet<string>;
    reverse: (entryId: string) => void;
    onError?: (error: unknown) => void;
  }
): { stop(): void; listening(): boolean } {
  let stopped = false;
  let unsubscribe: (() => void) | null = null;
  store
    .latest()
    .then((head) => {
      // Only a session open tonight: a campaign with none, or one whose last session
      // was another evening, opens no listener (nothing tonight can be struck).
      if (stopped || !head || nextSessionId(head, new Date()) !== head.id) return;
      unsubscribe = store.subscribe(
        head.id,
        (items) => {
          for (const id of struckOwnEntries(items, characterId, sheet.held()))
            sheet.reverse(id);
        },
        sheet.onError
      );
    })
    .catch((error: unknown) => sheet.onError?.(error));
  return {
    stop() {
      stopped = true;
      unsubscribe?.();
    },
    /** A session was open and is being watched; false asks the sheet to try again
     *  once its own first line of the evening has opened one. */
    listening: () => unsubscribe !== null && !stopped,
  };
}
