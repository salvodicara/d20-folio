/**
 * The SRD cross-check (OpenSpec `rifondazione-dati-regole`, task 1.1; requirement
 * "Numeri fedeli alle regole ufficiali") catches the three errors the 2026-12-17 audit
 * found by hand. The spell records below are frozen copies of our data as it was when
 * the audit ran, so this test keeps proving the check after task 1.2 fixes the data.
 * The references are the vendored snapshots the check really uses.
 */
import { describe, expect, it } from "vitest";

import type { SrdSpellData } from "@/data/types";

import { crosscheck, type Difference } from "../../scripts/srd-crosscheck/compare";
import { putRecord, type RecordSet } from "../../scripts/srd-crosscheck/model";
import { OUR_SCHEMA } from "../../scripts/srd-crosscheck/ours";
import { ourSpell } from "../../scripts/srd-crosscheck/ours-spells";
import { readSnapshot } from "../../scripts/srd-crosscheck/snapshot-io";

const base: Pick<
  SrdSpellData,
  "ritual" | "concentration" | "components" | "classes" | "source"
> = {
  ritual: false,
  concentration: false,
  components: { v: true, s: true, m: false },
  classes: [],
  source: "SRD",
};

/** Heal as audited: 70 flat, no upcast, does not end Poisoned. */
const HEAL_AS_AUDITED: SrdSpellData = {
  ...base,
  id: "heal",
  level: 6,
  school: "abjuration",
  castingTime: "action",
  duration: { kind: "instantaneous" },
  instantaneous: true,
  healDice: "70",
  effectTag: "heal",
  conditionRemoval: { options: ["blinded", "deafened"] },
};

/** Regenerate as audited: 4d8, without the + 15. */
const REGENERATE_AS_AUDITED: SrdSpellData = {
  ...base,
  id: "regenerate",
  level: 7,
  school: "transmutation",
  castingTime: "1 minute",
  duration: { kind: "hours", amount: 1 },
  healDice: "4d8",
  effectTag: "heal",
};

/** Spiritual Weapon as audited: 1d8 force, without the spellcasting modifier. */
const SPIRITUAL_WEAPON_AS_AUDITED: SrdSpellData = {
  ...base,
  id: "spiritual-weapon",
  level: 2,
  school: "evocation",
  castingTime: "bonus action",
  concentration: true,
  duration: { kind: "minutes", amount: 1 },
  damageType: "force",
  damageDice: "1d8",
  damageDicePerUpcast: "1d8",
  attackType: "melee",
};

const REFERENCES = [readSnapshot("foundry"), readSnapshot("5e-bits")];

function differencesFor(spells: ReadonlyArray<SrdSpellData>): Difference[] {
  const ours: RecordSet = {};
  for (const spell of spells) putRecord(ours, "spell", spell.id, ourSpell(spell));
  return crosscheck(ours, REFERENCES, OUR_SCHEMA).differences;
}

function verdict(differences: Difference[], slug: string, field: string) {
  return differences.find((d) => d.slug === slug && d.field === field)?.verdict;
}

describe("srd-crosscheck", () => {
  const audited = differencesFor([
    HEAL_AS_AUDITED,
    REGENERATE_AS_AUDITED,
    SPIRITUAL_WEAPON_AS_AUDITED,
  ]);

  it("flags Heal: no +10 per slot above 6, and Poisoned not ended", () => {
    expect(verdict(audited, "heal", "healUpcast")).toBe("ours-wrong");
    expect(verdict(audited, "heal", "conditionsEnded")).toBe("ours-wrong");
    expect(verdict(audited, "heal", "heal")).toBeUndefined();
  });

  it("flags Regenerate healing 4d8 instead of 4d8 + 15", () => {
    const difference = audited.find((d) => d.slug === "regenerate" && d.field === "heal");
    expect(difference).toMatchObject({
      verdict: "ours-wrong",
      ours: "4d8",
      foundry: "4d8+15",
      "5e-bits": "4d8+15",
    });
  });

  it("flags Spiritual Weapon damage without the spellcasting modifier", () => {
    expect(verdict(audited, "spiritual-weapon", "damageMod")).toBe("ours-wrong");
    expect(verdict(audited, "spiritual-weapon", "damage")).toBeUndefined();
  });

  it("finds nothing on those fields once the three spells follow the SRD", () => {
    const fixed = differencesFor([
      {
        ...HEAL_AS_AUDITED,
        conditionRemoval: { options: ["blinded", "deafened", "poisoned"] },
      },
      { ...REGENERATE_AS_AUDITED, healDice: "4d8+15" },
      { ...SPIRITUAL_WEAPON_AS_AUDITED, damageAddsCastMod: true },
    ]);
    expect(verdict(fixed, "heal", "conditionsEnded")).toBeUndefined();
    expect(verdict(fixed, "regenerate", "heal")).toBeUndefined();
    expect(verdict(fixed, "spiritual-weapon", "damageMod")).toBeUndefined();
  });
});
