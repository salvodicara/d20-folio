/**
 * «Aggiungi privilegio personalizzato» on «Privilegi». Pattern source: D&D Beyond's
 * «Add custom feature» (Features & Traits, Extras: a name, a description, optional
 * limited uses with their reset) and Foundry's feature item sheet (the same facts as
 * one form). The feature is the classic sheet's homebrew feature
 * (`buildCustomFeature`, its one rule: a name), added to `features[]` and the
 * player's library through the shared create move, with the 5 s undo.
 */
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { addCustomFeatureUndoable } from "@/features/character/custom-entry-commands";
import {
  buildCustomFeature,
  CUSTOM_FEATURE_RECOVERIES,
  type CustomFeatureRecovery,
} from "@/lib/views/custom-feature";
import { DEFAULT_ALGO_ICON } from "@/components/shared/icon-registry";
import type { Locale } from "@/lib/locale";
import { Button, Chip, Dialog, Field, TextArea } from "@/ui";

const RECOVERY_LABEL: Record<CustomFeatureRecovery, string> = {
  "long-rest": "custom.recoveryLong",
  "short-rest": "custom.recoveryShort",
  manual: "custom.recoveryManual",
};

export function PlayCustomFeature({
  locale,
  onClose,
}: {
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [limited, setLimited] = useState(false);
  const [total, setTotal] = useState("1");
  const [recovery, setRecovery] = useState<CustomFeatureRecovery>("long-rest");
  const [tried, setTried] = useState(false);
  const nameError = tried && !name.trim() ? t("common.nameRequired") : undefined;
  const add = () => {
    setTried(true);
    const feature = buildCustomFeature(
      {
        // the classic form's defaults for the fields this dialog does not ask
        source: "Homebrew",
        emoji: DEFAULT_ALGO_ICON.id,
        title: name,
        description,
        tracker: limited ? { total: total.trim() || "1", recovery } : null,
      },
      locale
    );
    if (!feature) return;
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
      title={t("play.features.addCustom")}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button kind="quiet" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button kind="primary" onClick={add}>
            {t("play.features.customAdd")}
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
