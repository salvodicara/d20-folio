/**
 * The CI gate (scripts/ci/gate.sh), main's one required check, and the docs-only fast
 * path it judges. A step skipped on purpose for a docs-only pull request leaves its job
 * "success", so the gate passes; a job skipped, cancelled or failed fails the gate.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const CI = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");

function gate(...results: string[]): number | null {
  return spawnSync("bash", [join(ROOT, "scripts/ci/gate.sh"), ...results], {
    encoding: "utf8",
  }).status;
}

/** The step blocks of one job, keyed by step name. */
function steps(jobId: string): Map<string, string> {
  const start = CI.indexOf(`\n  ${jobId}:\n`);
  const end = CI.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  const job = end === -1 ? CI.slice(start) : CI.slice(start, start + 1 + end);
  const blocks = job.split(/\n {6}- /).slice(1);
  return new Map(
    blocks.map((b) => [/name: (.+)/.exec(b)?.[1] ?? b.split("\n")[0] ?? "", b])
  );
}

const DOCS_SKIP = "steps.scope.outputs.docs_only != 'true'";

describe("the CI gate", () => {
  it("a job whose install a docs-only run skips caches pnpm only when it installs", () => {
    // setup-node's own cache saves after every job. When the install was skipped on a
    // cold cache, the store folder does not exist and that save fails the job.
    const jobs = [...CI.matchAll(/^ {2}([\w-]+):$/gm)].map((m) => m[1] ?? "");
    for (const job of jobs) {
      const blocks = [...steps(job).values()];
      const install = blocks.find((b) => b.includes("pnpm install"));
      if (!install?.includes(DOCS_SKIP)) continue;
      const setupNode = blocks.find((b) => b.includes("actions/setup-node"));
      expect(setupNode, `${job}: setup-node`).not.toMatch(/cache:/);
      const cache = blocks.find(
        (b) => b.includes("actions/cache") && b.includes("pnpm-store")
      );
      expect(cache, `${job}: a pnpm-store cache step`).toContain(DOCS_SKIP);
    }
  });

  it("passes when every job succeeded, including jobs whose docs-only steps were skipped", () => {
    expect(gate("success", "success", "success", "success")).toBe(0);
  });

  it("fails when a job was skipped, cancelled or failed, or when there is nothing to judge", () => {
    expect(gate("success", "skipped")).toBe(1);
    expect(gate("cancelled", "success")).toBe(1);
    expect(gate("success", "failure")).toBe(1);
    expect(gate()).toBe(1);
  });

  it("no CI job can be skipped as a whole: only the gate has a job-level if", () => {
    const jobIfs = [...CI.matchAll(/^ {4}if: (.*)$/gm)].map((m) => m[1]);
    const gated = [
      ...CI.matchAll(/^ {2}([\w-]+):\n(?:(?! {2}[\w-]+:\n)[\s\S])*?^ {4}if: /gm),
    ];
    expect(gated.map((m) => m[1])).toEqual(["gate"]);
    expect(jobIfs).toEqual(["always()"]);
  });
});

describe("the docs-only fast path", () => {
  it("never skips the unit suite, the formatting check or the partition guards", () => {
    expect(steps("unit").get("Unit tests")).not.toContain("docs_only");
    expect(
      steps("static").get("Formatting (the files this change touches)")
    ).not.toContain("docs_only");
    expect(
      steps("build").get("Partition guards (against the pack's private list)")
    ).not.toContain("docs_only");
  });

  it("runs the pack-name guard with the partition guards, on every pull request", () => {
    expect(
      steps("build").get("Partition guards (against the pack's private list)")
    ).toContain("tests/unit/pack-name-leak.guard.test.ts");
  });

  it("skips the heavy steps only through the change scope", () => {
    for (const [job, name] of [
      ["static", "Typecheck"],
      ["build", "Build"],
      ["build", "Rules tests (emulator)"],
      ["design-rules", "Design rules"],
    ] as const) {
      expect(steps(job).get(name), `${job} › ${name}`).toContain(DOCS_SKIP);
    }
  });
});
