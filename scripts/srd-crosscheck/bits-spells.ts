/**
 * 5e-bits `5e-SRD-Spells.json` (2024 tree) → cross-check spell records. The API
 * stores most facts as display strings ("up to 1 minute", "150 feet") and dice tables
 * by slot level; this file reads them into the canonical values of `model.ts`.
 */
import { canonicalDice, defined, idList, span, type CrosscheckRecord } from "./model.ts";
import { spellTextFacts, withTextFallback } from "./spell-text.ts";

export interface BitsSpell {
  index: string;
  level: number;
  school: { index: string };
  casting_time: string;
  ritual: boolean;
  concentration: boolean;
  duration: string;
  range: string;
  description?: string;
  higher_level?: string;
  attack_type?: string;
  area_of_effect?: { type: string; size: number };
  dc?: { dc_type: { index: string } };
  damage?: {
    damage_type?: { index: string };
    damage_at_slot_level?: Record<string, string>;
    damage_at_character_level?: Record<string, string>;
  };
  heal_at_slot_level?: Record<string, string>;
}

const WORDS: Record<string, string> = {
  instantaneous: "inst",
  "until dispelled": "until-dispelled",
  "until dispelled or triggered": "until-dispelled-or-triggered",
  special: "special",
  self: "self",
  touch: "touch",
  sight: "sight",
  unlimited: "unlimited",
};

/** "1 hour" / "up to 10 minutes" / "150 feet" / "1 mile" → canonical. */
function measure(text: string): string | undefined {
  const lower = text.toLowerCase().replace(/^up to /, "");
  if (WORDS[lower]) return WORDS[lower];
  const match = /^(\d+) (\w+)$/.exec(lower);
  if (!match) return undefined;
  const [, count = "", unit = ""] = match;
  const amount = Number(count);
  if (unit.startsWith("feet") || unit === "foot") return `${amount}ft`;
  if (unit.startsWith("mile")) return `${amount}mi`;
  return span(amount, unit);
}

function castingTime(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.startsWith("bonus action")) return "bonus";
  if (lower.startsWith("action")) return "action";
  if (lower.startsWith("reaction")) return "reaction";
  return measure(lower);
}

/** Dice at the spell's own level, without the "+ MOD" token, and whether it had one. */
function atLevel(table: Record<string, string> | undefined, level: string) {
  const raw = table?.[level];
  if (raw === undefined) return {};
  return {
    dice: canonicalDice(raw.replace(/\+\s*MOD/i, "")),
    mod: /MOD/i.test(raw) ? true : undefined,
  };
}

/** The per-slot step of a slot-level dice table ("8d6" → "9d6" is "1d6"). */
function tableStep(table: Record<string, string> | undefined, level: number) {
  const here = /^(\d+)d(\d+)/.exec(table?.[String(level)] ?? "");
  const next = /^(\d+)d(\d+)/.exec(table?.[String(level + 1)] ?? "");
  if (!here || !next || here[2] !== next[2]) return undefined;
  return `${Number(next[1]) - Number(here[1])}d${here[2]}`;
}

function damageFields(spell: BitsSpell) {
  const damage = spell.damage;
  if (!damage) return {};
  const bySlot = damage.damage_at_slot_level;
  const { dice, mod } = bySlot
    ? atLevel(bySlot, String(spell.level))
    : atLevel(damage.damage_at_character_level, "1");
  return {
    damage: dice,
    damageMod: mod,
    damageTypes: idList(damage.damage_type ? [damage.damage_type.index] : undefined),
    damageUpcast: bySlot ? tableStep(bySlot, spell.level) : undefined,
  };
}

function healFields(spell: BitsSpell) {
  const table = spell.heal_at_slot_level;
  if (!table) return {};
  const { dice, mod } = atLevel(table, String(spell.level));
  return { heal: dice, healMod: mod, healUpcast: tableStep(table, spell.level) };
}

/** One 5e-bits spell as a cross-check record. */
export function bitsSpell(spell: BitsSpell): CrosscheckRecord {
  const area = spell.area_of_effect;
  const data = defined({
    level: spell.level,
    school: spell.school.index,
    castingTime: castingTime(spell.casting_time),
    ritual: spell.ritual,
    concentration: spell.concentration,
    duration: measure(spell.duration),
    range: measure(spell.range),
    area: area ? `${area.type}:${area.size}` : undefined,
    attack: spell.attack_type,
    save: spell.dc?.dc_type.index,
    ...damageFields(spell),
    ...healFields(spell),
  });
  const prose = `${spell.description ?? ""}\n${spell.higher_level ?? ""}`;
  return withTextFallback(data, spellTextFacts(prose));
}
