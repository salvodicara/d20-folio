/**
 * The spell facts a reference's SRD prose states, merged under its structured data:
 * a field the data already gives keeps the data value; a field only the prose gives is
 * taken from the prose and listed in `fromText`.
 */
import {
  canonicalDice,
  defined,
  idList,
  type CrosscheckRecord,
  type FieldValue,
} from "./model.ts";
import {
  conditionsAppliedFromText,
  conditionsEndedFromText,
  damageModFromText,
  healFromText,
  plainText,
  upcastFromText,
} from "./text-facts.ts";

/** "takes Force damage equal to 1d8 ..." or "taking 8d6 Fire damage". */
function damageFromText(text: string): { damage?: string; damageTypes?: string[] } {
  const [, type, dice] = /takes? (\w+) damage equal to (\d+d\d+)/i.exec(text) ?? [];
  if (type && dice) return { damage: dice, damageTypes: idList([type]) };
  const [, amount, kind] =
    /(?:takes?|taking) (\d+d\d+(?: ?\+ ?\d+)?) (\w+) damage/i.exec(text) ?? [];
  if (!amount || !kind) return {};
  return { damage: canonicalDice(amount), damageTypes: idList([kind]) };
}

/** Every spell fact the narrow prose reader finds in one description. */
export function spellTextFacts(html: string): Record<string, FieldValue> {
  const text = plainText(html);
  const heal = healFromText(text);
  const upcast = upcastFromText(text);
  const damage = damageFromText(text);
  return defined({
    damage: damage.damage,
    damageTypes: damage.damageTypes,
    damageMod: damageModFromText(text),
    damageUpcast: upcast.damage,
    heal: heal.heal,
    healMod: heal.healMod,
    healUpcast: upcast.heal,
    conditionsApplied: conditionsAppliedFromText(text),
    conditionsEnded: conditionsEndedFromText(text),
  });
}

/** Data fields first; prose fills the gaps and is recorded as such. */
export function withTextFallback(
  data: Record<string, FieldValue>,
  prose: Record<string, FieldValue>
): CrosscheckRecord {
  const fields = { ...data };
  const fromText: string[] = [];
  for (const [field, value] of Object.entries(prose)) {
    if (field in fields) continue;
    fields[field] = value;
    fromText.push(field);
  }
  return fromText.length ? { fields, fromText: fromText.sort() } : { fields };
}
