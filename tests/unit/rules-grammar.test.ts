import { describe, expect, it } from "vitest";

import { evaluateGrants, type GrantSource } from "@/lib/grants";
import {
  compileGrant,
  foldRules,
  ruleFlag,
  ruleFlagIds,
  ruleNumber,
  ruleTerms,
} from "@/lib/rules";

const source = (id: string, grants: GrantSource["grants"]): GrantSource => ({
  id,
  name: { en: id, it: id },
  grants,
});

describe("generic rules grammar — senses", () => {
  it("folds each stack by its op and adds the stacks up", () => {
    const values = foldRules([
      { op: "max", target: "sense:darkvision", value: 60, stack: "base" },
      { op: "max", target: "sense:darkvision", value: 120, stack: "base" },
      { op: "add", target: "sense:darkvision", value: 60, stack: "bonus" },
      { op: "add", target: "sense:darkvision", value: 30, stack: "bonus" },
      { op: "flag", target: "trait:air-and-water-breathing" },
    ]);
    expect(ruleNumber(values, "sense:darkvision")).toBe(210);
    expect(ruleNumber(values, "sense:truesight")).toBe(0);
    expect(ruleFlag(values, "trait:air-and-water-breathing")).toBe(true);
  });

  it("gives a species' darkvision plus a bonus through the real evaluator", () => {
    const out = evaluateGrants([
      source("dwarf", [{ type: "darkvision", range: 60 }]),
      source("umbral-sight", [{ type: "darkvision-bonus", amount: 60 }]),
      source("devils-sight", [{ type: "darkvision", range: 120 }]),
    ]);
    expect(out.darkvisionFt).toBe(180);
    expect(ruleNumber(out.values, "sense:darkvision")).toBe(180);
  });

  it("applies a sense only while its state is active", () => {
    const sources = [
      source("form", [
        {
          type: "while-active",
          activeKey: "wild-shape",
          grants: [{ type: "blindsight", range: 30 }],
        },
      ]),
    ];
    expect(evaluateGrants(sources).blindsightFt).toBe(0);
    expect(evaluateGrants(sources, new Set(["wild-shape"])).blindsightFt).toBe(30);
  });

  it("leaves kinds that have not migrated yet to the bespoke evaluator", () => {
    expect(compileGrant({ type: "extra-action", count: 1, slot: "action" })).toBeNull();
  });
});

describe("generic rules grammar — movement", () => {
  it("lets a speed tied to walking outrank any fixed number", () => {
    const out = evaluateGrants([
      source("wings", [{ type: "fly-speed", amount: 60 }]),
      source("boots", [{ type: "fly-speed", amount: "equal-to-walking" }]),
      source("swim-a", [{ type: "swim-speed", amount: 30 }]),
      source("swim-b", [{ type: "swim-speed", amount: 40 }]),
    ]);
    expect(out.flySpeed).toBe("equal-to-walking");
    expect(out.swimSpeed).toBe(40);
    expect(out.climbSpeed).toBeNull();
  });

  it("caps at the lowest cap, floors at the highest floor, and a factor below 1 slows", () => {
    const out = evaluateGrants([
      source("cap-a", [{ type: "speed-cap", maxFt: 20 }]),
      source("cap-b", [{ type: "speed-cap", maxFt: 10 }]),
      source("floor", [{ type: "speed-floor", minFt: 30 }]),
      source("slow", [{ type: "speed-multiplier", factor: 0.5 }]),
    ]);
    expect(out.speedCapFt).toBe(10);
    expect(out.speedFloorFt).toBe(30);
    expect(out.speedMultiplier).toBe(0.5);
  });

  it("adds a conditional bonus only when its fact holds", () => {
    const { values } = evaluateGrants([
      source("fast-movement", [
        { type: "speed", amount: 10, condition: "no-heavy-armor" },
      ]),
      source("mobile", [{ type: "speed", amount: 10 }]),
      source("ambusher", [{ type: "speed", amount: 10, round1: true }]),
    ]);
    expect(ruleNumber(values, "speed:walk")).toBe(10);
    expect(ruleNumber(values, "speed:walk", ["no-heavy-armor"])).toBe(20);
    expect(ruleNumber(values, "speed:walk", ["no-heavy-armor", "round-1"])).toBe(30);
  });
});

describe("generic rules grammar — proficiencies", () => {
  it("unions proficiencies as flags, in grant order, deduplicated", () => {
    const out = evaluateGrants([
      source("background", [
        { type: "skill-proficiency", skill: "stealth" },
        { type: "language", language: "elvish" },
      ]),
      source("class", [
        { type: "save-proficiency", ability: "DEX" },
        { type: "skill-proficiency", skill: "athletics" },
        { type: "skill-proficiency", skill: "stealth" },
        { type: "expertise", skill: "stealth" },
      ]),
    ]);
    expect([...out.skillProficiencies]).toEqual(["stealth", "athletics"]);
    expect([...out.saveProficiencies]).toEqual(["DEX"]);
    expect([...out.expertiseSkills]).toEqual(["stealth"]);
    expect([...out.languages]).toEqual(["elvish"]);
    expect(ruleFlagIds(out.values, "prof:skill:")).toEqual(["stealth", "athletics"]);
  });
});

describe("generic rules grammar — ritual casting", () => {
  it("a ritual spell and a ritual class list are flags, in grant order, deduplicated", () => {
    expect(compileGrant({ type: "ritual-casting", spellId: "detect-magic" })).toEqual([
      { op: "flag", target: "spell:ritual:detect-magic" },
    ]);
    expect(
      compileGrant({ type: "ritual-casting-any", classSpellList: "wizard" })
    ).toEqual([{ op: "flag", target: "spell:ritual-any:wizard" }]);
    const out = evaluateGrants([
      source("ritual-adept", [
        { type: "ritual-casting-any", classSpellList: "wizard" },
        { type: "ritual-casting", spellId: "detect-magic" },
      ]),
      source("banneret", [
        { type: "ritual-casting", spellId: "comprehend-languages" },
        { type: "ritual-casting", spellId: "detect-magic" },
        { type: "ritual-casting-any", classSpellList: "cleric" },
      ]),
    ]);
    expect([...out.ritualSpells]).toEqual(["detect-magic", "comprehend-languages"]);
    expect([...out.ritualAnyClasses]).toEqual(["wizard", "cleric"]);
    expect(ruleFlagIds(out.values, "spell:ritual:")).toEqual([
      "detect-magic",
      "comprehend-languages",
    ]);
  });
});

describe("generic rules grammar — a ritual never makes a source count for stacking", () => {
  it("a same-name source with only a ritual leaves the other's bonuses summed", () => {
    const charm = (id: string, grants: GrantSource["grants"]): GrantSource => ({
      id,
      name: { en: "Charm", it: "Amuleto" },
      grants,
    });
    for (const ritual of [
      { type: "ritual-casting", spellId: "detect-magic" },
      { type: "ritual-casting-any", classSpellList: "wizard" },
    ] as const) {
      const out = evaluateGrants([
        charm("a", [
          { type: "ac-bonus", amount: 1 },
          { type: "ac-bonus", amount: 1 },
        ]),
        charm("b", [ritual]),
      ]);
      expect(out.acBonus, ritual.type).toBe(2);
    }
  });
});

describe("generic rules grammar — familiar forms", () => {
  it("each special familiar form is a flag, in grant order, deduplicated", () => {
    expect(
      compileGrant({ type: "familiar-forms", monsterIds: ["imp", "quasit"] })
    ).toEqual([
      { op: "flag", target: "familiar:form:imp" },
      { op: "flag", target: "familiar:form:quasit" },
    ]);
    const out = evaluateGrants([
      source("pact-of-the-chain", [
        { type: "familiar-forms", monsterIds: ["imp", "sprite"] },
      ]),
      source("other", [{ type: "familiar-forms", monsterIds: ["sprite", "quasit"] }]),
    ]);
    expect([...out.familiarFormIds]).toEqual(["imp", "sprite", "quasit"]);
  });

  it("a same-name source with only familiar forms leaves the other's bonuses summed", () => {
    const charm = (id: string, grants: GrantSource["grants"]): GrantSource => ({
      id,
      name: { en: "Charm", it: "Amuleto" },
      grants,
    });
    const out = evaluateGrants([
      charm("a", [
        { type: "ac-bonus", amount: 1 },
        { type: "ac-bonus", amount: 1 },
      ]),
      charm("b", [{ type: "familiar-forms", monsterIds: ["imp"] }]),
    ]);
    expect(out.acBonus).toBe(2);
  });
});

describe("generic rules grammar — metamagic per spell", () => {
  it("the most Metamagic options on one spell is the largest, at least 1", () => {
    expect(compileGrant({ type: "metamagic-per-spell", max: 2.5 })).toEqual([
      { op: "max", target: "metamagic:per-spell", value: 2 },
    ]);
    expect(evaluateGrants([]).metamagicPerSpell).toBe(1);
    const out = evaluateGrants([
      source("a", [{ type: "metamagic-per-spell", max: 2 }]),
      source("b", [{ type: "metamagic-per-spell", max: 3 }]),
      source("c", [{ type: "metamagic-per-spell", max: 0 }]),
    ]);
    expect(out.metamagicPerSpell).toBe(3);
    expect(
      evaluateGrants([source("a", [{ type: "metamagic-per-spell", max: 0 }])])
        .metamagicPerSpell
    ).toBe(1);
  });

  it("a same-name source with only a metamagic cap leaves the other's bonuses summed", () => {
    const charm = (id: string, grants: GrantSource["grants"]): GrantSource => ({
      id,
      name: { en: "Charm", it: "Amuleto" },
      grants,
    });
    const out = evaluateGrants([
      charm("a", [
        { type: "ac-bonus", amount: 1 },
        { type: "ac-bonus", amount: 1 },
      ]),
      charm("b", [{ type: "metamagic-per-spell", max: 2 }]),
    ]);
    expect(out.acBonus).toBe(2);
  });
});

describe("generic rules grammar — defenses", () => {
  it("unions damage defenses and keeps source-bound condition immunities apart", () => {
    const out = evaluateGrants([
      source("tiefling", [{ type: "damage-resistance", damageType: "fire" }]),
      source("ring", [
        { type: "damage-resistance", damageType: "fire" },
        { type: "damage-immunity", damageType: "poison" },
        { type: "damage-vulnerability", damageType: "cold" },
      ]),
      source("fey-ancestry", [
        { type: "condition-immunity", condition: "unconscious", sourceId: "sleep" },
      ]),
      source("undead-nature", [{ type: "condition-immunity", condition: "poisoned" }]),
    ]);
    expect([...out.damageResistances]).toEqual(["fire"]);
    expect([...out.damageImmunities]).toEqual(["poison"]);
    expect([...out.damageVulnerabilities]).toEqual(["cold"]);
    expect([...out.conditionImmunities]).toEqual(["poisoned"]);
    expect(out.sourceConditionImmunities).toEqual([
      { condition: "unconscious", sourceId: "sleep" },
    ]);
  });
});

describe("generic rules grammar — derived numbers", () => {
  it("keeps ability terms apart from the numeric sum, in grant order", () => {
    const values = foldRules([
      { op: "add", target: "ac:bonus", value: 1 },
      { op: "add", target: "ac:bonus", value: { ability: "INT", min: 1 } },
      { op: "add", target: "ac:bonus", value: 2 },
      { op: "add", target: "ac:bonus", value: { ability: "WIS" } },
    ]);
    expect(ruleNumber(values, "ac:bonus")).toBe(3);
    expect(ruleTerms(values, "ac:bonus")).toEqual([
      { ability: "INT", min: 1 },
      { ability: "WIS" },
    ]);
    expect(ruleTerms(values, "hp:per-level")).toEqual([]);
  });

  it("sums flat AC bonuses and lists ability-based ones through the real evaluator", () => {
    const out = evaluateGrants([
      source("ring", [{ type: "ac-bonus", amount: 1 }]),
      source("bladesong", [{ type: "ac-bonus", ability: "INT", min: 1 }]),
      source("cloak", [{ type: "ac-bonus", amount: 1 }]),
      source("dwarven-toughness", [{ type: "hp-per-level", amount: 1 }]),
      source("tough", [{ type: "hp-per-level", amount: 2 }]),
    ]);
    expect(out.acBonus).toBe(2);
    expect(out.acBonusAbilities).toEqual([{ ability: "INT", min: 1 }]);
    expect(out.hpPerLevel).toBe(3);
  });

  it("applies the rules baselines: crits on a 20, 3 attunement slots, no extra attack", () => {
    const none = evaluateGrants([]);
    expect(none.critThreshold).toBe(20);
    expect(none.deathSaveCritThreshold).toBe(20);
    expect(none.attunementSlots).toBe(3);
    expect(none.extraAttacks).toBe(0);

    const out = evaluateGrants([
      source("improved-critical", [{ type: "crit-range", threshold: 19 }]),
      source("superior-critical", [{ type: "crit-range", threshold: 18 }]),
      source("odd-item", [
        { type: "crit-range", threshold: 21 },
        { type: "attunement-slots", amount: 2 },
      ]),
      source("artificer", [{ type: "attunement-slots", amount: 5 }]),
      source("extra-attack", [{ type: "extra-attack", count: 1 }]),
      source("devouring-blade", [{ type: "extra-attack", count: 2 }]),
      source("death-ward", [{ type: "death-save-crit-range", threshold: 18 }]),
    ]);
    expect(out.critThreshold).toBe(18);
    expect(out.attunementSlots).toBe(5);
    expect(out.extraAttacks).toBe(2);
    expect(out.deathSaveCritThreshold).toBe(18);
  });

  it("keeps the long-rest and short-rest exhaustion channels apart", () => {
    const out = evaluateGrants([
      source("self-restoration", [{ type: "exhaustion-recovery", amount: 1 }]),
      source("tireless", [
        { type: "exhaustion-recovery", amount: 1, recovery: "short-rest" },
      ]),
      source("other", [
        { type: "exhaustion-recovery", amount: 1, recovery: "long-rest" },
      ]),
    ]);
    expect(out.exhaustionRecoveryBonus).toBe(2);
    expect(out.exhaustionRecoveryShortRest).toBe(1);
  });

  it("raises ability floors to the highest set score", () => {
    const out = evaluateGrants([
      source("gauntlets", [{ type: "ability-score-set", ability: "STR", value: 19 }]),
      source("belt", [{ type: "ability-score-set", ability: "STR", value: 21 }]),
      source("headband", [{ type: "ability-score-set", ability: "INT", value: 19 }]),
    ]);
    expect(out.abilityScoreFloors).toEqual({ STR: 21, INT: 19 });
  });

  it("adds ability-score bonuses only from magic items, with the tightest cap", () => {
    const item = (id: string, grants: GrantSource["grants"]): GrantSource => ({
      ...source(id, grants),
      ref: { kind: "magic-item", key: id },
    });
    const out = evaluateGrants([
      item("ioun-stone", [{ type: "ability-score", ability: "CON", amount: 2, cap: 22 }]),
      item("tome", [{ type: "ability-score", ability: "CON", amount: 2, cap: 20 }]),
      item("manual", [{ type: "ability-score", ability: "STR", amount: 1 }]),
      source("feat-asi", [{ type: "ability-score", ability: "CON", amount: 1 }]),
    ]);
    expect(out.itemAbilityScoreBonus).toEqual({
      STR: 1,
      DEX: 0,
      CON: 4,
      INT: 0,
      WIS: 0,
      CHA: 0,
    });
    expect(out.itemAbilityScoreCap).toEqual({ CON: 20 });
  });
});

describe("generic rules grammar — roll bonuses", () => {
  it("splits all-saves, one-save and concentration bonuses into sums and terms", () => {
    const out = evaluateGrants([
      source("aura-of-protection", [{ type: "save-bonus", ability: "CHA", min: 1 }]),
      source("cloak", [{ type: "save-bonus", amount: 1 }]),
      source("ring", [{ type: "save-bonus", amount: 1 }]),
      source("increased-toughness", [
        { type: "save-bonus", appliesToSave: "CON", ability: "WIS" },
        { type: "save-bonus", appliesToSave: "CON", amount: 2 },
      ]),
      source("bladesong", [{ type: "concentration-save-bonus", ability: "INT" }]),
      source("war-caster", [{ type: "concentration-save-bonus", amount: 1 }]),
    ]);
    expect(out.saveBonusFlat).toBe(2);
    expect(out.saveBonusAbilities).toEqual([{ ability: "CHA", min: 1 }]);
    expect(out.saveBonusByAbility).toEqual([
      { appliesToSave: "CON", ability: "WIS", min: 0, amount: 0 },
      { appliesToSave: "CON", min: 0, amount: 2 },
    ]);
    expect(out.concentrationSaveBonusFlat).toBe(1);
    expect(out.concentrationSaveBonusAbilities).toEqual([{ ability: "INT", min: 0 }]);
  });

  it("drops a save bonus while a suppressing condition holds", () => {
    const sources = [
      source("aura", [
        { type: "save-bonus", amount: 3, suppressedByConditions: ["incapacitated"] },
      ]),
    ];
    expect(evaluateGrants(sources).saveBonusFlat).toBe(3);
    expect(
      evaluateGrants(sources, new Set(), new Map(), {
        conditions: new Set(["incapacitated"]),
      }).saveBonusFlat
    ).toBe(0);
  });

  it("adds initiative and casting bonuses, one summed entry per class scope", () => {
    const out = evaluateGrants([
      source("alert", [{ type: "initiative-bonus", amount: 2 }]),
      source("gift", [{ type: "initiative-bonus", ability: "WIS" }]),
      source("rod-a", [
        { type: "spell-save-dc-bonus", amount: 1, scope: "warlock" },
        { type: "spell-attack-bonus", amount: 1, scope: "warlock" },
      ]),
      source("staff", [{ type: "spell-save-dc-bonus", amount: 2, scope: "all" }]),
      source("rod-b", [{ type: "spell-save-dc-bonus", amount: 1, scope: "warlock" }]),
    ]);
    expect(out.initiativeBonusFlat).toBe(2);
    expect(out.initiativeBonusAbilities).toEqual(["WIS"]);
    expect(out.spellSaveDcBonus).toEqual([
      { amount: 2, scope: "warlock" },
      { amount: 2, scope: "all" },
    ]);
    expect(out.spellAttackBonus).toEqual([{ amount: 1, scope: "warlock" }]);
  });
});

describe("generic rules grammar — blockers and flags", () => {
  it("raises each blocker and trait only when a source grants it", () => {
    const none = evaluateGrants([]);
    expect(none.spellcastingBlocked).toBe(false);
    expect(none.turnEconomyBlocked).toBe(false);
    expect(none.heroicInspirationOnLongRest).toBe(false);

    const out = evaluateGrants([
      source("antimagic", [
        { type: "spellcasting-blocked" },
        { type: "concentration-blocked" },
      ]),
      source("chill-touch", [{ type: "healing-blocked" }]),
      source("slow", [{ type: "turn-economy-block" }]),
      source("musician", [{ type: "heroic-inspiration-on-rest" }]),
    ]);
    expect(out.spellcastingBlocked).toBe(true);
    expect(out.concentrationBlocked).toBe(true);
    expect(out.healingBlocked).toBe(true);
    expect(out.turnEconomyBlocked).toBe(true);
    expect(out.heroicInspirationOnLongRest).toBe(true);
    expect(out.heroicInspirationAtTurnStart).toBe(false);
    expect(ruleFlag(out.values, "block:healing")).toBe(true);
  });

  it("blocks only while the state that causes it is active", () => {
    const sources = [
      source("rage", [
        {
          type: "while-active",
          activeKey: "rage",
          grants: [{ type: "spellcasting-blocked" }, { type: "concentration-blocked" }],
        },
      ]),
    ];
    expect(evaluateGrants(sources).spellcastingBlocked).toBe(false);
    const raging = evaluateGrants(sources, new Set(["rage"]));
    expect(raging.spellcastingBlocked).toBe(true);
    expect(raging.concentrationBlocked).toBe(true);
  });
});
