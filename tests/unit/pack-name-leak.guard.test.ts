/**
 * No private-pack name in public tracked text (src/, tests/, scripts/, docs/,
 * .changeset/). The terms come from the pack's catalogues at run time, and a hit is
 * reported as `file:line #tag` only, so this test never prints a private name. The
 * term rules live in `scripts/pack/pack-name-leaks.ts`.
 *
 * Main carried hits when the guard landed, so the scan ratchets against the per-file
 * counts in `scripts/pack/pack-name-baseline.json`. The matcher and baseline tests
 * use made-up words and run in every lane; the repository scan needs the pack and is
 * skipped in the SRD-only lane.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";
import {
  MIN_TERM_LENGTH,
  buildTermIndex,
  collectTerms,
  compareWithBaseline,
  findLeaksInText,
  baselineCounts,
  findPackNameLeaks,
  formatLeak,
  normalizeTerm,
  readBaseline,
  termTag,
} from "@scripts/pack/pack-name-leaks";
import { contentPackEnabled } from "@scripts/content-pack-mode";

const ROOT = process.cwd();

describe("the pack-name matcher", () => {
  const index = buildTermIndex({
    privateTerms: new Set(["zorvex", "quill of brask"]),
    publicTerms: new Set(["zorvex ward", "quill"]),
  });

  it("finds a term in any case, as a slug or over a line break, by line and tag", () => {
    const text = "one\nthe ZORVEX two\nquill-of-brask\nQuill of\n  Brask";
    expect(findLeaksInText("a.ts", text, index)).toEqual([
      { file: "a.ts", line: 2, tag: termTag("zorvex") },
      { file: "a.ts", line: 3, tag: termTag("quill of brask") },
      { file: "a.ts", line: 4, tag: termTag("quill of brask") },
    ]);
  });

  it("matches whole words only, and lets a longer public term shadow a private one", () => {
    expect(findLeaksInText("a.ts", "zorvexes prezorvex zorvex2", index)).toEqual([]);
    expect(findLeaksInText("a.ts", "the Zorvex Ward holds", index)).toEqual([]);
  });

  it("reads a file's path too: a pack name in a file name is a hit on line 0", () => {
    const root = mkdtempSync(path.join(tmpdir(), "pack-leak-"));
    mkdirSync(path.join(root, ".changeset"));
    writeFileSync(path.join(root, ".changeset", "zorvex-fix.md"), "---\n---\nA fix.\n");
    writeFileSync(path.join(root, ".changeset", "clean.md"), "---\n---\nZorvex\n");
    expect(
      findPackNameLeaks(root, index, [".changeset/zorvex-fix.md", ".changeset/clean.md"])
    ).toEqual([
      { file: ".changeset/zorvex-fix.md", line: 0, tag: termTag("zorvex") },
      { file: ".changeset/clean.md", line: 3, tag: termTag("zorvex") },
    ]);
  });

  it("prints a leak as file, line and an opaque tag", () => {
    const leak = { file: "a.ts", line: 2, tag: termTag("Zorvex") };
    expect(formatLeak(leak)).toBe(`a.ts:2 #${termTag("zorvex")}`);
    expect(formatLeak(leak)).not.toMatch(/zorvex/i);
    expect(normalizeTerm("Quill-of  Brask")).toBe("quill of brask");
  });
});

describe("the baseline ratchet", () => {
  const leak = (file: string, line: number) => ({ file, line, tag: termTag("zorvex") });
  const baseline = { "a.ts": 2 };

  it("fails a hit in a file's path whatever the baseline says: such a file is renamed", () => {
    const leaks = [{ file: "docs/zorvex.md", line: 0, tag: termTag("zorvex") }];
    expect(compareWithBaseline(leaks, { "docs/zorvex.md": 5 }).failures).toEqual(leaks);
  });

  it("refuses to write a path that carries a pack name into the baseline", () => {
    const text = { file: "docs/a.md", line: 3, tag: termTag("zorvex") };
    expect(baselineCounts([text, text])).toEqual({ "docs/a.md": 2 });
    expect(() =>
      baselineCounts([text, { file: "docs/zorvex.md", line: 0, tag: termTag("zorvex") }])
    ).toThrow(/rename/);
  });

  it("fails a file above its baseline, printing every hit in it", () => {
    const leaks = [leak("a.ts", 1), leak("a.ts", 5), leak("a.ts", 9)];
    const verdict = compareWithBaseline(leaks, baseline);
    expect(verdict.failures.map(formatLeak)).toEqual([
      `a.ts:1 #${termTag("zorvex")}`,
      `a.ts:5 #${termTag("zorvex")}`,
      `a.ts:9 #${termTag("zorvex")}`,
    ]);
    expect(verdict.lowerHints).toEqual([]);
  });

  it("passes a file at its baseline", () => {
    expect(compareWithBaseline([leak("a.ts", 1), leak("a.ts", 5)], baseline)).toEqual({
      failures: [],
      lowerHints: [],
    });
  });

  it("passes a file below its baseline, with a hint to lower it", () => {
    expect(compareWithBaseline([leak("a.ts", 1)], baseline)).toEqual({
      failures: [],
      lowerHints: ["a.ts: now 1, baseline 2"],
    });
    expect(compareWithBaseline([], baseline).lowerHints).toEqual([
      "a.ts: now 0, baseline 2",
    ]);
  });

  it("fails any hit in a file the baseline lacks", () => {
    const verdict = compareWithBaseline([leak("a.ts", 1), leak("b.md", 3)], baseline);
    expect(verdict.failures.map(formatLeak)).toEqual([`b.md:3 #${termTag("zorvex")}`]);
  });
});

describe.skipIf(!contentPackEnabled())("public tracked text names no pack entry", () => {
  const terms = collectTerms(ROOT);
  const index = buildTermIndex(terms);

  it("collects the pack's terms, none public and none short", () => {
    expect(terms.privateTerms.size).toBeGreaterThan(100);
    for (const term of terms.privateTerms) {
      expect(terms.publicTerms.has(term)).toBe(false);
      expect(term.length).toBeGreaterThanOrEqual(MIN_TERM_LENGTH);
    }
  });

  it("finds a planted pack name and reports it without the name", () => {
    const [term] = [...terms.privateTerms].filter((t) => t.includes(" "));
    if (!term) throw new Error("no multi-word pack term");
    const leaks = findLeaksInText(
      "planted.md",
      `ok\nsee ${term.toUpperCase()} here`,
      index
    );
    expect(leaks.map(formatLeak)).toEqual([`planted.md:2 #${termTag(term)}`]);
  });

  it(
    "no tracked public file names more pack entries than its baseline",
    { timeout: 60_000 },
    () => {
      const { failures, lowerHints } = compareWithBaseline(
        findPackNameLeaks(ROOT, index),
        readBaseline(ROOT)
      );
      if (lowerHints.length > 0)
        console.warn(
          "Pack-name hits fell below the baseline. Lower it: " +
            "node scripts/pack/pack-name-leaks.ts --write-baseline\n  " +
            lowerHints.join("\n  ")
        );
      expect(failures.map(formatLeak)).toEqual([]);
    }
  );
});
