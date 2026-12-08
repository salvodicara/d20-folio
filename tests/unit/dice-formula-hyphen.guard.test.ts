/**
 * A dice formula keeps the ASCII hyphen («2d6-1»), never the true minus («2d6−1»). A
 * modifier on its own reads with the true minus (`formatModifier`, «−1»), as printed
 * rulebooks do; a dice formula is a different thing: it is parsed again (the roller, the
 * log, the copy for an AI) and its look is set where it is drawn. This guard keeps the
 * modifier's sign from leaking into a formula.
 */
import { describe, expect, it } from "vitest";

import { DEV_SCENARIOS, buildDevScenario } from "@/lib/dev-scenarios";
import { appendAbilityModToDice } from "@/lib/utils";
import { formatActionHeal, localizeActions } from "@/lib/views/combat-action-view";

const TRUE_MINUS = "−";

describe("a dice formula keeps the ASCII hyphen", () => {
  it("a heal with a negative bonus", () => {
    expect(formatActionHeal({ dice: "2d6", bonus: -1 })).toBe("2d6-1");
  });

  it("the one dice composer", () => {
    expect(appendAbilityModToDice("1d8", -2)).toBe("1d8-2");
  });

  it("no action of any dev scenario carries a true minus in a dice formula", () => {
    const found: string[] = [];
    for (const id of Object.keys(DEV_SCENARIOS)) {
      const doc = buildDevScenario(id);
      if (!doc) continue;
      for (const a of localizeActions(doc, "en")) {
        const formulas = [
          a.summary.damage,
          a.summary.healing, // the localized heal: `formatActionHeal`'s output
          a.summary.versatileDamage, // a Versatile weapon's two-handed damage
          a.weaponFacts?.damageTwoHanded, // the same, as the Play row reads it
        ].filter((f): f is string => typeof f === "string" && /\dd\d/.test(f));
        for (const f of formulas)
          if (f.includes(TRUE_MINUS)) found.push(`${id}/${a.id}: ${f}`);
      }
    }
    expect(found).toEqual([]);
  });
});
