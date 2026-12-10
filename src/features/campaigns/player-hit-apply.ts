/**
 * A player's hit on a monster applies itself on the DM's screen (#1628, owner
 * 2026-12-10; the pattern of Foundry's midi-qol auto-apply). A player cannot write a
 * monster's Hit Points, so their sheet logs the hit as a session line; the DM's device,
 * which already reads the session log to mirror the fight, lands each such line on the
 * monster through its own defenses.
 *
 * Exactly once: the fight keeps a mark per applied line (`EncounterState.playerHits`),
 * checked and written inside the same transaction as the hit, so two DM tabs, a reload
 * or a repeated snapshot never apply a line twice. The DM keeps the last word: the
 * hit's beats carry the DM's usual Undo, and an undone line stays marked, so it never
 * comes back. A line the player takes back reverses the beats it added.
 *
 * Only damage, and only lines stamped with this fight: a non-lethal hit is left to the
 * DM (the engine path has no knock-out yet), and a line written before this existed
 * carries no `dmApplies`, so a hit the DM already typed by hand is never replayed.
 *
 * Pure: the planners return the fight's patch; `combat-lifecycle-io` runs them in the
 * campaign transaction.
 */
import type { TFunction } from "i18next";
import type { CampaignDoc, EncounterState, PlayerHitMark } from "@/types/campaign";
import type { DamageInstance } from "@/lib/damage-intake";
import type { SessionEntry } from "@/lib/session-log/fold";

import { planUndoBeats, type CombatFields, type CombatPatch } from "./combat-lifecycle";
import { applyAdversaryDamageParts } from "./encounter-world-command";

/** A player's logged hit the DM's screen still has to apply. */
export interface PlayerHit {
  /** The session line's id (`pc:<characterId>:<entryId>`). */
  line: string;
  /** The monster's combatant id. */
  target: string;
  /** The damage before the monster's defenses: typed when the tray knew the types. */
  parts: DamageInstance[];
}

/** Session lines a hero's sheet mirrored in (`createCharacterLogMirror`). */
const isSheetLine = (id: string): boolean => id.startsWith("pc:");

const marked = (encounter: EncounterState, line: string): boolean =>
  (encounter.playerHits ?? []).some((mark) => mark.line === line);

/** The players' hits on this fight's monsters that the DM's screen has not applied. */
export function pendingPlayerHits(
  encounter: EncounterState | null,
  entries: ReadonlyArray<SessionEntry>
): PlayerHit[] {
  if (!encounter) return [];
  const fightId = String(encounter.epoch);
  const monsters = new Set(
    encounter.combatants.filter((c) => c.kind === "monster").map((c) => c.id)
  );
  return entries.flatMap((entry): PlayerHit[] => {
    const event = entry.event;
    if (
      !isSheetLine(entry.id) ||
      entry.encounterId !== fightId ||
      event.kind !== "damage" ||
      !event.dmApplies ||
      event.knockOut ||
      event.target === undefined ||
      !monsters.has(event.target) ||
      marked(encounter, entry.id)
    )
      return [];
    const parts = event.parts ?? [{ amount: event.amount }];
    return [{ line: entry.id, target: event.target, parts }];
  });
}

/** The applied lines taken out of the record since, by the player (Undo) or by the DM
 *  (strike from the record), whose beats still stand. */
export function retractedPlayerHits(
  encounter: EncounterState | null,
  retracted: ReadonlySet<string>
): string[] {
  return (encounter?.playerHits ?? [])
    .filter((mark) => !mark.retracted && retracted.has(mark.line))
    .map((mark) => mark.line);
}

type Table = CombatFields & Pick<CampaignDoc, "dmUid">;
interface Who {
  uid: string;
  campaignId: string;
}

/**
 * The DM's device lands one player hit: the monster takes it through its defenses, the
 * new damage beats name the line (so the session mirror does not tell it twice), and
 * the line is marked. A hit that changes nothing is marked too, so it is not retried.
 * Null for anyone but the DM, with no fight, or when the line is already marked.
 */
export function planPlayerHit(
  campaign: Table,
  input: Who & { hit: PlayerHit }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  if (marked(fight, input.hit.line)) return null;
  const before = new Set((fight.events ?? []).map((event) => event.id));
  const hit = applyAdversaryDamageParts(
    fight,
    input.campaignId,
    input.hit.target,
    input.hit.parts,
    input.hit.line
  );
  const beats = (hit.events ?? []).filter((event) => !before.has(event.id));
  const events = (hit.events ?? []).map((event) =>
    beats.includes(event) && event.kind === "hp-damage"
      ? { ...event, fromLine: input.hit.line }
      : event
  );
  const mark: PlayerHitMark = { line: input.hit.line, beats: beats.map((b) => b.id) };
  return {
    encounter: { ...hit, events, playerHits: [...(hit.playerHits ?? []), mark] },
  };
}

/** The player took an applied line back: its beats are reversed (the DM's Undo path)
 *  and the mark remembers it. Null for anyone but the DM or a line not standing. */
export function planPlayerHitRetraction(
  campaign: Table,
  input: Who & { line: string }
): CombatPatch | null {
  const fight = campaign.encounter;
  const mark = fight?.playerHits?.find((m) => m.line === input.line && !m.retracted);
  if (!fight || !mark) return null;
  const undone = planUndoBeats(campaign, { ...input, eventIds: mark.beats });
  if (!undone?.encounter) return null;
  const playerHits = (undone.encounter.playerHits ?? []).map((m) =>
    m.line === input.line ? { ...m, retracted: true as const } : m
  );
  return { encounter: { ...undone.encounter, playerHits } };
}

/** What a player's applied hit did to the monster, for the DM's line («applied: 7 → 2»):
 *  the HP before its first beat and after its last. Null for a line not applied (or
 *  taken back), so the DM types only what this did not land. */
export function playerHitApplied(
  encounter: EncounterState | null,
  line: string
): { from: number; to: number } | null {
  const mark = encounter?.playerHits?.find((m) => m.line === line && !m.retracted);
  if (!mark) return null;
  const beats = (encounter?.events ?? []).filter(
    (e) => e.kind === "hp-damage" && e.fromLine === line
  );
  const first = beats[0];
  const last = beats[beats.length - 1];
  if (first?.kind !== "hp-damage" || last?.kind !== "hp-damage") return null;
  return {
    from: first.current + first.amount - (first.tempAbsorbed ?? 0),
    to: last.current,
  };
}

/** A feed line as the DM reads it: with «applied: 7 → 2 HP» when the DM's screen
 *  already landed that player's hit, so it is never retyped. */
export function withHitApplied(
  text: string,
  applied: { from: number; to: number } | null,
  t: TFunction
): string {
  return applied ? `${text} · ${t("fight.hitApplied", applied)}` : text;
}
