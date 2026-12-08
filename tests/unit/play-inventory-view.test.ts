/**
 * The Play screen's «Inventario» tab (approved prototype x-play-inv): the weight carried
 * against the most, the coins, then three groups — what is equipped (weapons, worn
 * armor), what the character is attuned to, and the pack — each item with the one line
 * that matters at the table, and «Usa» when the item has a use on the actions list.
 */
import { describe, expect, it } from "vitest";
import { playInventoryView } from "@/domains/play/play-inventory-view";
import { MOCK_CHARACTER } from "@/lib/mock";
import type { CharacterDoc } from "@/types/character";
import { makeCharacterDoc } from "./_helpers";

const view = playInventoryView(MOCK_CHARACTER, "it");

describe("playInventoryView", () => {
  it("weighs what is carried against the most the character can carry", () => {
    expect(view.weight).toEqual({ carried: 71.5, capacity: 120, over: false });
  });

  it("shows the coins as stored", () => {
    expect(view.coins).toEqual({ pp: 0, gp: 340, ep: 5, sp: 22, cp: 8 });
  });

  it("equips the weapons, each with its damage", () => {
    const equipped = view.groups.find((g) => g.kind === "equipped");
    expect(equipped?.items.map((i) => i.name)).toEqual([
      "Stocco",
      "Pugnale",
      "Arco Corto",
      "Bastone Ferrato",
    ]);
    expect(equipped?.items[0]?.line).toEqual({
      kind: "damage",
      dice: "1d8+3",
      type: "piercing",
    });
  });

  it("packs the rest, counting how many", () => {
    const pack = view.groups.find((g) => g.kind === "pack");
    expect(pack?.items.find((i) => i.name === "Pozione di Guarigione")).toMatchObject({
      quantity: 3,
      line: { kind: "heal", dice: "2d4+2" },
    });
  });

  it("offers «Usa» for an item with a use on the actions list", () => {
    const potion = view.groups
      .flatMap((g) => g.items)
      .find((i) => i.name === "Pozione di Guarigione");
    expect(potion?.useActionId).toBeTruthy();
  });

  it("names each catalogue item's painted icon; a homebrew item has none", () => {
    const art = new Map(view.groups.flatMap((g) => g.items).map((i) => [i.name, i.art]));
    expect(art.get("Stocco")).toEqual({ kind: "equipment", id: "rapier" });
    expect(art.get("Piede di Porco")).toEqual({ kind: "equipment", id: "crowbar" });
    expect(art.get("Pozione di Guarigione")).toEqual({
      kind: "item",
      id: "potion-of-healing",
    });
    expect(art.get("Fermaglio dello Scudo")).toEqual({
      kind: "item",
      id: "brooch-of-shielding",
    });
    expect(art.get("Cael's Antidote Vial")).toBeNull();
  });

  it("has no attuned group while nothing is attuned", () => {
    expect(view.groups.map((g) => g.kind)).not.toContain("attuned");
  });
});

describe("a Spell Scroll in the pack", () => {
  const withScroll = (scrollSpell?: string) =>
    playInventoryView(
      {
        ...MOCK_CHARACTER,
        character: {
          ...MOCK_CHARACTER.character,
          equipment: [
            ...MOCK_CHARACTER.character.equipment,
            {
              srdId: "spell-scroll",
              quantity: 1,
              ...(scrollSpell ? { scrollSpell } : {}),
            },
          ],
        },
      },
      "it"
    )
      .groups.flatMap((g) => g.items)
      .find((i) => i.scroll);

  it("asks which spell is on it until it is set", () => {
    expect(withScroll()?.scroll).toEqual({
      index: MOCK_CHARACTER.character.equipment.length,
      spellId: null,
      spellName: null,
    });
    expect(withScroll()?.useActionId).toBeNull();
  });

  it("names its spell, and reads it from the actions list when the spell is on a class list", () => {
    expect(withScroll("healing-word")).toMatchObject({
      scroll: { spellId: "healing-word", spellName: "Parola Guaritrice" },
      useActionId: "item-scroll-healing-word",
    });
  });

  it("a spell off every class list is named, but has no reading", () => {
    expect(withScroll("fireball")).toMatchObject({
      scroll: { spellId: "fireball" },
      useActionId: null,
    });
  });
});

describe("gear in a form that merges it (Wild Shape)", () => {
  const inForm = (wornGear?: string[]) =>
    playInventoryView(
      {
        ...MOCK_CHARACTER,
        session: {
          ...MOCK_CHARACTER.session,
          activeForm: {
            sourceId: "druid-wild-shape",
            beastId: "wolf",
            tempHpBefore: 0,
            ...(wornGear ? { wornGear } : {}),
          },
        },
      },
      "it"
    );

  it("says the gear merged, and each equipped item can be ruled worn", () => {
    const view = inForm();
    expect(view.formMerges).toBe(true);
    const equipped = view.groups.find((g) => g.kind === "equipped")?.items ?? [];
    expect(equipped[0]?.formGear?.worn).toBe(false);
    expect(equipped[0]?.formGear?.key).toMatch(/\S/);
  });

  it("an item the table ruled worn reads worn", () => {
    const key =
      inForm().groups.find((g) => g.kind === "equipped")?.items[0]?.formGear?.key ?? "";
    const view = inForm([key]);
    expect(view.groups.find((g) => g.kind === "equipped")?.items[0]?.formGear?.worn).toBe(
      true
    );
  });

  it("the pack has nothing to rule; out of the form, nothing either", () => {
    expect(
      inForm()
        .groups.find((g) => g.kind === "pack")
        ?.items.every((i) => !i.formGear)
    ).toBe(true);
    expect(playInventoryView(MOCK_CHARACTER, "it").formMerges).toBe(false);
  });
});

describe("attunement on the Play inventory", () => {
  const ref = (srdId: string, instanceId: string, attuned = false) => ({
    srdId,
    instanceId,
    quantity: 1,
    equipped: true,
    attuned,
  });
  const fighter = (equipment: ReturnType<typeof ref>[]) =>
    makeCharacterDoc({ classId: "fighter", level: 5, race: "human" as never, equipment });
  const attuneOf = (doc: CharacterDoc, name: string) =>
    playInventoryView(doc, "it")
      .groups.flatMap((g) => g.items)
      .find((i) => i.name === name)?.attune;

  it("an item that takes attunement can be attuned; an attuned one can end it", () => {
    const doc = fighter([
      ref("cloak-of-protection", "cloak", true),
      ref("ring-of-protection", "ring"),
    ]);
    expect(attuneOf(doc, "Mantello della Protezione")).toEqual({
      key: "cloak",
      attuned: true,
    });
    expect(attuneOf(doc, "Anello di Protezione")).toEqual({
      key: "ring",
      attuned: false,
    });
  });

  it("a fourth item names the three standing in the way", () => {
    const doc = fighter([
      ref("cloak-of-protection", "cloak", true),
      ref("amulet-of-health", "amulet", true),
      ref("ring-of-protection", "ring", true),
      ref("gauntlets-of-ogre-power", "gauntlets"),
    ]);
    expect(attuneOf(doc, "Guanti del Potere Orchesco")?.refusal).toEqual({
      reason: "limit",
      limit: 3,
      names: [
        "Mantello della Protezione",
        "Amuleto della Salute",
        "Anello di Protezione",
      ],
    });
  });

  it("an item for some classes names them", () => {
    const doc = fighter([ref("staff-of-power", "staff")]);
    expect(attuneOf(doc, "Bastone del Potere")?.refusal).toEqual({
      reason: "prerequisite",
      spellcaster: false,
      names: ["Stregone", "Warlock", "Mago"],
    });
  });

  it("an item for spellcasters says so", () => {
    const doc = fighter([ref("pearl-of-power", "pearl")]);
    expect(attuneOf(doc, "Perla del Potere")?.refusal).toEqual({
      reason: "prerequisite",
      spellcaster: true,
      names: [],
    });
  });

  it("a weapon whose enchant takes attunement is keyed by its place, and counts", () => {
    const doc = makeCharacterDoc({
      classId: "fighter",
      level: 5,
      race: "human" as never,
      equipment: [
        ref("cloak-of-protection", "cloak", true),
        ref("amulet-of-health", "amulet", true),
        ref("ring-of-protection", "ring", true),
      ],
      weapons: [
        {
          srdId: "longsword",
          quantity: 1,
          enchantItemId: "flame-tongue",
          attuned: false,
        },
      ],
    });
    const sword = playInventoryView(doc, "it")
      .groups.flatMap((g) => g.items)
      .find((i) => i.attune?.key === "weapon:0");
    expect(sword?.needsAttunement).toBe(true);
    expect(sword?.attune?.refusal).toMatchObject({ reason: "limit", limit: 3 });
  });

  it("items that take no attunement offer nothing", () => {
    const pack = view.groups.flatMap((g) => g.items);
    expect(pack.find((i) => i.name === "Pozione di Guarigione")?.attune).toBeUndefined();
  });
});

describe("the item pane's moves (#1230)", () => {
  const doc = (): CharacterDoc => {
    const d = structuredClone(MOCK_CHARACTER);
    d.character.equipment = [
      { srdId: "chain-shirt", instanceId: "armor", quantity: 1, equipped: true },
      { srdId: "leather-armor", instanceId: "spare", quantity: 1 },
      { srdId: "torch", instanceId: "torch", quantity: 4 },
    ];
    return d;
  };
  const items = () => playInventoryView(doc(), "en").groups.flatMap((g) => g.items);
  const byName = (re: RegExp) => items().find((i) => re.test(i.name));

  it("each item says where it is stored, so the pane can change it", () => {
    expect(byName(/torch/i)?.source).toEqual({ list: "equipment", idx: 2 });
    expect(items().find((i) => i.line?.kind === "damage")?.source.list).toBe("weapons");
  });

  it("armor can be put on or taken off; a torch cannot; weapons are always at hand", () => {
    expect(byName(/chain shirt/i)?.equip).toEqual({ equipped: true });
    expect(byName(/leather/i)?.equip).toEqual({ equipped: false });
    expect(byName(/torch/i)?.equip).toBeUndefined();
    expect(items().find((i) => i.source.list === "weapons")?.equip).toBeUndefined();
  });
});

describe("what the item pane tells about an item (D&D Beyond's item details)", () => {
  const items = () => {
    const d = structuredClone(MOCK_CHARACTER);
    d.character.weapons = [];
    d.character.equipment = [
      { srdId: "torch", instanceId: "torch", quantity: 4 },
      {
        custom: true,
        name: "Lucky stone",
        description: "Warm to the touch.",
        quantity: 1,
        mechanics: { weight: 0.5, price: "25 GP" },
        instanceId: "4b7e1c62-3f0a-4c7e-9d11-2a6f5b8e9c01",
      },
    ];
    return playInventoryView(d, "en").groups.flatMap((g) => g.items);
  };

  it("its cost, from the catalogue or the homebrew item's own", () => {
    expect(items().map((i) => i.cost)).toEqual([
      { amount: 1, unit: "cp" },
      { amount: 25, unit: "gp" },
    ]);
  });

  it("a homebrew item's notes; a catalogue item's own rules text (#1479)", () => {
    expect(items().map((i) => i.notes)).toEqual([undefined, "Warm to the touch."]);
    expect(items()[0]?.description).toMatch(/^Burns for 1 hour/);
    expect(items()[1]?.description).toBeUndefined();
  });

  it("a magic item's rules text", () => {
    const brooch = view.groups
      .flatMap((g) => g.items)
      .find((i) => i.name === "Fermaglio dello Scudo");
    expect(brooch?.description).toMatch(/^Mentre indossi questa spilla/);
  });

  it("a magic item's type and rarity; ordinary gear has none", () => {
    const named = (name: string) =>
      view.groups.flatMap((g) => g.items).find((i) => i.name === name);
    expect(named("Fermaglio dello Scudo")?.magic).toEqual({
      type: "wondrous",
      rarity: "uncommon",
    });
    expect(named("Pozione di Guarigione")?.magic).toEqual({
      type: "potion",
      rarity: "common",
    });
    expect(named("Piede di Porco")?.magic).toBeUndefined();
  });
});

describe("a weapon's attack in the item pane (#1479, D&D Beyond's weapon details)", () => {
  const weapon = (name: string) =>
    view.groups.flatMap((g) => g.items).find((i) => i.name === name);

  it("to hit, damage, range, category and properties; a weapon the class lacks is untrained", () => {
    expect(weapon("Stocco")?.attack).toEqual({
      toHit: 3,
      proficient: false,
      damage: "1d8+3",
      twoHanded: null,
      damageType: "piercing",
      range: "1,5 m",
      category: { kind: "category", id: "martial", label: "Marziale" },
      properties: [{ kind: "property", id: "finesse", label: "Accurata" }],
      mastery: [],
    });
    expect(weapon("Stocco")?.description).toMatch(/^Una sottile spada/);
  });

  it("a versatile weapon's two-handed damage", () => {
    expect(weapon("Bastone Ferrato")?.attack).toMatchObject({
      toHit: 3,
      proficient: true,
      damage: "1d6−1",
      twoHanded: "1d8−1",
      damageType: "bludgeoning",
    });
  });

  it("only weapons carry an attack", () => {
    expect(weapon("Pozione di Guarigione")?.attack).toBeUndefined();
  });
});
