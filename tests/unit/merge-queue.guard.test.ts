/// <reference types="node" />
/**
 * Guard: the merge queue on main can run every check it requires.
 *
 * The queue builds each entry on a temporary branch and waits for the required checks
 * there; a workflow without the `merge_group` trigger never reports, and the queue
 * stalls forever. A job whose `if:` names only `pull_request` is skipped in the queue
 * and so checks nothing. This guard reads ci.yml (the queue's required checks) and fails
 * on either.
 *
 * Blind spot: it reads the YAML text; a job gated through an expression it cannot see
 * (a reusable workflow) is not checked.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const CI = readFileSync(join(__dirname, "..", "..", ".github/workflows/ci.yml"), "utf8");

describe("the merge queue can run CI's checks", () => {
  it("ci.yml runs on merge_group", () => {
    const on = CI.slice(CI.indexOf("\non:"), CI.indexOf("\npermissions:"));
    expect(on).toMatch(/^\s+merge_group:/m);
  });

  it("no CI job is skipped in the queue by an if: that ignores merge_group", () => {
    const gated = [...CI.matchAll(/^ {4}if: (.*)$/gm)].map((m) => m[1] ?? "");
    const skippable = gated.filter(
      (condition) => !condition.includes("merge_group") && condition !== "always()"
    );
    expect(skippable).toEqual([]);
  });
});

/**
 * scripts/merge-pr.sh waits for the one check main's ruleset requires, `CI gate`, by name.
 * The gate passes only when every other CI job succeeded, so a job left out of its
 * `needs` would merge unchecked.
 */
describe("merge-pr.sh waits for CI's real check names", () => {
  const script = readFileSync(join(__dirname, "..", "..", "scripts/merge-pr.sh"), "utf8");
  const required = [
    ...script
      .slice(
        script.indexOf("REQUIRED=("),
        script.indexOf(")\n", script.indexOf("REQUIRED=("))
      )
      .matchAll(/"([^"]+)"/g),
  ].map((m) => m[1] ?? "");
  const jobIds = [
    ...CI.slice(CI.indexOf("\njobs:\n")).matchAll(/^ {2}([\w-]+):\n/gm),
  ].map((m) => m[1] ?? "");
  const gate = CI.slice(CI.indexOf("\n  gate:\n"));
  const needs = (/^ {4}needs: \[(.+)\]$/m.exec(gate)?.[1] ?? "").split(", ");

  it("requires only the CI gate", () => {
    expect(required).toEqual(["CI gate"]);
    expect(gate).toMatch(/^ {4}name: CI gate$/m);
  });

  it("the gate waits for every other CI job and runs even when one fails", () => {
    expect([...needs].sort()).toEqual(jobIds.filter((id) => id !== "gate").sort());
    expect(gate).toMatch(/^ {4}if: always\(\)$/m);
  });
});

describe("lockstep-merge.sh works under the up-to-date rule", () => {
  const script = readFileSync(
    join(__dirname, "..", "..", "scripts/lockstep-merge.sh"),
    "utf8"
  );

  it("brings a branch that is behind up to date instead of stopping", () => {
    expect(script).toContain("gh pr update-branch");
    expect(script).not.toMatch(/is behind main: rebase it first/);
  });

  it("verifies the pair again when main moves, a bounded number of times", () => {
    expect(script).toMatch(/for _ in 1 2 3 4; do\n\s+if round; then/);
  });
});
