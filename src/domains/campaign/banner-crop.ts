/**
 * The campaign banner's crop on the new screen (headless). The cropper is a 16:9 frame
 * over the picture, the shape the classic flow stores (`bannerCrop`, a % rectangle), so
 * both screens read the same crop. The view is a zoom (1 to 3) and the frame's centre
 * in % of the picture; dragging moves the centre the other way. The round crest shows
 * the crop's focal point at its zoom. The sheet's portrait uses the same math at a 1:1
 * shape (`SQUARE_ASPECT`), the shape the classic portrait cropper stores (`portraitCrop`).
 */
import type { CSSProperties } from "react";

import {
  cropZoomFactor,
  faceBiasedDefaultCrop,
  normalizePortraitCrop,
} from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";

export const BANNER_ASPECT = 16 / 9;
/** The portrait's frame: a pixel square (the sheet draws it in a round medal). */
export const SQUARE_ASPECT = 1;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export interface ImageSize {
  width: number;
  height: number;
}

export interface CropView {
  zoom: number;
  /** The frame's centre, in % of the picture. */
  centerX: number;
  centerY: number;
}

export const clampZoom = (zoom: number): number =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(zoom) ? zoom : MIN_ZOOM));

/** The frame's size in % of the picture at zoom 1: the largest rectangle of the shape. */
function fullFrame(image: ImageSize, aspect: number): { width: number; height: number } {
  const ratio = image.width / image.height;
  return ratio > aspect
    ? { width: (aspect / ratio) * 100, height: 100 }
    : { width: 100, height: (ratio / aspect) * 100 };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** The % rectangle the view frames, kept inside the picture. */
export function cropFromView(
  image: ImageSize,
  view: CropView,
  aspect: number = BANNER_ASPECT
): PortraitCrop {
  const zoom = clampZoom(view.zoom);
  const full = fullFrame(image, aspect);
  const width = full.width / zoom;
  const height = full.height / zoom;
  const x = clamp(view.centerX - width / 2, 0, 100 - width);
  const y = clamp(view.centerY - height / 2, 0, 100 - height);
  return { x, y, width, height };
}

/** The view a saved crop opens at (centred and un-zoomed without one). */
export function viewFromCrop(
  image: ImageSize,
  crop: PortraitCrop | null,
  aspect: number = BANNER_ASPECT
): CropView {
  const safe = normalizePortraitCrop(crop);
  if (!safe) return { zoom: 1, centerX: 50, centerY: 50 };
  const full = fullFrame(image, aspect);
  return {
    zoom: clampZoom(full.width / safe.width),
    centerX: safe.x + safe.width / 2,
    centerY: safe.y + safe.height / 2,
  };
}

/** How far a new portrait opens zoomed in: the head fills the medal, not the whole figure. */
export const PORTRAIT_OPEN_ZOOM = 1.5;

/** Where a portrait with no crop yet opens (Discord, D&D Beyond): zoomed in on the upper
 *  third of the face-biased square the sheet already shows, kept inside the photo. */
export function portraitOpeningView(image: ImageSize): CropView {
  const face = faceBiasedDefaultCrop(image.width, image.height);
  const crop = cropFromView(
    image,
    {
      zoom: PORTRAIT_OPEN_ZOOM,
      centerX: face.x + face.width / 2,
      centerY: face.y + face.height / 3,
    },
    SQUARE_ASPECT
  );
  return {
    zoom: PORTRAIT_OPEN_ZOOM,
    centerX: crop.x + crop.width / 2,
    centerY: crop.y + crop.height / 2,
  };
}

/** A drag of (dx, dy) frame pixels: the picture follows the finger, so the frame's
 *  centre moves the other way, kept so the frame stays inside the picture. */
export function panView(
  image: ImageSize,
  view: CropView,
  drag: { dx: number; dy: number; frameWidth: number },
  aspect: number = BANNER_ASPECT
): CropView {
  const crop = cropFromView(image, view, aspect);
  if (drag.frameWidth <= 0) return view;
  const perPxX = crop.width / drag.frameWidth;
  const perPxY = crop.height / (drag.frameWidth / aspect);
  const next = cropFromView(
    image,
    {
      ...view,
      centerX: crop.x + crop.width / 2 - drag.dx * perPxX,
      centerY: crop.y + crop.height / 2 - drag.dy * perPxY,
    },
    aspect
  );
  return {
    zoom: view.zoom,
    centerX: next.x + next.width / 2,
    centerY: next.y + next.height / 2,
  };
}

/** The round crest's picture: the crop's focal point, at its zoom. */
export function crestImageStyle(crop: PortraitCrop | null): CSSProperties {
  const safe = normalizePortraitCrop(crop);
  if (!safe) return {};
  const focal = `${String(safe.x + safe.width / 2)}% ${String(safe.y + safe.height / 2)}%`;
  return {
    objectPosition: focal,
    transformOrigin: focal,
    transform: `scale(${String(cropZoomFactor(safe))})`,
  };
}

/** One arrow press moves the photo by this share of the frame (Shift: five times). */
export const KEY_STEP = 0.02;

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The frame's keyboard: + and − zoom by a tenth, an arrow moves the photo one step
 * (Shift: five). `null` for any other key, which the frame leaves to the page.
 */
export function keyedView(
  image: ImageSize,
  view: CropView,
  key: string,
  shift: boolean,
  aspect: number = BANNER_ASPECT
): CropView | null {
  if (key === "+" || key === "=") return { ...view, zoom: clampZoom(view.zoom + 0.1) };
  if (key === "-" || key === "_") return { ...view, zoom: clampZoom(view.zoom - 0.1) };
  const arrow = ARROWS[key];
  if (!arrow) return null;
  // in units of a 100-wide frame, so a step is a share of the frame on any screen
  const step = 100 * KEY_STEP * (shift ? 5 : 1);
  const drag = { dx: arrow[0] * step, dy: arrow[1] * step, frameWidth: 100 };
  return panView(image, view, drag, aspect);
}
