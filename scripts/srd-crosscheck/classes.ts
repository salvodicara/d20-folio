/**
 * Class tables on all three sides → cross-check records. Each column of the class
 * table (Rages, Sneak Attack, Focus Points, cantrips, prepared spells, spell slots…)
 * becomes one field holding its progression, written only where the value changes:
 * "1:2 3:3 6:4" reads "2 from level 1, 3 from level 3, 4 from level 6".
 */
import type { SrdClassTable } from "@/data/types";

import type { FoundryDoc } from "./foundry-spells.ts";
import { defined, type CrosscheckRecord, type FieldValue } from "./model.ts";

export const SRD_CLASSES = [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
];

type Cell = string | number | undefined;

/** Twenty level values → "1:2 3:3 6:4"; zero and empty cells are "no value yet". */
export function progression(cells: ReadonlyArray<Cell>): string | undefined {
  const steps: string[] = [];
  let last: string | undefined;
  cells.forEach((cell, index) => {
    const value =
      cell === undefined || cell === 0 || cell === "0" ? undefined : String(cell);
    if (value !== undefined && value !== last) steps.push(`${index + 1}:${value}`);
    if (value !== undefined) last = value;
  });
  return steps.length ? steps.join(" ") : undefined;
}

function columns(rows: ReadonlyArray<Record<string, Cell>>): Record<string, FieldValue> {
  const names = new Set(rows.flatMap((row) => Object.keys(row)));
  return defined(
    Object.fromEntries(
      [...names].map((name) => [name, progression(rows.map((row) => row[name]))])
    )
  );
}

/** Spell slots by slot level, trailing zeros dropped: [4, 2, 0, …] → "4/2". */
function slotText(slots: ReadonlyArray<number> | undefined): string | undefined {
  const trimmed = [...(slots ?? [])];
  while (trimmed.length && !trimmed[trimmed.length - 1]) trimmed.pop();
  return trimmed.length ? trimmed.join("/") : undefined;
}

const FOUNDRY_COLUMNS: Record<string, string> = {
  rages: "rages",
  "rage-damage": "rageDamage",
  mastery: "weaponMastery",
  inspiration: "bardicDie",
  "channel-divinity": "channelDivinity",
  "wild-shape-uses": "wildShapeUses",
  "second-wind": "secondWind",
  die: "martialArtsDie",
  "unarmored-movement": "unarmoredMovement",
  focus: "focusPoints",
  "favored-enemy": "favoredEnemy",
  "sneak-attack": "sneakAttack",
  points: "sorceryPoints",
  "invocations-known": "invocations",
  "cantrips-known": "cantrips",
  "max-prepared": "prepared",
};

/** Foundry scale values left without an identifier, named by class and type. */
const FOUNDRY_UNNAMED: Record<string, string> = {
  "barbarian:number": "rages",
  "monk:distance": "unarmored-movement",
  "ranger:number": "favored-enemy",
};

interface ScaleStep {
  value?: number;
  number?: number;
  faces?: number;
}

interface ScaleAdvancement {
  type: string;
  configuration: { identifier?: string; type: string; scale: Record<string, ScaleStep> };
}

/** A Foundry ScaleValue as twenty cells; dice steps inherit the previous count/faces. */
function scaleCells(scale: Record<string, ScaleStep>): Cell[] {
  const cells: Cell[] = [];
  let current: ScaleStep = {};
  for (let level = 1; level <= 20; level += 1) {
    const step = scale[String(level)];
    if (step) current = { ...current, ...step };
    const dice = current.faces ? `${current.number ?? ""}d${current.faces}` : undefined;
    cells.push(dice ?? current.value);
  }
  return cells;
}

export function foundryClass(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as {
    hd?: { denomination?: string };
    advancement?: Record<string, ScaleAdvancement>;
  };
  const fields: Record<string, FieldValue> = {};
  for (const advancement of Object.values(system.advancement ?? {})) {
    if (advancement.type !== "ScaleValue") continue;
    const config = advancement.configuration;
    const id =
      config.identifier ||
      FOUNDRY_UNNAMED[`${doc.system.identifier}:${config.type}`] ||
      "";
    const field = FOUNDRY_COLUMNS[id];
    const value = progression(scaleCells(config.scale));
    if (field && value) fields[field] = value;
  }
  const hitDie = Number(system.hd?.denomination?.replace("d", ""));
  return { fields: { ...fields, ...(hitDie ? { hitDie } : {}) } };
}

const BITS_COLUMNS: Record<string, string> = {
  rage_count: "rages",
  rage_damage_bonus: "rageDamage",
  weapon_mastery: "weaponMastery",
  channel_divinity_charges: "channelDivinity",
  wild_shape_uses: "wildShapeUses",
  second_wind_uses: "secondWind",
  unarmored_movement_bonus: "unarmoredMovement",
  focus_points: "focusPoints",
  favored_enemies: "favoredEnemy",
  sorcery_points: "sorceryPoints",
  eldritch_invocations: "invocations",
};

export interface BitsLevel {
  level: number;
  class: { index: string };
  subclass?: unknown;
  class_specific?: Record<string, number | { dice_count: number; dice_value: number }>;
  spellcasting?: Record<string, number>;
}

function bitsRow(level: BitsLevel): Record<string, Cell> {
  const row: Record<string, Cell> = {};
  for (const [key, value] of Object.entries(level.class_specific ?? {})) {
    if (typeof value === "object")
      row.sneakAttack = `${value.dice_count}d${value.dice_value}`;
    else if (key === "bardic_inspiration_die") row.bardicDie = `d${value}`;
    else if (key === "martial_arts_die") row.martialArtsDie = `d${value}`;
    else if (BITS_COLUMNS[key]) row[BITS_COLUMNS[key]] = value;
  }
  const casting = level.spellcasting;
  if (casting) {
    row.cantrips = casting.cantrips_known;
    row.prepared = casting.prepared_spells;
    row.slots = slotText(
      Array.from(
        { length: 9 },
        (_, index) => casting[`spell_slots_level_${index + 1}`] ?? 0
      )
    );
  }
  return row;
}

export function bitsClass(
  levels: ReadonlyArray<BitsLevel>,
  hitDie: number
): CrosscheckRecord {
  const rows = [...levels].sort((a, b) => a.level - b.level).map(bitsRow);
  return { fields: { ...columns(rows), hitDie } };
}

const OUR_COLUMNS: Record<string, string> = {
  rages: "rages",
  rageDamage: "rageDamage",
  weaponMastery: "weaponMastery",
  bardicInspirationDie: "bardicDie",
  secondWindUses: "secondWind",
  martialArtsDie: "martialArtsDie",
  unarmoredMovement: "unarmoredMovement",
  focusPoints: "focusPoints",
  sorceryPoints: "sorceryPoints",
  invocationsKnown: "invocations",
};

/** Our class-table column names as cross-check fields (what we model at all). */
export const OUR_CLASS_FIELDS = [
  ...Object.values(OUR_COLUMNS),
  "sneakAttack",
  "cantrips",
  "prepared",
  "slots",
  "hitDie",
];

export function ourClass(table: SrdClassTable): CrosscheckRecord {
  const rows = table.levels.map((level) => {
    const row: Record<string, Cell> = {
      cantrips: level.cantripsKnown,
      prepared: level.spellsKnown,
      slots: slotText(level.spellSlots),
    };
    for (const [key, value] of Object.entries(level.classSpecific ?? {})) {
      if (key === "sneakAttackDice") row.sneakAttack = `${value}d6`;
      else if (OUR_COLUMNS[key]) row[OUR_COLUMNS[key]] = value;
    }
    return row;
  });
  return { fields: { ...columns(rows), hitDie: table.hitDie } };
}
