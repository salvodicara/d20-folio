/**
 * The portrait on the new sheet (D&D Beyond's portrait edit, Discord's avatar
 * cropper): the owner taps the medal, or opens ⋯, to add, change, reposition or
 * remove it. Only the controls are new. Upload, compression, size limit, storage path
 * (`users/{uid}/portraits/{charId}.jpeg`) and the two stored fields (`portraitUrl`,
 * `portraitCrop`) are the classic flow's own (`usePortraitCrop`), and the cropper is the
 * campaign picture's at a square shape. Removing deletes the photo, so it asks first.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { BannerCropDialog } from "@/domains/campaign/ui/BannerCropDialog";
import { usePortraitCrop } from "@/hooks/usePortraitCrop";
import { cropToCssStyle, normalizePortraitCrop } from "@/lib/portrait-crop";
import { useCharacterStore } from "@/stores/characterStore";
import { Button, Dialog, type PageMenuAction } from "@/ui";
import { FACE_POSITION } from "@/ui/face-position";

export interface SheetPortrait {
  /** The ⋯ entries (empty for anyone but the owner, and while a save runs). */
  actions: PageMenuAction[];
  /** The medal's tap (absent for anyone but the owner). */
  onMedal?: () => void;
  /** Whether there is a portrait (the medal says «Modifica» or «Aggiungi»). */
  has: boolean;
  /** A save or a removal is under way. */
  busy: boolean;
  /** The file input, the cropper, the portrait pane and the removal's question. */
  ui: ReactNode;
}

export function useSheetPortrait(owner: boolean): SheetPortrait {
  const { t } = useTranslation();
  const photo = useCharacterStore((s) => s.character?.portraitUrl ?? null);
  const savedCrop = useCharacterStore((s) => s.character?.portraitCrop ?? null);
  const hasPortrait = !!photo;
  const framed = normalizePortraitCrop(savedCrop);
  const {
    fileInputRef,
    cropSrc,
    uploading,
    initialCropArea,
    openFilePickerForNew,
    onFileChange,
    onConfirm,
    onCancel,
    openRecrop,
    removePortrait,
  } = usePortraitCrop();
  const [paneOpen, setPaneOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  // a re-frame says so in the cropper's title; a new photo is framed for the first time
  const [reframing, setReframing] = useState(false);

  if (!owner) return { actions: [], has: hasPortrait, busy: false, ui: null };

  const pickNew = () => {
    setReframing(false);
    openFilePickerForNew();
  };
  const reframe = () => {
    setReframing(true);
    openRecrop();
  };
  const choices: PageMenuAction[] = hasPortrait
    ? [
        { label: t("portrait.sheet.change"), icon: "u-image", onSelect: pickNew },
        { label: t("portrait.sheet.reframe"), icon: "u-move", onSelect: reframe },
        {
          label: t("portrait.sheet.remove"),
          icon: "u-delete",
          onSelect: () => setAsking(true),
        },
      ]
    : [{ label: t("portrait.sheet.add"), icon: "u-add", onSelect: pickNew }];

  return {
    actions: uploading ? [] : choices,
    has: hasPortrait,
    busy: uploading,
    onMedal: hasPortrait ? () => setPaneOpen(true) : pickNew,
    ui: (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void onFileChange(e)}
        />
        {/* a save or a removal under way, said to a screen reader */}
        <span className="f-sr" role="status">
          {uploading ? t("portrait.sheet.saving") : ""}
        </span>
        {/* D&D Beyond's portrait pane: the portrait as the sheet shows it, its choices */}
        {paneOpen && photo && (
          <Dialog
            open
            onClose={() => setPaneOpen(false)}
            title={t("portrait.crop.eyebrow")}
            closeLabel={t("common.close")}
          >
            <div className="f-ask f-portrait-pane">
              <span
                className="f-bcrop-preview"
                data-shape="medal"
                data-size="lg"
                role="img"
                aria-label={t("portrait.sheet.current")}
              >
                <img
                  src={photo}
                  alt=""
                  style={framed ? cropToCssStyle(framed) : FACE_POSITION}
                />
              </span>
              <div className="f-portrait-acts">
                {choices.map((a, i) => (
                  <Button
                    key={a.label}
                    icon={a.icon}
                    kind={i === choices.length - 1 ? "quiet" : undefined}
                    disabled={uploading}
                    onClick={() => {
                      setPaneOpen(false);
                      a.onSelect();
                    }}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
            </div>
          </Dialog>
        )}
        {cropSrc && (
          <BannerCropDialog
            shape="medal"
            title={reframing ? t("portrait.sheet.reframeTitle") : undefined}
            reframe={reframing}
            src={cropSrc}
            initialCrop={initialCropArea}
            onSave={(crop) => void onConfirm(crop)}
            onCancel={onCancel}
          />
        )}
        {asking && (
          <Dialog
            open
            onClose={() => setAsking(false)}
            title={t("portrait.sheet.removeTitle")}
            closeLabel={t("common.close")}
            actions={
              <>
                <Button onClick={() => setAsking(false)}>{t("common.cancel")}</Button>
                <Button
                  kind="danger"
                  icon="u-delete"
                  onClick={() => {
                    setAsking(false);
                    void removePortrait();
                  }}
                >
                  {t("portrait.sheet.remove")}
                </Button>
              </>
            }
          >
            <p className="f-ask f-portrait-ask">{t("portrait.sheet.removeBody")}</p>
          </Dialog>
        )}
      </>
    ),
  };
}
