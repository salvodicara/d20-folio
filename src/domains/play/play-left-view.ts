/**
 * The Play screen's left column: «Risorse», every pool the character spends from in
 * the engine's order (`resourcesView`) with what is left of it, and «Abilità», all 18
 * skills in the book's order with the proficient ones marked (D&D Beyond's skills box).
 */
import { slotUsageKey } from "@/lib/cast-options";
import type { Locale } from "@/lib/locale";
import { deriveSpellSlots } from "@/lib/multiclass-slots";
import { resourcesView, type ResourceRow } from "@/lib/views/resources-view";
import {
  deriveSavesAndChecks,
  type SaveCheckSkillRow,
} from "@/lib/views/saves-checks-view";
import type { SheetEvent } from "@/lib/play/sheet-events";
import { vitalSlotUsed } from "@/lib/character-vitals";
import {
  getSpellSlotTrackerRecovery,
  resolveAltRecovery,
  resolveSlotAltRecovery,
  resolveTrackers,
  type ResolvedTracker,
} from "@/lib/smart-tracker";
import type { CharacterDoc } from "@/types/character";

export interface PlayResource {
  id: string;
  row: ResourceRow;
  left: number;
  max: number;
  /** A spell slot can refill one spent use now (Font of Inspiration). */
  slotRecover?: boolean;
  /** A spell slot level whose maximum the player set by hand («Manage slots»). */
  slotOverridden?: boolean;
  /** A spent-out use another pool buys back now (Sorcery Incarnate: 2 Sorcery
   *  Points for a use of Innate Sorcery). */
  altRecover?: { fromTracker: string; amount: number };
  /** A spent-out use a spell slot of at least this level buys back now. */
  minSlotRecover?: number;
  /** A pool whose uses hold numbers rolled at the table (homebrew): one per use
   *  left, typed in and spent one by one. */
  recordedRolls?: { min: number; max: number; rolls: readonly (number | null)[] };
}

export interface PlaySkill {
  id: string;
  ability: SaveCheckSkillRow["ability"];
  bonus: number;
  proficient: boolean;
  expertise: boolean;
}

export interface PlayLeftView {
  resources: PlayResource[];
  skills: PlaySkill[];
}

function pool(row: ResourceRow): PlayResource {
  if (row.kind === "item-charges") {
    const max = row.capacity ?? 0;
    return { id: row.id, row, left: Math.min(row.current ?? 0, max), max };
  }
  return { id: row.id, row, left: Math.max(0, row.max - row.used), max: row.max };
}

/** The classic rail's extra recoveries and recorded rolls for one tracker
 *  (`RailTracker`): the same engine answers, fed the same live pools and slots. */
export function trackerExtras(
  tracker: Pick<
    ResolvedTracker,
    "total" | "used" | "altRecoveryCost" | "recordedRolls" | "rolls"
  >,
  poolLeft: (trackerId: string) => number | null,
  openSlotLevels: readonly number[]
): Pick<PlayResource, "altRecover" | "minSlotRecover" | "recordedRolls"> {
  const cost = tracker.altRecoveryCost;
  const left = cost && "fromTracker" in cost ? poolLeft(cost.fromTracker) : null;
  const alt = left === null ? null : resolveAltRecovery(tracker, left);
  const slot = resolveSlotAltRecovery(tracker, openSlotLevels);
  return {
    ...(alt?.canRestore && {
      altRecover: { fromTracker: alt.fromTracker, amount: alt.amount },
    }),
    ...(slot?.canRestore && { minSlotRecover: slot.minSlotLevel }),
    ...(tracker.recordedRolls && {
      recordedRolls: { ...tracker.recordedRolls, rolls: tracker.rolls ?? [] },
    }),
  };
}

export function playLeftView(doc: CharacterDoc, locale: Locale): PlayLeftView {
  const skills = deriveSavesAndChecks(doc.character, doc.session).skills.map(
    (s): PlaySkill => ({
      id: s.id,
      ability: s.ability,
      bonus: s.bonus,
      proficient: s.proficiency === "proficient" || s.proficiency === "expertise",
      expertise: s.proficiency === "expertise",
    })
  );
  const refillable = getSpellSlotTrackerRecovery(doc);
  const overrides = doc.character.spellcasting?.slotMaxOverrides;
  const trackers = new Map(resolveTrackers(doc).map((tr) => [tr.id, tr]));
  const poolLeft = (id: string) => {
    const tr = trackers.get(id);
    return tr ? Math.max(0, tr.total - tr.used) : null;
  };
  const openSlotLevels = doc.character.spellSlots
    .filter((s) => s.total - vitalSlotUsed(doc.session, s) > 0)
    .map((s) => s.level);
  const extras = (r: PlayResource): PlayResource => {
    const tr = r.row.kind === "class-resource" ? trackers.get(r.id) : undefined;
    return tr ? { ...r, ...trackerExtras(tr, poolLeft, openSlotLevels) } : r;
  };
  return {
    resources: resourcesView(doc, locale)
      .map(pool)
      .map(extras)
      .map((r) =>
        r.row.kind === "class-resource" && refillable.has(r.id)
          ? { ...r, slotRecover: true }
          : r.row.kind === "spell-slot" &&
              overrides?.[slotUsageKey({ level: r.row.level, pactMagic: r.row.pact })] !=
                null
            ? { ...r, slotOverridden: true }
            : r
      ),
    skills,
  };
}

/** What tapping a pool spends (prototype x-play «Tocca per spendere»): one spell slot
 *  of its level, or one use of a class resource, while something is left. Hit Point
 *  Dice go through a Short Rest and an item's charges through its own roll. */
export function resourceSpend(
  r: PlayResource
): Extract<SheetEvent, { kind: "spend-slot" | "spend-tracker" }> | null {
  if (r.left <= 0) return null;
  if (r.row.kind === "spell-slot")
    return { kind: "spend-slot", level: r.row.level, pactMagic: r.row.pact };
  // a pool of recorded rolls spends one exact roll, from its own dialog
  if (r.row.kind === "class-resource" && !r.recordedRolls)
    return { kind: "spend-tracker", trackerId: r.row.id, amount: 1 };
  return null;
}

/** Give back one spent use by hand (a slot or a class use spent by mistake, D&D
 *  Beyond's unticked box); null when the pool is full or not one of those. */
export function resourceRestore(
  r: PlayResource
): Extract<SheetEvent, { kind: "restore-slot" | "restore-tracker" }> | null {
  if (r.left >= r.max) return null;
  if (r.row.kind === "spell-slot")
    return { kind: "restore-slot", level: r.row.level, pactMagic: r.row.pact };
  if (r.row.kind === "class-resource")
    return { kind: "restore-tracker", trackerId: r.row.id, amount: 1 };
  return null;
}

/** One spell slot level in «Manage slots»: its maximum now, the class table's count
 *  (null with no spellcasting config: homebrew slots have nothing to compute), and
 *  whether the player set it by hand. */
export interface SlotMaxRow {
  level: number;
  pact: boolean;
  total: number;
  computed: number | null;
  overridden: boolean;
}

/** The slot levels whose maximum the player can set (D&D Beyond's spell-slot
 *  «Manage»): every level the class table grants, so one set by hand can always come
 *  back; a character with no spellcasting config lists its stored slots. */
export function slotMaxRows(doc: CharacterDoc): SlotMaxRow[] {
  const c = doc.character;
  const sc = c.spellcasting;
  const current = (level: number, pact: boolean) =>
    c.spellSlots.find((s) => s.level === level && (s.pactMagic ?? false) === pact)?.total;
  if (!sc)
    return c.spellSlots.map((s) => ({
      level: s.level,
      pact: s.pactMagic === true,
      total: s.total,
      computed: null,
      overridden: false,
    }));
  return deriveSpellSlots(c.classes).map((s) => {
    const pact = s.pactMagic === true;
    const own = sc.slotMaxOverrides?.[slotUsageKey(s)];
    return {
      level: s.level,
      pact,
      total: current(s.level, pact) ?? own ?? s.total,
      computed: s.total,
      overridden: own != null,
    };
  });
}
