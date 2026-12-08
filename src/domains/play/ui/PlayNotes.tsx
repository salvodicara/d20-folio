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
  if (readonly && !notes.trim()) return <p className="f-note">{t("play.notes.none")}</p>;
  return (
    // headed like the other tabs' groups («Privilegi di Classe»)
    <section className="f-act-group f-notes">
      <h3 className="f-act-gh">{t("play.notes.label")}</h3>
      {readonly ? (
        <p className="f-cmp-prose f-notes-read">{notes}</p>
      ) : (
        <TextArea
          label={t("play.notes.label")}
          hideLabel
          value={notes}
          onChange={(e) => updateSession({ notes: e.target.value })}
          placeholder={t("play.notes.placeholder")}
          rows={8}
          spellCheck
        />
      )}
    </section>
  );
}
