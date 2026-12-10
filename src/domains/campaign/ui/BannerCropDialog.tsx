/**
 * The campaign picture's cropper on the new screen (the avatar/banner cropper of
 * Discord, Notion and D&D Beyond): a frame at the banner's 16:9 shape to drag (a
 * finger or the mouse), pinch or a wheel to zoom, a zoom slider, and a live preview of
 * the header's round crest. «Salva» hands back the % rectangle the classic flow stores;
 * «Annulla» keeps the picture as it was; a picture already set can be removed.
 *
 * `shape="portrait"` frames a square instead (a monster's portrait, the classic
 * portrait cropper's shape), with no crest preview: the square is the result.
 *
 * `shape="medal"` is the same cropper for the sheet's portrait (Discord's avatar
 * cropper): a square frame with the round window the medal shows, opening zoomed on the
 * face when there is no crop yet, and the medal as its live preview, drawn as the ring
 * draws it. The frame also takes the keyboard: the arrows move the photo (Shift for
 * bigger steps), + and − zoom.
 */
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  BANNER_ASPECT,
  MAX_ZOOM,
  MIN_ZOOM,
  SQUARE_ASPECT,
  clampZoom,
  crestImageStyle,
  cropFromView,
  panView,
  portraitOpeningView,
  viewFromCrop,
  type CropView,
  type ImageSize,
} from "@/domains/campaign/banner-crop";
import { cropToCssStyle, faceBiasedDefaultCrop } from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";
import { Button, Dialog } from "@/ui";

/** One arrow press moves the photo by this share of the frame (Shift: five times). */
const KEY_STEP = 0.02;

export function BannerCropDialog({
  shape = "banner",
  title,
  reframe = false,
  src,
  initialCrop,
  imageSize,
  onSave,
  onCancel,
  onRemove,
}: {
  /** The campaign banner (16:9), a square portrait (a monster's), or the sheet's medal
   * (a square shown round). */
  shape?: "banner" | "portrait" | "medal";
  /** The dialog's title, when it differs from the shape's own (a portrait's re-frame). */
  title?: string;
  /** Re-framing a portrait already on the sheet: with no saved crop it opens on what
   *  the medal shows now, not on the zoomed first framing of a new photo. */
  reframe?: boolean;
  src: string;
  initialCrop: PortraitCrop | null;
  /** The picture's size; read from the image when absent. */
  imageSize?: ImageSize;
  onSave: (crop: PortraitCrop) => void;
  onCancel: () => void;
  /** A picture already set: it can be removed. */
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const banner = shape === "banner";
  const medal = shape === "medal";
  const aspect = banner ? BANNER_ASPECT : SQUARE_ASPECT;
  // A new portrait opens zoomed on the face; a re-frame opens where the medal is now.
  const opening = (image: ImageSize): CropView => {
    if (!medal || initialCrop) return viewFromCrop(image, initialCrop, aspect);
    return reframe
      ? viewFromCrop(image, faceBiasedDefaultCrop(image.width, image.height), aspect)
      : portraitOpeningView(image);
  };
  const [size, setSize] = useState<ImageSize | null>(imageSize ?? null);
  const [view, setView] = useState<CropView | null>(
    imageSize ? opening(imageSize) : null
  );
  const frame = useRef<HTMLDivElement>(null);
  // The pointers on the frame: one drags, two pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const crop = size && view ? cropFromView(size, view, aspect) : null;

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const zoomTo = (zoom: number) => setView((v) => v && { ...v, zoom: clampZoom(zoom) });

  return (
    <Dialog
      open
      onClose={onCancel}
      color="grp"
      title={
        title ??
        t(
          medal
            ? "portrait.sheet.title"
            : banner
              ? "portrait.crop.banner.title"
              : "portrait.crop.title"
        )
      }
      closeLabel={t("common.close")}
      actions={
        <>
          <Button onClick={onCancel}>{t("common.cancel")}</Button>
          <Button kind="primary" disabled={!crop} onClick={() => crop && onSave(crop)}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <p className="f-quiet f-ask f-bcrop-hint" data-shape={medal ? "square" : undefined}>
        {t(medal ? "portrait.sheet.hint" : "portrait.crop.subtitle")}
      </p>
      <div
        ref={frame}
        className={banner ? "f-bcrop" : "f-bcrop f-bcrop-square"}
        data-shape={medal ? "square" : undefined}
        role="group"
        tabIndex={0}
        aria-label={t("portrait.crop.frameLabel")}
        onKeyDown={(e) => {
          if (!size) return;
          if (e.key === "+" || e.key === "=") {
            e.preventDefault();
            setView((v) => v && { ...v, zoom: clampZoom(v.zoom + 0.1) });
            return;
          }
          if (e.key === "-" || e.key === "_") {
            e.preventDefault();
            setView((v) => v && { ...v, zoom: clampZoom(v.zoom - 0.1) });
            return;
          }
          const arrow = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[e.key];
          if (!arrow) return;
          e.preventDefault();
          // in units of a 100-wide frame, so a step is a share of the frame on any screen
          const step = 100 * KEY_STEP * (e.shiftKey ? 5 : 1);
          const [x = 0, y = 0] = arrow;
          setView(
            (v) =>
              v &&
              panView(size, v, { dx: x * step, dy: y * step, frameWidth: 100 }, aspect)
          );
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2 && view)
            pinch.current = { distance: distance(), zoom: view.zoom };
        }}
        onPointerMove={(e) => {
          const last = pointers.current.get(e.pointerId);
          if (!last || !size) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2 && pinch.current) {
            const start = pinch.current;
            if (start.distance > 0) zoomTo((start.zoom * distance()) / start.distance);
            return;
          }
          const frameWidth = frame.current?.clientWidth ?? 0;
          setView(
            (v) =>
              v &&
              panView(
                size,
                v,
                { dx: e.clientX - last.x, dy: e.clientY - last.y, frameWidth },
                aspect
              )
          );
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
        }}
        onWheel={(e) => view && zoomTo(view.zoom - e.deltaY / 500)}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          style={crop ? cropToCssStyle(crop) : { visibility: "hidden" }}
          onLoad={(e) => {
            if (size) return;
            const img = e.currentTarget;
            const read = { width: img.naturalWidth, height: img.naturalHeight };
            setSize(read);
            setView(opening(read));
          }}
        />
      </div>
      <div className="f-ask f-bcrop-row">
        <label className="f-bcrop-zoom">
          <span className="f-lbl">{t("portrait.crop.zoom")}</span>
          {/* Discord's slider: a small and a big mark at its two ends */}
          <span className="f-bcrop-range">
            <span aria-hidden="true">−</span>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={view?.zoom ?? 1}
              aria-label={t("portrait.crop.zoom")}
              onChange={(e) => zoomTo(Number(e.target.value))}
            />
            <span aria-hidden="true">+</span>
          </span>
        </label>
        {(banner || medal) && (
          <div className="f-bcrop-prev">
            {medal ? (
              // the medal, drawn as the ring draws a crop: the photo over-sized and shifted
              <span
                className="f-bcrop-preview"
                data-shape="medal"
                role="img"
                aria-label={t("portrait.sheet.preview")}
              >
                {crop && <img src={src} alt="" style={cropToCssStyle(crop)} />}
              </span>
            ) : (
              <span
                className="f-bcrop-preview"
                role="img"
                aria-label={t("campaignScreen.crestPreview")}
              >
                <img src={src} alt="" style={crestImageStyle(crop)} />
              </span>
            )}
            <span className="f-lbl" aria-hidden="true">
              {t(
                medal ? "portrait.sheet.previewShort" : "campaignScreen.crestPreviewShort"
              )}
            </span>
          </div>
        )}
      </div>
      {onRemove && (
        <div className="f-ask">
          <Button kind="quiet" icon="u-delete" onClick={onRemove}>
            {t("campaignScreen.removeBanner")}
          </Button>
        </div>
      )}
    </Dialog>
  );
}
