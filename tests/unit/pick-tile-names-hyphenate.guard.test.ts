/**
 * #1469 — a pick tile's name never breaks mid-word with no mark. Beside the open card a
 * tile's name column is narrower than «Prestidigitazione» or «Reincarnazione», so the word
 * has to break: it breaks at a syllable with a hyphen, as a printed rulebook does, and only
 * a long word does (12 letters or more), so a short name never hyphenates to fill a line.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  ""
);

/** The declarations of every top-level rule whose selector list includes `selector`. */
function bodies(selector: string): string {
  const out: string[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  for (let r = rule.exec(css); r; r = rule.exec(css)) {
    const sels = (r[1] ?? "").split(",").map((s) => s.trim().replace(/\s+/g, " "));
    if (sels.includes(selector)) out.push(r[2] ?? "");
  }
  return out.join(";");
}

describe("a pick tile's name", () => {
  const body = bodies(".fui .f-slot-n");

  it("hyphenates a word too long for its column", () => {
    expect(body).toMatch(/hyphens\s*:\s*auto/);
  });

  it("only a long word: 12 letters or more, 5 on each side of the hyphen", () => {
    expect(body).toMatch(/hyphenate-limit-chars\s*:\s*12 5 5/);
  });
});
