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
import { CropImg, HpRing } from "@/ui";
import { fightArtOf } from "@/domains/combat/fight-rows-view";
import { makeCharacterDoc } from "./_helpers";

const crop: PortraitCrop = { x: 20, y: 10, width: 50, height: 50 };

describe("the HP ring", () => {
  it("draws the portrait through its crop", () => {
    const { container } = render(
      <HpRing hp={10} max={20} portrait="https://example.test/p.jpg" crop={crop} />
    );
    // the photo sits inside the ring's round window, the window at the ring's inset
    const img = container.querySelector(".f-ring-pic > img") as HTMLImageElement;
    const want = cropToCssStyle(crop);
    expect(img.style.left).toBe(want.left);
    expect(img.style.top).toBe(want.top);
    expect(img.style.width).toBe(want.width);
    const pic = container.querySelector(".f-ring-pic") as HTMLElement;
    expect(pic.style.width).toBe(`${String(56 - 2 * 56 * 0.12)}px`);
  });

  it("without a crop draws the whole photo, face in view as the classic sheet", () => {
    const { container } = render(
      <HpRing hp={10} max={20} portrait="https://example.test/p.jpg" />
    );
    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.style.left).toBe("");
    expect(img.style.objectPosition).toBe("50% 22%");
  });

  it("a broken crop falls back to the whole photo", () => {
    const { container } = render(
      <HpRing
        hp={10}
        max={20}
        portrait="https://example.test/p.jpg"
        crop={{ x: 0, y: 0, width: 0, height: 0 }}
      />
    );
    expect(container.querySelector(".f-ring-pic")).toBeNull();
    expect(container.querySelector("img")).toBeTruthy();
  });

  it("a crop with no portrait still shows the initial", () => {
    const { container } = render(<HpRing hp={10} max={20} name="Garran" crop={crop} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("G");
  });
});

describe("the fight's portraits", () => {
  it("a fight line's art and the initiative token carry the crop", () => {
    const art = fightArtOf({
      kind: "pc",
      portraitUrl: "https://example.test/p.jpg",
      portraitCrop: crop,
    } as never);
    expect(art).toEqual({ url: "https://example.test/p.jpg", crop });
  });

  it("the DM's own monster's line shows its portrait, with its crop", () => {
    const art = fightArtOf({
      kind: "monster",
      portraitUrl: "https://example.test/mire-witch.png",
      portraitCrop: crop,
    } as never);
    expect(art).toEqual({ url: "https://example.test/mire-witch.png", crop });
  });

  it("CropImg draws a slot's portrait through its crop, else face in view", () => {
    const cropped = render(<CropImg src="https://example.test/p.jpg" crop={crop} />);
    expect(
      (cropped.container.querySelector(".f-crop > img") as HTMLImageElement).style.left
    ).toBe(cropToCssStyle(crop).left);
    const whole = render(<CropImg src="https://example.test/p.jpg" />);
    expect(
      (whole.container.querySelector("img") as HTMLImageElement).style.objectPosition
    ).toBe("50% 22%");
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
