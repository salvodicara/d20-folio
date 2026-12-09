/**
 * «Completa le scelte» for a feat whose spell choice never reached the sheet (an
 * older or imported character): the classic Features tab's repair prompt on the new
 * sheet. Pattern source: D&D Beyond's Features & Traits flags an unmade feat choice
 * on the feat and opens its picker in place. The slots, the spells offered and the
 * write are the classic repair's (`featSpellRepairSlots`,
 * `featSpellRepairUnavailable`, `applyFeatSpellRepair`); each slot is the level-up's
 * spell grid, a pick past its count drops the oldest, and «Salva» waits for every
 * slot. The write has a 5 s undo.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";

import { PickGrid } from "@/domains/spells/ui/PickGrid";
import { localizeSrd } from "@/i18n/resolver";
import { togglePick } from "@/lib/creation/picks";
import {
  isSpellChoicesComplete,
  listAvailableForSlot,
  type SpellChoicePicks,
  type SpellChoiceSlot,
} from "@/lib/feat-spell-choices";
import {
  applyFeatSpellRepair,
  featSpellRepairSlots,
  featSpellRepairUnavailable,
} from "@/lib/feature-choice-repair";
import type { Locale } from "@/lib/locale";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { Button, Dialog } from "@/ui";

/** The classic picker's rubric for a slot («Pick 2 Wizard Cantrips»), as plain text. */
function slotLabel(slot: SpellChoiceSlot, t: TFunction): string {
  const className = slot.classSpellList ? t(`srd.class_${slot.classSpellList}`) : "";
  const school = slot.spellSchool ? t(`srd.school_${slot.spellSchool}`) : "";
  const values = { count: slot.count, className, school };
  const key =
    school && className
      ? "featChoices.pickSchoolSpells"
      : className
        ? slot.kind === "cantrip"
          ? "featChoices.pickClassCantrips"
          : "featChoices.pickClassSpells"
        : slot.kind === "cantrip"
          ? "featChoices.pickCantrips"
          : slot.ritualOnly
            ? "featChoices.pickRitualSpells"
            : "featChoices.pickSpells";
  // the classic marks the class with <c>…</c> for a highlight; here it reads plain
  return t(key, values).replace(/<\/?c>/g, "");
}

export function PlayFeatSpellRepair({
  doc,
  featId,
  name,
  locale,
  onClose,
}: {
  doc: CharacterDoc;
  featId: string;
  name: string;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picks, setPicks] = useState<SpellChoicePicks>({});
  const slots = featSpellRepairSlots(featId);
  const unavailable = featSpellRepairUnavailable(doc.character.spells, slots);
  const complete = isSpellChoicesComplete(slots, picks);
  const save = () => {
    const docId = doc.id;
    registerUndoableToast(
      { message: t("play.features.choicesSaved", { name }) },
      () => {
        const store = useCharacterStore.getState();
        const now = store.character;
        // `setCharacter` does not check the read-only flag, so the write does.
        if (!now || store.readonly || now.id !== docId) return null;
        const next = applyFeatSpellRepair(now, featId, picks);
        if (!next) return null;
        const before = now.character.spells;
        store.setCharacter(next);
        return () => {
          const cur = useCharacterStore.getState().character;
          if (cur?.id === docId)
            useCharacterStore.getState().setCharacter({
              ...cur,
              character: { ...cur.character, spells: before },
            });
        };
      },
      { turnScoped: false }
    );
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="act"
      title={t("featChoices.completeTitle", { name })}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button kind="quiet" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button kind="primary" disabled={!complete} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="f-stack">
        {slots.map((slot) => {
          const picked = picks[slot.slotId] ?? [];
          // the slot's own picks always show; other owned spells are left out
          const excluded = new Set([...unavailable].filter((id) => !picked.includes(id)));
          const label = slotLabel(slot, t);
          return (
            <section key={slot.slotId} className="f-stack">
              <h3 className="f-lbl">{label}</h3>
              {slot.toSpellbook && (
                <p className="f-help">{t("featChoices.toSpellbookHint")}</p>
              )}
              <PickGrid
                label={label}
                options={listAvailableForSlot(slot, excluded).map((s) => ({
                  id: s.id,
                  label: localizeSrd("spell", s.id, "name", locale),
                }))}
                picked={picked}
                spells
                count={slot.count}
                locale={locale}
                onToggle={(id) =>
                  setPicks((p) => ({
                    ...p,
                    [slot.slotId]: togglePick(p[slot.slotId] ?? [], id, slot.count),
                  }))
                }
              />
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
