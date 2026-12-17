/**
 * Principle 7: a monster's detail ends with its lore, collapsed, after the stat block.
 * The lore is our own short text (never copied), stored in the lazy monster catalogue
 * as an optional `lore` field, EN and IT.
 */
import { render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LoreSection } from "@/components/shared/LoreSection";
import { MONSTERS } from "@/data/monsters";
import { monsterSpec } from "@/features/compendium/picker/specs/monster";
import i18n, { ensureEnProse, ensureLocale, ensureSrdKind } from "@/i18n";
import publicRacesEn from "@/i18n/en/srd/races.json";
import publicSubclassesEn from "@/i18n/en/srd/subclasses.json";
import publicMonstersEn from "@/i18n/en/srd/monsters.json";
import { hasSrd } from "@/i18n/resolver";

const monster = (id: string) => {
  const m = MONSTERS.find((x) => x.id === id);
  if (!m) throw new Error(`fixture monster ${id} missing`);
  return m;
};

/** The monster's detail extras, drawn in `locale`. */
async function drawDetail(id: string, locale: "en" | "it") {
  await i18n.changeLanguage(locale);
  const ctx = { t: i18n.getFixedT(locale), locale } as Parameters<
    typeof monsterSpec.detail
  >[1];
  return render(<>{monsterSpec.detail(monster(id), ctx, { added: false }).extras}</>);
}

describe("a monster's lore", () => {
  beforeAll(async () => {
    await ensureLocale("it");
    await ensureSrdKind("monster");
  });
  afterAll(async () => {
    await i18n.changeLanguage("en");
  });

  it("closes the detail, in English", async () => {
    const { container } = await drawDetail("troll", "en");
    expect(container.querySelector("details.md-lore")?.textContent).toMatch(
      /fire or acid/
    );
  });

  it("closes the detail, in Italian", async () => {
    const { container } = await drawDetail("troll", "it");
    expect(container.querySelector("details.md-lore")?.textContent).toMatch(
      /fuoco o l'acido/
    );
  });

  it.each(["en", "it"] as const)("every public monster has its lore in %s", (locale) => {
    // The public bestiary's entries are its top-level ids (stat-block lines carry a dot).
    const ids = Object.keys(publicMonstersEn).filter((id) => !id.includes("."));
    expect(ids.length).toBeGreaterThan(300);
    expect(ids.filter((id) => !hasSrd("monster", id, "lore", locale))).toEqual([]);
  });
});

describe("LoreSection", () => {
  it("starts collapsed, under a «Lore» heading", () => {
    const { container } = render(<LoreSection text="An old horror." />);
    expect(container.querySelector("details")?.open).toBe(false);
    expect(screen.getByText("Lore")).toBeTruthy();
    expect(screen.getByText("An old horror.")).toBeTruthy();
  });

  it("draws nothing when an entry has no lore", () => {
    const { container } = render(<LoreSection text={undefined} />);
    expect(container.innerHTML).toBe("");
  });
});

/** Species and subclasses carry their lore as data until their detail page lands. */
describe("species and subclass lore", () => {
  beforeAll(async () => {
    await ensureLocale("it");
    await ensureEnProse();
  });

  const cases = [
    ["race", publicRacesEn],
    ["subclass", publicSubclassesEn],
  ] as const;

  it.each(
    cases.flatMap(([kind, catalogue]) =>
      (["en", "it"] as const).map((locale) => [kind, locale, catalogue] as const)
    )
  )("every public %s has its lore in %s", (kind, locale, catalogue) => {
    const ids = Object.keys(catalogue).filter((id) => !id.includes("."));
    expect(ids.length).toBeGreaterThan(5);
    expect(ids.filter((id) => !hasSrd(kind, id, "lore", locale))).toEqual([]);
  });
});
