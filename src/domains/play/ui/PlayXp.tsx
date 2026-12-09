/**
 * Experience points on the Play screen (parity checklist gap 11). Pattern source:
 * D&D Beyond's XP bar under the character's level, which opens «Manage XP», and our
 * classic header's XP line (`HeaderXp`). An XP table sees «2,450 / 2,700 XP» and a
 * thin bar under the identity line; a milestone table has no line (the ⋯ menu starts
 * tracking). XP never levels anyone by itself: reaching the next level only lights the
 * sheet's «Level up» note.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { saveExperience } from "@/domains/play/play-xp-edit";
import { totalLevel } from "@/lib/classes";
import { isExperiencePoints, xpProgress } from "@/lib/experience";
import { fmtXp } from "@/lib/utils";
import type { CharacterDoc } from "@/types/character";
import type { Locale } from "@/lib/locale";
import { Button, Dialog, Field } from "@/ui";

/** Upper bound of the field, as the classic editor: well past level 20's 355,000. */
const XP_MAX = 9_999_999;

/** The XP line under the identity line; nothing for a milestone table. */
export function PlayXpLine({
  doc,
  locale,
  readonly,
  onOpen,
}: {
  doc: CharacterDoc;
  locale: Locale;
  readonly: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const xp = doc.character.experience;
  if (xp === undefined) return null;
  const { next, fraction } = xpProgress(xp, totalLevel(doc.character));
  const body = (
    <>
      <span className="f-xp-num">
        {next === null
          ? `${fmtXp(xp, locale)} ${t("common.xp")}`
          : `${fmtXp(xp, locale)} ${t("character.xpOfNext", { next: fmtXp(next, locale) })}`}
      </span>
      {next !== null && (
        <span
          className="f-xp-bar"
          role="progressbar"
          aria-label={t("character.xpAria")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
        >
          <span style={{ width: `${String(fraction * 100)}%` }} />
        </span>
      )}
    </>
  );
  if (readonly) return <span className="f-xp">{body}</span>;
  return (
    <button
      type="button"
      className="f-xp"
      aria-haspopup="dialog"
      aria-label={`${t("character.xpAria")}: ${fmtXp(xp, locale)}`}
      onClick={onOpen}
    >
      {body}
    </button>
  );
}

/** «Experience points»: the total, set by hand; «Level by milestone» removes it. */
export function PlayXpDialog({
  doc,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const current = doc.character.experience;
  const [text, setText] = useState(current === undefined ? "" : String(current));
  const value = text.trim() === "" ? Number.NaN : Number(text);
  const valid = isExperiencePoints(value) && value <= XP_MAX;
  const { next } = xpProgress(valid ? value : 0, totalLevel(doc.character));
  const save = () => {
    if (!valid) return;
    saveExperience(value, t("play.xp.savedToast", { xp: fmtXp(value, locale) }));
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="res"
      title={t("character.xpAria")}
      closeLabel={t("common.close")}
      actions={
        <>
          {current !== undefined && (
            <Button
              kind="ghost"
              onClick={() => {
                saveExperience(undefined, t("play.xp.milestoneToast"));
                onClose();
              }}
            >
              {t("play.xp.milestone")}
            </Button>
          )}
          <Button kind="primary" disabled={!valid} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form
        className="f-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field
          label={t("play.xp.total")}
          type="number"
          inputMode="numeric"
          min={0}
          max={XP_MAX}
          step={1}
          autoFocus
          value={text}
          error={text.trim() !== "" && !valid ? t("play.xp.invalid") : undefined}
          help={
            next === null
              ? undefined
              : t("play.xp.nextHelp", { next: fmtXp(next, locale) })
          }
          onChange={(e) => setText(e.target.value)}
        />
      </form>
    </Dialog>
  );
}
