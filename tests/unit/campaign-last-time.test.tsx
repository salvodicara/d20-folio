/**
 * Gruppo's «L'ultima volta» card (parity gap 16): the newest evening's date and a few
 * lines of its text, and «Read all» to the same evening in the Diario. No evening, no
 * card. The text is the table's shared session text: player and DM see the same card.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import type { SessionLog } from "@/features/campaigns/useSessionReports";
import type { SessionLogDoc } from "@/types/campaign";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

const data = vi.hoisted(() => ({
  evenings: [] as SessionLog[],
  legacy: [] as SessionLogDoc[],
  legacyFails: false,
}));

vi.mock("@/features/campaigns/session-log-source", () => ({
  sessionLogStoreFor: () => ({ recent: () => Promise.resolve(data.evenings) }),
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  listSessions: () =>
    data.legacyFails
      ? Promise.reject(new Error("offline"))
      : Promise.resolve(data.legacy),
}));

import { LastTimeCard } from "@/domains/chronicle/ui/LastTimeCard";

const played = (id: string, notes?: string): SessionLog => ({
  id,
  lastAt: 0,
  items: [
    { id: "i1", by: "u", at: 0, type: "event", event: { kind: "note", text: "x" } },
  ] as SessionLog["items"],
  ...(notes === undefined ? {} : { notes }),
});

afterEach(() => {
  cleanup();
  data.evenings = [];
  data.legacy = [];
  data.legacyFails = false;
});

describe("Gruppo's last-time card", () => {
  it("shows the newest evening's number, date and text", async () => {
    data.evenings = [
      played("2026-11-20", "The party **reached** the gate."),
      played("2026-11-13"),
    ];
    render(<LastTimeCard campaignId="c1" locale="en" onOpen={() => undefined} />);
    expect(await screen.findByRole("heading", { name: "Last time…" })).toBeTruthy();
    expect(screen.getByText(/Session 2/)).toBeTruthy();
    expect(screen.getByText(/November 20|20 November/)).toBeTruthy();
    expect(screen.getByText("reached")).toBeTruthy();
  });

  it("is not shown when no evening was played", async () => {
    const { container } = render(
      <LastTimeCard campaignId="c1" locale="en" onOpen={() => undefined} />
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(container.innerHTML).toBe("");
  });

  it("says so when the evening has no text yet", async () => {
    data.evenings = [played("2026-11-20")];
    render(<LastTimeCard campaignId="c1" locale="en" onOpen={() => undefined} />);
    expect(await screen.findByText("No notes for the last session yet.")).toBeTruthy();
  });

  it("«Read all» opens that same evening", async () => {
    data.evenings = [played("2026-11-20", "Text.")];
    const onOpen = vi.fn();
    render(<LastTimeCard campaignId="c1" locale="en" onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole("button", { name: "Read all" }));
    expect(onOpen).toHaveBeenCalledWith("2026-11-20");
  });

  it("a failed read of the old pages still shows the evening's own text", async () => {
    data.evenings = [played("2026-11-20", "Own text.")];
    data.legacyFails = true;
    render(<LastTimeCard campaignId="c1" locale="en" onOpen={() => undefined} />);
    expect(await screen.findByText("Own text.")).toBeTruthy();
  });
});
