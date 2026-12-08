/**
 * The new UI's portrait rings frame the portrait as the player cropped it (parity
 * checklist gap 5): the classic sheet stores `portraitCrop` and draws through it; the
 * new HP ring drew the whole photo. The ring now takes the crop, and the Play hero,
 * the roster card and Gruppo's party rows pass it.
 */
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { render } from "@testing-library/react";

import { partyRows } from "@/domains/campaign/party-rows-view";
import { playHeaderView } from "@/domains/play/play-header-view";
import { rosterCards } from "@/domains/roster/roster-view";
import { buildMemberSnapshot } from "@/features/campaigns/member-snapshot";
import type { RosterCharacterDoc } from "@/lib/character-cache";
import { cropToCssStyle } from "@/lib/portrait-crop";
import type { CampaignDoc } from "@/types/campaign";
import type { PortraitCrop } from "@/types/character";
import { HpRing } from "@/ui";
import { makeCharacterDoc } from "./_helpers";

const crop: PortraitCrop = { x: 20, y: 10, width: 50, height: 50 };

describe("the HP ring", () => {
  it("draws the portrait through its crop", () => {
    const { container } = render(
      <HpRing hp={10} max={20} portrait="https://example.test/p.jpg" crop={crop} />
    );
    const img = container.querySelector("img") as HTMLImageElement;
    const want = cropToCssStyle(crop);
    expect(img.style.left).toBe(want.left);
    expect(img.style.top).toBe(want.top);
    expect(img.style.width).toBe(want.width);
  });

  it("without a crop draws the whole photo, as before", () => {
    const { container } = render(
      <HpRing hp={10} max={20} portrait="https://example.test/p.jpg" />
    );
    expect((container.querySelector("img") as HTMLImageElement).style.left).toBe("");
  });
});

describe("the views pass the crop", () => {
  const doc = { ...makeCharacterDoc(), portraitUrl: "https://example.test/p.jpg" };
  doc.portraitCrop = crop;

  it("the Play hero", () => {
    expect(playHeaderView(doc, "en").portraitCrop).toEqual(crop);
  });

  it("the roster card", () => {
    const [card] = rosterCards([doc as unknown as RosterCharacterDoc], {}, "en", 0);
    expect(card?.portraitCrop).toEqual(crop);
  });

  it("Gruppo's party row, from the member's card", () => {
    const campaign = {
      members: ["a"],
      memberDetails: {
        a: {
          displayName: "A player",
          characterId: doc.id,
          role: "player",
          character: buildMemberSnapshot(doc),
        },
      },
    } as unknown as CampaignDoc;
    expect(partyRows(campaign, {}, "en")[0]?.portraitCrop).toEqual(crop);
  });
});
