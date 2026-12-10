/**
 * The DM's own monster's portrait in the new form (parity gap 27b). Pattern source:
 * the classic custom-monster form and seal (choose, crop, replace, re-crop, remove)
 * and D&D Beyond's homebrew monster «Avatar» upload with its crop. The bytes and the
 * crop go the classic way: `compressImage`, then `uploadMonsterPortrait` to
 * `users/{uid}/portraits/monster-{entryId}.jpeg` (5 MB at most), the crop stored
 * beside the URL on the library entry. A saved monster uses the classic hook
 * (`useMonsterPortrait`), which writes at once; a new one keeps the chosen picture
 * until «Salva», when `saveCustomMonster` uploads it under the new id. Only the
 * cropper is the new UI's own (the campaign picture's, framed square).
 */
import { useRef, useState, type ChangeEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { BannerCropDialog } from "@/domains/campaign/ui/BannerCropDialog";
import { useMonsterPortrait } from "@/hooks/useMonsterPortrait";
import { readFileAsDataUrl } from "@/lib/image-crop";
import { normalizePortraitCrop } from "@/lib/portrait-crop";
import { compressImage } from "@/lib/storage";
import { useToastStore } from "@/stores/toastStore";
import type { CustomMonster } from "@/types/campaign";
import type { PortraitCrop } from "@/types/character";
import { Button, CropImg } from "@/ui";

/** A new monster's chosen portrait: the compressed bytes, a preview and its crop. */
export interface DraftMonsterPortrait {
  blob: Blob;
  previewUrl: string;
  crop: PortraitCrop;
}

interface PortraitControls {
  url: string | null;
  crop: PortraitCrop | null;
  busy: boolean;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => Promise<void>;
  cropSrc: string | null;
  initialCrop: PortraitCrop | null;
  onCropSave: (crop: PortraitCrop) => void;
  onCropCancel: () => void;
  pick: () => void;
  recrop: () => void;
  remove: () => void;
}

/** A saved monster's portrait: the classic hook, written to its library entry at once. */
export function SavedMonsterPortrait({
  entryId,
  monster,
}: {
  entryId: string;
  monster: CustomMonster;
}) {
  const art = useMonsterPortrait(entryId, {
    portraitUrl: monster.portraitUrl ?? null,
    portraitCrop: monster.portraitCrop ?? null,
  });
  return (
    <PortraitView
      name={monster.name}
      inputRef={art.fileInputRef}
      controls={{
        url: monster.portraitUrl ?? null,
        crop: monster.portraitCrop ?? null,
        busy: art.uploading,
        onFileChange: art.onFileChange,
        cropSrc: art.cropSrc,
        initialCrop: art.initialCropArea,
        onCropSave: (crop) => void art.onConfirm(crop),
        onCropCancel: art.onCancel,
        pick: art.openFilePickerForNew,
        recrop: art.openRecrop,
        remove: () => void art.removePortrait(),
      }}
    />
  );
}

/** A new monster's portrait: chosen and framed now, uploaded when the monster is saved. */
export function NewMonsterPortrait({
  name,
  value,
  onChange,
}: {
  name: string;
  value: DraftMonsterPortrait | null;
  onChange: (portrait: DraftMonsterPortrait | null) => void;
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  // The picture in the cropper: a new one (its bytes) or the chosen one re-framed.
  const [cropping, setCropping] = useState<{ blob: Blob; src: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <PortraitView
      name={name}
      inputRef={fileInputRef}
      controls={{
        url: value?.previewUrl ?? null,
        crop: value?.crop ?? null,
        busy,
        // The classic's read: compress (a file that is not an image fails here), then
        // the preview the cropper frames.
        onFileChange: async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          setBusy(true);
          try {
            const blob = await compressImage(file);
            const src = await readFileAsDataUrl(
              new File([blob], file.name, { type: "image/jpeg" })
            );
            setCropping({ blob, src });
          } catch {
            useToastStore
              .getState()
              .showToast({ message: t("portrait.crop.readError"), duration: 4000 });
          } finally {
            setBusy(false);
          }
        },
        cropSrc: cropping?.src ?? null,
        initialCrop: cropping && value?.previewUrl === cropping.src ? value.crop : null,
        onCropSave: (area) => {
          const crop = normalizePortraitCrop(area);
          if (!crop || !cropping) return;
          onChange({ blob: cropping.blob, previewUrl: cropping.src, crop });
          setCropping(null);
        },
        onCropCancel: () => setCropping(null),
        pick: () => fileInputRef.current?.click(),
        recrop: () => value && setCropping({ blob: value.blob, src: value.previewUrl }),
        remove: () => onChange(null),
      }}
    />
  );
}

/** The portrait's square, its actions (as the campaign picture's), and the cropper. */
function PortraitView({
  name,
  inputRef,
  controls: c,
}: {
  name: string;
  /** The hidden file picker: its own prop, so render never reads a ref. */
  inputRef: RefObject<HTMLInputElement | null>;
  controls: PortraitControls;
}) {
  const { t } = useTranslation();
  return (
    <div className="f-ask">
      <div className="f-lbl">{t("character.portrait")}</div>
      <div className="f-mon-art">
        <span className="f-act-slot" data-painted="" aria-hidden="true">
          {c.url ? (
            <CropImg className="f-art" src={c.url} crop={c.crop} />
          ) : (
            <b className="f-dm-initial">{name.trim().slice(0, 1) || "?"}</b>
          )}
        </span>
        <div className="f-chips">
          <Button icon="u-add" busy={c.busy} onClick={c.pick}>
            {c.url ? t("portrait.menu.replace") : t("portrait.crop.add")}
          </Button>
          {c.url && (
            <>
              <Button disabled={c.busy} onClick={c.recrop}>
                {t("portrait.menu.recrop")}
              </Button>
              <Button kind="quiet" icon="u-delete" disabled={c.busy} onClick={c.remove}>
                {t("portrait.menu.remove")}
              </Button>
            </>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void c.onFileChange(e)}
      />
      {c.cropSrc && (
        <BannerCropDialog
          shape="portrait"
          src={c.cropSrc}
          initialCrop={c.initialCrop}
          onSave={c.onCropSave}
          onCancel={c.onCropCancel}
        />
      )}
    </div>
  );
}
