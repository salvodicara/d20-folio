/**
 * The Spellcasting (and Pact Magic) feature text of every SRD caster states the
 * D&D 2024 / SRD 5.2.1 rule, in English and Italian:
 * - the number of prepared spells comes from the Prepared Spells column of the
 *   class table (no 2014 "ability modifier + class level" formula, no 2014
 *   "spells known"), and
 * - the moment and amount of change follow the class: any number after a Long
 *   Rest (Cleric, Druid, Wizard), one after a Long Rest (Paladin, Ranger), one
 *   when gaining a level (Bard, Sorcerer, Warlock).
 * Change: openspec `testi-incantesimi-preparati-2024`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { ensureEnProse } from "@/i18n";
import { getClassTable } from "@/data/classes";
import { srd } from "../_harness/loc";

type Cadence = "long-rest-any" | "long-rest-one" | "level-up-one";

/** Cases from the SRD 5.2.1 class texts (one entry per SRD caster). */
const CASTERS: { classId: string; featureId: string; cadence: Cadence }[] = [
  { classId: "bard", featureId: "bard-spellcasting", cadence: "level-up-one" },
  { classId: "cleric", featureId: "cleric-spellcasting", cadence: "long-rest-any" },
  { classId: "druid", featureId: "druid-spellcasting", cadence: "long-rest-any" },
  { classId: "paladin", featureId: "paladin-spellcasting", cadence: "long-rest-one" },
  { classId: "ranger", featureId: "ranger-spellcasting", cadence: "long-rest-one" },
  { classId: "sorcerer", featureId: "sorcerer-spellcasting", cadence: "level-up-one" },
  { classId: "warlock", featureId: "warlock-pact-magic", cadence: "level-up-one" },
  { classId: "wizard", featureId: "wizard-spellcasting", cadence: "long-rest-any" },
];

const COLUMN = { en: "Prepared Spells column", it: "colonna Incantesimi Preparati" };

const CADENCE: Record<Cadence, { en: string; it: string }> = {
  "long-rest-any": {
    en: "Whenever you finish a Long Rest, you can change your list of prepared spells",
    it: "Ogni volta che termini un Riposo Lungo, puoi cambiare la tua lista di incantesimi preparati",
  },
  "long-rest-one": {
    en: "Whenever you finish a Long Rest, you can replace one spell on your list",
    it: "Ogni volta che termini un Riposo Lungo, puoi sostituire un incantesimo della tua lista",
  },
  "level-up-one": {
    en: "Whenever you gain a level in this class, you can replace one spell on your list",
    it: "Ogni volta che sali di livello in questa classe, puoi sostituire un incantesimo della tua lista",
  },
};

/** 2014 leftovers: a modifier + level formula, or "spells known". */
const RULES_2014 = [
  /modifier \+/i,
  /mod\. \w+ \+/i,
  /modificatore di \w+ \+/i,
  /\+ (your|il tuo) \w+ level/i,
  /know a limited number/i,
  /numero limitato/i,
  /learn (additional|more) spells/i,
  /ne impari altri/i,
];

describe("Spellcasting feature text follows SRD 5.2.1", () => {
  beforeAll(() => ensureEnProse());

  it("covers only real prepared casters", () => {
    for (const { classId } of CASTERS) {
      expect(getClassTable(classId)?.spellcasting?.preparedCaster).toBe(true);
    }
  });

  for (const locale of ["en", "it"] as const) {
    for (const { featureId, cadence } of CASTERS) {
      it(`${featureId} (${locale}) names the Prepared Spells column and when to change`, () => {
        const description = srd("class-feature", featureId, "description", locale);
        expect(description).toContain(COLUMN[locale]);
        expect(description).toContain(CADENCE[cadence][locale]);
      });

      it(`${featureId} (${locale}) carries no 2014 prepared-spell rule`, () => {
        const texts = ["description", "gist"].map((field) =>
          srd("class-feature", featureId, field, locale)
        );
        const leftovers = RULES_2014.filter((rule) => texts.some((t) => rule.test(t)));
        expect(leftovers).toEqual([]);
      });
    }
  }
});
