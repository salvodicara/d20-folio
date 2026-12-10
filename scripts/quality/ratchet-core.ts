/**
 * The quality ratchet's pure core: compare a measurement with a baseline that may
 * only go down.
 *
 * A finding is one violation of a code-quality limit: a long function, a complex
 * one, a long file, a copied block, an unused export. It belongs to a file and a
 * group (the rule plus the function's name, for example), and carries a measured
 * value. A baseline keeps, for each file and group, the values sorted from largest
 * to smallest. Comparing sorted lists, not positions, keeps anonymous functions
 * stable when code above them moves.
 *
 * Two comparisons, both used by `ratchet.ts`:
 * - strict: today's code against the committed baseline, file by file;
 * - loose: the committed baseline against main's, ignoring files, so a legacy file
 *   may move or be renamed while no limit is ever loosened.
 */

/** One violation of a quality limit. */
export interface Finding {
  readonly file: string;
  readonly group: string;
  readonly value: number;
}

/** File → group → measured values, largest first. */
export type Baseline = Record<string, Record<string, number[]>>;

/** What a strict comparison found: `worse` fails the gate, `better` asks for an update. */
export interface Verdict {
  readonly worse: string[];
  readonly better: string[];
}

const byLargest = (a: number, b: number): number => b - a;

/** Turn raw findings into a baseline: grouped by file and group, values largest first. */
export function toBaseline(findings: readonly Finding[]): Baseline {
  const baseline: Baseline = {};
  for (const { file, group, value } of findings) {
    const groups = (baseline[file] ??= {});
    (groups[group] ??= []).push(value);
  }
  return sortBaseline(baseline);
}

/** The same baseline with files and groups in name order and values largest first. */
function sortBaseline(baseline: Baseline): Baseline {
  const sorted: Baseline = {};
  for (const file of Object.keys(baseline).sort()) {
    const groups = baseline[file] ?? {};
    const out: Record<string, number[]> = {};
    for (const group of Object.keys(groups).sort()) {
      out[group] = [...(groups[group] ?? [])].sort(byLargest);
    }
    sorted[file] = out;
  }
  return sorted;
}

/** Compare the values of one group: new ones and grown ones are worse. */
function compareValues(
  label: string,
  before: readonly number[],
  after: readonly number[]
): Verdict {
  const worse: string[] = [];
  const better: string[] = [];
  const old = [...before].sort(byLargest);
  const now = [...after].sort(byLargest);
  for (let i = 0; i < Math.max(old.length, now.length); i++) {
    const was = old[i];
    const is = now[i];
    if (was === undefined && is !== undefined) worse.push(`new «${label}» (${is})`);
    else if (is === undefined) better.push(`«${label}» is gone`);
    else if (is > was) worse.push(`«${label}» grew from ${was} to ${is}`);
    else if (is < was) better.push(`«${label}» went from ${was} to ${is}`);
  }
  return { worse, better };
}

/** Every file → group pair in either baseline, in name order. */
function pairs(a: Baseline, b: Baseline): [string, string][] {
  const keys = new Set<string>();
  for (const side of [a, b]) {
    for (const [file, groups] of Object.entries(side)) {
      for (const group of Object.keys(groups)) keys.add(JSON.stringify([file, group]));
    }
  }
  return [...keys].sort().map((key) => JSON.parse(key) as [string, string]);
}

/** Today's findings against the committed baseline, file by file. */
export function compareStrict(baseline: Baseline, current: Baseline): Verdict {
  const worse: string[] = [];
  const better: string[] = [];
  for (const [file, group] of pairs(baseline, current)) {
    const verdict = compareValues(
      group,
      baseline[file]?.[group] ?? [],
      current[file]?.[group] ?? []
    );
    worse.push(...verdict.worse.map((line) => `${file}: ${line}`));
    better.push(...verdict.better.map((line) => `${file}: ${line}`));
  }
  return { worse, better };
}

/** Merge every file's groups into one, so a moved file compares equal. */
function withoutFiles(baseline: Baseline): Record<string, number[]> {
  const merged: Record<string, number[]> = {};
  for (const groups of Object.values(baseline)) {
    for (const [group, values] of Object.entries(groups)) {
      (merged[group] ??= []).push(...values);
    }
  }
  return merged;
}

/** A proposed baseline against main's, ignoring files: anything looser is listed. */
export function compareLoose(main: Baseline, proposed: Baseline): string[] {
  const before = withoutFiles(main);
  const after = withoutFiles(proposed);
  const groups = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  return groups.flatMap(
    (group) => compareValues(group, before[group] ?? [], after[group] ?? []).worse
  );
}
