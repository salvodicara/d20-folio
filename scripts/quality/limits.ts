/**
 * The code-quality limits CI enforces (reset plan, 2026-12-10: small functions, no
 * duplication, no dead exports). New code must stay inside them. Code that broke
 * them before the limits existed is listed in `scripts/quality/baseline/`, a
 * baseline that may only go down (`ratchet.ts`).
 *
 * The numbers follow common practice: SonarQube flags a cognitive complexity above
 * 15, and most style guides keep a function to one screen.
 */

/** Lines of code in one function, blank lines and comments not counted. */
export const MAX_FUNCTION_LINES = 60;

/** Cyclomatic complexity of one function (ESLint's `complexity`). */
export const MAX_COMPLEXITY = 15;

/** Lines of code in one file, blank lines and comments not counted. */
export const MAX_FILE_LINES = 400;

/** The smallest copied block jscpd reports, in tokens (about 8 to 10 lines). */
export const MIN_CLONE_TOKENS = 70;

/** Production code the size and copy limits cover; tests and test setup are left out. */
export const SOURCE_GLOBS = [
  "src/**/*.{ts,tsx}",
  "functions/src/**/*.ts",
  "scripts/**/*.{ts,mjs}",
];

/** Never measured: tests, test setup and generated declarations. */
export const IGNORED_GLOBS = [
  "**/*.test.ts",
  "**/*.test.tsx",
  "src/test/**",
  "**/*.d.ts",
  "**/*.d.mts",
];

/** Catalogue data: long tables are data, not code, so the file-length limit skips them. */
export const DATA_GLOBS = ["src/data/**", "src/i18n/**"];
