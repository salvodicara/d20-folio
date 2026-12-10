/**
 * What a pull request touches, for CI to decide what it may skip.
 *
 * - `docsOnly`: every changed path is documentation (under `docs/`, a `.md` file at the
 *   repository root, or under `.changeset/`). CI then skips the steps that cannot read
 *   documentation (typecheck, lint, builds, emulator and browser tests). It fails
 *   closed: an empty list, a blank line or a path with `..` counts as code.
 * - `needsBranchVerify`: the change can alter what the end-to-end suite sees (app code,
 *   e2e tests, a Playwright config, or the content pack), so a branch Verify is worth
 *   dispatching before the merge. Verify on main always runs.
 *
 * CLI: `git diff --name-only <base> HEAD | node scripts/ci/change-scope.ts`, which
 * prints `docs_only=…` and `needs_branch_verify=…` lines for `$GITHUB_OUTPUT`.
 */
import { readFileSync } from "node:fs";

export interface ChangeScope {
  docsOnly: boolean;
  needsBranchVerify: boolean;
}

const DOC_PATH = /^(docs\/.+|[^/]+\.md|\.changeset\/.+)$/;
const E2E_PATH =
  /^(src\/.+|tests\/e2e\/.+|playwright(\.[\w-]+)?\.config\.ts|content-pack(\/.*)?)$/;

function isDoc(path: string): boolean {
  return DOC_PATH.test(path) && !path.split("/").includes("..");
}

export function changeScope(paths: readonly string[]): ChangeScope {
  const clean = paths.map((p) => p.trim());
  const known = clean.length > 0 && clean.every((p) => p !== "");
  return {
    docsOnly: known && clean.every(isDoc),
    needsBranchVerify: !known || clean.some((p) => E2E_PATH.test(p)),
  };
}

export function scopeOutput(scope: ChangeScope): string {
  return `docs_only=${String(scope.docsOnly)}\nneeds_branch_verify=${String(scope.needsBranchVerify)}\n`;
}

if (import.meta.url === `file://${process.argv[1] ?? ""}`) {
  const lines = readFileSync(0, "utf8")
    .split("\n")
    .filter((line, i, all) => line !== "" || i < all.length - 1);
  process.stdout.write(scopeOutput(changeScope(lines)));
}
