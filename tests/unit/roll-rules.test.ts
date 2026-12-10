/**
 * The roll-time Grant kinds compile to Rules (ADR-0010, M1, #1432). A roll clause
 * is a Rule on a roll target (`roll:save:advantage`): it is not folded into a
 * number, it is kept per source in grant order, because every reader names the
 * source that gives the Advantage. The aggregate's clause rows are built from the
 * compiled rules only.
 */
import { describe, expect, it } from "vitest";

import { evaluateGrants, type GrantSource } from "@/lib/grants";
import { compileGrant, foldRules } from "@/lib/rules";
import { castScaled } from "@/lib/scalar";

const source = (id: string, grants: GrantSource["grants"]): GrantSource => ({
  id,
  name: { en: id, it: id },
  grants,
});

const NOTE = { en: "Only in sunlight", it: "Solo alla luce del sole" };

describe("roll rules: advantage and disadvantage compile to roll clauses", () => {
  it("a save or check advantage is a clause on its roll target", () => {
    expect(
      compileGrant({ type: "advantage-on", rollType: "save", vs: "poisoned" })
    ).toEqual([{ op: "clause", target: "roll:save:advantage", vs: "poisoned" }]);
    expect(
      compileGrant({
        type: "advantage-on",
        rollType: "check",
        vs: "str",
        consume: "next",
        description: NOTE,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:check:advantage",
        vs: "str",
        consume: "next",
        description: NOTE,
      },
    ]);
  });

  it("an attack clause keeps a narrowed scope and drops `all`", () => {
    expect(
      compileGrant({
        type: "advantage-on",
        rollType: "attack",
        scope: "marked",
        vs: "hunters-mark-target",
        round1: true,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:attack:advantage",
        vs: "hunters-mark-target",
        scope: "marked",
        round1: true,
      },
    ]);
    expect(
      compileGrant({ type: "disadvantage-on", rollType: "attack", scope: "all", vs: "x" })
    ).toEqual([{ op: "clause", target: "roll:attack:disadvantage", vs: "x" }]);
  });

  it("a disadvantage keeps its consume policy", () => {
    expect(
      compileGrant({
        type: "disadvantage-on",
        rollType: "check",
        vs: "perception",
        consume: "each",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:check:disadvantage",
        vs: "perception",
        consume: "each",
      },
    ]);
  });

  it("attacks against the character are clauses on the incoming-attack target", () => {
    expect(compileGrant({ type: "incoming-attack-advantage" })).toEqual([
      { op: "clause", target: "roll:incoming-attack:advantage" },
    ]);
    expect(
      compileGrant({ type: "incoming-attack-disadvantage", description: NOTE })
    ).toEqual([
      { op: "clause", target: "roll:incoming-attack:disadvantage", description: NOTE },
    ]);
  });

  it("the fold leaves clauses out of the numbers and the flags", () => {
    const values = foldRules([
      { op: "clause", target: "roll:save:advantage", vs: "str" },
      { op: "flag", target: "block:healing" },
    ]);
    expect(values).toEqual({ numbers: {}, terms: {}, flags: ["block:healing"] });
  });
});

describe("roll rules: the evaluator's clause rows come from the compiled rules", () => {
  const sources = [
    source("dwarf", [
      { type: "advantage-on", rollType: "save", vs: "poisoned" },
      {
        type: "advantage-on",
        rollType: "save",
        vs: "charmed",
        suppressedByConditions: ["incapacitated"],
      },
    ]),
    source("rage", [
      {
        type: "while-active",
        activeKey: "barbarian-rage",
        grants: [
          { type: "advantage-on", rollType: "check", vs: "str" },
          { type: "incoming-attack-advantage" },
        ],
      },
    ]),
    source("blur", [
      { type: "incoming-attack-disadvantage" },
      {
        type: "disadvantage-on",
        rollType: "attack",
        scope: "strength",
        vs: "strength-attacks",
        consume: "each",
      },
    ]),
  ];

  it("names each clause's source, its active state and its narrowing", () => {
    const out = evaluateGrants(sources, new Set(["barbarian-rage"]));
    const text: unknown = expect.anything();
    expect(out.advantages).toEqual([
      { sourceId: "dwarf", rollType: "save", vs: "poisoned", description: text },
      { sourceId: "dwarf", rollType: "save", vs: "charmed", description: text },
      {
        sourceId: "rage",
        rollType: "check",
        vs: "str",
        description: text,
        whileActiveKey: "barbarian-rage",
      },
    ]);
    expect(out.disadvantages).toEqual([
      {
        sourceId: "blur",
        rollType: "attack",
        vs: "strength-attacks",
        description: text,
        consume: "each",
        scope: "strength",
      },
    ]);
    expect(out.incomingAttackAdvantages).toEqual([
      { sourceId: "rage", description: text, whileActiveKey: "barbarian-rage" },
    ]);
    expect(out.incomingAttackDisadvantages).toEqual([
      { sourceId: "blur", description: text },
    ]);
  });

  it("drops a clause its condition suppresses, and a clause whose state is off", () => {
    const out = evaluateGrants(sources, new Set(), new Map(), {
      conditions: new Set(["incapacitated"]),
    });
    expect(out.advantages.map((row) => row.vs)).toEqual(["poisoned"]);
    expect(out.incomingAttackAdvantages).toEqual([]);
  });

  it("keeps every clause among the compiled rules, with its source", () => {
    const out = evaluateGrants(sources, new Set(["barbarian-rage"]));
    const clauses = out.ruleOrigins.filter(({ rule }) => rule.op === "clause");
    expect(clauses.map(({ rule }) => rule.target)).toEqual([
      "roll:save:advantage",
      "roll:save:advantage",
      "roll:check:advantage",
      "roll:incoming-attack:advantage",
      "roll:incoming-attack:disadvantage",
      "roll:attack:disadvantage",
    ]);
  });
});

describe("roll rules: a clause never makes a source count for same-effect stacking", () => {
  it("a same-name source with only a clause leaves the other's bonuses summed", () => {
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
      charm("b", [{ type: "advantage-on", rollType: "save", vs: "poisoned" }]),
    ]);
    expect(out.acBonus).toBe(2);
  });
});

describe("roll rules: rerolls, floors and dice on a roll compile to roll clauses", () => {
  it("an always-prepared spell is a clause on the spell list, each spell once", () => {
    expect(compileGrant({ type: "always-prepared-spell", spellId: "bless" })).toEqual([
      { op: "clause", target: "spell:always-prepared", spellId: "bless" },
    ]);
    const out = evaluateGrants([
      source("domain", [
        { type: "always-prepared-spell", spellId: "bless" },
        { type: "always-prepared-spell", spellId: "cure-wounds" },
      ]),
      source("feat", [
        { type: "always-prepared-spell", spellId: "bless", minLevel: 1 },
        { type: "always-prepared-spell", spellId: "aid" },
      ]),
    ]);
    expect(out.alwaysPrepared).toEqual(["bless", "cure-wounds", "aid"]);
  });

  it("a face-triggered reroll is a clause on every d20 roll", () => {
    expect(compileGrant({ type: "d20-reroll", faces: [1] })).toEqual([
      { op: "clause", target: "roll:d20:reroll", faces: [1] },
    ]);
  });

  it("a weapon damage bonus is a clause on the weapons, read back with its source and toggle", () => {
    expect(
      compileGrant({ type: "weapon-damage-bonus", amount: "PB", scope: "melee" })
    ).toEqual([
      { op: "clause", target: "weapon:damage-bonus", amount: "PB", scope: "melee" },
    ]);
    expect(
      compileGrant({
        type: "weapon-damage-bonus",
        sourceKey: "rage-damage",
        scope: "strength",
      })
    ).toEqual([
      {
        op: "clause",
        target: "weapon:damage-bonus",
        sourceKey: "rage-damage",
        scope: "strength",
      },
    ]);
    const out = evaluateGrants(
      [
        source("one-hand-focus", [
          { type: "weapon-damage-bonus", amount: 2, scope: "melee" },
        ]),
        source("rage", [
          {
            type: "while-active",
            activeKey: "rage-lit",
            grants: [
              {
                type: "weapon-damage-bonus",
                sourceKey: "rage-damage",
                scope: "strength",
              },
            ],
          },
        ]),
      ],
      new Set(["rage-lit"])
    );
    expect(out.weaponDamageBonuses).toEqual([
      { amount: 2, scope: "melee", sourceId: "one-hand-focus" },
      {
        sourceKey: "rage-damage",
        scope: "strength",
        sourceId: "rage",
        whileActiveKey: "rage-lit",
      },
    ]);
  });

  it("a floor is a clause on its roll, with its reach", () => {
    expect(
      compileGrant({
        type: "roll-floor",
        rollType: "check",
        floor: 10,
        appliesTo: "proficient",
        ability: "CHA",
        description: NOTE,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:check:floor",
        floor: 10,
        appliesTo: "proficient",
        ability: "CHA",
        description: NOTE,
      },
    ]);
  });

  it("a weapon attack bonus is a clause on the weapons, read back with its source and toggle", () => {
    expect(
      compileGrant({ type: "weapon-attack-bonus", amount: 2, scope: "ranged" })
    ).toEqual([
      { op: "clause", target: "weapon:attack-bonus", amount: 2, scope: "ranged" },
    ]);
    const out = evaluateGrants(
      [
        source("archery", [{ type: "weapon-attack-bonus", amount: 2, scope: "ranged" }]),
        source("sacred-weapon", [
          {
            type: "while-active",
            activeKey: "sacred-weapon-lit",
            grants: [
              {
                type: "weapon-attack-bonus",
                amount: { ability: "CHA", min: 1 },
                scope: "any",
              },
            ],
          },
        ]),
      ],
      new Set(["sacred-weapon-lit"])
    );
    expect(out.weaponAttackBonuses).toEqual([
      { amount: 2, scope: "ranged", sourceId: "archery" },
      {
        amount: { ability: "CHA", min: 1 },
        scope: "any",
        sourceId: "sacred-weapon",
        whileActiveKey: "sacred-weapon-lit",
      },
    ]);
  });

  it("a die added to or taken from a roll is a clause on that roll", () => {
    expect(
      compileGrant({
        type: "roll-die-adjustment",
        rollType: "check",
        operation: "add",
        dice: "1d4",
        consume: "next",
        appliesTo: "stealth",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:check:die",
        operation: "add",
        dice: "1d4",
        consume: "next",
        appliesTo: "stealth",
      },
    ]);
  });

  it("a defense note is a clause on the character's defenses, with its source and state", () => {
    expect(compileGrant({ type: "defense-note", description: NOTE })).toEqual([
      { op: "clause", target: "defense:note", description: NOTE },
    ]);
    const out = evaluateGrants(
      [
        source("warding-bond", [{ type: "defense-note", description: NOTE }]),
        source("stance", [
          {
            type: "while-active",
            activeKey: "stance",
            grants: [{ type: "defense-note", description: NOTE }],
          },
        ]),
      ],
      new Set(["stance"])
    );
    expect(
      out.defenseNotes.map(({ sourceId, whileActiveKey }) => [sourceId, whileActiveKey])
    ).toEqual([
      ["warding-bond", undefined],
      ["stance", "stance"],
    ]);
  });

  it("healing yourself when you heal another is a clause on spell healing", () => {
    expect(compileGrant({ type: "self-heal-on-other", amount: 2 })).toEqual([
      {
        op: "clause",
        target: "roll:spell-heal:self-on-other",
        amount: 2,
        perSpellLevel: false,
        minSpellLevel: 0,
        scope: "all",
      },
    ]);
    const out = evaluateGrants([
      source("blessed-healer", [
        { type: "self-heal-on-other", amount: 2, perSpellLevel: true, minSpellLevel: 1 },
      ]),
      source("homebrew", [{ type: "self-heal-on-other", amount: 3, scope: "cleric" }]),
    ]);
    expect(out.selfHealOnOther).toEqual([
      { amount: 2, perSpellLevel: true, minSpellLevel: 1, scope: "all" },
      { amount: 3, perSpellLevel: false, minSpellLevel: 0, scope: "cleric" },
    ]);
  });

  it("a floor at 0 HP is a clause on damage taken, kept only inside a toggle", () => {
    expect(compileGrant({ type: "zero-hp-floor", hitPoints: 1 })).toEqual([
      { op: "clause", target: "damage-taken:zero-hp-floor", hitPoints: 1 },
    ]);
    const ward = (hitPoints: number): GrantSource =>
      source("death-ward", [
        {
          type: "while-active",
          activeKey: "spell-death-ward",
          grants: [{ type: "zero-hp-floor", hitPoints }],
        },
      ]);
    const loose = source("loose", [{ type: "zero-hp-floor", hitPoints: 5 }]);
    const out = evaluateGrants(
      [ward(1), loose],
      new Set(["spell-death-ward"]),
      new Map(),
      {
        worldZeroHpFloors: [
          { key: "spell-death-ward", hitPoints: 9 },
          { key: "spell-other", hitPoints: 2 },
        ],
      }
    );
    // The toggle's row first, then a world floor with no derived twin; a floor
    // outside a toggle gives nothing, and the world twin of a derived row collapses.
    expect(out.zeroHpFloors).toEqual([
      { sourceId: "death-ward", activeKey: "spell-death-ward", hitPoints: 1 },
      { sourceId: "world-standing:spell-other", activeKey: "spell-other", hitPoints: 2 },
    ]);
    expect(evaluateGrants([ward(1)]).zeroHpFloors).toEqual([]);
  });

  it("an HP bonus is a clause on max HP once its amount is resolved, attributed to its source", () => {
    expect(compileGrant({ type: "hp-flat", amount: 5 })).toEqual([
      { op: "clause", target: "hp:flat", amount: 5 },
    ]);
    // A cast-level amount is the evaluator's to resolve: unresolved, nothing compiles.
    expect(compileGrant({ type: "hp-flat", amount: castScaled(5, 2, 5) })).toEqual([]);
    const aid = (castLevel?: number): GrantSource => ({
      ...source("aid", [
        {
          type: "while-active",
          activeKey: "spell-aid",
          grants: [{ type: "hp-flat", amount: castScaled(5, 2, 5) }],
        },
      ]),
      ref: { kind: "spell", key: "aid" },
      ...(castLevel === undefined ? {} : { runtime: { castLevel } }),
    });
    const tough: GrantSource = {
      ...source("tough-hide", [{ type: "hp-flat", amount: 3 }]),
      ref: { kind: "feat", key: "tough-hide" },
    };
    const lit = new Set(["spell-aid"]);
    const at3 = evaluateGrants(
      [aid(3), tough, source("no-ref", [{ type: "hp-flat", amount: 2 }])],
      lit
    );
    expect(at3.hpFlat).toBe(15);
    expect(at3.hpFlatParts).toEqual([
      { ref: { kind: "spell", key: "aid" }, amount: 10 },
      { ref: { kind: "feat", key: "tough-hide" }, amount: 3 },
    ]);
    // The engine world's exact delta wins over the cast-level arithmetic.
    const world = evaluateGrants([aid(3)], lit, undefined, {
      worldMaxHpDeltas: new Map([["spell-aid", 7]]),
    });
    expect(world.hpFlat).toBe(7);
    expect(world.hpFlatParts).toEqual([
      { ref: { kind: "spell", key: "aid" }, amount: 7 },
    ]);
    expect(evaluateGrants([aid(3)]).hpFlat).toBe(0);
  });

  it("damage that cannot break concentration is a clause on the concentration save", () => {
    expect(
      compileGrant({
        type: "concentration-damage-proof",
        spells: { school: "abjuration" },
        alsoWhileIncapacitated: true,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:concentration:damage-proof",
        spells: { school: "abjuration" },
        alsoWhileIncapacitated: true,
      },
    ]);
  });

  it("an AC formula is a clause on AC, read back with its source and its toggle", () => {
    expect(
      compileGrant({
        type: "ac-formula",
        base: 13,
        bonuses: ["DEX"],
        condition: "no-armor",
      })
    ).toEqual([
      {
        op: "clause",
        target: "ac:formula",
        base: 13,
        bonuses: ["DEX"],
        condition: "no-armor",
        shieldBonus: 0,
      },
    ]);
    const out = evaluateGrants(
      [
        source("unarmored-defense", [
          {
            type: "ac-formula",
            base: 10,
            bonuses: ["DEX", "WIS"],
            condition: "no-armor-no-shield",
          },
        ]),
        source("mage-armor", [
          {
            type: "while-active",
            activeKey: "spell-mage-armor",
            grants: [
              { type: "ac-formula", base: 13, bonuses: ["DEX"], condition: "no-armor" },
            ],
          },
        ]),
        source("barkskin", [
          {
            type: "while-active",
            activeKey: "spell-barkskin",
            grants: [{ type: "ac-formula", base: 17, bonuses: [], condition: "always" }],
          },
        ]),
        source("beast-shape", [
          {
            type: "ac-formula",
            base: 13,
            bonuses: ["WIS"],
            condition: "while-active",
            shieldBonus: 2,
          },
        ]),
      ],
      new Set(["spell-mage-armor"])
    );
    expect(out.acFormulas).toEqual([
      {
        sourceId: "unarmored-defense",
        base: 10,
        bonuses: ["DEX", "WIS"],
        condition: "no-armor-no-shield",
        shieldBonus: 0,
      },
      {
        sourceId: "mage-armor",
        base: 13,
        bonuses: ["DEX"],
        condition: "no-armor",
        shieldBonus: 0,
        activeKey: "spell-mage-armor",
      },
      {
        sourceId: "beast-shape",
        base: 13,
        bonuses: ["WIS"],
        condition: "while-active",
        shieldBonus: 2,
      },
    ]);
  });

  it("the evaluator's rows come from the compiled clauses, with source and state", () => {
    const out = evaluateGrants(
      [
        source("luck", [{ type: "d20-reroll", faces: [1] }]),
        source("talent", [
          { type: "roll-floor", rollType: "check", floor: 10, appliesTo: "proficient" },
        ]),
        source("bless", [
          {
            type: "while-active",
            activeKey: "blessed",
            grants: [
              {
                type: "roll-die-adjustment",
                rollType: "save",
                operation: "add",
                dice: "1d4",
                consume: "each",
              },
              {
                type: "roll-floor",
                rollType: "save",
                floor: 5,
                appliesTo: "all",
                ability: "WIS",
              },
            ],
          },
        ]),
        source("steady-mind", [
          { type: "concentration-damage-proof", spellId: "shield" },
        ]),
      ],
      new Set(["blessed"])
    );
    const text: unknown = expect.anything();
    expect(out.d20Rerolls).toEqual([{ sourceId: "luck", faces: [1] }]);
    expect(out.rollFloors).toEqual([
      {
        sourceId: "talent",
        rollType: "check",
        floor: 10,
        appliesTo: "proficient",
        description: text,
      },
      {
        sourceId: "bless",
        rollType: "save",
        floor: 5,
        appliesTo: "all",
        ability: "WIS",
        description: text,
        whileActiveKey: "blessed",
      },
    ]);
    expect(out.rollDieAdjustments).toEqual([
      {
        sourceId: "bless",
        rollType: "save",
        operation: "add",
        dice: "1d4",
        consume: "each",
      },
    ]);
    expect(out.concentrationDamageProof).toEqual([
      { sourceId: "steady-mind", spellId: "shield" },
    ]);
  });
});

describe("roll rules: damage riders on the character's own rolls and on incoming damage", () => {
  it("a die modifier on the weapon's own damage dice is a damage clause", () => {
    expect(
      compileGrant({
        type: "damage-die-modifier",
        mode: "floor",
        appliesTo: "two-handed-melee",
        floorBelow: 2,
        floorTo: 3,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:damage:die-modifier",
        mode: "floor",
        appliesTo: "two-handed-melee",
        floorBelow: 2,
        floorTo: 3,
      },
    ]);
  });

  it("a rolled reduction of incoming damage is a clause on incoming damage", () => {
    expect(
      compileGrant({ type: "damage-die-reduction", damageTypes: ["fire"], dice: "1d4" })
    ).toEqual([
      {
        op: "clause",
        target: "roll:incoming-damage:die-reduction",
        damageTypes: ["fire"],
        dice: "1d4",
        oncePerTurn: false,
      },
    ]);
  });

  it("ignoring resistance is one flag per damage type, spells always included", () => {
    expect(
      compileGrant({
        type: "damage-penetration",
        appliesTo: "any",
        damageTypes: ["poison", "acid"],
        ignores: "resistance",
      })
    ).toEqual([
      { op: "flag", target: "damage:ignore-resistance:spell:poison" },
      { op: "flag", target: "damage:ignore-resistance:any:poison" },
      { op: "flag", target: "damage:ignore-resistance:spell:acid" },
      { op: "flag", target: "damage:ignore-resistance:any:acid" },
    ]);
    expect(
      compileGrant({
        type: "damage-penetration",
        appliesTo: "spell",
        damageTypes: ["fire"],
        ignores: "resistance",
      })
    ).toEqual([{ op: "flag", target: "damage:ignore-resistance:spell:fire" }]);
  });

  it("a round-1 damage doubler and a save-damage rule are clauses on their roll", () => {
    expect(
      compileGrant({
        type: "round1-damage-double",
        saveAbility: "CON",
        saveDcAbility: "DEX",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:damage:round1-double",
        saveAbility: "CON",
        saveDcAbility: "DEX",
      },
    ]);
    expect(
      compileGrant({
        type: "save-damage-rule",
        ability: "DEX",
        requiresDamageOnSuccess: "half",
        onSuccess: "none",
        onFailure: "half",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:save:damage-rule",
        ability: "DEX",
        requiresDamageOnSuccess: "half",
        onSuccess: "none",
        onFailure: "half",
      },
    ]);
  });

  it("a flat reduction of attack damage is a clause on incoming damage, with its source", () => {
    expect(
      compileGrant({
        type: "flat-damage-reduction",
        damageTypes: ["slashing"],
        amount: "PB",
        trigger: "attack",
        condition: "wearing-heavy-armor",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:incoming-damage:flat-reduction",
        damageTypes: ["slashing"],
        amount: "PB",
        trigger: "attack",
        condition: "wearing-heavy-armor",
      },
    ]);
    const out = evaluateGrants([
      source("heavy-training", [
        {
          type: "flat-damage-reduction",
          damageTypes: ["bludgeoning", "piercing"],
          amount: "PB",
          trigger: "attack",
          condition: "wearing-heavy-armor",
        },
      ]),
      source("hardy", [
        {
          type: "flat-damage-reduction",
          damageTypes: ["fire"],
          amount: 2,
          trigger: "attack",
        },
      ]),
    ]);
    expect(out.flatDamageReductions).toEqual([
      {
        damageTypes: ["bludgeoning", "piercing"],
        amount: "PB",
        trigger: "attack",
        condition: "wearing-heavy-armor",
        sourceId: "heavy-training",
      },
      { damageTypes: ["fire"], amount: 2, trigger: "attack", sourceId: "hardy" },
    ]);
  });

  it("the evaluator's damage rows come from the compiled rules", () => {
    const out = evaluateGrants(
      [
        source("gwf", [
          {
            type: "damage-die-modifier",
            mode: "reroll-keep-higher",
            appliesTo: "weapon",
          },
        ]),
        source("resistance", [
          {
            type: "damage-die-reduction",
            damageTypes: ["cold"],
            dice: "1d4",
            oncePerTurn: true,
          },
        ]),
        source("penetrator", [
          {
            type: "damage-penetration",
            appliesTo: "spell",
            damageTypes: ["fire"],
            ignores: "resistance",
          },
          {
            type: "damage-penetration",
            appliesTo: "any",
            damageTypes: ["poison"],
            ignores: "resistance",
          },
        ]),
        source("doubler", [
          { type: "round1-damage-double", saveAbility: "CON", saveDcAbility: "DEX" },
        ]),
        source("evasion", [
          {
            type: "save-damage-rule",
            ability: "DEX",
            requiresDamageOnSuccess: "half",
            onSuccess: "none",
            onFailure: "half",
            suppressedByConditions: ["incapacitated"],
          },
        ]),
      ],
      new Set()
    );
    expect(out.damageDieModifiers).toEqual([
      { sourceId: "gwf", mode: "reroll-keep-higher", appliesTo: "weapon" },
    ]);
    expect(out.damageDieReductions).toEqual([
      { sourceId: "resistance", damageTypes: ["cold"], dice: "1d4", oncePerTurn: true },
    ]);
    expect([...out.spellResistancePenetration]).toEqual(["fire", "poison"]);
    expect([...out.resistancePenetration]).toEqual(["poison"]);
    expect(out.round1DamageDoubles).toEqual([
      { sourceId: "doubler", saveAbility: "CON", saveDcAbility: "DEX" },
    ]);
    expect(out.saveDamageRules).toEqual([
      {
        sourceId: "evasion",
        ability: "DEX",
        requiresDamageOnSuccess: "half",
        onSuccess: "none",
        onFailure: "half",
      },
    ]);
  });

  it("a Hit Die floor is a clause on Hit Die rolls; the highest floor wins, the first on a tie", () => {
    expect(compileGrant({ type: "hit-die-floor", floorBelow: 2, floorTo: 2 })).toEqual([
      { op: "clause", target: "roll:hit-die:floor", floorBelow: 2, floorTo: 2 },
    ]);
    const floors = (...pairs: [number, number][]) =>
      evaluateGrants(
        pairs.map(([floorBelow, floorTo], i) =>
          source(`floor-${i}`, [{ type: "hit-die-floor", floorBelow, floorTo }])
        )
      ).hitDieFloor;
    expect(floors()).toBeUndefined();
    expect(floors([2, 2], [3, 3], [1, 2])).toEqual({ floorBelow: 3, floorTo: 3 });
    expect(floors([2, 2], [1, 2])).toEqual({ floorBelow: 2, floorTo: 2 });
    expect("hitDieFloor" in evaluateGrants([])).toBe(false);
  });

  it("a save-damage rule its condition suppresses is not compiled", () => {
    const out = evaluateGrants(
      [
        source("evasion", [
          {
            type: "save-damage-rule",
            ability: "DEX",
            requiresDamageOnSuccess: "half",
            onSuccess: "none",
            onFailure: "half",
            suppressedByConditions: ["incapacitated"],
          },
        ]),
      ],
      new Set(),
      new Map(),
      { conditions: new Set(["incapacitated"]) }
    );
    expect(out.saveDamageRules).toEqual([]);
  });
});

describe("roll rules: resistance penetration never makes a source count for stacking", () => {
  it("a same-name source that only ignores resistance leaves the other's bonuses summed", () => {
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
      charm("b", [
        {
          type: "damage-penetration",
          appliesTo: "spell",
          damageTypes: ["fire"],
          ignores: "resistance",
        },
      ]),
    ]);
    expect(out.acBonus).toBe(2);
  });
});

describe("roll rules: spell and cantrip damage and healing compile to clauses", () => {
  it("a weapon reach bonus is a clause on the character's melee weapons", () => {
    expect(
      compileGrant({ type: "weapon-reach-bonus", appliesTo: "all-melee", bonusFt: 5 })
    ).toEqual([
      {
        op: "clause",
        target: "weapon:reach-bonus",
        bonusFt: 5,
        appliesTo: "all-melee",
        extraMasteries: [],
      },
    ]);
    const out = evaluateGrants([
      source("giant-stature", [
        {
          type: "weapon-reach-bonus",
          appliesTo: "heavy-or-versatile",
          bonusFt: 5,
          extraMasteries: ["push"],
        },
      ]),
      source("homebrew", [
        { type: "weapon-reach-bonus", appliesTo: "all-melee", bonusFt: 10 },
      ]),
    ]);
    expect(out.weaponReachBonuses).toEqual([
      { bonusFt: 5, appliesTo: "heavy-or-versatile", extraMasteries: ["push"] },
      { bonusFt: 10, appliesTo: "all-melee", extraMasteries: [] },
    ]);
  });

  it("each spell modifier is a clause with the grant's defaults filled in", () => {
    expect(compileGrant({ type: "spell-damage-bonus", damageTypes: ["fire"] })).toEqual([
      {
        op: "clause",
        target: "roll:spell-damage:bonus",
        damageTypes: ["fire"],
        value: "modifier",
        min: 0,
        scope: "all",
      },
    ]);
    expect(compileGrant({ type: "spell-damage-type-override", toType: "cold" })).toEqual([
      {
        op: "clause",
        target: "roll:spell-damage:type-override",
        toType: "cold",
        scope: "all",
      },
    ]);
    expect(
      compileGrant({
        type: "spell-die-augment",
        spellId: "fire-bolt",
        fromDie: 10,
        toDie: 12,
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:spell-damage:die-augment",
        spellId: "fire-bolt",
        fromDie: 10,
        toDie: 12,
      },
    ]);
    expect(compileGrant({ type: "heal-bonus", amount: 2, scope: "cleric" })).toEqual([
      {
        op: "clause",
        target: "roll:spell-heal:bonus",
        amount: 2,
        perSpellLevel: false,
        minSpellLevel: 0,
        scope: "cleric",
      },
    ]);
    expect(compileGrant({ type: "maximize-spell-healing", minSpellLevel: 1 })).toEqual([
      {
        op: "clause",
        target: "roll:spell-heal:maximize",
        minSpellLevel: 1,
        scope: "all",
      },
    ]);
  });

  it("a weapon attack ability is a clause on the character's weapons, read back with its source", () => {
    expect(
      compileGrant({
        type: "weapon-attack-ability",
        ability: "DEX",
        weaponScope: "monk-melee",
        dieUpgrade: "1d8",
      })
    ).toEqual([
      {
        op: "clause",
        target: "weapon:attack-ability",
        ability: "DEX",
        magicOnly: false,
        weaponScope: "monk-melee",
        dieUpgrade: "1d8",
      },
    ]);
    const pact = (id: string, attackAbility: "CHA" | "INT"): GrantSource =>
      source(id, [
        {
          type: "pact-weapon",
          id: "pact-blade",
          attackAbility,
          conjureSlot: "bonus",
          damageTypeChoices: ["slashing"],
          defaultDamageDie: "1d8",
          defaultDamageType: "slashing",
          isFocus: true,
        },
      ]);
    const out = evaluateGrants([
      source("magic-weapon-swap", [
        { type: "weapon-attack-ability", ability: "INT", magicOnly: true },
      ]),
      // A magic-only swap does not stop the pact weapon's own INT.
      pact("pact-of-the-blade", "INT"),
      source("insightful-strikes", [{ type: "weapon-attack-ability", ability: "CHA" }]),
      source("martial-arts", [
        {
          type: "weapon-attack-ability",
          ability: "DEX",
          weaponScope: "monk-melee",
          dieUpgrade: "1d8",
        },
      ]),
      // A pact weapon adds its ability only when no plain swap already gives it.
      pact("second-pact", "CHA"),
    ]);
    expect(out.weaponAttackAbilities).toEqual([
      { ability: "INT", magicOnly: true, sourceId: "magic-weapon-swap" },
      { ability: "INT", magicOnly: false, sourceId: "pact-of-the-blade" },
      { ability: "CHA", magicOnly: false, sourceId: "insightful-strikes" },
      {
        ability: "DEX",
        magicOnly: false,
        weaponScope: "monk-melee",
        dieUpgrade: "1d8",
        sourceId: "martial-arts",
      },
    ]);
  });

  it("a cantrip modifier compiles only once its cantrip is known", () => {
    expect(
      compileGrant({ type: "cantrip-damage-bonus", spellId: "eldritch-blast", value: 2 })
    ).toEqual([
      {
        op: "clause",
        target: "roll:cantrip-damage:bonus",
        spellId: "eldritch-blast",
        value: 2,
        min: 0,
      },
    ]);
    expect(
      compileGrant({
        type: "cantrip-range-bonus",
        spellId: "eldritch-blast",
        bonusPerLevel: 30,
        scalesWith: "warlock",
      })
    ).toEqual([
      {
        op: "clause",
        target: "roll:cantrip:range-bonus",
        spellId: "eldritch-blast",
        bonusPerLevel: 30,
        scalesWith: "warlock",
      },
    ]);
    // A pick the evaluator could not resolve contributes nothing.
    expect(compileGrant({ type: "cantrip-damage-bonus", choiceKey: "pick" })).toEqual([]);
  });

  it("half damage on a miss or a save is a clause on spell damage, with its defaults", () => {
    expect(compileGrant({ type: "spell-damage-outcome", damageOnMiss: "half" })).toEqual([
      {
        op: "clause",
        target: "roll:spell-damage:outcome",
        scope: "all",
        cantripOnly: false,
        damageOnMiss: "half",
      },
    ]);
    const out = evaluateGrants([
      source("potent-cantrip", [
        {
          type: "spell-damage-outcome",
          damageOnSave: "half",
          cantripOnly: true,
          scope: "wizard",
        },
      ]),
      source("homebrew-sure-strike", [
        { type: "spell-damage-outcome", damageOnMiss: "half" },
      ]),
    ]);
    expect(out.spellDamageOutcomes).toEqual([
      { scope: "wizard", cantripOnly: true, damageOnSave: "half" },
      { scope: "all", cantripOnly: false, damageOnMiss: "half" },
    ]);
  });

  it("a Medium armor DEX cap is a clause on armor; the larger cap wins, then the lower DEX", () => {
    expect(compileGrant({ type: "medium-armor-dex-cap", cap: 3 })).toEqual([
      { op: "clause", target: "armor:medium-dex-cap", cap: 3, minDex: 16 },
    ]);
    const caps = (...pairs: [number, number][]) =>
      evaluateGrants(
        pairs.map(([cap, minDex], i) =>
          source(`cap-${i}`, [{ type: "medium-armor-dex-cap", cap, minDex }])
        )
      ).mediumArmorDexCap;
    expect(caps()).toBeNull();
    expect(caps([2, 10], [3, 16], [3, 18])).toEqual({ cap: 3, minDex: 16 });
    expect(caps([3, 16], [3, 14], [2, 10])).toEqual({ cap: 3, minDex: 14 });
  });

  it("a component waiver is a clause on spell casting, with its defaults", () => {
    expect(compileGrant({ type: "component-waiver", waive: ["v", "s"] })).toEqual([
      {
        op: "clause",
        target: "spell-cast:component-waiver",
        schools: [],
        waive: ["v", "s"],
        scope: "all",
      },
    ]);
    const out = evaluateGrants(
      [
        source("psychic-spells", [
          {
            type: "component-waiver",
            waive: ["v", "s"],
            schools: ["enchantment", "illusion"],
            scope: "warlock",
          },
        ]),
        source("plain", [{ type: "component-waiver", waive: ["m"] }]),
      ],
      new Set()
    );
    expect(out.componentWaivers).toEqual([
      { schools: ["enchantment", "illusion"], waive: ["v", "s"], scope: "warlock" },
      { schools: [], waive: ["m"], scope: "all" },
    ]);
    expect(
      out.ruleOrigins
        .filter(({ rule }) => rule.op === "clause")
        .map(({ rule }) => rule.target)
    ).toEqual(["spell-cast:component-waiver", "spell-cast:component-waiver"]);
  });

  it("a granted Unarmed Strike die is a clause on the unarmed strike, with its source", () => {
    expect(
      compileGrant({ type: "unarmed-strike-die", die: "1d6", damageType: "bludgeoning" })
    ).toEqual([
      {
        op: "clause",
        target: "unarmed-strike:die",
        die: "1d6",
        damageType: "bludgeoning",
      },
    ]);
    const out = evaluateGrants([
      source("tavern-brawler", [
        { type: "unarmed-strike-die", die: "1d4", damageType: "bludgeoning" },
      ]),
      source("alter-self", [
        {
          type: "unarmed-strike-die",
          die: "1d6",
          damageType: "slashing",
          attackAbility: "spellcasting",
          damageAbility: "spellcasting",
        },
      ]),
    ]);
    expect(out.unarmedStrikeDice).toEqual([
      { die: "1d4", damageType: "bludgeoning", sourceId: "tavern-brawler" },
      {
        die: "1d6",
        attackAbility: "spellcasting",
        damageAbility: "spellcasting",
        damageType: "slashing",
        sourceId: "alter-self",
      },
    ]);
  });

  it("casting in a form is a clause on spell casting, read back with its source", () => {
    expect(
      compileGrant({
        type: "form-casting",
        form: "wild-shape",
        exceptCostlyMaterial: true,
      })
    ).toEqual([
      {
        op: "clause",
        target: "spell-cast:form-casting",
        form: "wild-shape",
        exceptCostlyMaterial: true,
      },
    ]);
    const out = evaluateGrants([
      source("beast-spells", [
        { type: "form-casting", form: "wild-shape", exceptCostlyMaterial: true },
      ]),
      source("circle-of-the-moon", [
        { type: "form-casting", form: "wild-shape", spells: "subclass" },
      ]),
    ]);
    expect(out.formCasting).toEqual([
      { sourceId: "beast-spells", form: "wild-shape", exceptCostlyMaterial: true },
      { sourceId: "circle-of-the-moon", form: "wild-shape", spells: "subclass" },
    ]);
    // A clause is roll-time: it never makes a source count for same-effect stacking.
    const charm = (id: string, grants: GrantSource["grants"]): GrantSource => ({
      id,
      name: { en: "Charm", it: "Amuleto" },
      grants,
    });
    expect(
      evaluateGrants([
        charm("a", [
          { type: "ac-bonus", amount: 1 },
          { type: "ac-bonus", amount: 1 },
        ]),
        charm("b", [{ type: "form-casting", form: "wild-shape" }]),
      ]).acBonus
    ).toBe(2);
  });

  it("an effect copied to a second target is a clause, read back with its source and text", () => {
    expect(
      compileGrant({
        type: "copy-to-2nd-target",
        copyId: "twin",
        appliesToFeature: "sorcery-points",
        effect: NOTE,
      })
    ).toEqual([
      {
        op: "clause",
        target: "spell-cast:copy-to-2nd-target",
        copyId: "twin",
        appliesToFeature: "sorcery-points",
      },
    ]);
    const out = evaluateGrants([
      source("twinned", [
        {
          type: "copy-to-2nd-target",
          copyId: "twin",
          appliesToFeature: "sorcery-points",
          effect: NOTE,
        },
      ]),
      source("echo", [{ type: "copy-to-2nd-target", copyId: "echo", effect: NOTE }]),
    ]);
    expect(out.copyToTargets.map(({ effect, ...row }) => [row, Boolean(effect)])).toEqual(
      [
        [
          { sourceId: "twinned", copyId: "twin", appliesToFeature: "sorcery-points" },
          true,
        ],
        [{ sourceId: "echo", copyId: "echo" }, true],
      ]
    );
  });

  it("the evaluator resolves the picked cantrip, then reads the compiled rows", () => {
    const out = evaluateGrants(
      [
        source("invocation", [
          { type: "cantrip-damage-bonus", choiceKey: "blast-pick", defaultSpellId: "x" },
          {
            type: "cantrip-range-bonus",
            defaultSpellId: "eldritch-blast",
            bonusPerLevel: 30,
            scalesWith: "warlock",
          },
        ]),
        source("elemental", [
          { type: "spell-damage-bonus", damageTypes: ["fire"], ability: "CHA", min: 1 },
          { type: "spell-damage-type-override", toType: "cold", scope: "sorcerer" },
        ]),
        source("disciple", [
          { type: "heal-bonus", amount: 2, perSpellLevel: true, minSpellLevel: 1 },
          { type: "maximize-spell-healing" },
        ]),
        source("augment-a", [
          { type: "spell-die-augment", spellId: "fire-bolt", fromDie: 10, toDie: 12 },
        ]),
        source("augment-b", [
          { type: "spell-die-augment", spellId: "ray", fromDie: 8, toDie: 10 },
          { type: "spell-die-augment", spellId: "fire-bolt", fromDie: 8, toDie: 20 },
          { type: "spell-die-augment", spellId: "ray", fromDie: 6, toDie: 8 },
        ]),
      ],
      new Set(),
      new Map([["blast-pick", "eldritch-blast"]])
    );
    expect(out.cantripDamageBonuses).toEqual([
      { spellId: "eldritch-blast", value: "modifier", min: 0 },
    ]);
    expect(out.cantripRangeBonuses).toEqual([
      { spellId: "eldritch-blast", bonusPerLevel: 30, scalesWith: "warlock" },
    ]);
    expect(out.spellDamageBonuses).toEqual([
      { damageTypes: ["fire"], ability: "CHA", value: "modifier", min: 1, scope: "all" },
    ]);
    expect(out.spellDamageTypeOverrides).toEqual([{ toType: "cold", scope: "sorcerer" }]);
    expect(out.healBonuses).toEqual([
      { amount: 2, perSpellLevel: true, minSpellLevel: 1, scope: "all" },
    ]);
    expect(out.maximizeSpellHealing).toEqual([{ minSpellLevel: 0, scope: "all" }]);
    // The largest die wins per spell, in the place the spell first appeared.
    expect(out.spellDieAugments).toEqual([
      { spellId: "fire-bolt", fromDie: 8, toDie: 20 },
      { spellId: "ray", fromDie: 8, toDie: 10 },
    ]);
  });

  it("a cantrip's forced movement is a clause on that cantrip, once its cantrip is known", () => {
    const rider = {
      type: "cantrip-effect-rider",
      effect: "forced-movement",
      direction: "push",
      distanceFt: 10,
      maxTargetSize: "Large",
    } as const;
    expect(compileGrant({ ...rider, defaultSpellId: "eldritch-blast" })).toEqual([
      {
        op: "clause",
        target: "roll:cantrip:effect-rider",
        spellId: "eldritch-blast",
        effect: "forced-movement",
        direction: "push",
        distanceFt: 10,
        maxTargetSize: "Large",
      },
    ]);
    expect(compileGrant(rider)).toEqual([]);
    const out = evaluateGrants(
      [
        source("repelling", [{ ...rider, choiceKey: "blast-pick", defaultSpellId: "x" }]),
        source("grasp", [
          { ...rider, direction: "pull", spellId: "ray", choiceKey: "blast-pick" },
        ]),
        source("no-target", [rider]),
      ],
      new Set(),
      new Map([["blast-pick", "eldritch-blast"]])
    );
    expect(out.cantripEffectRiders).toEqual([
      {
        spellId: "eldritch-blast",
        effect: "forced-movement",
        direction: "push",
        distanceFt: 10,
        maxTargetSize: "Large",
      },
      {
        spellId: "ray",
        effect: "forced-movement",
        direction: "pull",
        distanceFt: 10,
        maxTargetSize: "Large",
      },
    ]);
  });
});
