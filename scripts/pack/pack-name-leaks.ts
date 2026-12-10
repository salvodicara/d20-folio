/**
 * pack-name-leaks — find private-pack names written in public tracked text.
 *
 *   node scripts/pack/pack-name-leaks.ts                   # counts by folder, never a name
 *   node scripts/pack/pack-name-leaks.ts --list            # adds `file:line #tag` lines
 *   node scripts/pack/pack-name-leaks.ts --write-baseline  # rewrites the baseline file
 *
 * The private pack's catalogue entries (every id and display name, EN and IT, read
 * from `content-pack/i18n/<locale>/srd/**`) must never appear in public source,
 * tests, scripts, docs, changesets, workflows, functions or the root Markdown files,
 * neither in a file's text nor in its path. This scanner reads those terms at run time,
 * so no private name is ever written in public code, and reports each hit as a
 * file, a line and an opaque tag (a short hash of the term), never the term.
 *
 * Term rules (why each one):
 * - A term the public SRD catalogues also carry (`src/i18n/<locale>/srd/*.json`,
 *   ids and names) is public already, so it never counts.
 * - A term shorter than {@link MIN_TERM_LENGTH} characters is dropped: short names
 *   are mostly ordinary words and code identifiers, so they would flag noise.
 * - A term whose hash is in {@link GENERIC_TERM_HASHES} is a generic word that a
 *   pack entry happens to share; the list holds hashes, never the words. Only plain
 *   English or Italian dictionary vocabulary goes there, never a pack-specific or
 *   coined name, and each entry says its category in a comment.
 *
 * Baseline (the ratchet): main already carried hits when this guard landed.
 * `pack-name-baseline.json` maps each public file to its hit count, with no terms and
 * no tags. The guard fails when a file has more hits than its baseline, or when a
 * file outside the baseline has any; the failure prints that file's hits as
 * `file:line #tag`. A file with fewer hits passes, with a hint to lower the
 * baseline: after removing names, run `--write-baseline` and commit the smaller file.
 * Never raise a count by hand to make a new leak pass.
 *
 * Matching works on word tokens (letters and digits, lower case), so an id slug
 * (`a-b-c`), a display name (`A B C`) and a name wrapped over two lines are the
 * same term. Public SRD terms join the matcher too: at each position the longest
 * term wins, so a pack word inside a longer SRD name is not a hit.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Shortest private term (in characters, tokens joined by one space) the scan keeps. */
export const MIN_TERM_LENGTH = 6;

/**
 * Generic words that collide with a pack entry, as {@link termTag} hashes. Plain
 * dictionary vocabulary only (coordinator, 2026-12-09); each line names the category.
 */
export const GENERIC_TERM_HASHES: ReadonlySet<string> = new Set<string>([
  "f38c764c", // common English noun
  "03b6b3e9", // common English noun
  "242e7014", // common English adjective
  "b0b17893", // common English noun
  "aeadfe27", // common English verb form
  "2e4b9cc2", // common English noun
  "20e7f550", // common English adjective
  "65e936f6", // common English noun
  "a657fa85", // common English adjective
  "a3013c08", // common English noun
  "5bed46f0", // common Italian noun
  "37e83ec2", // common Italian noun
  "f2bc55a0", // common Italian noun
  "c40d3702", // common Italian noun
  "ecec4e06", // common Italian noun
  "a3acd9a7", // common Italian adjective
  "09bf372a", // common Italian adjective
  "1c900d81", // common Italian adjective
  "2b7847b7", // common English noun (a code term too)
  "54dab9eb", // common English adjective
  "0b74ed7f", // common English noun
  "3bb68de6", // common English noun
]);

/** The committed per-file hit counts the guard ratchets down from. */
export const BASELINE_FILE = "scripts/pack/pack-name-baseline.json";

/**
 * The public tracked files the scan reads: these folders, plus the Markdown files at
 * the repository root (README, CHANGELOG and the briefs), where changesets end up.
 */
export const SCANNED_ROOTS = [
  "src",
  "tests",
  "scripts",
  "docs",
  ".changeset",
  ".github",
  "functions",
  ":(glob)*.md",
] as const;

const TOKEN = /[\p{L}\p{N}]+/gu;

/** A term as its token sequence joined by single spaces, lower case. */
export function normalizeTerm(text: string): string {
  return (text.toLowerCase().match(TOKEN) ?? []).join(" ");
}

/** The opaque tag a failure prints instead of the term: 8 hex digits of its SHA-256. */
export function termTag(term: string): string {
  return createHash("sha256").update(normalizeTerm(term)).digest("hex").slice(0, 8);
}

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return jsonFiles(full);
    return name.endsWith(".json") ? [full] : [];
  });
}

/** Every catalogue key and `name` value under the given folders, normalized. */
function catalogueTerms(dirs: readonly string[]): Set<string> {
  const terms = new Set<string>();
  for (const file of dirs.flatMap(jsonFiles)) {
    const catalogue = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    for (const [id, entry] of Object.entries(catalogue)) {
      terms.add(normalizeTerm(id));
      const name = (entry as { name?: unknown } | null)?.name;
      if (typeof name === "string") terms.add(normalizeTerm(name));
    }
  }
  terms.delete("");
  return terms;
}

export interface TermSets {
  /** Pack-only terms the scan reports. */
  privateTerms: ReadonlySet<string>;
  /** Public SRD terms: they shadow a shorter pack term inside them. */
  publicTerms: ReadonlySet<string>;
}

/** The private and public term sets, read from the pack and the public catalogues. */
export function collectTerms(root: string): TermSets {
  const locales = ["en", "it"];
  const pack = catalogueTerms(
    locales.map((locale) => path.join(root, "content-pack", "i18n", locale, "srd"))
  );
  const publicTerms = catalogueTerms(
    locales.map((locale) => path.join(root, "src", "i18n", locale, "srd"))
  );
  const privateTerms = new Set(
    [...pack].filter(
      (term) =>
        !publicTerms.has(term) &&
        term.length >= MIN_TERM_LENGTH &&
        !GENERIC_TERM_HASHES.has(termTag(term))
    )
  );
  return { privateTerms, publicTerms };
}

interface IndexedTerm {
  tokens: readonly string[];
  /** The tag to report, or null for a public term (it only shadows). */
  tag: string | null;
}

/** Terms grouped by their first token, longest first, so a scan tries each once. */
export type TermIndex = ReadonlyMap<string, readonly IndexedTerm[]>;

export function buildTermIndex({ privateTerms, publicTerms }: TermSets): TermIndex {
  const index = new Map<string, IndexedTerm[]>();
  const add = (term: string, tag: string | null) => {
    const tokens = term.split(" ");
    const [first = ""] = tokens;
    const bucket = index.get(first) ?? [];
    bucket.push({ tokens, tag });
    index.set(first, bucket);
  };
  for (const term of publicTerms) add(term, null);
  for (const term of privateTerms) add(term, termTag(term));
  for (const bucket of index.values())
    bucket.sort((a, b) => b.tokens.length - a.tokens.length || (a.tag ? 1 : -1));
  return index;
}

export interface Leak {
  file: string;
  line: number;
  tag: string;
}

/** Every private term in `text`, by line and tag. */
export function findLeaksInText(file: string, text: string, index: TermIndex): Leak[] {
  const words: string[] = [];
  const offsets: number[] = [];
  for (const match of text.matchAll(TOKEN)) {
    words.push(match[0].toLowerCase());
    offsets.push(match.index);
  }
  const leaks: Leak[] = [];
  let i = 0;
  while (i < words.length) {
    const longest = index
      .get(words[i] ?? "")
      ?.find((term) => term.tokens.every((token, k) => words[i + k] === token));
    if (!longest) {
      i += 1;
      continue;
    }
    if (longest.tag) {
      const line = text.slice(0, offsets[i]).split("\n").length;
      leaks.push({ file, line, tag: longest.tag });
    }
    i += longest.tokens.length;
  }
  return leaks;
}

/**
 * The tracked public files the scan reads (repo-relative POSIX paths). The baseline
 * file is skipped: it holds only paths, and every path is scanned on its own and can
 * never be baselined.
 */
export function scannedFiles(root: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--", ...SCANNED_ROOTS], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter((file) => file !== "" && file !== BASELINE_FILE);
}

/**
 * Every private-pack name in the public tracked files: in each file's path (reported
 * on line 0, since a changeset's file name reaches the public changelog too) and in
 * its text. A binary file's path is still read; its bytes are skipped.
 */
export function findPackNameLeaks(
  root: string,
  index: TermIndex = buildTermIndex(collectTerms(root)),
  files: readonly string[] = scannedFiles(root)
): Leak[] {
  return files.flatMap((file) => {
    const full = path.join(root, file);
    if (!existsSync(full)) return [];
    const inPath = findLeaksInText(file, file, index).map((leak) => ({
      ...leak,
      line: 0,
    }));
    const bytes = readFileSync(full);
    if (bytes.includes(0)) return inPath;
    return [...inPath, ...findLeaksInText(file, bytes.toString("utf8"), index)];
  });
}

/** `file:line #tag` — the only form a leak is ever printed in. */
export function formatLeak(leak: Leak): string {
  return `${leak.file}:${leak.line} #${leak.tag}`;
}

/** Hit counts per file. */
export type Baseline = Readonly<Record<string, number>>;

/** A hit in the file's path (line 0) rather than in its text. */
export function inPath(leak: Leak): boolean {
  return leak.line === 0;
}

/** Per-file hit counts, keys sorted so the committed file diffs cleanly. */
export function countByFile(leaks: readonly Leak[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const file of leaks.map((leak) => leak.file).sort())
    counts[file] = (counts[file] ?? 0) + 1;
  return counts;
}

/**
 * The counts `--write-baseline` commits. The baseline lists file paths, so a path
 * that carries a pack name would leak through the baseline itself: such a file is
 * renamed, never baselined, and this refuses to write one.
 */
export function baselineCounts(leaks: readonly Leak[]): Record<string, number> {
  const named = leaks.filter(inPath);
  if (named.length > 0)
    throw new Error(
      `rename these files first, their paths carry a pack name: ${named.map(formatLeak).join(", ")}`
    );
  return countByFile(leaks);
}

export interface BaselineVerdict {
  /** Every hit in a file above its baseline, or in a file the baseline lacks. */
  failures: Leak[];
  /** `file: now N, baseline M` for files that dropped below their baseline. */
  lowerHints: string[];
}

/**
 * Compare a scan with the baseline: more hits fail, fewer hits ask to lower it. A hit
 * in a file's path always fails: the baseline never covers a path.
 */
export function compareWithBaseline(
  leaks: readonly Leak[],
  baseline: Baseline
): BaselineVerdict {
  const counts = countByFile(leaks.filter((leak) => !inPath(leak)));
  const failures = leaks.filter(
    (leak) => inPath(leak) || (counts[leak.file] ?? 0) > (baseline[leak.file] ?? 0)
  );
  const lowerHints = Object.entries(baseline)
    .filter(([file, allowed]) => (counts[file] ?? 0) < allowed)
    .map(([file, allowed]) => `${file}: now ${counts[file] ?? 0}, baseline ${allowed}`);
  return { failures, lowerHints };
}

/** The committed baseline, or an empty one when the file is missing. */
export function readBaseline(root: string): Baseline {
  const file = path.join(root, BASELINE_FILE);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Baseline) : {};
}

function folderOf(file: string): string {
  const [top = "", second] = file.split("/");
  return top === "src" && second && file.split("/").length > 2 ? `src/${second}` : top;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(import.meta.dirname, "../..");
  if (!existsSync(path.join(root, "content-pack", "i18n"))) {
    console.log("no content pack: nothing to check");
    process.exit(0);
  }
  const started = performance.now();
  const terms = collectTerms(root);
  const leaks = findPackNameLeaks(root, buildTermIndex(terms));
  const ms = Math.round(performance.now() - started);
  const byFolder = new Map<string, number>();
  for (const leak of leaks)
    byFolder.set(folderOf(leak.file), (byFolder.get(folderOf(leak.file)) ?? 0) + 1);
  console.log(
    `${terms.privateTerms.size} private terms; ${leaks.length} hits in ` +
      `${new Set(leaks.map((l) => l.file)).size} files, ` +
      `${new Set(leaks.map((l) => l.tag)).size} distinct terms (${ms} ms)`
  );
  for (const [folder, count] of [...byFolder].sort((a, b) => b[1] - a[1]))
    console.log(`  ${folder}: ${count}`);
  if (process.argv.includes("--list"))
    for (const leak of leaks) console.log(formatLeak(leak));
  if (process.argv.includes("--write-baseline")) {
    writeFileSync(
      path.join(root, BASELINE_FILE),
      `${JSON.stringify(baselineCounts(leaks), null, 2)}\n`
    );
    console.log(`wrote ${BASELINE_FILE}`);
    process.exit(0);
  }
  const { failures, lowerHints } = compareWithBaseline(leaks, readBaseline(root));
  for (const hint of lowerHints) console.log(`  below baseline, lower it: ${hint}`);
  for (const leak of failures) console.log(`  over baseline: ${formatLeak(leak)}`);
  process.exit(failures.length > 0 ? 1 : 0);
}
