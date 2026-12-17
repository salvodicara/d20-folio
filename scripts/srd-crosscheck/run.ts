/**
 * `pnpm srd:crosscheck`: compares our SRD rules numbers with the two vendored SRD 5.2
 * references and writes the report (OpenSpec change `rifondazione-dati-regole`,
 * task 1.1). Informational: it always exits 0 when it runs; CI gating is task 5.1.
 *
 *   VITE_CONTENT_PACK=0 node --import ./scripts/alias-loader.mjs \
 *     scripts/srd-crosscheck/run.ts [<out-dir>]
 *
 * Writes `srd-crosscheck.md` (summary) and `srd-crosscheck.json` (every difference)
 * into <out-dir>, by default the change's `research/` folder.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

import { ALIASES } from "./aliases.ts";
import { crosscheck } from "./compare.ts";
import { OUR_SCHEMA, ourRecords } from "./ours.ts";
import { jsonReport, markdownReport } from "./report.ts";
import { readSnapshot } from "./snapshot-io.ts";

if (process.env.VITE_CONTENT_PACK !== "0") {
  console.error("srd-crosscheck: run with VITE_CONTENT_PACK=0 (SRD-only).");
  process.exit(1);
}

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const outDir =
  process.argv[2] ??
  path.join(ROOT, "openspec/changes/rifondazione-dati-regole/research");

const references = [readSnapshot("foundry"), readSnapshot("5e-bits")];
const result = crosscheck(ourRecords(), references, OUR_SCHEMA, ALIASES);
writeFileSync(
  path.join(outDir, "srd-crosscheck.md"),
  markdownReport(result, references, 30)
);
writeFileSync(path.join(outDir, "srd-crosscheck.json"), jsonReport(result, references));
const wrong = result.differences.filter((d) => d.verdict === "ours-wrong").length;
console.log(
  `srd-crosscheck: ${result.differences.length} differences, ${wrong} ours-wrong.`
);
