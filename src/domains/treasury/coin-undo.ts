/**
 * Taking a coin move back, from its toast or from its line in the history: on screen at
 * once, then the atomic reversal (`undoTreasuryEntry`). A move no longer in the ledger
 * (already taken back) writes nothing: the reversal is an increment, so a second one
 * would move the coins twice.
 */
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { undoTreasuryEntry } from "@/features/campaigns/campaign-io";
import { diagnosticsLog } from "@/lib/diagnostics";
import type { TreasuryLogEntry } from "@/types/campaign";

/** True when the move was taken back; false when it was already gone. */
export function undoCoinMove(campaignId: string, entry: TreasuryLogEntry): boolean {
  const store = useCampaignStore.getState();
  const index =
    store.campaign?.treasuryLog.findIndex(
      (e) => e.by === entry.by && e.at.getTime() === entry.at.getTime()
    ) ?? -1;
  if (index < 0) return false;
  store.cancelTreasuryLogEntry(index);
  void undoTreasuryEntry(campaignId, entry).catch((error: unknown) =>
    diagnosticsLog("warn", "treasury.undo-failed", { message: String(error) })
  );
  return true;
}

/** What taking the move back returns or removes: an «add» takes back at most what is
 *  still in the chest (the classic's confirmation, `Treasury.tsx`). */
export function coinUndoAmount(held: number, entry: TreasuryLogEntry): number {
  return entry.type === "add" ? Math.min(entry.amount, held) : entry.amount;
}
