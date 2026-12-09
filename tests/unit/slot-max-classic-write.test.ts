/**
 * The classic sheet's slot-count cell now writes through the shared `slotMaxPatch`
 * (the new sheet's «Manage slots» uses it too). Live characters are edited on the
 * classic sheet, so the stored document must come out the same as before the move,
 * for every classic action: set a count, and reset one back to the class table.
 *
 * The oracle is the classic write as it stood on main before the move (SpellsTab's
 * `updateSlotTotal` / `resetSlotTotal`), copied here verbatim minus the store call.
 * Both results go through JSON with sorted keys, which is what reaches storage
 * (undefined fields dropped; Firestore maps carry no key order).
 */
import { describe, expect, it } from "vitest";

import { slotMaxPatch } from "@/features/character/slot-max-overrides";
import { slotUsageKey } from "@/lib/cast-options";
import { applySlotMaxOverrides, deriveSpellSlots } from "@/lib/multiclass-slots";
import type { CharacterData, SpellcastingConfig } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

/** main's `updateSlotTotal`, returning the next character instead of storing it. */
function legacySet(
  cd: CharacterData,
  slotLevel: number,
  newTotal: number,
  pactMagic: boolean
): CharacterData {
  const sc = cd.spellcasting;
  if (sc) {
    const key = slotUsageKey({ level: slotLevel, pactMagic });
    const nextOverrides = { ...(sc.slotMaxOverrides ?? {}), [key]: newTotal };
    return {
      ...cd,
      spellcasting: { ...sc, slotMaxOverrides: nextOverrides },
      spellSlots: applySlotMaxOverrides(deriveSpellSlots(cd.classes), nextOverrides),
    };
  }
  const slots = [...cd.spellSlots];
  const idx = slots.findIndex(
    (s) => s.level === slotLevel && (s.pactMagic ?? false) === pactMagic
  );
  if (idx >= 0) {
    const existing = slots[idx];
    if (existing) slots[idx] = { ...existing, total: newTotal };
  } else if (newTotal > 0) {
    slots.push({
      level: slotLevel,
      total: newTotal,
      ...(pactMagic ? { pactMagic: true } : {}),
    });
  }
  const filtered = slots.filter((s) => s.total > 0);
  return { ...cd, spellSlots: filtered };
}

/** main's `resetSlotTotal`, returning the next character (or the same one). */
function legacyReset(cd: CharacterData, slotLevel: number, pactMagic: boolean) {
  const sc = cd.spellcasting;
  if (!sc?.slotMaxOverrides) return cd;
  const key = slotUsageKey({ level: slotLevel, pactMagic });
  const rest: Record<string, number> = Object.fromEntries(
    Object.entries(sc.slotMaxOverrides).filter(([k]) => k !== key)
  );
  const hasRest = Object.keys(rest).length > 0;
  const nextSc: SpellcastingConfig = {
    ability: sc.ability,
    preparedCaster: sc.preparedCaster,
    preparedMax: sc.preparedMax,
    saveDCOverride: sc.saveDCOverride,
    attackBonusOverride: sc.attackBonusOverride,
    ...(sc.preparedMaxOverride != null
      ? { preparedMaxOverride: sc.preparedMaxOverride }
      : {}),
    ...(hasRest ? { slotMaxOverrides: rest } : {}),
  };
  return {
    ...cd,
    spellcasting: nextSc,
    spellSlots: applySlotMaxOverrides(
      deriveSpellSlots(cd.classes),
      hasRest ? rest : undefined
    ),
  };
}

/** What reaches storage: JSON, undefined dropped, keys sorted at every depth. */
function stored(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a.localeCompare(b)
          )
        )
      : v
  );
}

const newSet = (cd: CharacterData, level: number, total: number, pactMagic: boolean) => ({
  ...cd,
  ...slotMaxPatch(cd, [{ level, pactMagic, total }]),
});
const newReset = (cd: CharacterData, level: number, pactMagic: boolean) =>
  cd.spellcasting?.slotMaxOverrides
    ? { ...cd, ...slotMaxPatch(cd, [{ level, pactMagic, total: null }]) }
    : cd;

function caster(
  classes: { classId: string; level: number }[],
  extra: Partial<SpellcastingConfig> = {}
): CharacterData {
  const sc: SpellcastingConfig = {
    ability: "INT",
    preparedCaster: true,
    preparedMax: 6,
    saveDCOverride: null,
    attackBonusOverride: null,
    ...extra,
  };
  const slots = applySlotMaxOverrides(deriveSpellSlots(classes), sc.slotMaxOverrides);
  return makeCharacterDoc({ classes, spellcasting: sc, spellSlots: slots }).character;
}

const WIZARD = [{ classId: "wizard", level: 5 }];
const SORLOCK = [
  { classId: "sorcerer", level: 3 },
  { classId: "warlock", level: 3 },
];

describe("the classic slot-count cell stores what it stored before the shared write", () => {
  const cases: [string, CharacterData][] = [
    ["a caster with no override", caster(WIZARD)],
    [
      "a caster with an override already",
      caster(WIZARD, { slotMaxOverrides: { "2": 5 } }),
    ],
    ["a caster with a prepared override", caster(WIZARD, { preparedMaxOverride: 9 })],
    [
      "a caster with a null prepared override and an override",
      caster(WIZARD, { preparedMaxOverride: null, slotMaxOverrides: { "1": 6 } }),
    ],
    [
      "a Sorlock with both pools pinned",
      caster(SORLOCK, { ability: "CHA", slotMaxOverrides: { "2": 3, "pact-2": 3 } }),
    ],
  ];

  it.each(cases)("set a count: %s", (_name, cd) => {
    for (const [level, total, pact] of [
      [1, 6, false],
      [2, 0, false],
      [2, 4, true],
    ] as const) {
      expect(stored(newSet(cd, level, total, pact))).toBe(
        stored(legacySet(cd, level, total, pact))
      );
    }
  });

  it.each(cases)("reset a count: %s", (_name, cd) => {
    for (const [level, pact] of [
      [1, false],
      [2, false],
      [2, true],
    ] as const) {
      expect(stored(newReset(cd, level, pact))).toBe(
        stored(legacyReset(cd, level, pact))
      );
    }
  });

  it("a homebrew character with no spellcasting config edits its stored slots", () => {
    const cd = makeCharacterDoc({
      classes: [{ classId: "fighter", level: 3 }],
      spellSlots: [{ level: 1, total: 2 }],
    }).character;
    expect(cd.spellcasting ?? null).toBeNull();
    for (const [level, total, pact] of [
      [1, 3, false],
      [1, 0, false],
      [2, 1, false],
      [1, 2, true],
    ] as const) {
      expect(stored(newSet(cd, level, total, pact))).toBe(
        stored(legacySet(cd, level, total, pact))
      );
    }
  });
});
