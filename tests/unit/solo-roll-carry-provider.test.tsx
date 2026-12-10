/**
 * #1525 through the real provider: the player rolls on the sheet before the DM's fight
 * reaches it (a solo fight starts), then the fight arrives with the player's row empty.
 * The roll moves into the fight, the solo fight closes, and once the fight ends the old
 * solo roll does not come back on the sheet.
 */
import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({}));
const io = vi.hoisted(() => ({
  setEncounterInitiative: vi.fn(() => Promise.resolve()),
  recordOwnInitiative: vi.fn(() => Promise.resolve("line-1")),
}));
vi.mock("@/features/campaigns/campaign-io", () => ({
  setEncounterInitiative: io.setEncounterInitiative,
}));
vi.mock("@/features/campaigns/combat-lifecycle-io", () => ({
  recordOwnInitiative: io.recordOwnInitiative,
}));

import {
  useCombatStatusStore,
  type GlobalCombat,
} from "@/features/campaigns/global-combat-context";
import { TurnEconomyProvider } from "@/features/character/center/TurnEconomyProvider";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useCombatStore } from "@/stores/combatStore";

const fight = (initiativeRoll: number | null = null): GlobalCombat => ({
  campaignId: "camp-1",
  encounter: {
    nextMonsterOrdinal: 1,
    round: 1,
    currentCombatantId: null,
    epoch: 5,
    status: "active",
    combatants: [
      { kind: "pc", id: "pc-u1", memberUid: "u1", characterId: MOCK_CHARACTER.id },
    ],
  },
  view: { rows: [], turnOrderIds: ["pc-u1"], currentId: null },
  myId: "pc-u1",
  characterId: MOCK_CHARACTER.id,
  gathering: true,
  isMyTurn: false,
  initiativeBonus: 2,
  initiativeRoll,
  round: 1,
});

function soloRollJustMade(ageMs: number) {
  const character = structuredClone(MOCK_CHARACTER);
  character.session = {
    ...character.session,
    initiative: "14",
    logEntries: [
      { id: "start-1", ts: Date.now() - ageMs, event: { kind: "fight-start" } },
    ],
  };
  useCharacterStore.setState({ character, loading: false, error: null, combatRound: 1 });
}

const session = () => useCharacterStore.getState().character?.session;
const hasStart = () =>
  (session()?.logEntries ?? []).some((e) => e.event.kind === "fight-start");

/** The fight's status arrives; the carry's writes settle. */
async function arrive(status: GlobalCombat | null) {
  await act(async () => {
    useCombatStatusStore.setState({ status });
    await Promise.resolve();
  });
}

function mount() {
  return render(
    <MemoryRouter>
      <TurnEconomyProvider>
        <div />
      </TurnEconomyProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  io.setEncounterInitiative.mockClear();
  io.recordOwnInitiative.mockClear();
  useCombatStore.getState().endCombat();
  useCombatStore.setState({
    hydratedCharacterId: null,
    encounterKey: null,
    ownTurnKey: null,
  });
  useCombatStatusStore.setState({ status: null, pip: null });
});

describe("a sheet roll made just before the DM's fight arrives (#1525)", () => {
  it("moves into the fight and the solo fight closes", async () => {
    soloRollJustMade(5_000);
    mount();
    expect(useCombatStore.getState().initiative).toBe("14");
    await arrive(fight());
    expect(io.setEncounterInitiative).toHaveBeenCalledTimes(1);
    expect(io.setEncounterInitiative).toHaveBeenCalledWith("camp-1", "u1", 14);
    expect(io.recordOwnInitiative).toHaveBeenCalledTimes(1);
    expect(io.recordOwnInitiative).toHaveBeenCalledWith("camp-1", "u1", 14, 2);
    // The solo roll's persisted home (the session mirror of combat/state) is cleared.
    expect(session()?.initiative).toBe("");
    expect(hasStart()).toBe(false);
  });

  it("the fight's next status writes nothing more", async () => {
    soloRollJustMade(5_000);
    mount();
    await arrive(fight());
    await arrive(fight());
    expect(io.setEncounterInitiative).toHaveBeenCalledTimes(1);
    expect(io.recordOwnInitiative).toHaveBeenCalledTimes(1);
  });

  it("after the fight ends the old solo roll does not come back", async () => {
    soloRollJustMade(5_000);
    const view = mount();
    await arrive(fight());
    // The sheet closes during the fight; the DM ends it; the sheet opens again from
    // its stored combat state (the session mirror of combat/state).
    view.unmount();
    useCombatStatusStore.setState({ status: null });
    useCombatStore.setState({ hydratedCharacterId: null });
    mount();
    expect(useCombatStore.getState().initiative).toBe("");
  });

  it("a fight row the DM already filled keeps its roll; the solo roll stays solo", async () => {
    soloRollJustMade(5_000);
    mount();
    await arrive(fight(11));
    expect(io.setEncounterInitiative).not.toHaveBeenCalled();
    expect(hasStart()).toBe(true);
  });

  it("an old solo fight stays solo", async () => {
    soloRollJustMade(10 * 60_000);
    mount();
    await arrive(fight());
    expect(io.setEncounterInitiative).not.toHaveBeenCalled();
    expect(useCombatStore.getState().initiative).toBe("14");
  });
});
