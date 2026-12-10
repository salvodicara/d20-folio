/**
 * The product name has one source, `BRAND_NAME` in src/lib/brand.ts. Some copies cannot
 * import it: index.html, the EN and IT catalogues, and the Cloud Functions (a separate
 * package with its own `BRAND` in functions/src/og-i18n.ts). This guard keeps every
 * copy equal to the source, so a rename is one edit plus the list this test prints.
 *
 * A "name" here is "d20 " plus a capitalised word, the shape of the product name.
 * "d20 Test" and "d20 Tests" are D&D rules terms, not the product, and are skipped.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { BRAND_NAME } from "@/lib/brand";

const ROOT = process.cwd();
const NAME_SHAPE = /\bd20 [A-Z][a-z]+\b/g;
const RULES_TERMS = new Set(["d20 Test", "d20 Tests"]);

function filesUnder(dir: string, keep: (file: string) => boolean): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((entry) => {
    const rel = path.join(dir, entry);
    if (statSync(path.join(ROOT, rel)).isDirectory()) return filesUnder(rel, keep);
    return keep(rel) ? [rel] : [];
  });
}

/** Every product-name-shaped phrase in a file that is not the current name. */
function staleNames(file: string): string[] {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  return [...text.matchAll(NAME_SHAPE)]
    .map(([phrase]) => phrase)
    .filter((phrase) => phrase !== BRAND_NAME && !RULES_TERMS.has(phrase))
    .map((phrase) => `${file}: "${phrase}"`);
}

const COPIES = [
  "index.html",
  ...filesUnder("src/i18n", (f) => f.endsWith(".json")),
  ...filesUnder("functions/src", (f) => f.endsWith(".ts") && !f.endsWith(".test.ts")),
];

describe("the product name has one source", () => {
  it("the Cloud Functions' BRAND equals the app's BRAND_NAME", () => {
    const source = readFileSync(path.join(ROOT, "functions/src/og-i18n.ts"), "utf8");
    expect(source).toContain(`export const BRAND = ${JSON.stringify(BRAND_NAME)};`);
  });

  it("index.html's title is the name", () => {
    const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
    expect(html).toContain(`<title>${BRAND_NAME}</title>`);
    expect(html).toContain(`<meta property="og:site_name" content="${BRAND_NAME}" />`);
  });

  it("no copy the app cannot import names the product any other way", () => {
    expect(COPIES.length).toBeGreaterThan(20);
    expect(COPIES.flatMap(staleNames)).toEqual([]);
  });
});
