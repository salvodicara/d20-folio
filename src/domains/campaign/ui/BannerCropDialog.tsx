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
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  BANNER_ASPECT,
  MAX_ZOOM,
  MIN_ZOOM,
  SQUARE_ASPECT,
  crestImageStyle,
  cropFromView,
  keyedView,
  portraitOpeningView,
  viewFromCrop,
  type CropView,
  type ImageSize,
} from "@/domains/campaign/banner-crop";
import { cropToCssStyle, faceBiasedDefaultCrop } from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";
import { Button, Dialog } from "@/ui";
import { useCropGestures } from "./use-crop-gestures";

type CropShape = "banner" | "portrait" | "medal";

/** Each shape's own dialog title. */
const TITLE_KEY: Record<CropShape, string> = {
  banner: "portrait.crop.banner.title",
  portrait: "portrait.crop.title",
  medal: "portrait.sheet.title",
};

export function BannerCropDialog({
  shape = "banner",
  title,
  reframe,
  src,
  initialCrop,
  imageSize,
  onSave,
  onCancel,
  onRemove,
}: {
  /** The campaign banner (16:9), a square portrait (a monster's), or the sheet's medal
   * (a square shown round). */
  shape?: CropShape;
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
  // the medal's square frame and hint (the round window the medal shows)
  const square = medal ? "square" : undefined;
  // A new portrait opens zoomed on the face; a re-frame opens where the medal is now.
  const opening = (image: ImageSize): CropView => {
    if (!medal || initialCrop) return viewFromCrop(image, initialCrop, aspect);
    return reframe
      ? viewFromCrop(image, faceBiasedDefaultCrop(image.width, image.height), aspect)
      : portraitOpeningView(image);
  };
  const [size, setSize] = useState<ImageSize | undefined>(imageSize);
  const [view, setView] = useState<CropView | null>(
    imageSize ? opening(imageSize) : null
  );
  const { frame, handlers, zoomTo } = useCropGestures(size, view, setView, aspect);
  const crop = size && view ? cropFromView(size, view, aspect) : null;

  return (
    <Dialog
      open
      onClose={onCancel}
      color="grp"
      title={title ?? t(TITLE_KEY[shape])}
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
      <p className="f-quiet f-ask f-bcrop-hint" data-shape={square}>
        {t(medal ? "portrait.sheet.hint" : "portrait.crop.subtitle")}
      </p>
      <div
        ref={frame}
        className={banner ? "f-bcrop" : "f-bcrop f-bcrop-square"}
        data-shape={square}
        role="group"
        tabIndex={0}
        aria-label={t("portrait.crop.frameLabel")}
        onKeyDown={(e) => {
          const next = size && view && keyedView(size, view, e.key, e.shiftKey, aspect);
          if (!next) return;
          e.preventDefault();
          setView(next);
        }}
        {...handlers}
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
        {shape !== "portrait" && <CropPreview medal={medal} src={src} crop={crop} />}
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

/** The live preview beside the zoom: the medal, or the header's round crest. */
function CropPreview({
  medal,
  src,
  crop,
}: {
  medal: boolean;
  src: string;
  crop: PortraitCrop | null;
}) {
  const { t } = useTranslation();
  return (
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
        {t(medal ? "portrait.sheet.previewShort" : "campaignScreen.crestPreviewShort")}
      </span>
    </div>
  );
}
