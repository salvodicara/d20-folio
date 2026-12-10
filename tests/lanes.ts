/**
 * Test-lane manifest (R5 — docs/ARCHITECTURE.md).
 *
 * The unit suite runs in two Vitest projects:
 *
 *   • **fast** — `node` environment, jsdom-free. Pure-logic `.test.ts`
 *     (compute / grants / codec / smart-tracker / data). Seconds-per-file
 *     feedback; the lane to run while iterating (`pnpm test:fast`).
 *   • **slow** — `jsdom` environment. Every `.test.tsx` (render) PLUS the small
 *     set of `.test.ts` below that genuinely need a DOM (React hooks via
 *     `renderHook`, canvas, `localStorage`, `window`/`document` globals).
 *
 * `JSDOM_TS_TESTS` is the SINGLE source of truth for which `.test.ts` files are
 * DOM-bound: the fast project excludes them, the slow project includes them, and
 * `tests/unit/fast-lane.meta.test.ts` cross-checks that the fast lane imports no
 * React/jsdom — so a new DOM-bound `.test.ts` that lands in the fast lane fails
 * CI loudly rather than silently pulling jsdom into the fast lane.
 *
 * Paths are POSIX, repo-root-relative (Vitest matches globs against these).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

export const JSDOM_TS_TESTS: readonly string[] = [
  "tests/unit/account-export.test.ts",
  "tests/unit/character-io.test.ts",
  "tests/unit/collect-debug-context.test.ts",
  "tests/unit/compendium-deeplink.test.ts",
  "tests/unit/error-log.test.ts",
  "tests/unit/image-crop.test.ts",
  "tests/unit/overlay-history.test.ts",
  "tests/unit/palette-recents.test.ts",
  "tests/unit/report-open.test.ts",
  "tests/unit/shortcuts.test.ts",
  "tests/unit/ui-store.test.ts",
  "tests/unit/use-character-subscription.test.ts",
  "tests/unit/use-member-character-subscription.test.ts",
  "tests/unit/use-roster-selection.test.ts",
];

/**
 * DOM-bound `.test.ts` files among the content pack's suites
 * (`content-pack/tests/unit/`) — same single-source rule as
 * {@link JSDOM_TS_TESTS}; these run only in pack mode (vitest.config.ts).
 */
export const PACK_JSDOM_TS_TESTS: readonly string[] = [
  "content-pack/tests/unit/chronicle-dev-fixture.test.ts",
];

/**
 * Module mocks need a fresh module graph per file. The fast lane shares one graph per
 * worker (`isolate: false` in vitest.config.ts): loading the i18n catalogues and the
 * engine once per worker instead of once per file cuts its run from minutes to about
 * a minute. A file that replaces a module (`vi.mock`, `vi.doMock`, …) would leave its
 * fake in that shared graph, or find a module another file already loaded for real;
 * a spy or a fake clock left behind would change the next file. Such files run in
 * their own `fast-mocks` project, isolated as before.
 */
export const MODULE_MOCK_PATTERN =
  /\bvi\.(mock|doMock|unmock|doUnmock|resetModules|stubGlobal|stubEnv|spyOn|useFakeTimers|setSystemTime)\(/;

/** The fast-lane files that mock modules, read from their source (repo-root-relative). */
export function fastFilesWithModuleMocks(
  rootDir: string,
  files: readonly string[]
): string[] {
  return files.filter((file) =>
    MODULE_MOCK_PATTERN.test(readFileSync(path.join(rootDir, file), "utf8"))
  );
}
