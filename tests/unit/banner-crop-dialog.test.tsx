/**
 * The campaign banner's cropper on the new screen: a 16:9 frame to drag, a zoom slider,
 * a live preview of the header's crest, «Salva» / «Annulla», and removing the picture.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import {
  SQUARE_ASPECT,
  cropFromView,
  portraitOpeningView,
} from "@/domains/campaign/banner-crop";
import { BannerCropDialog } from "@/domains/campaign/ui/BannerCropDialog";
import { faceBiasedDefaultCrop } from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

const size = { width: 3200, height: 1200 };

describe("the banner cropper", () => {
  it("«Save» gives back the framed rectangle; the slider zooms it", () => {
    const onSave = vi.fn();
    render(
      <BannerCropDialog
        src="/banner.jpg"
        initialCrop={null}
        imageSize={size}
        onSave={onSave}
        onCancel={() => {}}
      />
    );
    fireEvent.change(screen.getByRole("slider", { name: "Zoom" }), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const crop = onSave.mock.calls[0]?.[0] as { height: number };
    expect(crop.height).toBeCloseTo(50);
  });

  it("«Cancel» leaves it as it was", () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <BannerCropDialog
        src="/banner.jpg"
        initialCrop={null}
        imageSize={size}
        onSave={onSave}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("a picture already set can be removed", () => {
    const onRemove = vi.fn();
    render(
      <BannerCropDialog
        src="/banner.jpg"
        initialCrop={null}
        imageSize={size}
        onSave={() => {}}
        onCancel={() => {}}
        onRemove={onRemove}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove the picture" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("shows how the header's crest will look", () => {
    render(
      <BannerCropDialog
        src="/banner.jpg"
        initialCrop={null}
        imageSize={size}
        onSave={() => {}}
        onCancel={() => {}}
      />
    );
    expect(
      screen.getByRole("img", { name: "Preview of the campaign crest" })
    ).toBeInTheDocument();
  });
});

/** The same cropper for the sheet's portrait: a square frame, the medal as preview. */
describe("the medal cropper (shape «medal»)", () => {
  const photo = { width: 800, height: 1200 };
  const pixelRatio = (c: { width: number; height: number }) =>
    ((c.width / 100) * photo.width) / ((c.height / 100) * photo.height);

  it("«Save» gives back a pixel-square crop; the slider zooms it", () => {
    const onSave = vi.fn();
    render(
      <BannerCropDialog
        shape="medal"
        src="/portrait.jpg"
        initialCrop={null}
        imageSize={photo}
        onSave={onSave}
        onCancel={() => {}}
      />
    );
    expect(screen.getByRole("dialog", { name: "Frame the portrait" })).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Zoom" }), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const crop = onSave.mock.calls[0]?.[0] as { width: number; height: number };
    expect(crop.width).toBeCloseTo(50);
    expect(pixelRatio(crop)).toBeCloseTo(1);
  });

  it("with no saved crop it opens zoomed on the face", () => {
    const onSave = vi.fn();
    render(
      <BannerCropDialog
        shape="medal"
        src="/portrait.jpg"
        initialCrop={null}
        imageSize={photo}
        onSave={onSave}
        onCancel={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const crop = onSave.mock.calls[0]?.[0] as PortraitCrop;
    const opening = cropFromView(photo, portraitOpeningView(photo), SQUARE_ASPECT);
    expect(crop.x).toBeCloseTo(opening.x);
    expect(crop.y).toBeCloseTo(opening.y);
    expect(crop.width).toBeCloseTo(opening.width);
    expect(crop.width).toBeLessThan(faceBiasedDefaultCrop(800, 1200).width);
  });

  it("the keyboard moves the photo (arrows) and zooms it (+ and −)", () => {
    const onSave = vi.fn();
    render(
      <BannerCropDialog
        shape="medal"
        src="/portrait.jpg"
        initialCrop={{ x: 25, y: 30, width: 50, height: 33.3333 }}
        imageSize={photo}
        onSave={onSave}
        onCancel={() => {}}
      />
    );
    const frame = screen.getByRole("group", { name: /arrow keys/i });
    expect(frame.tabIndex).toBe(0);
    // the photo follows the arrow, as it follows a finger: the frame shows more of its left
    fireEvent.keyDown(frame, { key: "ArrowRight" });
    fireEvent.keyDown(frame, { key: "ArrowDown", shiftKey: true });
    fireEvent.keyDown(frame, { key: "+" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const crop = onSave.mock.calls[0]?.[0] as PortraitCrop;
    expect(crop.x + crop.width / 2).toBeLessThan(50);
    expect(crop.y + crop.height / 2).toBeLessThan(30 + 33.3333 / 2 - 2);
    expect(crop.width).toBeLessThan(50);
  });

  it("re-framing a portrait with no saved crop opens on what the medal shows now", () => {
    const onSave = vi.fn();
    render(
      <BannerCropDialog
        shape="medal"
        reframe
        src="/portrait.jpg"
        initialCrop={null}
        imageSize={photo}
        onSave={onSave}
        onCancel={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const crop = onSave.mock.calls[0]?.[0] as PortraitCrop;
    const face = faceBiasedDefaultCrop(photo.width, photo.height);
    expect(crop.x).toBeCloseTo(face.x);
    expect(crop.y).toBeCloseTo(face.y);
    expect(crop.width).toBeCloseTo(face.width);
  });

  it("a re-frame can carry its own title", () => {
    render(
      <BannerCropDialog
        shape="medal"
        title="Reposition the portrait"
        src="/portrait.jpg"
        initialCrop={null}
        imageSize={photo}
        onSave={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByRole("dialog", { name: "Reposition the portrait" })).toBeTruthy();
  });

  it("«Cancel» saves nothing", () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <BannerCropDialog
        shape="medal"
        src="/portrait.jpg"
        initialCrop={{ x: 0, y: 10, width: 100, height: 66.67 }}
        imageSize={photo}
        onSave={onSave}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("previews the sheet's round medal, not the campaign crest", () => {
    render(
      <BannerCropDialog
        shape="medal"
        src="/portrait.jpg"
        initialCrop={null}
        imageSize={photo}
        onSave={() => {}}
        onCancel={() => {}}
      />
    );
    expect(
      screen.getByRole("img", { name: "Preview of the portrait on the sheet" })
    ).toBeTruthy();
    expect(
      screen.queryByRole("img", { name: "Preview of the campaign crest" })
    ).toBeNull();
  });
});
