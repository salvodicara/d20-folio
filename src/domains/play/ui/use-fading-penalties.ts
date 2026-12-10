/**
 * The fading D20 Test penalties (Raise Dead: −4, one less each Long Rest) as the new
 * sheet's conditions panel reads them: the ones running, the ones to start, their
 * names, and the toggle that writes through the store with the classic undo toasts.
 */
import { useTranslation } from "react-i18next";
import { localizeSrd } from "@/i18n/resolver";
import type { Locale } from "@/lib/locale";
import { FADING_PENALTIES } from "@/lib/play/fading-penalties";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";

/** The penalties running now, their names, and the toggle that starts or ends one. */
export function useFadingPenalties(doc: CharacterDoc, locale: Locale) {
  const { t } = useTranslation();
  const running = Object.entries(doc.session.fadingPenalties ?? {}).filter(
    ([id, n]) => n > 0 && FADING_PENALTIES[id]
  );
  const name = (id: string) => {
    const ref = FADING_PENALTIES[id]?.ref;
    return ref ? localizeSrd(ref.kind, ref.key, "name", locale) : id;
  };
  const toggle = (id: string) => {
    const store = useCharacterStore.getState();
    const on = store.character?.session.fadingPenalties?.[id] !== undefined;
    const message = on
      ? t("combatLog.fadingPenaltyEnd", { name: name(id) })
      : t("character.fadingPenaltyStartToast", {
          name: name(id),
          n: FADING_PENALTIES[id]?.start ?? 0,
        });
    registerUndoableToast(
      { message },
      () => (on ? store.endFadingPenalty(id) : store.startFadingPenalty(id)),
      { turnScoped: false }
    );
  };
  // the penalties not running yet, offered to start (as Burning, once)
  const startable = Object.entries(FADING_PENALTIES).filter(
    ([id]) => !running.some(([on]) => on === id)
  );
  return { running, startable, name, toggle };
}
