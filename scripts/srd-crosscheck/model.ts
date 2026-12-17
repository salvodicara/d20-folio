/**
 * The shared shape of the SRD cross-check (OpenSpec change `rifondazione-dati-regole`,
 * task 1.1): every side (our catalogue, Foundry dnd5e, 5e-bits) is reduced to the same
 * flat records, one per SRD entity, with canonical field values. The comparison then
 * only needs equality, never knowledge of any source's format.
 *
 * Canonical values are small and plain so the vendored reference snapshots stay tiny:
 * dice as "2d6+3" (no spaces, flat bonus last), damage types and conditions as sorted
 * lower-case id lists, durations as "1min"/"8hr"/"inst", booleans as booleans.
 */

/** The entity kinds the check compares. */
export const KINDS = [
  "spell",
  "monster",
  "weapon",
  "armor",
  "magic-item",
  "feat",
  "class",
] as const;
export type Kind = (typeof KINDS)[number];

/** One canonical field value. Lists are sorted, so equality is order-free. */
export type FieldValue = string | number | boolean | ReadonlyArray<string>;

/** One SRD entity on one side: its fields, and which of them were read from prose. */
export interface CrosscheckRecord {
  fields: Record<string, FieldValue>;
  /** Fields a reference read from its SRD text, not from structured data. */
  fromText?: ReadonlyArray<string>;
}

/** Every record of one side, by kind and then by SRD slug. */
export type RecordSet = Partial<Record<Kind, Record<string, CrosscheckRecord>>>;

export type ReferenceId = "foundry" | "5e-bits";

/** A vendored reference snapshot: where it came from, and its trimmed records. */
export interface ReferenceSnapshot {
  id: ReferenceId;
  repository: string;
  commit: string;
  license: string;
  records: RecordSet;
}

/** Equality on canonical values (lists compare element by element). */
export function sameValue(a: FieldValue, b: FieldValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Adds a record to a set, creating the kind's map on first use. */
export function putRecord(
  set: RecordSet,
  kind: Kind,
  slug: string,
  record: CrosscheckRecord
): void {
  (set[kind] ??= {})[slug] = record;
}

/** Drops undefined fields, so an absent fact never reads as a value. */
export function defined(
  fields: Record<string, FieldValue | undefined>
): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** "Spiritual Weapon" / "Potion of Healing (Greater)" → "spiritual-weapon" style slugs. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9+]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** A sorted, de-duplicated, lower-case list; undefined when empty. */
export function idList(values: ReadonlyArray<string> | undefined): string[] | undefined {
  if (!values?.length) return undefined;
  return [...new Set(values.map((value) => value.toLowerCase()))].sort();
}

/**
 * Canonical dice: "2d6 + 3" → "2d6+3", "1d8+0" → "1d8"; a bare number stays a number
 * string ("70"). Returns undefined for anything else (a formula with variables).
 */
export function canonicalDice(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  const compact = text.replace(/\s+/g, "").toLowerCase();
  if (/^\d+$/.test(compact)) return String(Number(compact));
  const match = /^(\d+d\d+)?([+-]\d+)?$/.exec(compact);
  if (!match || (!match[1] && !match[2])) return undefined;
  const [, dice, flat] = match;
  if (!dice) return String(Number(flat));
  if (!flat || Number(flat) === 0) return dice;
  return `${dice}${Number(flat) > 0 ? "+" : "-"}${Math.abs(Number(flat))}`;
}

const SPAN_UNITS: Record<string, string> = {
  round: "rd",
  rounds: "rd",
  minute: "min",
  minutes: "min",
  hour: "hr",
  hours: "hr",
  day: "day",
  days: "day",
};

/** Canonical time spans: "1min", "8hr", "10day", "1rd". */
export function span(amount: number, unit: string): string | undefined {
  const short = SPAN_UNITS[unit.toLowerCase()];
  return short ? `${amount}${short}` : undefined;
}
