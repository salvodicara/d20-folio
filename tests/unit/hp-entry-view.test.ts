/**
 * «Danni e cure» on the Play screen (approved prototype x-play-hp): the note under the
 * buttons says what the entered damage will do, through the path the Danni button
 * commits — the character's defenses (resistance halves), temporary HP absorbed
 * first, HP stopping at 0, and the concentration DC (half the damage, at least 10).
 */
import { describe, expect, it } from "vitest";

import { hpEntryNote } from "@/domains/play/hp-entry-view";
import { NO_DEFENSES, resolveDamageIntake } from "@/lib/damage-intake";
import type { StoredConcentration } from "@/types/ids";
import { makeCharacterDoc } from "./_helpers";

const concentrating = makeCharacterDoc(
  { classes: [{ classId: "cleric", level: 9 }] },
  {
    hp: { current: 31, temp: 5 },
    concentration: "bless" as StoredConcentration,
  }
);
const fireResistant = { ...NO_DEFENSES, resistances: new Set(["fire" as const]) };

describe("hpEntryNote", () => {
  it("the prototype's case: 14, the 5 temporary first, 31 → 22, concentration DC 10", () => {
    expect(hpEntryNote(concentrating, [{ amount: 14 }], NO_DEFENSES)).toMatchObject({
      raw: 14,
      net: 14,
      defense: null,
      absorbed: 0,
      fromTemp: 5,
      from: 31,
      to: 22,
      concentrationDc: 10,
    });
  });

  it("a resisted type halves it before anything else", () => {
    expect(
      hpEntryNote(concentrating, [{ amount: 14, type: "fire" }], fireResistant)
    ).toMatchObject({
      net: 7,
      defense: "resisted",
      fromTemp: 5,
      to: 29,
    });
  });

  it("the DC comes from the damage taken, after the resistance", () => {
    // 40 fire, resisted: 20 taken → DC 10 (not the 20 the entered 40 would give).
    expect(
      hpEntryNote(concentrating, [{ amount: 40, type: "fire" }], fireResistant)
        ?.concentrationDc
    ).toBe(10);
  });

  it("a big hit raises the DC to half the damage; HP stop at 0", () => {
    expect(hpEntryNote(concentrating, [{ amount: 70 }], NO_DEFENSES)).toMatchObject({
      to: 0,
      concentrationDc: 30,
    });
  });

  it("no concentration, no save; nothing entered, nothing to say", () => {
    const free = makeCharacterDoc({}, { hp: { current: 10, temp: 0 } });
    expect(hpEntryNote(free, [{ amount: 4 }], NO_DEFENSES)?.concentrationDc).toBe(0);
    expect(hpEntryNote(free, [{ amount: 0 }], NO_DEFENSES)).toBeNull();
  });

  it("a hit in several parts: each part meets its own defense, then they add up", () => {
    // 8 slashing + 14 fire, fire resisted: 8 + 7 = 15 taken, 5 of it from the temporary.
    const note = hpEntryNote(
      concentrating,
      [
        { amount: 8, type: "slashing" },
        { amount: 14, type: "fire" },
      ],
      fireResistant
    );
    expect(note).toMatchObject({ raw: 22, net: 15, defense: null, fromTemp: 5, to: 21 });
    expect(note?.parts.map((p) => [p.amount, p.net, p.resisted])).toEqual([
      [8, 8, false],
      [14, 7, true],
    ]);
  });

  it("the source of a hit meets a source resistance (damage from spells)", () => {
    const spellResistant = {
      ...NO_DEFENSES,
      sourceResistances: new Set(["spell" as const]),
    };
    expect(
      hpEntryNote(concentrating, [{ amount: 10, source: "spell" }], spellResistant)
    ).toMatchObject({ net: 5, defense: "resisted" });
    expect(hpEntryNote(concentrating, [{ amount: 10 }], spellResistant)?.net).toBe(10);
  });

  it("the parts resolve as the Damage button commits them", () => {
    const parts = [
      { amount: 9, type: "fire" as const },
      { amount: 6, source: "spell" as const },
      { amount: 4 },
    ];
    const defenses = {
      ...fireResistant,
      sourceResistances: new Set(["spell" as const]),
    };
    const intake = resolveDamageIntake(parts, defenses);
    const note = hpEntryNote(concentrating, parts, defenses);
    expect(note?.parts).toEqual(intake.parts);
    expect(note?.net).toBe(intake.netTotal);
  });
});
