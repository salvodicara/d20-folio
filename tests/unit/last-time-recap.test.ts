/**
 * «L'ultima volta» on the new campaign page (parity gap 16): the evening the Diario opens
 * first, with its text resolved as the Diario resolves it — the evening's own text, else
 * the old session page of the same day — so the card and «Read all» show the same entry.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { lastTimeRecap } from "@/domains/chronicle/last-time-view";
import type { SessionLog } from "@/features/campaigns/useSessionReports";
import type { SessionLogDoc } from "@/types/campaign";

const line = {
  id: "i1",
  by: "u",
  at: 0,
  type: "event",
  event: { kind: "note", text: "x" },
};
const evening = (id: string, notes?: string, played = true): SessionLog => ({
  id,
  lastAt: 0,
  items: (played ? [line] : []) as SessionLog["items"],
  ...(notes === undefined ? {} : { notes }),
});

const page = (date: Date, notes: string, label = "Session 3"): SessionLogDoc => ({
  id: `page-${date.getTime()}`,
  date,
  label,
  notes,
  recapRequested: false,
  recapRequestedBy: null,
  recapRequestedAt: null,
  logs: {},
  generatedRecap: null,
  addedToChronicle: false,
});

describe("lastTimeRecap", () => {
  it("is the newest evening, dated, with its own text", () => {
    const recap = lastTimeRecap(
      [evening("2026-11-20", "  The party reached the gate.  "), evening("2026-11-13")],
      []
    );
    expect(recap).toEqual({
      id: "2026-11-20",
      day: new Date(2026, 10, 20),
      text: "The party reached the gate.",
    });
  });

  it("skips an evening with no line, as the Diario does", () => {
    const recap = lastTimeRecap(
      [evening("2026-11-27", undefined, false), evening("2026-11-20", "Played.")],
      []
    );
    expect(recap?.id).toBe("2026-11-20");
  });

  it("falls back to the old session page of the same day, and keeps its named title", () => {
    const recap = lastTimeRecap(
      [evening("2026-11-20")],
      [
        page(new Date(2026, 10, 20, 20), "Crossed the bridge.", "The bridge"),
        page(new Date(2026, 10, 13, 20), "Older page."),
      ]
    );
    expect(recap?.text).toBe("Crossed the bridge.");
    expect(recap?.title).toBe("The bridge");
  });

  it("the evening's own text wins over the old page's, even when emptied", () => {
    const legacy = [page(new Date(2026, 10, 20, 20), "Old text.")];
    expect(lastTimeRecap([evening("2026-11-20", "New text.")], legacy)?.text).toBe(
      "New text."
    );
    expect(lastTimeRecap([evening("2026-11-20", "")], legacy)?.text).toBe("");
  });

  it("an old page of another day lends nothing", () => {
    const legacy = [page(new Date(2026, 10, 13, 20), "Older page.")];
    expect(lastTimeRecap([evening("2026-11-20")], legacy)?.text).toBe("");
  });

  it("is null with no evening, even when old pages exist", () => {
    expect(lastTimeRecap([], [page(new Date(2026, 10, 20), "Old text.")])).toBeNull();
  });
});
