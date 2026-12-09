/**
 * Sitting out a fight on the new Scontro tab (parity gap 20): a hero sits out or comes
 * back in through the classic's own field (`encounterSkipped.{uid}`); while out, the
 * turn passes them by (forward and back), they owe no roll, and the line stays in the
 * list, dimmed, with «Rientra». The player acts for their own hero, the DM for any hero
 * (the DMPC included); nobody sits a monster out.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ db: {} }));
const write = vi.fn<(id: string, uid: string, participating: boolean) => Promise<void>>();
vi.mock("@/features/campaigns/campaign-io", () => ({
  setEncounterParticipation: (id: string, uid: string, participating: boolean) =>
    write(id, uid, participating),
}));

import { fightControls } from "@/domains/combat/fight-controls";
import {
  participatingIds,
  satOutIds,
  sitOutControl,
  skippedAtBegin,
} from "@/domains/combat/fight-participation";
import { fightRows, type FightRow } from "@/domains/combat/fight-rows-view";
import { FightLine } from "@/domains/combat/ui/FightLine";
import { useCampaignStore } from "@/features/campaigns/campaignStore";
import { missingRollers } from "@/features/campaigns/combat-lifecycle";
import type { EncounterCombatantView } from "@/features/campaigns/encounter-view";
import { advanceTurn, beginEncounterTurns, prevTurn } from "@/lib/play/encounter";
import type { CampaignDoc, EncounterState } from "@/types/campaign";

const pc = (memberUid: string) => ({
  id: `pc-${memberUid}`,
  kind: "pc" as const,
  memberUid,
  characterId: `ch-${memberUid}`,
});

/** Ana, Bo (the DM's own hero) and a goblin, in that order; Ana's turn, round 1. */
const fight = {
  status: "active",
  round: 1,
  epoch: 1,
  nextMonsterOrdinal: 2,
  combatants: [
    pc("ana"),
    pc("dm"),
    pc("bo"),
    { id: "monster-1", kind: "monster", hp: { current: 7, max: 7 } },
  ],
  order: ["pc-ana", "pc-dm", "pc-bo", "monster-1"],
  currentCombatantId: "pc-ana",
} as unknown as EncounterState;

const campaign = (skipped: Record<string, boolean> = {}) =>
  ({
    id: "c1",
    dmUid: "dm",
    encounter: fight,
    encounterSkipped: skipped,
    encounterInit: {},
    memberDetails: {},
  }) as unknown as CampaignDoc;

describe("the turn passes a hero who sat out by", () => {
  const out = satOutIds(fight, { dm: true });

  it("reads who sat out off the classic's field, heroes only", () => {
    expect([...out]).toEqual(["pc-dm"]);
  });

  it("passing skips them; with nobody out the order is unchanged", () => {
    expect(advanceTurn(fight, out).currentCombatantId).toBe("pc-bo");
    expect(advanceTurn(fight).currentCombatantId).toBe("pc-dm");
  });

  it("stepping back (and a pass's undo) skips them too", () => {
    const onBo = { ...fight, currentCombatantId: "pc-bo" };
    expect(prevTurn(onBo, out).currentCombatantId).toBe("pc-ana");
    expect(prevTurn(onBo).currentCombatantId).toBe("pc-dm");
  });

  it("with every hero out the goblin keeps taking its turns", () => {
    const all = satOutIds(fight, { ana: true, dm: true, bo: true });
    const onGoblin = { ...fight, currentCombatantId: "monster-1" };
    expect(advanceTurn(onGoblin, all)).toMatchObject({
      currentCombatantId: "monster-1",
      round: 2,
    });
  });
});

describe("the classic's own fights are unchanged by the skip", () => {
  // The classic offers «Salta scontro» only while gathering (no current turn), and its
  // «Inizia i turni» freezes the order from `participatingIds` (sat-out heroes left out)
  // and `skippedAtBegin` (the unrolled ones marked out). So a classic order never holds
  // a hero who sat out, and the new skip changes no classic pass. Only a hero sat out
  // later from the new screen is skipped, and on every client: the intended rule.
  const gathering = {
    ...fight,
    order: [],
    currentCombatantId: null,
  } as unknown as EncounterState;
  const before = { ana: true }; // Ana sat out while gathering
  const rolled = participatingIds(gathering, fight.order ?? [], before).filter(
    (id) => id !== "pc-bo" // Bo has not rolled
  );
  const skipped = skippedAtBegin(gathering, before, rolled);
  const begun = beginEncounterTurns(gathering, rolled);

  it("the begun order holds nobody who sat out", () => {
    const out = satOutIds(begun, skipped);
    expect(out.size).toBeGreaterThan(0);
    expect((begun.order ?? []).filter((id) => out.has(id))).toEqual([]);
  });

  it("a whole round passes the same with and without the skip", () => {
    const out = satOutIds(begun, skipped);
    let withSkip = begun;
    let without = begun;
    for (let i = 0; i < 2 * (begun.order?.length ?? 0); i++) {
      withSkip = advanceTurn(withSkip, out);
      without = advanceTurn(without);
      expect(withSkip.currentCombatantId).toBe(without.currentCombatantId);
      expect(prevTurn(withSkip, out).currentCombatantId).toBe(
        prevTurn(without).currentCombatantId
      );
    }
  });
});

describe("sitOutControl", () => {
  beforeEach(() => {
    write.mockReset();
    write.mockResolvedValue();
  });

  it("the DM sits their own hero (the DMPC) out: the classic's field is written", () => {
    const base = campaign();
    useCampaignStore.getState().setCampaign(base);
    const control = sitOutControl(base, "pc-dm", { uid: "dm", isDm: true });
    expect(control?.satOut).toBe(false);
    control?.toggle();
    expect(write).toHaveBeenCalledWith("c1", "dm", false);
    expect(useCampaignStore.getState().campaign?.encounterSkipped).toEqual({ dm: true });
  });

  it("coming back takes the entry away, the others' stay", () => {
    const base = campaign({ ana: true, bo: true });
    useCampaignStore.getState().setCampaign(base);
    const control = sitOutControl(base, "pc-ana", { uid: "ana", isDm: false });
    expect(control?.satOut).toBe(true);
    control?.toggle();
    expect(write).toHaveBeenCalledWith("c1", "ana", true);
    expect(useCampaignStore.getState().campaign?.encounterSkipped).toEqual({ bo: true });
  });

  it("the DM may sit any player's hero out", () => {
    expect(sitOutControl(campaign(), "pc-bo", { uid: "dm", isDm: true })).not.toBeNull();
  });

  it("a player cannot sit out someone else's hero, and nobody sits out a monster", () => {
    expect(sitOutControl(campaign(), "pc-bo", { uid: "ana", isDm: false })).toBeNull();
    expect(sitOutControl(campaign(), "pc-dm", { uid: "ana", isDm: false })).toBeNull();
    expect(sitOutControl(campaign(), "monster-1", { uid: "dm", isDm: true })).toBeNull();
  });
});

describe("a hero who sat out", () => {
  it("owes no initiative roll", () => {
    expect(missingRollers({ ...campaign({ bo: true }) })).toEqual(["ana", "dm"]);
    const me = { uid: "bo", isDm: false, hasCharacter: true, rolled: false, missing: 1 };
    expect(fightControls(fight, null, me, 0).roll).toBe(true);
    expect(fightControls(fight, null, { ...me, satOut: true }, 0).roll).toBe(false);
  });

  const view = (id: string, initiative: number | null) =>
    ({
      id,
      kind: "pc",
      name: id,
      ac: 15,
      initiative,
      conditions: [],
      currentHp: 10,
      maxHp: 10,
      tempHp: 0,
      down: false,
      hidden: false,
      memberUid: id.replace(/^pc-/, ""),
    }) as unknown as EncounterCombatantView;

  it("keeps their line, marked out and never «must roll»", () => {
    const rows = fightRows(
      [view("pc-ana", 14), view("pc-bo", null)],
      "pc-ana",
      {},
      "en",
      new Set(["pc-bo"])
    );
    expect(rows.map((r) => [r.name, r.satOut, r.mustRoll])).toEqual([
      ["pc-ana", false, false],
      ["pc-bo", true, false],
    ]);
  });

  it("shows «Out of the fight» on a dimmed line and comes back with «Rejoin»", () => {
    const row: FightRow = {
      ids: ["pc-bo"],
      kind: "pc",
      name: "Bo",
      count: 1,
      initiative: 12,
      current: false,
      mustRoll: false,
      satOut: true,
      hp: { current: 10, max: 10, temp: 0 },
      ac: 15,
      bands: [],
      chips: [],
      art: null,
      marks: [],
    };
    const onRejoin = vi.fn();
    const { container } = render(<FightLine row={row} onRejoin={onRejoin} />);
    expect(container.querySelector(".f-fight[data-out]")).not.toBeNull();
    expect(screen.getByText("Out of the fight")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rejoin" }));
    expect(onRejoin).toHaveBeenCalledOnce();
  });
});
