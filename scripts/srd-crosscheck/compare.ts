/**
 * The comparison itself: a pure function from our records and the two reference
 * snapshots to a sorted list of differences, each with a verdict.
 *
 * Verdicts (the rule the report states):
 *  - ours-wrong   both references hold the same value and ours differs or is missing;
 *  - disputed     the two references disagree with each other;
 *  - unconfirmed  only one reference holds the field, and ours differs or is missing;
 *  - not-modeled  ours has no data for the field: our schema has no such field, or the
 *                 record carries no mechanics at all (a text-only entry).
 */
import {
  KINDS,
  sameValue,
  type CrosscheckRecord,
  type FieldValue,
  type Kind,
  type RecordSet,
  type ReferenceId,
  type ReferenceSnapshot,
} from "./model.ts";

export type Verdict = "ours-wrong" | "disputed" | "unconfirmed" | "not-modeled";

export interface Difference {
  kind: Kind;
  slug: string;
  field: string;
  verdict: Verdict;
  ours?: FieldValue;
  foundry?: FieldValue;
  "5e-bits"?: FieldValue;
  /** The references whose value was read from SRD prose, not structured data. */
  fromText?: ReferenceId[];
}

export interface KindSummary {
  compared: number;
  /** Our SRD records no reference has (under the alias table). */
  oursOnly: string[];
  /** Reference SRD records we lack, with the references that hold them. */
  missingFromOurs: Array<{ slug: string; in: ReferenceId[] }>;
}

export interface CrosscheckResult {
  kinds: Partial<Record<Kind, KindSummary>>;
  differences: Difference[];
}

/**
 * How our side is read: which fields we can ever carry (a name, or "*.suffix" for a
 * per-action field such as "*.toHit"), and which count as mechanics.
 */
export interface OurSchema {
  fields: Partial<Record<Kind, ReadonlyArray<string>>>;
  /** A record with none of these is text-only: its missing mechanics are not-modeled. */
  mechanics: Partial<Record<Kind, ReadonlyArray<string>>>;
}

/** Our id → the SRD slug the references use, per kind, where the two differ. */
export type AliasTable = Partial<Record<Kind, Record<string, string>>>;

interface Sides {
  ours: CrosscheckRecord;
  refs: Partial<Record<ReferenceId, CrosscheckRecord>>;
}

function verdictFor(
  ours: FieldValue | undefined,
  values: FieldValue[],
  notModeled: boolean
): Verdict | undefined {
  const [first, second] = values;
  if (ours === undefined && notModeled) return "not-modeled";
  if (first === undefined) return undefined;
  if (second !== undefined && !sameValue(first, second)) return "disputed";
  if (ours !== undefined && sameValue(ours, first)) return undefined;
  return second !== undefined ? "ours-wrong" : "unconfirmed";
}

function modeled(patterns: ReadonlyArray<string>, field: string): boolean {
  return patterns.some((pattern) =>
    pattern.startsWith("*.") ? field.endsWith(pattern.slice(1)) : pattern === field
  );
}

function recordDifferences(
  kind: Kind,
  slug: string,
  sides: Sides,
  schema: OurSchema
): Difference[] {
  const refIds = Object.keys(sides.refs) as ReferenceId[];
  const fields = new Set(
    refIds.flatMap((id) => Object.keys(sides.refs[id]?.fields ?? {}))
  );
  const mechanics = schema.mechanics[kind] ?? [];
  const textOnly = !mechanics.some((field) => field in sides.ours.fields);
  const differences: Difference[] = [];
  for (const field of [...fields].sort()) {
    const withValue = refIds.filter((id) => sides.refs[id]?.fields[field] !== undefined);
    const values = withValue.map((id) => sides.refs[id]?.fields[field] as FieldValue);
    const ours = sides.ours.fields[field];
    const notModeled =
      !modeled(schema.fields[kind] ?? [], field) ||
      (textOnly && mechanics.includes(field));
    const verdict = verdictFor(ours, values, notModeled);
    if (!verdict) continue;
    const fromText = withValue.filter((id) => sides.refs[id]?.fromText?.includes(field));
    const difference: Difference = { kind, slug, field, verdict, ours };
    for (const id of withValue) difference[id] = sides.refs[id]?.fields[field];
    if (fromText.length) difference.fromText = fromText;
    differences.push(difference);
  }
  return differences;
}

function compareKind(
  kind: Kind,
  ours: Record<string, CrosscheckRecord>,
  references: ReadonlyArray<ReferenceSnapshot>,
  schema: OurSchema,
  aliases: Record<string, string>
): { summary: KindSummary; differences: Difference[] } {
  const matched = new Set<string>();
  const differences: Difference[] = [];
  const oursOnly: string[] = [];
  for (const [id, record] of Object.entries(ours).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const slug = aliases[id] ?? id;
    const refs: Sides["refs"] = {};
    for (const reference of references) {
      const record = reference.records[kind]?.[slug];
      if (record) refs[reference.id] = record;
    }
    if (!Object.keys(refs).length) {
      oursOnly.push(id);
      continue;
    }
    matched.add(slug);
    differences.push(...recordDifferences(kind, id, { ours: record, refs }, schema));
  }
  const missing = new Map<string, ReferenceId[]>();
  for (const reference of references) {
    for (const slug of Object.keys(reference.records[kind] ?? {})) {
      if (!matched.has(slug))
        missing.set(slug, [...(missing.get(slug) ?? []), reference.id]);
    }
  }
  const missingFromOurs = [...missing.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slug, holders]) => ({ slug, in: holders }));
  return { summary: { compared: matched.size, oursOnly, missingFromOurs }, differences };
}

/** Compares every kind our side holds with the two reference snapshots. */
export function crosscheck(
  ours: RecordSet,
  references: ReadonlyArray<ReferenceSnapshot>,
  schema: OurSchema,
  aliases: AliasTable = {}
): CrosscheckResult {
  const result: CrosscheckResult = { kinds: {}, differences: [] };
  for (const kind of KINDS) {
    const records = ours[kind];
    if (!records) continue;
    const { summary, differences } = compareKind(
      kind,
      records,
      references,
      schema,
      aliases[kind] ?? {}
    );
    result.kinds[kind] = summary;
    result.differences.push(...differences);
  }
  return result;
}
