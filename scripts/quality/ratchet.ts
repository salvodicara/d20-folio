/**
 * The quality gate CI runs: measure the code, compare it with a baseline that may
 * only go down, and fail on anything worse.
 *
 *   node scripts/quality/ratchet.ts <size|clones|dead>...   check (CI)
 *   node scripts/quality/ratchet.ts <measure>... --update   tighten the baseline
 *   node scripts/quality/ratchet.ts <measure>... --against origin/main
 *
 * Worse fails; better passes with a note. `--update` writes today's measurement only
 * when nothing is worse, so the baseline never grows through it (the very first run
 * writes the first baseline). `--against` refuses a committed baseline looser than
 * the one on the given ref (a hand edit); a file may still move.
 * `dead` needs the private pack composed (`content-pack/`), because the pack uses
 * public exports.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { measureClones, measureDead, measureSize } from "./measure.ts";
import {
  type Baseline,
  type Finding,
  compareLoose,
  compareStrict,
  toBaseline,
} from "./ratchet-core.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BASELINE_DIR = "scripts/quality/baseline";

const MEASURES: Record<string, () => Finding[] | Promise<Finding[]>> = {
  size: measureSize,
  clones: measureClones,
  dead: measureDead,
};

const LIMIT_HELP: Record<string, string> = {
  size: "Split the function or the file (limits in scripts/quality/limits.ts).",
  clones: "Reuse the existing code instead of copying it.",
  dead: "Delete what nothing uses, or stop exporting it.",
};

function baselinePath(measure: string): string {
  return path.join(BASELINE_DIR, `${measure}.json`);
}

function readBaseline(measure: string): Baseline {
  const file = path.join(ROOT, baselinePath(measure));
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Baseline) : {};
}

/** The baseline as committed on a git ref, or null when the ref has none yet. */
function baselineAt(ref: string, measure: string): Baseline | null {
  try {
    const text = execFileSync("git", ["show", `${ref}:${baselinePath(measure)}`], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(text) as Baseline;
  } catch {
    return null;
  }
}

function writeBaseline(measure: string, baseline: Baseline): void {
  mkdirSync(path.join(ROOT, BASELINE_DIR), { recursive: true });
  writeFileSync(
    path.join(ROOT, baselinePath(measure)),
    `${JSON.stringify(baseline, null, 2)}\n`
  );
}

function report(title: string, lines: readonly string[]): void {
  if (lines.length === 0) return;
  console.error(`\n${title}`);
  for (const line of lines) console.error(`  - ${line}`);
}

/** Today's findings for one measure, as a baseline. */
async function measureNow(measure: string): Promise<Baseline> {
  const measureFn = MEASURES[measure];
  if (!measureFn) throw new Error(`Unknown measure «${measure}» (size, clones, dead).`);
  if (measure === "dead" && !existsSync(path.join(ROOT, "content-pack", "index.ts"))) {
    throw new Error(
      "The «dead» measure needs the private pack composed (content-pack/)."
    );
  }
  return toBaseline(await measureFn());
}

/** Today's code against the committed baseline; `update` tightens it when nothing is worse. */
function checkBaseline(measure: string, current: Baseline, update: boolean): boolean {
  if (update && !existsSync(path.join(ROOT, baselinePath(measure)))) {
    writeBaseline(measure, current); // the first baseline; `--against` still guards main's
    console.log(`✓ ${measure}: first baseline written.`);
    return true;
  }
  const { worse, better } = compareStrict(readBaseline(measure), current);
  report(`✗ ${measure}: worse than the baseline. ${LIMIT_HELP[measure] ?? ""}`, worse);
  if (worse.length > 0) return false;
  if (update) {
    writeBaseline(measure, current);
    console.log(`✓ ${measure}: baseline written (${better.length} entries tightened).`);
    return true;
  }
  // Better is not a failure: with several sessions editing big files at once, a red
  // CI for every removed line would only add merge conflicts on the baseline.
  // Cleanup PRs tighten it, and `--against` keeps it from ever loosening.
  report(
    `ℹ ${measure}: better than the baseline; \`pnpm quality:update\` tightens it.`,
    better
  );
  return true;
}

/** The committed baseline against the one on `ref`: it may never be looser. */
function checkAgainst(measure: string, ref: string): boolean {
  const main = baselineAt(ref, measure);
  const looser = main ? compareLoose(main, readBaseline(measure)) : [];
  report(`✗ ${measure}: the committed baseline is looser than ${ref}'s.`, looser);
  return looser.length === 0;
}

/** Check one measure; returns true when it passes. */
async function runMeasure(
  measure: string,
  update: boolean,
  against: string | null
): Promise<boolean> {
  const current = await measureNow(measure);
  const withinBaseline = checkBaseline(measure, current, update);
  const notLooser = against === null || checkAgainst(measure, against);
  const ok = withinBaseline && notLooser;
  if (ok && !update) console.log(`✓ ${measure}: within the baseline.`);
  return ok;
}

async function main(argv: readonly string[]): Promise<void> {
  const update = argv.includes("--update");
  const againstAt = argv.indexOf("--against");
  const against = againstAt >= 0 ? (argv[againstAt + 1] ?? null) : null;
  const measures = argv.filter(
    (arg, i) => !arg.startsWith("--") && (againstAt < 0 || i !== againstAt + 1)
  );
  let ok = true;
  for (const measure of measures.length > 0 ? measures : ["size", "clones"]) {
    ok = (await runMeasure(measure, update, against)) && ok;
  }
  if (!ok) process.exit(1);
}

await main(process.argv.slice(2));
