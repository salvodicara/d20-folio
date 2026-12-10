/**
 * #1680 «What do I roll for this?», the engine part: a plain-language activity, in
 * English or Italian, maps to the checks it calls for, their live bonus, and the
 * spells and speeds that help. The cases come from the issue's list of common table
 * activities and the SRD's skill examples.
 */
import { describe, expect, it } from "vitest";

import { ACTIVITY_CHECKS } from "@/data/activity-checks";
import spellsEn from "@/i18n/en/srd/spells.json";
import {
  answerActivity,
  findActivity,
  type ActivityCheck,
  type ActivityFacts,
} from "@/lib/views/activity-checks";
import { ALL_SKILLS } from "@/lib/skills";

/** The first check the best match calls for, as `skill:<id>` or `tool:<id>`. */
function firstCheck(query: string, locale: "en" | "it"): string {
  const found = findActivity(query, locale);
  if (found.kind !== "match") return found.kind;
  const check = found.entries[0]?.checks[0];
  return check
    ? `${check.kind}:${check.kind === "skill" ? check.skill : check.tool}`
    : "";
}

describe("a plain-language activity finds its check", () => {
  it.each([
    ["climb the wall", "en", "skill:athletics"],
    ["arrampicarmi sul muro", "it", "skill:athletics"],
    ["swim across the river", "en", "skill:athletics"],
    ["nuotare controcorrente", "it", "skill:athletics"],
    ["jump the gap", "en", "skill:athletics"],
    ["saltare il crepaccio", "it", "skill:athletics"],
    ["hide behind the crates", "en", "skill:stealth"],
    ["nascondermi", "it", "skill:stealth"],
    ["sneak past the guards", "en", "skill:stealth"],
    ["passare di soppiatto", "it", "skill:stealth"],
    ["lie to the captain", "en", "skill:deception"],
    ["mentire alla guardia", "it", "skill:deception"],
    ["persuade the mayor", "en", "skill:persuasion"],
    ["convincerlo ad aiutarci", "it", "skill:persuasion"],
    ["intimidate the thug", "en", "skill:intimidation"],
    ["minacciare il prigioniero", "it", "skill:intimidation"],
    ["search for traps", "en", "skill:perception"],
    ["cercare trappole", "it", "skill:perception"],
    ["recall what I know about this", "en", "skill:arcana"],
    ["ricordare la storia del regno", "it", "skill:history"],
    ["track the wolves", "en", "skill:survival"],
    ["seguire le tracce", "it", "skill:survival"],
    ["pick the lock", "en", "tool:thieves-tools"],
    ["scassinare la serratura", "it", "tool:thieves-tools"],
    ["force the door open", "en", "skill:athletics"],
    ["sfondare la porta", "it", "skill:athletics"],
    ["balance on the ledge", "en", "skill:acrobatics"],
    ["restare in equilibrio", "it", "skill:acrobatics"],
    ["escape the grapple", "en", "skill:athletics"],
    ["liberarmi dalla presa", "it", "skill:athletics"],
  ] as const)("«%s» (%s) → %s", (query, locale, expected) => {
    expect(firstCheck(query, locale)).toBe(expected);
  });

  it("ignores case and accents", () => {
    expect(firstCheck("ARRAMPICARMI", "it")).toBe("skill:athletics");
    expect(firstCheck("tenermi in equilìbrio", "it")).toBe("skill:acrobatics");
  });

  it("recalling lore offers every knowledge skill", () => {
    const found = findActivity("recall lore", "en");
    expect(found.kind).toBe("match");
    if (found.kind !== "match") return;
    const skills = found.entries[0]?.checks.map((check) =>
      check.kind === "skill" ? check.skill : check.tool
    );
    expect(skills).toEqual(["arcana", "history", "nature", "religion"]);
  });

  it("an unknown activity falls back to the skill list", () => {
    expect(findActivity("xyzzy plugh", "en")).toEqual({ kind: "skill-list" });
    expect(findActivity("   ", "it")).toEqual({ kind: "skill-list" });
  });

  it("the more specific phrase ranks first", () => {
    const found = findActivity("disarm the trap", "en");
    expect(found.kind === "match" && found.entries[0]?.id).toBe("pick-lock");
  });
});

describe("the activity catalogue", () => {
  const skillIds = new Set(ALL_SKILLS.map((skill) => skill.id));

  it.each(ACTIVITY_CHECKS.map((entry) => [entry.id, entry] as const))(
    "%s names real skills and SRD spells, with phrases in both languages",
    (_id, entry) => {
      for (const check of entry.checks) {
        if (check.kind === "skill")
          expect(skillIds.has(check.skill), check.skill).toBe(true);
      }
      for (const spell of entry.helpers?.spells ?? []) {
        expect(spell in spellsEn, spell).toBe(true);
      }
      expect(entry.phrases.en.length).toBeGreaterThan(0);
      expect(entry.phrases.it.length).toBeGreaterThan(0);
    }
  );
});

describe("the answer for one activity", () => {
  const facts: ActivityFacts = {
    skills: [
      { id: "athletics", bonus: 5, dieAdjustments: [] },
      {
        id: "stealth",
        bonus: 7,
        dieAdjustments: [{ op: "add", die: "1d4", source: "guidance" }],
      },
    ] as unknown as ActivityFacts["skills"],
    abilityCheckBonus: { STR: 3, DEX: 4, CON: 1, INT: 0, WIS: 2, CHA: -1 },
    toolBonus: { "thieves-tools": 6 },
    castable: new Set(["spider-climb"]),
    speeds: { climb: 30 },
    anyCheckDice: [],
    rollStateFor: () => ({ state: "none", sources: [], situational: [] }),
  };
  const entry = (id: string) => {
    const found = ACTIVITY_CHECKS.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`no activity ${id}`);
    return found;
  };

  it("reads a skill's bonus and its dice from the sheet's own row", () => {
    const answer = answerActivity(entry("hide"), facts);
    expect(answer.checks[0]).toMatchObject({ bonus: 7 });
    expect(answer.checks[0]?.dieAdjustments).toHaveLength(1);
  });

  it("a tool check uses the tool bonus, else the ability check", () => {
    expect(answerActivity(entry("pick-lock"), facts).checks[0]?.bonus).toBe(6);
    const noTool = { ...facts, toolBonus: {} };
    expect(answerActivity(entry("pick-lock"), noTool).checks[0]?.bonus).toBe(4);
  });

  it("names the helping spells, marking the ones this character can cast", () => {
    const answer = answerActivity(entry("climb"), facts);
    expect(answer.spells).toContainEqual({ id: "spider-climb", castable: true });
    expect(answer.spells).toContainEqual({ id: "guidance", castable: false });
  });

  it("a climbing speed is a helper: no check needed to climb", () => {
    expect(answerActivity(entry("climb"), facts).speed).toEqual({
      kind: "climb",
      feet: 30,
    });
    expect(answerActivity(entry("swim"), facts).speed).toBeUndefined();
  });

  it("a check the catalogue names but the sheet lacks still answers, from the ability", () => {
    const check: ActivityCheck = { kind: "skill", skill: "arcana" };
    const answer = answerActivity({ ...entry("recall-lore"), checks: [check] }, facts);
    expect(answer.checks[0]?.bonus).toBe(0);
  });
});
