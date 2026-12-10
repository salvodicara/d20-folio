/**
 * «Aggiungi privilegio personalizzato» on «Privilegi». Pattern source: D&D Beyond's
 * «Add custom feature» (Features & Traits, Extras: a name, a description, optional
 * limited uses with their reset) and Foundry's feature item sheet (the same facts as
 * one form). The feature is the classic sheet's homebrew feature
 * (`buildCustomFeature`, its one rule: a name), added to `features[]` and the
 * player's library through the shared create move, with the 5 s undo. Given `edit`,
 * the same dialog edits that homebrew feature (D&D Beyond's «Edit» on a custom
 * feature, the classic Features tab's pencil): prefilled, saved over its stored row
 * through the classic's edit write, every field it does not show kept.
 */
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  addCustomFeatureUndoable,
  editCustomFeature,
} from "@/features/character/custom-entry-commands";
import {
  buildCustomFeature,
  CUSTOM_FEATURE_RECOVERIES,
  type CustomFeatureRecovery,
} from "@/lib/views/custom-feature";
import { DEFAULT_ALGO_ICON } from "@/components/shared/icon-registry";
import type { Locale } from "@/lib/locale";
import { homebrewText } from "@/lib/views/homebrew-text-view";
import type { CustomFeature } from "@/types/character";
import { Button, Chip, Dialog, Field, TextArea } from "@/ui";

const RECOVERY_LABEL: Record<CustomFeatureRecovery, string> = {
  "long-rest": "custom.recoveryLong",
  "short-rest": "custom.recoveryShort",
  manual: "custom.recoveryManual",
};

export function PlayCustomFeature({
  locale,
  onClose,
  edit,
}: {
  locale: Locale;
  onClose: () => void;
  /** The homebrew feature to edit; absent to add a new one. */
  edit?: CustomFeature;
}) {
  const { t } = useTranslation();
  const tracker = edit?.trackers?.[0];
  const [name, setName] = useState(edit ? homebrewText(edit.title, locale) : "");
  const [description, setDescription] = useState(edit?.contentBlocks[0]?.text ?? "");
  const [limited, setLimited] = useState(tracker != null);
  const [total, setTotal] = useState(tracker?.total ?? "1");
  // a stored recovery the chips do not name (an older "long") stays until one is tapped
  const [recovery, setRecovery] = useState<CustomFeatureRecovery>(
    (tracker?.recovery as CustomFeatureRecovery | undefined) ?? "long-rest"
  );
  const [tried, setTried] = useState(false);
  const nameError = tried && !name.trim() ? t("common.nameRequired") : undefined;
  const add = () => {
    setTried(true);
    const feature = buildCustomFeature(
      {
        // the classic form's defaults for the fields this dialog does not ask; an
        // edit keeps the feature's own
        source: edit?.source ?? "Homebrew",
        emoji: edit?.emoji ?? DEFAULT_ALGO_ICON.id,
        title: name,
        description,
        tracker: limited
          ? {
              total: total.trim() || "1",
              recovery,
              ...(tracker?.recordedRolls ? { recordedRolls: tracker.recordedRolls } : {}),
            }
          : null,
      },
      locale,
      edit
    );
    if (!feature) return;
    if (edit) {
      editCustomFeature(feature);
      onClose();
      return;
    }
    addCustomFeatureUndoable(
      feature,
      t("play.features.customAdded", { name: name.trim() }),
      t
    );
    onClose();
  };
  const group = (label: string, children: ReactNode) => (
    <div className="f-field">
      <span className="f-lbl">{label}</span>
      <div className="f-chips" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
  return (
    <Dialog
      open
      onClose={onClose}
      color="act"
      title={t(edit ? "custom.editFeature" : "play.features.addCustom")}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button kind="quiet" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button kind="primary" onClick={add}>
            {t(edit ? "common.saveChanges" : "play.features.customAdd")}
          </Button>
        </>
      }
    >
      <form
        className="f-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Field
          label={t("common.name")}
          autoComplete="off"
          autoFocus
          required
          value={name}
          error={nameError}
          placeholder={t("custom.featureName")}
          onChange={(e) => setName(e.target.value)}
        />
        <TextArea
          label={t("common.description")}
          rows={4}
          value={description}
          placeholder={t("custom.featureDescription")}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="f-chips">
          <Chip pressed={limited} onClick={() => setLimited(!limited)}>
            {t("fight.uses.title")}
          </Chip>
        </div>
        {limited && (
          <>
            <Field
              label={t("custom.totalUses")}
              autoComplete="off"
              value={total}
              help={t("play.features.customTotalHelp")}
              onChange={(e) => setTotal(e.target.value)}
            />
            {group(
              t("custom.recovery"),
              CUSTOM_FEATURE_RECOVERIES.map((r) => (
                <Chip key={r} pressed={recovery === r} onClick={() => setRecovery(r)}>
                  {t(RECOVERY_LABEL[r])}
                </Chip>
              ))
            )}
          </>
        )}
      </form>
    </Dialog>
  );
}
