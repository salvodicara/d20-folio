/**
 * Reports the stored turn values this build does not know (a value a newer build wrote):
 * one console warning and one diagnostics breadcrumb per value, once per page load. The
 * codec drops these values and calls this; the memory of what was reported lives here,
 * so a test can start from a fresh page load without reloading the module graph.
 */
import { diagnosticsLog } from "@/lib/diagnostics/logger";

const reported = new Set<string>();

/** Report each dropped path the first time this page load meets it. */
export function reportUnknownTurnValues(paths: readonly string[]): void {
  for (const path of paths) {
    if (reported.has(path)) continue;
    reported.add(path);
    console.warn(`[combat-state] dropped unknown turn value: ${path}`);
    diagnosticsLog("warn", "combat-state.unknown-turn-value", { path });
  }
}

/** Tests only: forget what was reported, as a fresh page load does. */
export function resetReportedTurnValues(): void {
  reported.clear();
}
