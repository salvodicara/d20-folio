/**
 * The campaign banner's crop on the new screen: a 16:9 frame over the picture, moved
 * by dragging and set by a zoom from 1 to 3; stored as the same % rectangle the classic
 * flow keeps (`bannerCrop`), and shown in the round crest at its focal point and zoom.
 */
import { describe, expect, it } from "vitest";

import {
  BANNER_ASPECT,
  PORTRAIT_OPEN_ZOOM,
  SQUARE_ASPECT,
  clampZoom,
  crestImageStyle,
  cropFromView,
  panView,
  portraitOpeningView,
  viewFromCrop,
} from "@/domains/campaign/banner-crop";
import { faceBiasedDefaultCrop } from "@/lib/portrait-crop";

const wide = { width: 3200, height: 1200 }; // wider than 16:9
const tall = { width: 1200, height: 1600 }; // taller than 16:9

describe("the banner crop", () => {
  it("at zoom 1 the largest 16:9 rectangle, centred", () => {
    const crop = cropFromView(wide, { zoom: 1, centerX: 50, centerY: 50 });
    expect(crop.height).toBeCloseTo(100);
    expect(
      ((crop.width / 100) * wide.width) / ((crop.height / 100) * wide.height)
    ).toBeCloseTo(BANNER_ASPECT);
    expect(crop.x + crop.width / 2).toBeCloseTo(50);
    const portrait = cropFromView(tall, { zoom: 1, centerX: 50, centerY: 50 });
    expect(portrait.width).toBeCloseTo(100);
  });

  it("zoom shrinks the rectangle, and it never leaves the picture", () => {
    const crop = cropFromView(wide, { zoom: 2, centerX: 99, centerY: 1 });
    expect(crop.height).toBeCloseTo(50);
    expect(crop.x + crop.width).toBeLessThanOrEqual(100.0001);
    expect(crop.y).toBeGreaterThanOrEqual(0);
  });

  it("a saved crop opens where it was", () => {
    const view = { zoom: 1.6, centerX: 40, centerY: 55 };
    const back = viewFromCrop(wide, cropFromView(wide, view));
    expect(back.zoom).toBeCloseTo(1.6);
    expect(back.centerX).toBeCloseTo(40);
    expect(back.centerY).toBeCloseTo(55);
  });

  it("dragging right shows more of the left side", () => {
    const start = { zoom: 2, centerX: 50, centerY: 50 };
    const moved = panView(wide, start, { dx: 100, dy: 0, frameWidth: 400 });
    expect(moved.centerX).toBeLessThan(50);
    expect(moved.centerY).toBeCloseTo(50);
  });

  it("zoom stays between 1 and 3", () => {
    expect(clampZoom(0.4)).toBe(1);
    expect(clampZoom(9)).toBe(3);
  });

  it("the crest shows the crop's focal point and zoom", () => {
    const crop = cropFromView(wide, { zoom: 2, centerX: 30, centerY: 60 });
    const style = crestImageStyle(crop);
    expect(style.objectPosition).toBe(
      `${String(crop.x + crop.width / 2)}% ${String(crop.y + crop.height / 2)}%`
    );
    expect(style.transform).toBe("scale(2)");
    expect(crestImageStyle(null)).toEqual({});
  });
});

/** The portrait's crop (the sheet's round medal): the same math at a 1:1 shape. */
describe("the square crop (the portrait)", () => {
  const photo = { width: 800, height: 1200 }; // a tall photo, as portraits are
  const pixelRatio = (c: { width: number; height: number }, img = photo) =>
    ((c.width / 100) * img.width) / ((c.height / 100) * img.height);

  it("at zoom 1 the largest square, a pixel square on any photo", () => {
    const crop = cropFromView(
      photo,
      { zoom: 1, centerX: 50, centerY: 50 },
      SQUARE_ASPECT
    );
    expect(crop.width).toBeCloseTo(100);
    expect(crop.height).toBeCloseTo((800 / 1200) * 100);
    expect(pixelRatio(crop)).toBeCloseTo(1);
    const landscape = { width: 1600, height: 900 };
    const wideCrop = cropFromView(
      landscape,
      { zoom: 1, centerX: 50, centerY: 50 },
      SQUARE_ASPECT
    );
    expect(wideCrop.height).toBeCloseTo(100);
    expect(pixelRatio(wideCrop, landscape)).toBeCloseTo(1);
  });

  it("zoom 2 halves the square and keeps it square", () => {
    const crop = cropFromView(
      photo,
      { zoom: 2, centerX: 50, centerY: 30 },
      SQUARE_ASPECT
    );
    expect(crop.width).toBeCloseTo(50);
    expect(pixelRatio(crop)).toBeCloseTo(1);
    expect(crop.y + crop.height / 2).toBeCloseTo(30);
  });

  it("a saved square opens where it was", () => {
    const saved = { x: 20, y: 10, width: 60, height: 40 };
    const view = viewFromCrop(photo, saved, SQUARE_ASPECT);
    expect(view.zoom).toBeCloseTo(100 / 60);
    const back = cropFromView(photo, view, SQUARE_ASPECT);
    expect(back.x).toBeCloseTo(20);
    expect(back.y).toBeCloseTo(10);
    expect(back.width).toBeCloseTo(60);
    expect(back.height).toBeCloseTo(40);
  });

  it("a drag moves the square frame by the frame's own height, never past the edge", () => {
    const view = { zoom: 2, centerX: 50, centerY: 50 };
    // 100 frame px of a 200 px square frame = half the crop, on both axes
    const next = panView(
      photo,
      view,
      { dx: -100, dy: -100, frameWidth: 200 },
      SQUARE_ASPECT
    );
    const before = cropFromView(photo, view, SQUARE_ASPECT);
    expect(next.centerX).toBeCloseTo(50 + before.width / 2);
    expect(next.centerY).toBeCloseTo(50 + before.height / 2);
    const far = panView(
      photo,
      view,
      { dx: -5000, dy: 0, frameWidth: 200 },
      SQUARE_ASPECT
    );
    const edge = cropFromView(photo, far, SQUARE_ASPECT);
    expect(edge.x + edge.width).toBeCloseTo(100);
  });

  it("the banner keeps its 16:9 when no shape is given", () => {
    const crop = cropFromView(wide, { zoom: 1, centerX: 50, centerY: 50 });
    expect(pixelRatio(crop, wide)).toBeCloseTo(BANNER_ASPECT);
  });
});

/** A new portrait opens zoomed on the face (Discord, D&D Beyond), not on the whole figure. */
describe("the portrait's opening view", () => {
  it("zooms in on the upper third of the face-biased square, inside the photo", () => {
    const photo = { width: 800, height: 1200 };
    const view = portraitOpeningView(photo);
    expect(PORTRAIT_OPEN_ZOOM).toBeGreaterThan(1);
    expect(view.zoom).toBeCloseTo(PORTRAIT_OPEN_ZOOM);
    const face = faceBiasedDefaultCrop(photo.width, photo.height);
    const crop = cropFromView(photo, view, SQUARE_ASPECT);
    expect(crop.y + crop.height / 2).toBeCloseTo(face.y + face.height / 3);
    expect(crop.x + crop.width / 2).toBeCloseTo(50);
    expect(crop.y).toBeGreaterThanOrEqual(0);
  });

  it("a wide photo stays inside its edges", () => {
    const landscape = { width: 1600, height: 900 };
    const crop = cropFromView(landscape, portraitOpeningView(landscape), SQUARE_ASPECT);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.y + crop.height).toBeLessThanOrEqual(100.0001);
  });
});
