/**
 * «Note» on the Play screen (D&D Beyond's Notes tab): the player's own notes, the same
 * `session.notes` the classic sheet's post-it edits, so a note written on either sheet
 * shows on the other. It saves as the player types, like every sheet field. A viewer
 * of someone else's sheet reads the note as text and has no box to write in.
 */
import { useTranslation } from "react-i18next";

import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { useCharacterStore } from "@/stores/characterStore";
import { TextArea } from "@/ui";

export function PlayNotes() {
  const { t } = useTranslation();
  const notes = useCharacterStore((s) => s.character?.session.notes ?? "");
  const updateSession = useCharacterStore((s) => s.updateSession);
  const readonly = useSheetReadonly();
  if (readonly)
    return notes.trim() ? (
      <section className="f-notes" aria-label={t("play.notes.label")}>
        <h3 className="f-lbl">{t("play.notes.label")}</h3>
        <p className="f-notes-read">{notes}</p>
      </section>
    ) : (
      <p className="f-note">{t("play.notes.none")}</p>
    );
  return (
    <div className="f-notes">
      <TextArea
        label={t("play.notes.label")}
        value={notes}
        onChange={(e) => updateSession({ notes: e.target.value })}
        placeholder={t("play.notes.placeholder")}
        rows={12}
        spellCheck
      />
    </div>
  );
}
