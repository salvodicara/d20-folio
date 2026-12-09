/**
 * An app admin manages a campaign they do not run, as on the classic hub (D29: the
 * admin overrides every campaign): the new campaign page asks one helper «does this
 * person act as the DM here?», and the DM's tools, hidden notes, table rules and
 * «Manage» follow it. A player still sees none of them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));
// Live reads the surfaces open on mount: nothing to read in a unit test.
vi.mock("@/features/campaigns/useCampaignNotesSubscription", () => ({
  useCampaignNotesSubscription: () => undefined,
}));
vi.mock("@/features/campaigns/useMemberCharacterDocs", () => ({
  useMemberCharacterDocs: () => ({}),
}));
vi.mock("@/features/campaigns/usePartyCombatStates", () => ({
  usePartyCombatStates: () => ({}),
}));
vi.mock("@/features/campaigns/effects-on-party", () => ({
  useEffectsOnParty: () => () => [],
}));
vi.mock("@/features/campaigns/useSessionReports", () => ({
  useSessionReports: () => ({ logs: [] }),
}));
vi.mock("@/domains/combat/ui/fight-moves", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/domains/combat/ui/fight-moves")>()),
  useEndedCombat: () => null,
}));

import { actsAsDm } from "@/domains/campaign/dm-access";
import { Header } from "@/domains/campaign/ui/CampaignScreen";
import { RulesTab } from "@/domains/campaign/ui/RulesTab";
import { FightTab } from "@/domains/combat/ui/FightTab";
import { NotesTab } from "@/domains/notes/ui/NotesTab";
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc, SharedNote } from "@/types/campaign";

const campaign = {
  id: "camp",
  name: "The Starless Keep",
  dmUid: "dm",
  inviteCode: "ABC123",
  members: ["dm", "player"],
  memberDetails: {
    dm: { displayName: "Otto", characterId: null, role: "dm" },
    player: {
      displayName: "Rin",
      characterId: "hero",
      character: { name: "Coralino" },
      role: "player",
    },
  },
  encounter: null,
  nextSessionAt: null,
} as unknown as CampaignDoc;

const hiddenNote: SharedNote = {
  id: "n1",
  title: "The traitor",
  content: "The innkeeper sold them out.",
  pinned: false,
  createdBy: "dm",
  updatedAt: new Date(2030, 0, 1),
  dmOnly: true,
};

/** Sign in as `uid`; `admin` gives the profile the app-admin role. */
function signIn(uid: string, admin = false) {
  useAuthStore.setState({
    user: { uid } as never,
    profile: (admin ? { role: "admin" } : {}) as never,
  });
}

beforeEach(() => {
  useAuthStore.setState({ user: null, profile: null });
  useCampaignStore.setState({ campaign, notes: [hiddenNote] });
});

describe("actsAsDm: who manages a campaign", () => {
  it("the campaign's DM does", () => {
    expect(actsAsDm(campaign, "dm", false)).toBe(true);
  });
  it("an app admin who does not run it does, as on the classic hub", () => {
    expect(actsAsDm(campaign, "outsider", true)).toBe(true);
  });
  it("a player does not", () => {
    expect(actsAsDm(campaign, "player", false)).toBe(false);
  });
  it("nobody signed out does, whatever the admin flag says", () => {
    expect(actsAsDm(campaign, undefined, false)).toBe(false);
    expect(actsAsDm(campaign, undefined, true)).toBe(false);
  });
});

const header = () =>
  render(
    <MemoryRouter>
      <Header campaign={campaign} locale="en" onCopyInvite={() => {}} />
    </MemoryRouter>
  );

describe("an admin on a campaign they do not run", () => {
  it("«Manage» and the next session are in the header; a player has neither", () => {
    signIn("outsider", true);
    const { unmount } = header();
    expect(screen.getByRole("button", { name: "Manage" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Set the next session" })).toBeTruthy();
    unmount();
    signIn("player");
    header();
    expect(screen.queryByRole("button", { name: "Manage" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Set the next session" })).toBeNull();
  });

  it("the table rules are editable; a player only reads them", () => {
    signIn("outsider", true);
    const { unmount } = render(<RulesTab campaign={campaign} onToast={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Advantage" })).toBeTruthy();
    unmount();
    signIn("player");
    render(<RulesTab campaign={campaign} onToast={vi.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a hidden note shows; a player never sees it", () => {
    signIn("outsider", true);
    const { unmount } = render(<NotesTab campaign={campaign} onToast={vi.fn()} />);
    expect(screen.getByText("The traitor")).toBeTruthy();
    unmount();
    signIn("player");
    render(<NotesTab campaign={campaign} onToast={vi.fn()} />);
    expect(screen.queryByText("The traitor")).toBeNull();
  });

  it("the DM's «Roll for the missing» is in the fight; a player does not get it", () => {
    signIn("outsider", true);
    const { unmount } = render(
      <FightTab campaign={campaign} locale="en" onToast={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: "Roll for the missing" })).toBeTruthy();
    unmount();
    signIn("player");
    render(<FightTab campaign={campaign} locale="en" onToast={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Roll for the missing" })).toBeNull();
  });
});
