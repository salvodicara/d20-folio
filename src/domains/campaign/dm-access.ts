/**
 * Who acts as the DM on a campaign page: its DM, or an app admin (the classic hub's
 * D29 rule, «the admin overrides every campaign», kept on the new page). «Manage», the
 * next session, the whole-party table, hidden notes and table-rule edits on the new
 * campaign page ask this one question. Who the DM *is* (the session-log writer, the
 * «Master:» line, the DM's own character) still reads `campaign.dmUid` alone, as on the
 * classic.
 *
 * The Scontro tab does not ask it yet: the new fight's moves (`combat-lifecycle.ts`)
 * refuse every uid but `dmUid`, so an admin's DM tools there would do nothing.
 *
 * Firestore rules make the same decision server-side (`isDm() || isAdmin()`).
 */
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc } from "@/types/campaign";

export function actsAsDm(
  campaign: Pick<CampaignDoc, "dmUid"> | null | undefined,
  uid: string | undefined,
  isAdmin: boolean
): boolean {
  if (!campaign || uid === undefined) return false;
  return campaign.dmUid === uid || isAdmin;
}

/** {@link actsAsDm} for the signed-in user. */
export function useActsAsDm(
  campaign: Pick<CampaignDoc, "dmUid"> | null | undefined
): boolean {
  const uid = useAuthStore((s) => s.user?.uid);
  const isAdmin = useIsAdmin();
  return actsAsDm(campaign, uid, isAdmin);
}
