/**
 * «Tell the DM» (#1646): for a player whose DM is on paper, the one sentence each use
 * needs, built from the engine's numbers and the d20 the player typed, and the
 * standing «The DM should know» lines. Ids and numbers out; the text in English and
 * Italian from the same lines. Never a hit chance or a monster's number.
 */
import { describe, expect, it } from "vitest";
import {
  tellAfterRoll,
  tellBeforeRoll,
  tellText,
  dmShouldKnow,
} from "@/domains/play/tell-dm";
import { buildScenario } from "@/lib/dev-scenarios";
import { resolveActions } from "@/lib/smart-tracker";

const cleric = buildScenario({
  name: "Cleric 3",
  raceId: "elf",
  classId: "cleric",
  subclassId: "life-domain",
  level: 3,
  background: "acolyte",
  abilityScores: { STR: 12, DEX: 14, CON: 14, INT: 10, WIS: 16, CHA: 12 },
  weapons: [{ srdId: "dagger", quantity: 1 }],
  spells: [{ srdId: "sacred-flame" }, { srdId: "healing-word", prepared: true }],
});
const action = (id: string) => {
  const a = resolveActions(cleric).find((x) => x.id === id);
  if (!a) throw new Error(`no ${id}`);
  return a;
};
const sure = <T>(value: T | null): T => {
  if (value === null) throw new Error("no line");
  return value;
};
const say = (lines: ReturnType<typeof tellAfterRoll>, locale: "en" | "it") =>
  lines.map((l) => tellText(l, locale));

describe("tell the DM, before and after a use (#1646)", () => {
  it("an attack: the roll to make, then the total and the damage on a hit", () => {
    const dagger = action("weapon-dagger");
    const before = tellBeforeRoll(dagger);
    expect(before).toEqual({ key: "rollToHit", params: { bonus: 4 } });
    expect(tellText(sure(before), "en")).toBe("Tell the DM: roll 1d20 + 4 to hit");
    expect(tellText(sure(before), "it")).toBe("Di' al DM: tira 1d20 + 4 per colpire");
    const after = tellAfterRoll(dagger, 13);
    expect(say(after, "en")).toEqual([
      "Tell the DM: 17 to hit",
      "On a hit: 1d4 + 2 piercing",
    ]);
    expect(say(after, "it")).toEqual([
      "Di' al DM: 17 per colpire",
      "Se colpisci: 1d4 + 2 danni perforanti",
    ]);
  });

  it("a save spell: the DC and ability, then the damage on a failed save", () => {
    const flame = action("spell-sacred-flame");
    expect(tellBeforeRoll(flame)).toEqual({
      key: "save",
      params: { dc: 13, ability: "DEX" },
    });
    expect(say([sure(tellBeforeRoll(flame)), ...tellAfterRoll(flame)], "en")).toEqual([
      "Tell the DM: DC 13 Dexterity save",
      "On a failed save: 1d8 radiant",
    ]);
    expect(say([sure(tellBeforeRoll(flame))], "it")).toEqual([
      "Di' al DM: TS Destrezza CD 13",
    ]);
  });

  it("a heal says what it heals; nothing to tell before it", () => {
    const heal = action("spell-healing-word");
    expect(tellBeforeRoll(heal)).toBeNull();
    expect(say(tellAfterRoll(heal), "en")).toEqual(["Heals 2d4 + 6"]);
  });
});

describe("the DM should know (#1646)", () => {
  it("a negative modifier is said as a minus", () => {
    expect(tellText({ key: "rollToHit", params: { bonus: -1 } }, "en")).toBe(
      "Tell the DM: roll 1d20 − 1 to hit"
    );
  });

  it("every defense the sheet shows: resistances, immunities, vulnerabilities", () => {
    const petrified = {
      ...cleric,
      session: { ...cleric.session, conditions: ["petrified"] },
    };
    expect(say(dmShouldKnow(petrified, { reactionUsed: false }), "it")[0]).toBe(
      "Resistenza a tutti i danni"
    );
  });

  it("resistances or none, a save Advantage by its feature, concentration", () => {
    const lines = dmShouldKnow(cleric, { reactionUsed: false });
    expect(say(lines, "en")).toEqual([
      "Resistances: none",
      "Fey Ancestry: Advantage on saves against Charmed",
      "Not concentrating",
    ]);
    expect(say(lines, "it")[1]).toBe(
      "Retaggio Fatato: Vantaggio ai TS contro Affascinato"
    );
  });
});
