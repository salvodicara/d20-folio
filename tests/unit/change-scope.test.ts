/**
 * The change scope decides which CI steps a pull request may skip. It must fail
 * closed: anything it does not recognise as documentation runs everything.
 */
import { describe, expect, it } from "vitest";
import { changeScope, scopeOutput } from "../../scripts/ci/change-scope";

describe("changeScope", () => {
  it("calls a change docs-only when every path is under docs/, a root .md or .changeset/", () => {
    expect(changeScope(["docs/VISION.md", "README.md", ".changeset/x.md"]).docsOnly).toBe(
      true
    );
    expect(changeScope(["docs/architecture/module-map.html"]).docsOnly).toBe(true);
  });

  it("is not docs-only when any path is code, config, or a nested .md", () => {
    expect(changeScope(["docs/VISION.md", "src/main.tsx"]).docsOnly).toBe(false);
    expect(changeScope(["packages/folio-core/README.md"]).docsOnly).toBe(false);
    expect(changeScope([".github/workflows/ci.yml"]).docsOnly).toBe(false);
    expect(changeScope(["docs/../src/x.ts"]).docsOnly).toBe(false);
  });

  it("fails closed on an empty or blank list", () => {
    expect(changeScope([]).docsOnly).toBe(false);
    expect(changeScope(["", "  "]).docsOnly).toBe(false);
  });

  it("needs a branch Verify only for app code, e2e tests, Playwright config or the pack", () => {
    expect(changeScope(["src/lib/compute.ts"]).needsBranchVerify).toBe(true);
    expect(changeScope(["tests/e2e/fight-smoke.spec.ts"]).needsBranchVerify).toBe(true);
    expect(changeScope(["playwright.config.ts"]).needsBranchVerify).toBe(true);
    expect(changeScope(["playwright.pack.config.ts"]).needsBranchVerify).toBe(true);
    expect(changeScope(["content-pack"]).needsBranchVerify).toBe(true);
    expect(
      changeScope(["tests/unit/x.test.ts", "scripts/merge-pr.sh"]).needsBranchVerify
    ).toBe(false);
    expect(changeScope(["docs/VISION.md"]).needsBranchVerify).toBe(false);
  });

  it("prints GitHub step outputs", () => {
    expect(scopeOutput(changeScope(["README.md"]))).toBe(
      "docs_only=true\nneeds_branch_verify=false\n"
    );
  });
});
