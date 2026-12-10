/**
 * Editing a homebrew spell (#1610): the Play form's edit stores exactly what the
 * classic sheet's inline card stores for the same change. The oracle below is the
 * classic Spells tab's two write callbacks (`updateSpellField`,
 * `updateSpellComponent`) as they were on main before the shared module, with only
 * the store calls taken out.
 */
import { describe, expect, it } from "vitest";

import {
  customSpellDraftFrom,
  editedCustomSpell,
} from "@/domains/spells/custom-spell-edit";
import type { CustomSpellDraft } from "@/domains/spells/custom-spell";
import type { HomebrewText } from "@/lib/homebrew-text";
import { editHomebrewText } from "@/lib/views/homebrew-text-view";
import type { CustomSpell } from "@/types/character";

// ── The classic card's writes, verbatim (store calls removed) ────────────────

function legacyField(
  ref: CustomSpell,
  field: string,
  value: HomebrewText | boolean | number | null
): CustomSpell {
  const stored = typeof value === "string" ? value || undefined : (value ?? undefined);
  return { ...ref, [field]: stored };
}

function legacyComponent(
  ref: CustomSpell,
  key: "v" | "s" | "m" | "material",
  value: boolean | string
): CustomSpell {
  const prev = ref.components;
  return { ...ref, components: { ...prev, [key]: value } };
}

/** The stored form: Firestore drops undefined, so compare sorted-key JSON. */
function stored(spell: CustomSpell): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v)
              .filter(([, x]) => x !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, sort(x)])
          )
        : v;
  return JSON.stringify(sort(spell));
}

const plain: CustomSpell = {
  custom: true,
  name: "Ember Ward",
  level: 2,
  school: "abjuration",
  castingTime: "action",
  range: "Self",
  components: { v: true, s: true, m: true, material: "a pinch of ash" },
  duration: "1 minute",
  concentration: true,
  description: "A ward of embers.",
  instanceId: "sp-1",
};

const rich: CustomSpell = {
  custom: true,
  name: { en: "Frost Lance", it: "Lancia di gelo" },
  level: 3,
  school: "evocation",
  castingTime: "bonus action",
  range: "60 feet",
  components: { v: true, s: false, m: false },
  duration: "Instantaneous",
  concentration: false,
  description: { en: "A lance of ice.", it: "Una lancia di ghiaccio." },
  higherLevels: "One more lance per level.",
  prepared: false,
  notes: "from the DM",
  mechanics: { ritual: true },
  instanceId: "sp-2",
};

type Case = {
  name: string;
  seed: CustomSpell;
  /** The Play form's change. */
  change: Partial<CustomSpellDraft>;
  /** The same change made on the classic card. */
  classic: (s: CustomSpell) => CustomSpell;
};

const cases: Case[] = [
  {
    name: "rename",
    seed: plain,
    change: { name: "Ember Shield" },
    classic: (s) =>
      legacyField(s, "name", editHomebrewText(s.name, "en", "Ember Shield")),
  },
  {
    name: "rename a text kept per language: the other language stays",
    seed: rich,
    change: { name: "Ice Lance" },
    classic: (s) => legacyField(s, "name", editHomebrewText(s.name, "en", "Ice Lance")),
  },
  {
    name: "level, school, casting time",
    seed: plain,
    change: { level: 4, school: "evocation", castingTime: "bonus" },
    classic: (s) =>
      legacyField(
        legacyField(legacyField(s, "level", 4), "school", "evocation"),
        "castingTime",
        "bonus"
      ),
  },
  {
    name: "range and duration",
    seed: plain,
    change: { range: "30 feet", duration: "10 minutes" },
    classic: (s) =>
      legacyField(legacyField(s, "range", "30 feet"), "duration", "10 minutes"),
  },
  {
    name: "an emptied range is dropped, as the classic card drops it",
    seed: plain,
    change: { range: "" },
    classic: (s) => legacyField(s, "range", ""),
  },
  {
    name: "untick M: the material text stays",
    seed: plain,
    change: { m: false },
    classic: (s) => legacyComponent(s, "m", false),
  },
  {
    name: "tick M and write the material",
    seed: rich,
    change: { m: true, material: "a shard of ice" },
    classic: (s) =>
      legacyComponent(legacyComponent(s, "m", true), "material", "a shard of ice"),
  },
  {
    name: "Concentration off, V off",
    seed: plain,
    change: { concentration: false, v: false },
    classic: (s) => legacyComponent(legacyField(s, "concentration", false), "v", false),
  },
  {
    name: "description, single language",
    seed: plain,
    change: { description: "A ward of cinders." },
    classic: (s) =>
      legacyField(
        s,
        "description",
        editHomebrewText(s.description, "en", "A ward of cinders.")
      ),
  },
  {
    name: "description emptied: dropped",
    seed: plain,
    change: { description: "" },
    classic: (s) =>
      legacyField(s, "description", editHomebrewText(s.description, "en", "")),
  },
  {
    name: "description of a text kept per language",
    seed: rich,
    change: { description: "A spear of ice." },
    classic: (s) =>
      legacyField(
        s,
        "description",
        editHomebrewText(s.description, "en", "A spear of ice.")
      ),
  },
  {
    name: "nothing changed: the stored spell is untouched",
    seed: rich,
    change: {},
    classic: (s) => s,
  },
];

describe("the Play form's edit stores what the classic card stores", () => {
  it.each(cases.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    const before = customSpellDraftFrom(c.seed, "en");
    const after = { ...before, ...c.change };
    expect(stored(editedCustomSpell(c.seed, before, after, "en"))).toBe(
      stored(c.classic(c.seed))
    );
  });

  it("an unchanged form returns the very same spell", () => {
    const before = customSpellDraftFrom(plain, "en");
    expect(editedCustomSpell(plain, before, { ...before }, "en")).toBe(plain);
  });
});

describe("the ritual tag, which only the Play form shows", () => {
  it("ticked on a levelled spell: stored where the create keeps it", () => {
    const before = customSpellDraftFrom(plain, "en");
    const out = editedCustomSpell(plain, before, { ...before, ritual: true }, "en");
    expect(out.mechanics).toEqual({ ritual: true });
  });

  it("unticked: the tag goes and the other mechanics stay", () => {
    const seed: CustomSpell = {
      ...rich,
      mechanics: { ritual: true, components: { costGp: 50 } },
    };
    const before = customSpellDraftFrom(seed, "en");
    const out = editedCustomSpell(seed, before, { ...before, ritual: false }, "en");
    expect(out.mechanics).toEqual({ components: { costGp: 50 } });
  });

  it("the last mechanic gone: no empty mechanics left behind", () => {
    const before = customSpellDraftFrom(rich, "en");
    const out = editedCustomSpell(rich, before, { ...before, ritual: false }, "en");
    expect(out.mechanics).toBeUndefined();
  });
});

describe("the form's draft of a stored spell", () => {
  it("shows the viewer's language and the casting time as its option", () => {
    expect(customSpellDraftFrom(rich, "it")).toMatchObject({
      name: "Lancia di gelo",
      castingTime: "bonus",
      description: "Una lancia di ghiaccio.",
      ritual: true,
      material: "",
    });
  });
});
