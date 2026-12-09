/**
 * The DM's own monster on the new fight screen (the classic custom-monster form, in
 * short; D&D Beyond's encounter builder has a manual entry for the same): a name,
 * Armor Class, maximum HP, an optional Challenge Rating and notes, kept in the DM's
 * library so «Aggiungi mostri» lists it first. One «Salva». Its portrait is chosen and
 * framed here too (the classic form's portrait, D&D Beyond's homebrew «Avatar»).
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AC_RANGE,
  MAX_HP_RANGE,
  customMonsterFormErrors,
  customMonsterFromForm,
  customMonsterToForm,
  type CustomMonsterForm,
} from "@/domains/combat/custom-monster-form";
import {
  NewMonsterPortrait,
  SavedMonsterPortrait,
  type DraftMonsterPortrait,
} from "@/domains/combat/ui/MonsterPortraitField";
import type { CustomMonster } from "@/types/campaign";
import type { PortraitCrop } from "@/types/character";
import { Button, Dialog, Field, TextArea } from "@/ui";

export function CustomMonsterDialog({
  initial,
  entryId,
  onSave,
  onClose,
}: {
  /** The template being edited; absent for a new one. */
  initial?: CustomMonster;
  /** The edited template's library id: its portrait is written there at once. */
  entryId?: string;
  /** A new monster's chosen portrait comes along, to upload once it has an id. */
  onSave: (
    monster: CustomMonster,
    portrait: { blob: Blob; crop: PortraitCrop } | null
  ) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CustomMonsterForm>(() => customMonsterToForm(initial));
  const [portrait, setPortrait] = useState<DraftMonsterPortrait | null>(null);
  const monster = customMonsterFromForm(form, initial);
  // «Salva» stays off until the form is whole; a wrong number says why under its field.
  const wrong = customMonsterFormErrors(form);
  const set = (key: keyof CustomMonsterForm) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  return (
    <Dialog
      open
      onClose={onClose}
      color="ini"
      title={initial ? initial.name : t("fight.custom.new")}
      closeLabel={t("common.close")}
      actions={
        <Button
          kind="primary"
          wide
          disabled={!monster}
          onClick={() => {
            if (!monster) return;
            onSave(monster, portrait);
            onClose();
          }}
        >
          {t("common.save")}
        </Button>
      }
    >
      <div className="f-ask">
        <Field
          label={t("campaignHub.encounterMonsterName")}
          autoComplete="off"
          autoFocus
          maxLength={60}
          value={form.name}
          onChange={(e) => set("name")(e.target.value)}
        />
      </div>
      {initial && entryId ? (
        <SavedMonsterPortrait entryId={entryId} monster={initial} />
      ) : (
        <NewMonsterPortrait name={form.name} value={portrait} onChange={setPortrait} />
      )}
      <div className="f-ask f-two-fields">
        <Field
          label={t("stats.ac")}
          inputMode="numeric"
          autoComplete="off"
          value={form.ac}
          {...(wrong.ac ? { error: t("rest.diceTotalError", AC_RANGE) } : {})}
          onChange={(e) => set("ac")(e.target.value)}
        />
        <Field
          label={t("campaignHub.encounterMonsterMaxHp")}
          inputMode="numeric"
          autoComplete="off"
          value={form.maxHp}
          {...(wrong.maxHp ? { error: t("rest.diceTotalError", MAX_HP_RANGE) } : {})}
          onChange={(e) => set("maxHp")(e.target.value)}
        />
      </div>
      <div className="f-ask">
        <Field
          label={t("fight.dm.crLabel")}
          {...(wrong.cr
            ? { error: t("fight.custom.crHelp") }
            : { help: t("fight.custom.crHelp") })}
          autoComplete="off"
          value={form.cr}
          onChange={(e) => set("cr")(e.target.value)}
        />
      </div>
      <div className="f-ask">
        <TextArea
          label={t("campaignHub.encounterMonsterNotes")}
          rows={3}
          value={form.notes}
          onChange={(e) => set("notes")(e.target.value)}
        />
      </div>
    </Dialog>
  );
}
