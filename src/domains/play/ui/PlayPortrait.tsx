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
import type { TFunction } from "i18next";

import { BannerCropDialog } from "@/domains/campaign/ui/BannerCropDialog";
import { usePortraitCrop } from "@/hooks/usePortraitCrop";
import { useCharacterStore } from "@/stores/characterStore";
import type { PageMenuAction } from "@/ui";
import { PortraitFileInput, PortraitPane, RemovePortraitAsk } from "./PortraitDialogs";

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
  const crop = usePortraitCrop();
  const [paneOpen, setPaneOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  // a re-frame says so in the cropper's title; a new photo is framed for the first time
  const [reframing, setReframing] = useState(false);

  if (!owner) return { actions: [], has: !!photo, busy: false, ui: null };

  const pickNew = () => {
    setReframing(false);
    crop.openFilePickerForNew();
  };
  const reframe = () => {
    setReframing(true);
    crop.openRecrop();
  };
  const choices = portraitChoices(t, !!photo, {
    pickNew,
    reframe,
    remove: () => setAsking(true),
  });

  return {
    actions: crop.uploading ? [] : choices,
    has: !!photo,
    busy: crop.uploading,
    onMedal: photo ? () => setPaneOpen(true) : pickNew,
    ui: (
      <>
        <PortraitFileInput
          inputRef={crop.fileInputRef}
          uploading={crop.uploading}
          onFileChange={crop.onFileChange}
        />
        {paneOpen && photo && (
          <PortraitPane
            photo={photo}
            savedCrop={savedCrop}
            choices={choices}
            busy={crop.uploading}
            onClose={() => setPaneOpen(false)}
          />
        )}
        {crop.cropSrc && (
          <BannerCropDialog
            shape="medal"
            title={reframing ? t("portrait.sheet.reframeTitle") : undefined}
            reframe={reframing}
            src={crop.cropSrc}
            initialCrop={crop.initialCropArea}
            onSave={(area) => void crop.onConfirm(area)}
            onCancel={crop.onCancel}
          />
        )}
        {asking && (
          <RemovePortraitAsk
            onClose={() => setAsking(false)}
            onRemove={() => void crop.removePortrait()}
          />
        )}
      </>
    ),
  };
}

/** The ⋯ entries and the pane's buttons: add a first portrait, or change, re-frame or
 *  remove the one there is. */
function portraitChoices(
  t: TFunction,
  has: boolean,
  on: { pickNew: () => void; reframe: () => void; remove: () => void }
): PageMenuAction[] {
  if (!has)
    return [{ label: t("portrait.sheet.add"), icon: "u-add", onSelect: on.pickNew }];
  return [
    { label: t("portrait.sheet.change"), icon: "u-image", onSelect: on.pickNew },
    { label: t("portrait.sheet.reframe"), icon: "u-move", onSelect: on.reframe },
    { label: t("portrait.sheet.remove"), icon: "u-delete", onSelect: on.remove },
  ];
}
