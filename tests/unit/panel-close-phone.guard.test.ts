/**
 * A panel's ✕ stays on a phone (browser check of the sheet bundle): a phone hides a
 * panel header's hint (`.f-pnh > .f-x` without a button), and the popovers' ✕
 * (`PanelClose`, a `.f-close`) sits in that same slot. Every phone rule that hides or
 * moves the hint must leave a ✕ alone, or Concentration's and Inspiration's popovers
 * lose their close control on a phone.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  ""
);

describe("a panel's ✕ on a phone", () => {
  it("is never taken for the header's hint", () => {
    const hintRules = [
      ...css.matchAll(/([^{}]*\.f-pnh\s*>\s*\.f-x:not\(:has\([^{}]*)\{/g),
    ].map((m) => (m[1] ?? "").trim());
    expect(hintRules.length).toBeGreaterThan(0);
    for (const selector of hintRules) expect(selector).toContain(".f-close");
  });
});
