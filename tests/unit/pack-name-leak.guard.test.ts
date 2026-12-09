/**
 * No private-pack name in public tracked text (src/, tests/, scripts/, docs/,
 * .changeset/). The terms come from the pack's catalogues at run time, and a hit is
 * reported as `file:line #tag` only, so this test never prints a private name. The
 * term rules live in `scripts/pack/pack-name-leaks.ts`.
 *
 * The matcher tests use made-up words and run in every lane; the repository scan
 * needs the pack and is skipped in the SRD-only lane.
 */
import { describe, expect, it } from "vitest";
import {
  MIN_TERM_LENGTH,
  buildTermIndex,
  collectTerms,
  findLeaksInText,
  findPackNameLeaks,
  formatLeak,
  normalizeTerm,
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

  it("prints a leak as file, line and an opaque tag", () => {
    const leak = { file: "a.ts", line: 2, tag: termTag("Zorvex") };
    expect(formatLeak(leak)).toBe(`a.ts:2 #${termTag("zorvex")}`);
    expect(formatLeak(leak)).not.toMatch(/zorvex/i);
    expect(normalizeTerm("Quill-of  Brask")).toBe("quill of brask");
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

  it("no tracked public file names a pack entry", { timeout: 60_000 }, () => {
    expect(findPackNameLeaks(ROOT, index).map(formatLeak)).toEqual([]);
  });
});
