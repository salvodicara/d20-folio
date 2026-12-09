/**
 * The «Total uses» placeholder on the custom item, feature and spell forms is the
 * player's only hint at the uses-formula language. Every token it suggests must be
 * one the formula really accepts, in every locale: an Italian player who copies
 * «BC» or «CAR» from the hint got a silent fallback to 1 use.
 */
import { describe, expect, it } from "vitest";

import en from "@/i18n/en/ui/custom.json";
import it_ from "@/i18n/it/ui/custom.json";
import { compileTrackerFormula } from "@/lib/tracker-formula";

const placeholders = {
  en: en.custom.totalUsesPlaceholder,
  it: it_.custom.totalUsesPlaceholder,
};

describe("the total-uses placeholder", () => {
  for (const [locale, hint] of Object.entries(placeholders)) {
    it(`suggests only formulas the resolver accepts (${locale})`, () => {
      const tokens = hint.split(",").map((s) => s.trim());
      expect(tokens.length).toBeGreaterThan(0);
      for (const token of tokens) {
        expect(compileTrackerFormula(token).unknown, `${locale}: «${token}»`).toEqual([]);
      }
    });
  }
});
