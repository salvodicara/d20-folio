/**
 * Gruppo's «L'ultima volta» (parity gap 16): the newest played evening, told as the Diario
 * tells it — the evening's own text, else the old session page of the same day — so the
 * card and «Leggi tutto» show the same session.
 */
import { oldPageTitle } from "@/domains/chronicle/diary-view";
import {
  dayKey,
  dayOfLog,
  type SessionLog,
} from "@/features/campaigns/useSessionReports";
import type { SessionLogDoc } from "@/types/campaign";

export interface LastTimeRecap {
  /** The evening's play log id: «Leggi tutto» opens it in the Diario. */
  id: string;
  day: Date;
  /** The old session page's own name for that day, when the table gave it one. */
  title?: string;
  /** The evening's text, else its old page's; empty when nobody wrote one. */
  text: string;
}

/** `evenings` newest first, as the session log lists them; an evening with no line
 *  was never played (the Diario skips it too). `legacy` the old session pages. */
export function lastTimeRecap(
  evenings: readonly SessionLog[],
  legacy: readonly SessionLogDoc[]
): LastTimeRecap | null {
  const latest = evenings.find((e) => e.items.length > 0);
  if (!latest) return null;
  const day = dayOfLog(latest.id) ?? new Date(latest.lastAt);
  const page = legacy.find((s) => dayKey(s.date) === dayKey(day));
  const title = oldPageTitle(page?.label ?? "");
  return {
    id: latest.id,
    day,
    ...(title ? { title } : {}),
    text: (latest.notes ?? page?.notes ?? "").trim(),
  };
}
