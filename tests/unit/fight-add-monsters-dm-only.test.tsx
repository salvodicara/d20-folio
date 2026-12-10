/**
 * Only the DM reaches the own-monster form (and so its portrait upload): the running
 * fight's «Add monsters» is the DM's; a player sees how many fight instead.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/features/campaigns/useMemberCharacterDocs", () => ({
  useMemberCharacterDocs: () => ({}),
}));
vi.mock("@/features/campaigns/usePartyCombatStates", () => ({
  usePartyCombatStates: () => ({}),
}));
vi.mock("@/features/campaigns/useSessionReports", () => ({
  useSessionReports: () => ({ reports: [], loading: false }),
}));
vi.mock("@/features/campaigns/effects-on-party", () => ({
  useEffectsOnParty: () => () => [],
}));
vi.mock("@/domains/combat/ui/fight-moves", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/domains/combat/ui/fight-moves")>()),
  useEndedCombat: () => null,
}));

import { FightTab } from "@/domains/combat/ui/FightTab";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc } from "@/types/campaign";
import type { User } from "firebase/auth";

const campaign = {
  id: "camp",
  dmUid: "dm",
  members: ["dm", "player"],
  memberDetails: {},
  encounter: {
    id: "enc-1",
    round: 1,
    combatants: [],
    currentCombatantId: null,
    startedAt: 1,
  },
} as unknown as CampaignDoc;

const as = (uid: string) => {
  useAuthStore.setState({ user: { uid } as User });
  render(<FightTab campaign={campaign} locale="en" onToast={() => {}} />);
};

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
});

describe("adding monsters on the new fight screen", () => {
  it("the DM has «Add monsters»", () => {
    as("dm");
    expect(screen.getByRole("button", { name: "Add monsters" })).toBeInTheDocument();
  });

  it("a player never sees it", () => {
    as("player");
    expect(screen.queryByRole("button", { name: "Add monsters" })).toBeNull();
  });
});
