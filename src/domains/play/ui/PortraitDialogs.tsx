/**
 * The portrait edit's dialogs on the new sheet: the hidden file input, D&D Beyond's
 * portrait pane, and the question before a removal. The state lives in
 * `useSheetPortrait`.
 */
import { useTranslation } from "react-i18next";

import type { usePortraitCrop } from "@/hooks/usePortraitCrop";
import { cropToCssStyle, normalizePortraitCrop } from "@/lib/portrait-crop";
import type { PortraitCrop } from "@/types/character";
import { Button, Dialog, type PageMenuAction } from "@/ui";
import { FACE_POSITION } from "@/ui/face-position";

type PortraitCropControls = ReturnType<typeof usePortraitCrop>;

/** The hidden file input, and a save or a removal under way said to a screen reader. */
export function PortraitFileInput({
  inputRef,
  uploading,
  onFileChange,
}: {
  inputRef: PortraitCropControls["fileInputRef"];
  uploading: boolean;
  onFileChange: PortraitCropControls["onFileChange"];
}) {
  const { t } = useTranslation();
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void onFileChange(e)}
      />
      <span className="f-sr" role="status">
        {uploading ? t("portrait.sheet.saving") : ""}
      </span>
    </>
  );
}

/** D&D Beyond's portrait pane: the portrait as the sheet shows it, and its choices. */
export function PortraitPane({
  photo,
  savedCrop,
  choices,
  busy,
  onClose,
}: {
  photo: string;
  savedCrop: PortraitCrop | null;
  choices: PageMenuAction[];
  busy: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const framed = normalizePortraitCrop(savedCrop);
  return (
    <Dialog
      open
      onClose={onClose}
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
              disabled={busy}
              onClick={() => {
                onClose();
                a.onSelect();
              }}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/** Removing deletes the photo, so it asks first. */
export function RemovePortraitAsk({
  onClose,
  onRemove,
}: {
  onClose: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      onClose={onClose}
      title={t("portrait.sheet.removeTitle")}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            kind="danger"
            icon="u-delete"
            onClick={() => {
              onClose();
              onRemove();
            }}
          >
            {t("portrait.sheet.remove")}
          </Button>
        </>
      }
    >
      <p className="f-ask f-portrait-ask">{t("portrait.sheet.removeBody")}</p>
    </Dialog>
  );
}
