/**
 * The cropper frame's pointer gestures (Discord's and D&D Beyond's croppers): one
 * finger or the mouse drags the photo, two fingers pinch to zoom, the wheel zooms.
 * The view lives in the dialog; this hook only turns pointer events into new views.
 */
import {
  useRef,
  type Dispatch,
  type PointerEvent as FramePointer,
  type SetStateAction,
  type WheelEvent as FrameWheel,
} from "react";

import {
  clampZoom,
  panView,
  type CropView,
  type ImageSize,
} from "@/domains/campaign/banner-crop";

type Point = { x: number; y: number };

export function useCropGestures(
  size: ImageSize | undefined,
  view: CropView | null,
  setView: Dispatch<SetStateAction<CropView | null>>,
  aspect: number
) {
  const frame = useRef<HTMLDivElement>(null);
  // The pointers on the frame: one drags, two pinch.
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const zoomTo = (zoom: number) => setView((v) => v && { ...v, zoom: clampZoom(zoom) });
  const drag = (last: Point, now: Point) => {
    if (!size) return;
    const frameWidth = frame.current?.clientWidth ?? 0;
    const move = { dx: now.x - last.x, dy: now.y - last.y, frameWidth };
    setView((v) => v && panView(size, v, move, aspect));
  };

  const handlers = {
    onPointerDown: (e: FramePointer<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2 && view)
        pinch.current = { distance: distance(), zoom: view.zoom };
    },
    onPointerMove: (e: FramePointer<HTMLDivElement>) => {
      const last = pointers.current.get(e.pointerId);
      if (!last || !size) return;
      const now = { x: e.clientX, y: e.clientY };
      pointers.current.set(e.pointerId, now);
      const start = pinch.current;
      if (pointers.current.size === 2 && start) {
        if (start.distance > 0) zoomTo((start.zoom * distance()) / start.distance);
        return;
      }
      drag(last, now);
    },
    onPointerUp: (e: FramePointer<HTMLDivElement>) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    },
    onPointerCancel: (e: FramePointer<HTMLDivElement>) => {
      pointers.current.delete(e.pointerId);
      pinch.current = null;
    },
    onWheel: (e: FrameWheel<HTMLDivElement>) =>
      view && zoomTo(view.zoom - e.deltaY / 500),
  };
  return { frame, handlers, zoomTo };
}
