/**
 * The combat lifecycle's campaign moves (owner 2026-10-23, `encounter-lifecycle.ts`): a
 * roll starts or joins the fight, anyone ends it, anyone reopens it. Pure plans over the
 * campaign document: each returns the whole fields to write, or null when there is
 * nothing to do. `combat-lifecycle-io.ts` writes them in one transaction.
 *
 * An ended fight moves to its own document (`campaigns/{id}/combat/ended`, the "kept
 * fight") and `encounter` goes back to null, so a client that predates `ended` (v0.25.0)
 * reads the fight as over, exactly as after a DM's end.
 * The moves a member may make are the ones firestore.rules grants (`memberStartsFight`,
 * `memberJoinsOrResorts`, `memberCancelsFight`, `memberEndsFight`, `memberReopensFight`).
 */

import type { DamageRetaliation } from "@/lib/combat-transition";
import type { DamageInstance } from "@/lib/damage-intake";
import type { LocText } from "@/lib/loc-text";
import { stripUndefined } from "@/lib/strip-undefined";
import type {
  CampaignDoc,
  EncounterCombatant,
  EncounterEndReason,
  EncounterState,
} from "@/types/campaign";

import {
  addMonster,
  addRosterCombatant,
  parseEncounterState,
  removeCombatant,
  restoreMonsterUse,
  rollMonsterRecharge,
  clearInitiativeSwap,
  setInitiativeSwap,
  setMonsterBardicInspirationDie,
  spendMonsterUse,
  reorderCombatant,
  setHidden,
  setInitiative,
  setMonsterAc,
  setMonsterCondition,
  setMonsterName,
  setMonsterNotes,
  setMonsterSide,
  setMonsterTempHp,
  setRevealed,
  type EncounterPcSeed,
  type MonsterLimitedUse,
  type MonsterInput,
  type RosterCombatantInput,
} from "@/lib/play/encounter";
import {
  endCombat,
  encounterEndReason,
  reopenCombat,
  rollInitiative,
} from "@/lib/play/encounter-lifecycle";
import { recordCondition, recordPcHp, undoHpEvent } from "./combat-chronicle";
import {
  applyAdversaryDamageParts,
  applyAdversaryHeal,
  landRetaliations,
  undoAdversaryChronicleEvent,
} from "./encounter-world-command";

/** What a lifecycle move writes: campaign fields, and the kept fight (`null` deletes it). */
export interface CombatPatch {
  encounter?: EncounterState | null;
  endedEncounter?: EncounterState | null;
  encounterInit?: Record<string, number>;
  encounterSkipped?: Record<string, boolean>;
}

/** What a move reads: the campaign's fight fields and the kept fight, when there is one. */
export type CombatFields = Pick<
  CampaignDoc,
  "encounter" | "encounterInit" | "memberDetails" | "encounterSkipped"
> & {
  endedEncounter?: EncounterState | null;
};

/**
 * A member whose character a fight takes in: its id and the party snapshot
 * (`attachCharacter` writes both). The one rule for who may roll into a fight.
 */
export function isAttached(
  member:
    | Pick<CombatFields["memberDetails"][string], "characterId" | "character">
    | undefined
): boolean {
  return Boolean(member?.characterId && member.character);
}

/** The members with an attached character: who is in a fight that starts now. */
function attached(campaign: CombatFields): {
  seeds: Record<string, EncounterPcSeed>;
  uids: string[];
} {
  const seeds: Record<string, EncounterPcSeed> = {};
  const uids: string[] = [];
  for (const [uid, member] of Object.entries(campaign.memberDetails)) {
    if (isAttached(member) && member.characterId) {
      seeds[uid] = { characterId: member.characterId };
      uids.push(uid);
    }
  }
  return { seeds, uids };
}

/** Every rolled PC's initiative total (raw roll + the view's bonus), by combatant id. */
function totals(
  init: Readonly<Record<string, number>>,
  bonuses: Readonly<Record<string, number>>
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(init).map(([uid, roll]) => [
      `pc-${uid}`,
      roll + (bonuses[`pc-${uid}`] ?? 0),
    ])
  );
}

export interface RollPlan {
  patch: CombatPatch;
  /** This roll started the fight (its undo cancels it). */
  started: boolean;
  /** The roller's roll before this one (its undo restores it). */
  previous: number | null;
  epoch: number;
  /** The fight's round once the roll is in. */
  round: number;
}

/**
 * Record `uid`'s initiative roll (`null` takes it back). With no fight running it starts
 * one; a roller not in the fight joins it; the order follows. A fight the DM runs by hand
 * (no `clock`) only records the roll: its order is the DM's.
 */
export function planRoll(
  campaign: CombatFields,
  input: {
    uid: string;
    roll: number | null;
    /** Each PC's initiative bonus from the encounter view, by combatant id. */
    bonuses: Readonly<Record<string, number>>;
    now: number;
  }
): RollPlan | null {
  const { uid, roll, now } = input;
  const live = campaign.encounter ?? null;
  const previous = campaign.encounterInit?.[uid] ?? null;
  if (!live && roll === null) return null;
  const starting = !live;
  const others = Object.entries(starting ? {} : (campaign.encounterInit ?? {})).filter(
    ([other]) => other !== uid
  );
  const init: Record<string, number> = Object.fromEntries(
    roll === null ? others : [...others, [uid, roll]]
  );
  if (live && live.clock === undefined) {
    return {
      patch: { encounterInit: init },
      started: false,
      previous,
      epoch: live.epoch,
      round: live.round,
    };
  }
  const { seeds, uids } = attached(campaign);
  if (starting && !seeds[uid]) return null;
  const fight = rollInitiative(live, {
    combatantId: `pc-${uid}`,
    pcInitiatives: totals(init, input.bonuses),
    seeds,
    attachedUids: uids,
    now,
  });
  return {
    patch: starting
      ? { encounter: fight, encounterInit: init, encounterSkipped: {} }
      : { encounter: fight, encounterInit: init },
    started: starting,
    previous,
    epoch: fight.epoch,
    round: fight.round,
  };
}

/**
 * The undo of a roll that started the fight: the fight goes, while nobody has fought in
 * it yet (no creature, no beat, no turn passed) and the roll is still the only one.
 */
export function planCancel(
  campaign: CombatFields,
  input: { uid: string; epoch: number }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || fight.epoch !== input.epoch) return null;
  const rolled = Object.keys(campaign.encounterInit ?? {});
  if (fight.nextMonsterOrdinal !== 1 || (fight.events?.length ?? 0) > 0) return null;
  if (fight.clock?.turnsBegun || rolled.some((other) => other !== input.uid)) return null;
  return { encounter: null, encounterInit: {} };
}

/**
 * The DM's «Run encounter»: a fresh fight with nobody rolled. A fight already running
 * stays as it is (`null`, nothing written): a player's roll may have started it seconds
 * before the DM's screen showed it, and a reset would wipe that roll (#1525). A fight
 * past its auto-end (idle, its enemies down) is not running any more: it is replaced.
 */
export function planStart(
  campaign: CombatFields,
  input: { fresh: EncounterState; now: number }
): CombatPatch | null {
  const live = campaign.encounter;
  if (live && !live.ended && encounterEndReason(live, { now: input.now }) === null)
    return null;
  return { encounter: input.fresh, encounterInit: {}, encounterSkipped: {} };
}

/** End the running fight, keeping it so it can reopen. */
export function planEnd(
  campaign: CombatFields,
  input: { reason: EncounterEndReason; now: number; epoch?: number }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || (input.epoch !== undefined && fight.epoch !== input.epoch)) return null;
  return { encounter: null, endedEncounter: endCombat(fight, input.reason, input.now) };
}

/** Reopen the last ended fight exactly where it stopped, while no other fight runs. */
export function planReopen(
  campaign: CombatFields,
  input: { now: number; epoch?: number }
): CombatPatch | null {
  const kept = campaign.endedEncounter;
  if (campaign.encounter || !kept?.ended) return null;
  if (input.epoch !== undefined && kept.epoch !== input.epoch) return null;
  return { encounter: reopenCombat(kept, input.now), endedEncounter: null };
}

/** The Firestore writes of a patch: the campaign's fields, and the kept-fight document
 *  (`undefined` untouched, `null` deleted). Each fight is checked by the encounter parser
 *  first, so a write never stores a fight readers would reject. */
export function combatPatchFields(patch: CombatPatch): {
  campaign: Record<string, unknown>;
  kept?: { fight: unknown } | null;
} {
  const fight = (state: EncounterState) => stripUndefined(parseEncounterState(state));
  const campaign: Record<string, unknown> = {};
  if ("encounter" in patch)
    campaign.encounter = patch.encounter ? fight(patch.encounter) : null;
  if (patch.encounterInit) campaign.encounterInit = patch.encounterInit;
  if (patch.encounterSkipped) campaign.encounterSkipped = patch.encounterSkipped;
  if (!("endedEncounter" in patch)) return { campaign };
  return {
    campaign,
    kept: patch.endedEncounter ? { fight: fight(patch.endedEncounter) } : null,
  };
}

export interface MissingRollPlan {
  patch: CombatPatch;
  /** The rolls this move made, by member uid (the raw d20). */
  rolled: Record<string, number>;
  /** This move started the fight. */
  started: boolean;
  epoch: number;
  /** The fight's round once the rolls are in. */
  round: number;
}

/** Whose initiative is missing: every PC in the fight without a roll, or, with no fight
 *  running, every member with an attached character (in a fight, not one who sat it
 *  out). The rolls an ended fight leaves
 *  behind are kept for its reopen; they are not rolls for the next fight (a roll that
 *  starts one also ignores them). */
export function missingRollers(campaign: CombatFields): string[] {
  if (!campaign.encounter) return attached(campaign).uids;
  const rolled = campaign.encounterInit ?? {};
  // a hero who sat the fight out owes no roll
  const out = campaign.encounterSkipped ?? {};
  return campaign.encounter.combatants
    .flatMap((c) => (c.kind === "pc" ? [c.memberUid] : []))
    .filter((uid) => rolled[uid] === undefined && !out[uid]);
}

/**
 * The DM's «Tira per chi manca»: a d20 for every PC who has not rolled, each with that
 * PC's own bonus, as if each had rolled it; the first one starts the fight when none
 * runs. Null for anyone but the DM, or when nobody is missing.
 */
export function planRollForMissing(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: {
    uid: string;
    bonuses: Readonly<Record<string, number>>;
    now: number;
    /** One d20 roll (crypto-random in the app, fixed in tests). */
    d20: () => number;
  }
): MissingRollPlan | null {
  if (input.uid !== campaign.dmUid) return null;
  const missing = missingRollers(campaign);
  if (missing.length === 0) return null;
  let current: CombatFields = campaign;
  let patch: CombatPatch = {};
  let started = false;
  const rolled: Record<string, number> = {};
  for (const uid of missing) {
    const roll = input.d20();
    const plan = planRoll(current, { uid, roll, bonuses: input.bonuses, now: input.now });
    if (!plan) continue;
    started ||= plan.started;
    rolled[uid] = roll;
    patch = { ...patch, ...plan.patch };
    current = { ...current, ...plan.patch };
  }
  const fight = current.encounter;
  if (Object.keys(rolled).length === 0 || !fight) return null;
  return { patch, rolled, started, epoch: fight.epoch, round: fight.round };
}

/**
 * The undo of {@link planRollForMissing}: the rows it filled empty again, while each
 * still holds its roll in the same fight (a player who has re-rolled since keeps it, and
 * the undo refuses). A move that started the fight takes it away, while nobody has
 * fought in it and its rolls are still the only ones.
 */
export function planUnrollMissing(
  campaign: CombatFields,
  input: {
    rolled: Readonly<Record<string, number>>;
    started: boolean;
    epoch: number;
    bonuses: Readonly<Record<string, number>>;
    now: number;
  }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || fight.epoch !== input.epoch) return null;
  const init = campaign.encounterInit ?? {};
  const mine = Object.entries(input.rolled);
  if (mine.some(([uid, roll]) => init[uid] !== roll)) return null;
  if (input.started) {
    const others = Object.keys(init).filter((uid) => input.rolled[uid] === undefined);
    if (others.length > 0 || fight.nextMonsterOrdinal !== 1) return null;
    if ((fight.events?.length ?? 0) > 0 || fight.clock?.turnsBegun) return null;
    return { encounter: null, encounterInit: {} };
  }
  let current: CombatFields = campaign;
  let patch: CombatPatch = {};
  for (const [uid] of mine) {
    const plan = planRoll(current, {
      uid,
      roll: null,
      bonuses: input.bonuses,
      now: input.now,
    });
    if (!plan) return null;
    patch = { ...patch, ...plan.patch };
    current = { ...current, ...plan.patch };
  }
  return patch;
}

/** A hit the DM landed on a PC through the peer write, as the fight records it. */
export interface PcDamageBeat {
  uid: string;
  campaignId: string;
  /** The PC's combatant id (`pc-<uid>`). */
  targetId: string;
  amount: number;
  /** The PC's HP before and after the write (its own damage rule decided them). */
  preCurrent: number;
  postCurrent: number;
  max: number;
  tempAbsorbed?: number;
  /** The creature that hit, when the DM named one. */
  attackerId?: string;
  action?: LocText;
  /** What the hit sends back to its attacker (Armor of Agathys), landed here. */
  retaliations: ReadonlyArray<DamageRetaliation>;
}

/**
 * The fight's side of the DM's hit on a PC: the beat (and the fall, at 0), and what the
 * hit sends back landed on the attacker, in one write. Returns the lines it added, for
 * its undo. Null for anyone but the DM, or with no fight running.
 */
export function planPcDamageBeat(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  beat: PcDamageBeat
): { patch: CombatPatch; eventIds: string[] } | null {
  const fight = campaign.encounter;
  if (!fight || beat.uid !== campaign.dmUid) return null;
  const recorded = recordPcHp(fight, {
    targetId: beat.targetId,
    kind: "damage",
    amount: beat.amount,
    preCurrent: beat.preCurrent,
    postCurrent: beat.postCurrent,
    max: beat.max,
    ...(beat.tempAbsorbed ? { tempAbsorbed: beat.tempAbsorbed } : {}),
    ...(beat.attackerId ? { attackerId: beat.attackerId } : {}),
    ...(beat.action ? { action: beat.action } : {}),
  });
  const next = landRetaliations(recorded, beat.campaignId, beat.retaliations);
  const before = new Set((fight.events ?? []).map((event) => event.id));
  const eventIds = (next.events ?? [])
    .map((event) => event.id)
    .filter((id) => !before.has(id));
  return { patch: { encounter: next }, eventIds };
}

/**
 * The undo of a DM move's lines: each line it added comes off the fight, newest first,
 * and a monster's HP line gives the HP back. Null for anyone but the DM, or when the
 * fight is gone.
 */
export function planUndoBeats(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; campaignId: string; eventIds: ReadonlyArray<string> }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  let next = fight;
  for (const id of [...input.eventIds].reverse()) {
    const event = next.events?.find((candidate) => candidate.id === id);
    if (!event) continue;
    const target =
      "targetId" in event
        ? next.combatants.find((combatant) => combatant.id === event.targetId)
        : undefined;
    const undone =
      target?.kind === "monster"
        ? undoAdversaryChronicleEvent(next, input.campaignId, id)
        : event.kind === "hp-damage" || event.kind === "hp-heal"
          ? undoHpEvent(next, id)
          : next;
    next = {
      ...undone,
      events: (undone.events ?? []).filter((candidate) => candidate.id !== id),
    };
  }
  return { encounter: next };
}

/** What the DM does to a monster's Hit Points: a hit (typed parts, through its own
 *  defenses) or a heal. */
export type MonsterHpChange =
  | { kind: "damage"; parts: ReadonlyArray<DamageInstance>; attackerId?: string }
  | { kind: "heal"; amount: number };

/**
 * The DM's hit or heal on a monster, with the lines it adds for its undo
 * ({@link planUndoBeats}). Null for anyone but the DM, with no fight running, or when
 * nothing changed.
 */
export function planMonsterHp(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; campaignId: string; monsterId: string; change: MonsterHpChange }
): { patch: CombatPatch; eventIds: string[] } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const { change } = input;
  const next =
    change.kind === "damage"
      ? applyAdversaryDamageParts(fight, input.campaignId, input.monsterId, change.parts)
      : applyAdversaryHeal(fight, input.campaignId, input.monsterId, change.amount);
  if (next === fight) return null;
  const before = new Set((fight.events ?? []).map((event) => event.id));
  const eventIds = (next.events ?? [])
    .map((event) => event.id)
    .filter((id) => !before.has(id));
  return { patch: { encounter: next }, eventIds };
}

/**
 * The DM puts a condition on a monster, or takes it off, with its line in the fight. Its
 * undo is the same move inverted. Null for anyone but the DM, with no fight running,
 * or when the monster already has (or lacks) it.
 */
export function planMonsterCondition(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; conditionId: string; active: boolean }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  if (monster.conditions.includes(input.conditionId) === input.active) return null;
  const next = recordCondition(
    setMonsterCondition(fight, input.monsterId, input.conditionId, input.active),
    input.monsterId,
    input.conditionId,
    input.active
  );
  return { encounter: next };
}

/**
 * The DM sets a monster's initiative (the turn order follows), handing back the old
 * value for the undo. Null for anyone but the DM, with no fight running, or when the
 * value is the same.
 */
export function planMonsterInitiative(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; value: number | null }
): { patch: CombatPatch; previous: number | null } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster" || monster.initiative === input.value) return null;
  return {
    patch: { encounter: setInitiative(fight, input.monsterId, input.value) },
    previous: monster.initiative,
  };
}

/**
 * The DM hides a combatant from the players (an ambush) or shows it again. Null for
 * anyone but the DM, with no fight running, or when nothing changes; the undo is the
 * opposite plan.
 */
export function planCombatantHidden(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; id: string; hidden: boolean }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const combatant = fight.combatants.find((c) => c.id === input.id);
  if (!combatant || (combatant.hidden === true) === input.hidden) return null;
  return { encounter: setHidden(fight, input.id, input.hidden) };
}

/**
 * The DM shows the players a monster's exact Hit Points (or the concealed band again).
 * Only a monster: a hero always sees its own. The undo is the opposite plan.
 */
export function planMonsterRevealed(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; revealed: boolean }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster" || (monster.revealed === true) === input.revealed)
    return null;
  return { encounter: setRevealed(fight, input.monsterId, input.revealed) };
}

/**
 * The DM switches a creature between enemy and ally (never inferred from its type),
 * handing back the side it had for the undo.
 */
export function planMonsterSide(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; side: "ally" | "enemy" }
): { patch: CombatPatch; previous: "ally" | "enemy" } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  const previous = monster.side === "ally" ? "ally" : "enemy";
  if (previous === input.side) return null;
  return {
    patch: { encounter: setMonsterSide(fight, input.monsterId, input.side) },
    previous,
  };
}

/** A monster card's fields the DM edits (the classic MonsterCard body). */
export interface MonsterEdit {
  name: string;
  ac: number;
  notes: string;
}

/**
 * The DM edits a monster's card: its name, Armor Class and private notes. Hands back the
 * old values, so the undo puts every field back. Null for anyone but the DM, for a hero,
 * or when nothing changes (a blank name is no name: the old one stays).
 */
export function planMonsterEdit(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string } & Partial<MonsterEdit>
): { patch: CombatPatch; previous: MonsterEdit } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  let next = fight;
  if (input.name !== undefined) next = setMonsterName(next, monster.id, input.name);
  if (input.ac !== undefined) next = setMonsterAc(next, monster.id, input.ac);
  if (input.notes !== undefined && input.notes.trim() !== (monster.notes ?? "").trim())
    next = setMonsterNotes(next, monster.id, input.notes);
  const edited = next.combatants.find((c) => c.id === monster.id);
  if (
    edited?.kind !== "monster" ||
    (edited.name === monster.name &&
      edited.ac === monster.ac &&
      (edited.notes ?? "") === (monster.notes ?? ""))
  )
    return null;
  return {
    patch: { encounter: next },
    previous: { name: monster.name, ac: monster.ac, notes: monster.notes ?? "" },
  };
}

/**
 * The DM types a hero's d20 for a player without the app (the classic hub's InitVital):
 * the hero's own roll, recorded as if they had rolled it. Null for anyone but the DM, or
 * for a member who has no hero in this campaign.
 */
export function planDmHeroRoll(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: {
    uid: string;
    heroUid: string;
    roll: number | null;
    bonuses: Readonly<Record<string, number>>;
    now: number;
  }
): RollPlan | null {
  if (input.uid !== campaign.dmUid) return null;
  if (!isAttached(campaign.memberDetails[input.heroUid])) return null;
  return planRoll(campaign, {
    uid: input.heroUid,
    roll: input.roll,
    bonuses: input.bonuses,
    now: input.now,
  });
}

/** What putting a removed creature back needs: itself, its place, the turn it held. */
export interface RemovedCombatant {
  combatant: EncounterCombatant;
  /** Its index among the fight's combatants. */
  index: number;
  /** Who followed it in the order (null: it was last, or not in the order). */
  beforeId: string | null;
  inOrder: boolean;
  /** The turn and round it was taken out on, when it held the turn. */
  turn: { round: number; nextId: string | null } | null;
}

/**
 * The DM takes a creature out of the fight (the classic MonsterCard «Remove»). Only a
 * monster: a hero leaves with their own character. Null for anyone but the DM.
 */
export function planRemoveCombatant(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; id: string }
): { patch: CombatPatch; removed: RemovedCombatant } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const index = fight.combatants.findIndex((c) => c.id === input.id);
  const combatant = fight.combatants[index];
  if (combatant?.kind !== "monster") return null;
  const order = fight.order ?? [];
  const at = order.indexOf(input.id);
  const next = removeCombatant(fight, input.id);
  return {
    patch: { encounter: next },
    removed: {
      combatant,
      index,
      beforeId: at >= 0 ? (order[at + 1] ?? null) : null,
      inOrder: at >= 0,
      turn:
        fight.currentCombatantId === input.id
          ? { round: fight.round, nextId: next.currentCombatantId }
          : null,
    },
  };
}

/**
 * The undo of {@link planRemoveCombatant}: the creature comes back to its place, and to
 * its turn when it held it and the turn has not moved since. Null when it is already
 * back, or for anyone but the DM.
 */
export function planRestoreCombatant(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; removed: RemovedCombatant }
): CombatPatch | null {
  const fight = campaign.encounter;
  const { combatant, index, beforeId, inOrder, turn } = input.removed;
  if (!fight || input.uid !== campaign.dmUid) return null;
  if (fight.combatants.some((c) => c.id === combatant.id)) return null;
  const combatants = [...fight.combatants];
  combatants.splice(Math.min(index, combatants.length), 0, combatant);
  let order = fight.order;
  if (inOrder && order) {
    const at = beforeId === null ? -1 : order.indexOf(beforeId);
    order = [...order];
    order.splice(at < 0 ? order.length : at, 0, combatant.id);
  }
  const back =
    turn && fight.currentCombatantId === turn.nextId
      ? { currentCombatantId: combatant.id, round: turn.round }
      : {};
  return { encounter: { ...fight, combatants, ...(order ? { order } : {}), ...back } };
}

/**
 * The DM gives a monster temporary Hit Points (D&D Beyond's HP menu: Temp HP). Hands
 * back the old value for the undo. Null for anyone but the DM, for a hero (theirs live on
 * their sheet), or when nothing changes.
 */
export function planMonsterTempHp(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; temp: number }
): { patch: CombatPatch; previous: number } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  const next = setMonsterTempHp(fight, monster.id, input.temp);
  if (next === fight) return null;
  return { patch: { encounter: next }, previous: monster.hp.temp };
}

/** A change to one monster limited use: spend one; roll the d6 for a spent Recharge;
 *  regain them all (legendary actions at the start of its turn); or put `count` back
 *  as it was (the undo). */
export type MonsterUseChange =
  | { kind: "spend" }
  | { kind: "recharge"; d6: number }
  | { kind: "regain" }
  | { kind: "set"; count: number };

/** The order with the two places traded (unchanged when either is not in it). */
function swapPlaces(order: readonly string[], a: string, b: string): string[] {
  const i = order.indexOf(a);
  const j = order.indexOf(b);
  if (i < 0 || j < 0) return [...order];
  const next = [...order];
  next[i] = b;
  next[j] = a;
  return next;
}

/** The two trade places in the order; the turn stays on its place (whoever now holds
 *  the turn holder's place has the turn). */
function tradePlaces(state: EncounterState, a: string, b: string): EncounterState {
  if (!state.order) return state;
  const current = state.currentCombatantId;
  const holder = current === a ? b : current === b ? a : current;
  return { ...state, order: swapPlaces(state.order, a, b), currentCombatantId: holder };
}

/** The DM performs an Alert hero's Initiative Swap with a willing ally (the classic
 *  screen's swap): the two trade places in the order, and the swap is recorded. Null for
 *  anyone but the DM, a source that is not a hero, or a target off the heroes' side. */
export function planAlertSwap(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; sourceId: string; targetId: string }
): { patch: CombatPatch } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const swapped = setInitiativeSwap(fight, input.sourceId, input.targetId);
  if (swapped === fight) return null;
  return { patch: { encounter: tradePlaces(swapped, input.sourceId, input.targetId) } };
}

/** The undo of {@link planAlertSwap}: the places traded back and the swap forgotten. */
export function planAlertSwapUndo(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; sourceId: string; targetId: string }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const swap = fight.initiativeSwaps?.find((s) => s.sourceId === input.sourceId);
  if (swap?.targetId !== input.targetId) return null;
  const cleared = clearInitiativeSwap(fight, input.sourceId);
  return { encounter: tradePlaces(cleared, input.sourceId, input.targetId) };
}

/** The DM spends the Bardic Inspiration die a creature in the fight holds (`die` ""),
 *  or gives it back on undo (`die` the one it held). Null for anyone but the DM, or when
 *  nothing changes. */
export function planMonsterBardicDie(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monsterId: string; die: string }
): { patch: CombatPatch; previous: string } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  const previous = monster.bardicInspirationDie ?? "";
  if (previous === input.die) return null;
  return {
    patch: { encounter: setMonsterBardicInspirationDie(fight, monster.id, input.die) },
    previous,
  };
}

/**
 * The DM changes one of a monster's limited uses (SRD 5.2.1: Recharge, N/Day, a per-day
 * spell, the legendary pool). Hands back the spent count before, for the undo, and for
 * a Recharge roll whether the use came back. Null for anyone but the DM, for a hero, or
 * when nothing changes (a roll that misses still answers, with no patch to write).
 */
export function planMonsterUse(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: {
    uid: string;
    monsterId: string;
    use: MonsterLimitedUse;
    change: MonsterUseChange;
  }
): { patch: CombatPatch | null; previous: number; back: boolean } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const monster = fight.combatants.find((c) => c.id === input.monsterId);
  if (monster?.kind !== "monster") return null;
  const { use, change } = input;
  const previous = monster.spent?.[use.key] ?? 0;
  let next = fight;
  if (change.kind === "spend")
    next = spendMonsterUse(fight, monster.id, use.key, use.max);
  else if (change.kind === "recharge")
    next = rollMonsterRecharge(fight, monster.id, use, change.d6);
  else {
    const target = change.kind === "regain" ? 0 : Math.max(0, change.count);
    for (let used = previous; used > target; used--)
      next = restoreMonsterUse(next, monster.id, use.key);
    for (let used = previous; used < target; used++)
      next = spendMonsterUse(next, monster.id, use.key, use.max);
  }
  const changed = next !== fight;
  if (!changed && change.kind !== "recharge") return null;
  return {
    patch: changed ? { encounter: next } : null,
    previous,
    back: change.kind === "recharge" && changed,
  };
}

/**
 * The DM moves a combatant in the turn order, before `beforeId` (null: to the end).
 * Whose turn it is never changes. Hands back who followed it, so the undo puts it back.
 */
export function planReorder(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; id: string; beforeId: string | null }
): { patch: CombatPatch; previousBefore: string | null } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const order = fight.order ?? [];
  const at = order.indexOf(input.id);
  const next = reorderCombatant(fight, input.id, input.beforeId);
  if (at < 0 || next === fight) return null;
  return { patch: { encounter: next }, previousBefore: order[at + 1] ?? null };
}

/**
 * The DM adds monsters to the running fight (each takes its place by initiative), naming
 * the new creatures for the undo. v1 adds only during a fight: there is no staging area
 * yet. Null for anyone but the DM, or with no fight running.
 */
export function planAddMonsters(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string; monster: MonsterInput }
): { patch: CombatPatch; added: string[] } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const next = addMonster(fight, input.monster);
  const known = new Set(fight.combatants.map((c) => c.id));
  const added = next.combatants.map((c) => c.id).filter((id) => !known.has(id));
  return added.length > 0 ? { patch: { encounter: next }, added } : null;
}

/**
 * The undo of an add: the creatures leave while nobody has touched them (the HP they
 * entered with, no condition, no line in the fight names them). Null when any was touched, for anyone but
 * the DM, or with no fight running.
 */
export function planRemoveUntouched(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: {
    uid: string;
    ids: ReadonlyArray<string>;
    /** The HP each entered with, when not its maximum (a hurt roster creature). */
    enteredHp?: Readonly<Record<string, number>>;
  }
): CombatPatch | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const named = new Set(
    (fight.events ?? []).flatMap((event) => [
      ...("targetId" in event ? [event.targetId] : []),
      ...("attackerId" in event && event.attackerId ? [event.attackerId] : []),
      ...("actor" in event && typeof event.actor === "string" ? [event.actor] : []),
    ])
  );
  let next = fight;
  for (const id of input.ids) {
    const creature = fight.combatants.find((c) => c.id === id);
    if (!creature) continue;
    if (
      creature.kind !== "monster" ||
      creature.hp.current !== (input.enteredHp?.[id] ?? creature.hp.max) ||
      creature.conditions.length > 0 ||
      named.has(id)
    )
      return null;
    next = removeCombatant(next, id);
  }
  return { encounter: next };
}

/**
 * The DM brings a roster creature into the running fight (edge-case M19): with the Hit
 * Points it has now, linked to its entry so they go back when the fight ends. Names it
 * and the HP it entered with, for the undo. Null for anyone but the DM, with no fight
 * running, or when the entry is already in it.
 */
export function planAddRoster(
  campaign: CombatFields & Pick<CampaignDoc, "dmUid">,
  input: { uid: string } & RosterCombatantInput
): { patch: CombatPatch; added: string[]; enteredHp: Record<string, number> } | null {
  const fight = campaign.encounter;
  if (!fight || input.uid !== campaign.dmUid) return null;
  const { uid: _uid, ...roster } = input;
  void _uid;
  const next = addRosterCombatant(fight, roster);
  if (next === fight) return null;
  const known = new Set(fight.combatants.map((c) => c.id));
  const joined = next.combatants.filter((c) => !known.has(c.id));
  return {
    patch: { encounter: next },
    added: joined.map((c) => c.id),
    enteredHp: Object.fromEntries(
      joined.flatMap((c) => (c.kind === "monster" ? [[c.id, c.hp.current]] : []))
    ),
  };
}
