/**
 * The Tesoro tab takes a coin move back from its own line in «Chi ha preso cosa», as
 * the classic treasury does from its ledger row: a confirmation that names the coins,
 * then the same reversal as the toast's undo (`undoTreasuryEntry`). A move already
 * taken back (from the toast) is never reversed a second time.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const undoWrites = vi.hoisted(() => [] as unknown[]);

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/features/campaigns/campaign-io", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/campaigns/campaign-io")>()),
  applyTreasuryDelta: () => Promise.resolve(),
  undoTreasuryEntry: (_id: string, entry: unknown) => {
    undoWrites.push(entry);
    return Promise.resolve();
  },
}));
vi.mock("@/domains/campaign/ui/use-party", () => ({ usePartyNames: () => ({}) }));
vi.mock("@/features/campaigns/chest-io", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/campaigns/chest-io")>()),
  subscribeToChest: () => () => {},
  subscribeToChestLog: () => () => {},
}));

import { undoCoinMove } from "@/domains/treasury/coin-undo";
import { TreasuryTab } from "@/domains/treasury/ui/TreasuryTab";
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc, TreasuryLogEntry } from "@/types/campaign";

const put: TreasuryLogEntry = {
  amount: 30,
  currency: "gp",
  type: "add",
  note: "",
  by: "ana",
  at: new Date("2026-12-01T20:00:00Z"),
};

const campaign = {
  id: "camp",
  name: "The Starless Keep",
  dmUid: "dm",
  members: ["dm", "ana"],
  memberDetails: {
    dm: { displayName: "Otto", characterId: null, role: "dm" },
    ana: { displayName: "Ana", characterId: null, role: "player" },
  },
  treasury: { pp: 0, gp: 50, ep: 0, sp: 0, cp: 0 },
  treasuryLog: [put],
} as unknown as CampaignDoc;

const store = () => useCampaignStore.getState().campaign;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  undoWrites.length = 0;
  useCampaignStore.setState({ campaign });
  useAuthStore.setState({ user: { uid: "ana" } } as never);
});

describe("undoing a coin move", () => {
  it("takes the coins back and drops the line, with one write", () => {
    expect(undoCoinMove("camp", put)).toBe(true);
    expect(store()?.treasury.gp).toBe(20);
    expect(store()?.treasuryLog).toHaveLength(0);
    expect(undoWrites).toEqual([put]);
  });

  it("a move already taken back (the toast, then the line) is reversed once", () => {
    undoCoinMove("camp", put);
    expect(undoCoinMove("camp", put)).toBe(false);
    expect(store()?.treasury.gp).toBe(20);
    expect(undoWrites).toHaveLength(1);
  });
});

describe("the Tesoro tab's history", () => {
  const renderTab = () =>
    render(<TreasuryTab campaign={store() ?? campaign} locale="en" onToast={() => {}} />);

  it("a coin line asks first, naming the coins, then takes the move back", () => {
    renderTab();
    fireEvent.click(screen.getByRole("button", { name: "Undo transaction" }));
    const ask = screen.getByRole("dialog", { name: "Undo this transaction?" });
    expect(
      within(ask).getByText(
        "This deletes the entry for everyone and takes 30 gp back out of the treasury."
      )
    ).toBeInTheDocument();
    fireEvent.click(within(ask).getByRole("button", { name: "Undo transaction" }));
    expect(store()?.treasuryLog).toHaveLength(0);
    expect(store()?.treasury.gp).toBe(20);
    expect(undoWrites).toEqual([put]);
  });

  it("cancelling the question changes nothing", () => {
    renderTab();
    fireEvent.click(screen.getByRole("button", { name: "Undo transaction" }));
    const ask = screen.getByRole("dialog", { name: "Undo this transaction?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(store()?.treasuryLog).toHaveLength(1);
    expect(undoWrites).toHaveLength(0);
  });
});
