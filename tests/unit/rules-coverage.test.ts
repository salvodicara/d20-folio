/**
 * Rules coverage checks: each top-level describe below was once its own file and
 * keeps that file's name. `pnpm rules:coverage` and `pnpm rules:played` select
 * one of them with `-t`. Each block keeps its own fixtures inside its describe.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classFeatureIndex } from "@/data/classes";
import { getFeat } from "@/data/feats";
import { getRace } from "@/data/races";
import { SRD_SPELLS_LEVEL1 } from "@/data/spells/level1";
import { SRD_SPELLS_LEVEL8 } from "@/data/spells/level8";
import { SRD_SPELLS_LEVEL9 } from "@/data/spells/level9";
import { SRD_CARRIED } from "./__helpers__/class-feature-coverage";
import {
  aScreenCalls,
  gapsAScreenNowCalls,
  GENERATED_DOC,
  renderCoverageDoc,
} from "./__helpers__/coverage-report";
import {
  type CoverageVerdict,
  packVerdicts,
  PUBLIC_VERDICTS,
  shownVerdict,
} from "./__helpers__/coverage-verdicts";
import { GLOSSARY } from "./__helpers__/glossary-coverage";
import {
  playedCoverage,
  playedCoverageMarkdown,
  type PlayedSurvey,
} from "./__helpers__/played-coverage";
import { ENGINE_OWNED_SPELLS as ENGINE_OWNED } from "./__helpers__/rules-coverage";

/**
 * The class-feature coverage rule (`__helpers__/class-feature-coverage.ts`, shared
 * with the pack's twin) treats some features as carried by a sibling; each one it
 * names must exist and be public. The counts themselves are rendered by
 * `pnpm rules:coverage`, not pinned in a committed doc.
 */
describe("rules-coverage-class-features", () => {
  describe("the class-feature coverage rule", () => {
    it("every carried feature exists and is public", () => {
      for (const id of Object.keys(SRD_CARRIED)) {
        expect(classFeatureIndex.get(id)?.source, id).toBe("SRD");
      }
    });
  });
});

/**
 * The generated rules coverage page is written on demand from the code and the tests
 * (`pnpm rules:coverage`) and is not committed: a count lives in one place, and two PRs
 * that change a verdict never collide on it. This test fails when a glossary entry
 * claims «modeled» without a test, or when a screen now calls what a gap waits for
 * (the gap may be closed: review it).
 */
describe("rules-coverage-generated", () => {
  describe("the generated rules coverage page", () => {
    it("renders (`pnpm rules:coverage` writes it to disk)", () => {
      const page = renderCoverageDoc();
      if (process.env.WRITE_COVERAGE) writeFileSync(GENERATED_DOC, page);
      expect(page).toContain("## Rules Glossary");
    });

    it("every modeled glossary entry names a test, and every test it names exists", () => {
      for (const entry of GLOSSARY) {
        if (entry.status === "modeled")
          expect(entry.evidence.length, entry.entry).toBeGreaterThan(0);
        for (const file of entry.evidence)
          expect(existsSync(`tests/unit/${file}`), `${entry.entry}: ${file}`).toBe(true);
        if (entry.status === "gap")
          expect(entry.gaps?.length, entry.entry).toBeGreaterThan(0);
      }
    });

    it("no gap waits for a function a screen already calls", () => {
      expect(gapsAScreenNowCalls()).toEqual([]);
    });
  });
});

/**
 * For what the owner's groups actually play (the played-content survey's catalogue
 * ids), what each entry DECLARES, on the same rules as the coverage rows
 * (`__helpers__/rules-coverage.ts`). Declared, not proven: the proven class comes from
 * conformance cases through the functions a screen calls (the next step). Pure counting over public ids
 * here; the report run reads a real survey (see `playedCoverageMarkdown`).
 */
describe("rules-coverage-played", () => {
  const survey = {
    format: "d20-folio-played-content-survey-v1",
    characters: 3,
    classLevels: { "rogue:3": 2, "fighter:1": 1 },
    subclasses: { "rogue:thief": 1 },
    species: { dwarf: 1 },
    features: { alert: 1, "boon-of-dimensional-travel": 1, "no-such-feature": 1 },
    customFeatures: 0,
    upcoming: { "rogue-cunning-strike": 2 },
    unreadable: {},
  };

  const row = (section: string, id: string) =>
    playedCoverage(survey)
      .find((s) => s.title === section)
      ?.rows.find((r) => r.id === id);

  describe("the played-content coverage view", () => {
    it("counts a class feature for every character at or above its level", () => {
      expect(row("Class features held", "rogue-sneak-attack")).toMatchObject({
        characters: 2,
      });
      expect(row("Class features held", "fighter-second-wind")).toMatchObject({
        characters: 1,
      });
      // Level 5's feature is not held at level 3.
      expect(row("Class features held", "rogue-uncanny-dodge")).toBeUndefined();
    });

    it("includes the subclass features held at the class's level", () => {
      expect(row("Class features held", "rogue-thief-fast-hands")).toMatchObject({
        characters: 1,
      });
    });

    it("judges a feat by its own effect, and says an unknown id is missing", () => {
      expect(row("Feats and picked features", "alert")?.coverage).toBe("auto");
      expect(
        row("Feats and picked features", "boon-of-dimensional-travel")?.coverage
      ).toBe("reference");
      expect(row("Feats and picked features", "no-such-feature")?.coverage).toBe(
        "missing"
      );
    });

    it("lists each species trait and the features of the next four levels", () => {
      const dwarf = playedCoverage(survey)
        .find((s) => s.title === "Species traits")
        ?.rows.filter((r) => r.id.startsWith("dwarf:"));
      expect(dwarf?.length).toBeGreaterThan(0);
      expect(row("Next four levels", "rogue-cunning-strike")).toMatchObject({
        characters: 2,
      });
    });

    it("writes a markdown table with a plain legend", () => {
      const md = playedCoverageMarkdown(survey);
      expect(md).toContain("| Entry | Id | Characters | Code-checked | Declared |");
      expect(md).toContain(
        "Unproven: nobody has checked it against the code with a test to cite."
      );
    });
  });

  // The report run (never in CI): PLAYED_SURVEY=<survey output> PLAYED_REPORT=<file>.
  // Its output names pack entries, so it is written outside the repository only.
  const input = process.env.PLAYED_SURVEY;
  const output = process.env.PLAYED_REPORT;
  describe.runIf(Boolean(input && output))("the played-content report", () => {
    it("writes the report for a real survey", () => {
      const text = readFileSync(input ?? "", "utf8");
      // Pack verdicts are local input too (PLAYED_VERDICTS, a JSON list).
      const extra = process.env.PLAYED_VERDICTS
        ? (JSON.parse(
            readFileSync(process.env.PLAYED_VERDICTS, "utf8")
          ) as CoverageVerdict[])
        : [];
      writeFileSync(
        output ?? "",
        playedCoverageMarkdown(
          JSON.parse(text.slice(text.indexOf("{"))) as PlayedSurvey,
          extra
        )
      );
    });
  });
});

/**
 * The spell coverage rule (`__helpers__/rules-coverage.ts`) counts the engine-owned
 * spells as 1-tap; each id it names must be a public spell. The counts themselves are
 * rendered by `pnpm rules:coverage`, not pinned in a committed doc.
 */
describe("rules-coverage-spells", () => {
  describe("the spell coverage rule", () => {
    it("every engine-owned id names a public spell", () => {
      const ids = new Set(
        SRD_SPELLS_LEVEL9.concat(SRD_SPELLS_LEVEL8, SRD_SPELLS_LEVEL1).map((s) => s.id)
      );
      for (const id of ENGINE_OWNED) expect(ids.has(id), id).toBe(true);
    });
  });
});

/**
 * The code-checked verdicts beside what the data declares: the played-content view
 * shows a declared effect no screen applies as what it is (missing, by hand), never
 * as automatic. Acceptance rows (coordinator, 2026-11-12; the rules lane's audit after
 * #1097): Reliable Talent is by hand (the table's checks), Aura of Protection reaches
 * the allies, Memorize Spell is automatic; an entry nobody checked reads «unproven».
 * Public SRD ids only in the verdicts file.
 */
describe("rules-coverage-verdicts", () => {
  const survey = {
    classLevels: { "rogue:11": 1, "paladin:6": 1, "wizard:5": 1 },
    subclasses: {},
    species: {},
    features: { "savage-attacker": 1 },
    upcoming: {},
  };

  const held = (extra: readonly CoverageVerdict[] = []) =>
    playedCoverage(survey, extra).find((s) => s.title === "Class features held")?.rows ??
    [];
  const of = (id: string, extra?: readonly CoverageVerdict[]) =>
    held(extra).find((row) => row.id === id);
  const feat = (id: string) =>
    playedCoverage(survey)
      .find((s) => s.title === "Feats and picked features")
      ?.rows.find((row) => row.id === id);

  /**
   * True when a screen on the base branch (the PR's base in CI, else origin/main) already
   * calls `fn`, or when the base cannot be read. A pack row due a re-check then names a
   * change that landed: the two repos cannot merge together, so main is warned, not broken,
   * and the row is settled in the pack. Only the change that adds the call fails here.
   */
  function landedOnBase(fn: string): boolean {
    const base = `origin/${process.env.GITHUB_BASE_REF || "main"}`;
    try {
      execFileSync("git", ["grep", "-q", "-w", "-e", fn, base, "--", "src/*.tsx"], {
        stdio: "ignore",
      });
      return true;
    } catch (error) {
      // git grep exits 1 for "not found"; anything else (no such ref) reads as landed.
      return (error as { status?: number }).status !== 1;
    }
  }

  describe("code-checked verdicts in the played-content view", () => {
    it("the acceptance rows read the code's truth, not the declaration", () => {
      expect(feat("savage-attacker")).toMatchObject({
        coverage: "auto",
        verdict: "by-hand",
      });
      expect(of("paladin-aura-of-protection")?.verdict).toBe("auto");
      expect(of("wizard-memorize-spell")).toMatchObject({
        coverage: "reference",
        verdict: "auto",
      });
    });

    it("an entry nobody checked is unproven, never automatic", () => {
      const checked = new Set(PUBLIC_VERDICTS.map((v) => v.id));
      const unchecked = held().find((row) => !checked.has(row.id));
      expect(unchecked, "an unchecked held feature").toBeDefined();
      expect(unchecked?.verdict).toBe("unproven");
    });

    it("verdicts given at run time (the pack's) join the public ones", () => {
      const extra = [
        {
          id: "wizard-scholar",
          verdict: "by-hand" as const,
          evidence: [],
          packEvidence: ["p.test.ts"],
        },
      ];
      expect(of("wizard-scholar", extra)?.verdict).toBe("by-hand");
    });

    it("the report leads with the code-checked column and flags a declaration that overclaims", () => {
      const md = playedCoverageMarkdown(survey);
      expect(md).toContain("| Entry | Id | Characters | Code-checked | Declared |");
      expect(md).toMatch(
        /\| savage-attacker \| \d+ \| By hand \([^|]*\) \| Declared auto ⚠ \|/
      );
    });
  });

  describe("the public verdicts file", () => {
    it("names public SRD entries only", () => {
      for (const { id } of PUBLIC_VERDICTS) {
        // A species trait is `<species>:<trait>`: the species is public, the trait its own.
        const [raceId = "", traitId] = id.split(":");
        const source = traitId
          ? getRace(raceId)?.traits.some((t) => t.id === traitId)
            ? getRace(raceId)?.source
            : undefined
          : (classFeatureIndex.get(id)?.source ?? getFeat(id)?.source);
        expect(source, id).toBe("SRD");
      }
    });

    it("an auto or by-hand verdict names a test; every test it names exists and runs", () => {
      for (const v of PUBLIC_VERDICTS) {
        if (v.verdict === "auto" || v.verdict === "by-hand")
          expect(v.evidence.length, v.id).toBeGreaterThan(0);
        for (const file of v.evidence) {
          const where = `tests/unit/${file}`;
          expect(existsSync(where), `${v.id}: ${file}`).toBe(true);
          // Skipped, left to do, or expected to fail: it proves nothing.
          const idle = /\.(skip|todo)\(|\bit\.fails\(/.test(readFileSync(where, "utf8"));
          expect(idle, `${v.id}: ${file} skips or expects a failure`).toBe(false);
        }
      }
    });

    it("a verdict waiting on a change names what a screen will call; none is due a re-check", () => {
      for (const v of PUBLIC_VERDICTS) {
        if (v.until) expect(v.waitsFor?.length, v.id).toBeGreaterThan(0);
        expect(shownVerdict(v, aScreenCalls), `${v.id}: re-check it`).not.toBe(
          "re-check"
        );
      }
    });

    // The pack's own file (composed builds only). Its messages name a row by its index,
    // never its id: a pack id must not reach a CI log. A re-check fails only the change
    // that adds the waited-for call; once that call is on the base it is a warning.
    it("the pack's verdicts cite pack tests that exist and run, and no change here adds a call one waits for", () => {
      packVerdicts().forEach((v, i) => {
        const row = `pack verdict ${i + 1}`;
        for (const file of v.packEvidence ?? []) {
          const where = `content-pack/tests/unit/${file}`;
          expect(existsSync(where), `${row}: a cited pack test is missing`).toBe(true);
          const idle = /\.(skip|todo)\(|\bit\.fails\(/.test(readFileSync(where, "utf8"));
          expect(idle, `${row}: a cited pack test skips`).toBe(false);
        }
        for (const file of v.evidence)
          expect(
            existsSync(`tests/unit/${file}`),
            `${row}: a cited test is missing`
          ).toBe(true);
        if (v.until)
          expect(
            v.waitsFor?.length ?? 0,
            `${row}: until without waitsFor`
          ).toBeGreaterThan(0);
        if (shownVerdict(v, aScreenCalls) !== "re-check") return;
        const added = (v.waitsFor ?? [])
          .filter(aScreenCalls)
          .filter((fn) => !landedOnBase(fn));
        if (added.length === 0)
          console.warn(`${row}: due a re-check in the pack (a waited-for call landed)`);
        expect(
          added.length,
          `${row}: this change adds a call it waits for: settle it`
        ).toBe(0);
      });
    });

    it("a verdict with no test reads unproven; a landed change reads re-check", () => {
      const auto = { id: "x", verdict: "auto" as const, evidence: [] };
      expect(shownVerdict(auto, () => false)).toBe("unproven");
      expect(shownVerdict({ ...auto, evidence: ["a.test.ts"] }, () => false)).toBe(
        "auto"
      );
      expect(shownVerdict({ ...auto, packEvidence: ["p.test.ts"] }, () => false)).toBe(
        "auto"
      );
      const none = { id: "y", verdict: "missing" as const, evidence: [] };
      expect(shownVerdict(none, () => false)).toBe("missing");
      const waiting = { ...none, waitsFor: ["useZ"] };
      expect(shownVerdict(waiting, (fn) => fn === "useZ")).toBe("re-check");
    });
  });
});
