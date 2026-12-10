/**
 * The three measurements the quality ratchet compares with its baseline. Each one
 * runs an established tool and turns its report into `Finding`s:
 *
 * - `size`: ESLint's `max-lines-per-function`, `complexity` and `max-lines` rules,
 *   without type information, so it takes seconds rather than minutes;
 * - `clones`: jscpd's copied blocks, keyed by the pair of files;
 * - `dead`: knip's unused files, exports, types and dependencies. It needs the
 *   private pack composed, since the pack uses public exports.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import type { Finding } from "./ratchet-core.ts";
import {
  DATA_GLOBS,
  IGNORED_GLOBS,
  MAX_COMPLEXITY,
  MAX_FILE_LINES,
  MAX_FUNCTION_LINES,
  MIN_CLONE_TOKENS,
  SOURCE_GLOBS,
} from "./limits.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BIN = path.join(ROOT, "node_modules", ".bin");

/** The name of what broke a size rule, without its number: "Function 'x'", "File". */
function subject(message: string): string {
  return message.split(" has ")[0]?.replace(/^(Async )?(a|A)rrow/, "Arrow") ?? message;
}

/** The measured number in an ESLint size message ("too many lines (123)", "complexity of 20"). */
function measured(message: string): number {
  const match = /\((\d+)\)|complexity of (\d+)/.exec(message);
  return Number(match?.[1] ?? match?.[2] ?? 0);
}

/** ESLint with only the size rules, over production code. */
export async function measureSize(): Promise<Finding[]> {
  const lines = { skipBlankLines: true, skipComments: true };
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: IGNORED_GLOBS },
      {
        files: ["**/*.{ts,tsx,mjs}"],
        languageOptions: { parser: tseslint.parser },
        linterOptions: { reportUnusedDisableDirectives: "off" },
        rules: {
          "max-lines-per-function": ["error", { max: MAX_FUNCTION_LINES, ...lines }],
          complexity: ["error", MAX_COMPLEXITY],
          "max-lines": ["error", { max: MAX_FILE_LINES, ...lines }],
        },
      },
      { files: DATA_GLOBS, rules: { "max-lines": "off" } },
    ],
    allowInlineConfig: false,
    errorOnUnmatchedPattern: false,
  });
  const results = await eslint.lintFiles(SOURCE_GLOBS);
  const broken = results.filter((result) => result.messages.some((m) => m.fatal));
  if (broken.length > 0) {
    throw new Error(`Cannot parse: ${broken.map((r) => r.filePath).join(", ")}`);
  }
  return results.flatMap((result) =>
    result.messages
      .filter((message) => message.ruleId !== null)
      .map((message) => ({
        file: path.relative(ROOT, result.filePath),
        group: `${message.ruleId ?? ""} ${subject(message.message)}`,
        value: measured(message.message),
      }))
  );
}

interface JscpdClone {
  readonly lines: number;
  readonly firstFile: { readonly name: string };
  readonly secondFile: { readonly name: string };
}

/** jscpd's copied blocks in production code, one finding per pair of files. */
export function measureClones(): Finding[] {
  const out = mkdtempSync(path.join(tmpdir(), "folio-jscpd-"));
  try {
    const run = spawnSync(
      path.join(BIN, "jscpd"),
      [
        // One root and one pattern: given several root folders, jscpd 4 missed
        // clones (a planted 60-line copy went unseen, 2026-12-10).
        ".",
        "--pattern",
        `{${SOURCE_GLOBS.map((glob) => glob.split("/**")[0]).join(",")}}/**/*.{ts,tsx,mjs}`,
        "--ignore",
        ["**/node_modules/**", ...IGNORED_GLOBS, ...DATA_GLOBS].join(","),
        "--gitignore",
        "--min-tokens",
        String(MIN_CLONE_TOKENS),
        "--reporters",
        "json",
        "--output",
        out,
        "--silent",
      ],
      { cwd: ROOT, encoding: "utf8" }
    );
    if (run.status !== 0) throw new Error(`jscpd failed: ${run.stderr}`);
    const report = JSON.parse(
      readFileSync(path.join(out, "jscpd-report.json"), "utf8")
    ) as {
      duplicates: JscpdClone[];
    };
    return report.duplicates.map((clone) => ({
      file: [clone.firstFile.name, clone.secondFile.name].sort().join(" | "),
      group: "clone",
      value: clone.lines,
    }));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** The kinds of knip issue the ratchet counts. */
const DEAD_KINDS = [
  "files",
  "exports",
  "types",
  "enumMembers",
  "dependencies",
  "devDependencies",
  "unlisted",
  "duplicates",
] as const;

type KnipItem = { readonly name: string } | readonly { readonly name: string }[];
type KnipIssue = { readonly file: string } & Partial<
  Record<(typeof DEAD_KINDS)[number], KnipItem[]>
>;

/** The name of one knip item; a duplicate export is a list of names. */
function itemName(item: KnipItem): string {
  return "name" in item ? item.name : item.map((one) => one.name).join(" = ");
}

/** knip's unused files, exports, types and dependencies, one finding each. */
export function measureDead(): Finding[] {
  const run = spawnSync(
    path.join(BIN, "knip"),
    ["--reporter", "json", "--no-exit-code"],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  if (run.status !== 0) throw new Error(`knip failed: ${run.stderr}`);
  const report = JSON.parse(run.stdout) as { issues: KnipIssue[] };
  return report.issues.flatMap((issue) =>
    DEAD_KINDS.flatMap((kind) =>
      (issue[kind] ?? []).map((item) => ({
        file: issue.file,
        group: `${kind} ${itemName(item)}`,
        value: 1,
      }))
    )
  );
}
