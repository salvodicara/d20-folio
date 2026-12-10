/**
 * A plain object read from unknown input (a stored document, a command payload): an
 * object that is not null and not an array. The one copy: the codecs read it too
 * (docs/architecture/2026-12-audit.md). Two readers that also accept arrays
 * (`combat-effect-io.ts`, `library-codec.ts`) keep their own, looser check.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
