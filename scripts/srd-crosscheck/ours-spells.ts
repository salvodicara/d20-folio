/**
 * Our SRD spells → cross-check records. Mechanics are read from the translated
 * Activity (`translateSpell`), the shape the engine actually applies, so an error the
 * translation introduces or hides is seen too. Range and area shape are not fields in
 * our data yet (they live only in the prose), so they are never produced here.
 */
import type { SrdSpellData } from "@/data/types";
import { translateSpell } from "@/lib/activities/from-spell";
import type { ActivityDice, ActivityEffect } from "@/lib/activities/types";

import {
  canonicalDice,
  defined,
  idList,
  span,
  type CrosscheckRecord,
  type FieldValue,
} from "./model.ts";

/** The spell fields our data can ever carry; any other field is "not modeled". */
export const OUR_SPELL_FIELDS = [
  "level",
  "school",
  "castingTime",
  "ritual",
  "concentration",
  "duration",
  "attack",
  "save",
  "damage",
  "damageMod",
  "damageTypes",
  "damageUpcast",
  "heal",
  "healMod",
  "healUpcast",
  "conditionsApplied",
  "conditionsEnded",
] as const;

function castingTime(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.startsWith("bonus action")) return "bonus";
  if (lower.startsWith("reaction")) return "reaction";
  if (lower.startsWith("action") || lower.startsWith("1 action")) return "action";
  const [, count, unit] = /^(\d+) (\w+)$/.exec(lower) ?? [];
  return count && unit ? span(Number(count), unit) : undefined;
}

function duration(spell: SrdSpellData): string | undefined {
  const value = spell.duration;
  if (value.kind === "instantaneous") return "inst";
  if ("amount" in value) return span(value.amount, value.kind);
  return value.kind;
}

/** Dice plus flat terms ("4d8" + 15 → "4d8+15"), and whether the cast mod is added. */
function diceOf(dice: ActivityDice | undefined): { dice?: string; mod?: true } {
  if (!dice) return {};
  const flat = (dice.plus ?? []).reduce(
    (sum, term) => sum + (term.kind === "flat" ? term.value : 0),
    0
  );
  const base = dice.dice ?? "";
  const text = base && flat ? `${base}+${flat}` : base || (flat ? String(flat) : "");
  return {
    dice: canonicalDice(text),
    mod: dice.plus?.some((term) => term.kind === "spell-mod") ? true : undefined,
  };
}

function healUpcast(dice: ActivityDice | undefined): string | undefined {
  const flat = dice?.plus?.find((term) => term.kind === "flat-per-upcast");
  if (flat?.kind === "flat-per-upcast") return String(flat.value);
  return canonicalDice(dice?.perUpcast);
}

function effectFields(effects: ReadonlyArray<ActivityEffect>, level: number) {
  const damage = effects.find((effect) => effect.kind === "damage");
  const heal = effects.find((effect) => effect.kind === "heal");
  const damageDice = damage?.kind === "damage" ? diceOf(damage.dice) : {};
  const healDice = heal?.kind === "heal" ? diceOf(heal.dice) : {};
  return {
    damage: damageDice.dice,
    damageMod: damageDice.mod,
    damageTypes: damage?.kind === "damage" ? idList(damage.types) : undefined,
    damageUpcast:
      damage?.kind === "damage" && level > 0
        ? canonicalDice(damage.dice?.perUpcast)
        : undefined,
    heal: healDice.dice,
    healMod: healDice.mod,
    healUpcast: heal?.kind === "heal" ? healUpcast(heal.dice) : undefined,
    conditionsApplied: idList(
      effects.flatMap((effect) =>
        effect.kind === "condition" ? effect.apply.options : []
      )
    ),
    conditionsEnded: idList(
      effects.flatMap((effect) => (effect.kind === "end-condition" ? effect.options : []))
    ),
  };
}

/** One of our SRD spells as a cross-check record. */
export function ourSpell(spell: SrdSpellData): CrosscheckRecord {
  const { activity } = translateSpell(spell);
  const fields: Record<string, FieldValue | undefined> = {
    level: spell.level,
    school: spell.school,
    castingTime: castingTime(spell.castingTime),
    ritual: spell.ritual,
    concentration: spell.concentration,
    duration: duration(spell),
    attack: activity.attack?.mode,
    save: activity.save?.ability.toLowerCase(),
    ...effectFields(activity.effects, spell.level),
  };
  return { fields: defined(fields) };
}
