/**
 * The custom (homebrew) entries' create moves, shared by the classic sheet's Custom
 * forms and the new Play screen's (#1230), so both UIs write a homebrew the same way.
 *
 * CUSTOM IS THE LIBRARY: every create lands on the character AND upserts the same
 * homebrew into the account-level library ({@link keepInLibrary}, keyed by the item's
 * own stable `instanceId`), so it is offerable to every other character with no save
 * gesture. A successful keep is silent (the creation is the feedback); a keep REFUSED
 * by the free-tier cap says so, since the player would otherwise believe their
 * homebrew was filed away. An unhydrated library (signed out) stays silent and the
 * creation still lands.
 */
import type { TFunction } from "i18next";

import { FREE_TIER_LIMITS } from "@/lib/limits";
import type { LibraryDraft } from "@/lib/library";
import { useCharacterStore } from "@/stores/characterStore";
import { useLibraryStore } from "@/stores/libraryStore";
import { useToastStore } from "@/stores/toastStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CustomEquipment, CustomFeature, CustomSpell } from "@/types/character";

/** Keep a freshly created homebrew in the account library, and say so when the
 *  free-tier cap refused it (the item still lands on the sheet). */
export function keepInLibrary(draft: LibraryDraft, t: TFunction): void {
  const { outcome } = useLibraryStore.getState().saveToLibrary(draft);
  if (outcome !== "full") return;
  useToastStore.getState().showToast({
    message: t("custom.libraryFull", { max: FREE_TIER_LIMITS.libraryEntries }),
    duration: 6000,
  });
}

/** Put a homebrew item in the inventory and keep it in the library. */
export function addCustomEquipment(item: CustomEquipment, t: TFunction): void {
  const store = useCharacterStore.getState();
  const doc = store.character;
  if (!doc) return;
  store.setCharacter({
    ...doc,
    character: { ...doc.character, equipment: [...doc.character.equipment, item] },
  });
  keepInLibrary({ kind: "equipment", item }, t);
}

/** The Play screen's add: {@link addCustomEquipment} with the 5 s undo, which takes
 *  the item back off the sheet (the library keeps its template). */
export function addCustomEquipmentUndoable(
  item: CustomEquipment,
  message: string,
  t: TFunction
): void {
  registerUndoableToast(
    { message },
    () => {
      if (!useCharacterStore.getState().character) return null;
      addCustomEquipment(item, t);
      return () => {
        const now = useCharacterStore.getState().character;
        if (!now) return;
        useCharacterStore.getState().setCharacter({
          ...now,
          character: {
            ...now.character,
            equipment: now.character.equipment.filter(
              (row) => !("custom" in row) || row.instanceId !== item.instanceId
            ),
          },
        });
      };
    },
    { turnScoped: false }
  );
}

/** Put a homebrew spell on the sheet and keep it in the library. */
export function addCustomSpell(spell: CustomSpell, t: TFunction): void {
  const store = useCharacterStore.getState();
  const doc = store.character;
  if (!doc) return;
  store.setCharacter({
    ...doc,
    character: { ...doc.character, spells: [...doc.character.spells, spell] },
  });
  keepInLibrary({ kind: "spell", item: spell }, t);
}

/** The Play screen's add: {@link addCustomSpell} with the 5 s undo, which takes the
 *  spell back off the sheet (the library keeps its template). */
export function addCustomSpellUndoable(
  spell: CustomSpell,
  message: string,
  t: TFunction
): void {
  registerUndoableToast(
    { message },
    () => {
      if (!useCharacterStore.getState().character) return null;
      addCustomSpell(spell, t);
      return () => {
        const now = useCharacterStore.getState().character;
        if (!now) return;
        useCharacterStore.getState().setCharacter({
          ...now,
          character: {
            ...now.character,
            spells: now.character.spells.filter(
              (row) => !("custom" in row) || row.instanceId !== spell.instanceId
            ),
          },
        });
      };
    },
    { turnScoped: false }
  );
}

/** Put a homebrew feature on the sheet (`features[]`, as the classic «Create Custom
 *  Feature» form does) and keep it in the library. */
export function addCustomFeature(feature: CustomFeature, t: TFunction): void {
  const store = useCharacterStore.getState();
  const doc = store.character;
  // `setCharacter` does not check the read-only flag, so the write does.
  if (!doc || store.readonly) return;
  store.setCharacter({
    ...doc,
    character: { ...doc.character, features: [...doc.character.features, feature] },
  });
  keepInLibrary({ kind: "feature", item: feature }, t);
}

/** The Play screen's add: {@link addCustomFeature} with the 5 s undo, which takes the
 *  feature back off the sheet (the library keeps its template). */
export function addCustomFeatureUndoable(
  feature: CustomFeature,
  message: string,
  t: TFunction
): void {
  registerUndoableToast(
    { message },
    () => {
      const store = useCharacterStore.getState();
      if (!store.character || store.readonly) return null;
      addCustomFeature(feature, t);
      return () => {
        const now = useCharacterStore.getState().character;
        if (!now) return;
        useCharacterStore.getState().setCharacter({
          ...now,
          character: {
            ...now.character,
            features: now.character.features.filter(
              (row) => !("custom" in row) || row.instanceId !== feature.instanceId
            ),
          },
        });
      };
    },
    { turnScoped: false }
  );
}

/** Save an edited homebrew feature over its stored row, found by its stable
 *  `instanceId` (unique on a sheet: a second copy from the library gets a fresh one),
 *  and mirror it into its library entry, as the classic «Edit feature» form does. The
 *  new sheet's write; the classic form keeps its own. False when the row is gone or
 *  the sheet is read-only. */
export function editCustomFeature(feature: CustomFeature): boolean {
  const store = useCharacterStore.getState();
  const doc = store.character;
  if (!doc || store.readonly) return false;
  const idx = doc.character.features.findIndex(
    (f) => "custom" in f && f.instanceId === feature.instanceId
  );
  if (idx < 0) return false;
  const nextData = {
    ...doc.character,
    features: doc.character.features.map((f, i) => (i === idx ? feature : f)),
  };
  store.setCharacter({ ...doc, character: nextData });
  useLibraryStore.getState().syncFromCharacter(nextData, "feature", feature.instanceId);
  return true;
}

/** The Play screen's remove of a homebrew feature, with the 5 s undo that puts it
 *  back where it stood: the classic Features tab's bin. The library keeps its
 *  template, as the classic's delete does. */
export function removeCustomFeatureUndoable(instanceId: string, message: string): void {
  registerUndoableToast(
    { message },
    () => {
      const store = useCharacterStore.getState();
      const cur = store.character;
      if (!cur || store.readonly) return null;
      const idx = cur.character.features.findIndex(
        (f) => "custom" in f && f.instanceId === instanceId
      );
      const removed = cur.character.features[idx];
      if (idx < 0 || !removed) return null;
      store.setCharacter({
        ...cur,
        character: {
          ...cur.character,
          features: cur.character.features.filter((_, i) => i !== idx),
        },
      });
      return () => {
        const now = useCharacterStore.getState().character;
        if (!now) return;
        const restored = [...now.character.features];
        restored.splice(idx, 0, removed);
        useCharacterStore.getState().setCharacter({
          ...now,
          character: { ...now.character, features: restored },
        });
      };
    },
    { turnScoped: false }
  );
}

/** Put `next` in place of the homebrew spell with the same `instanceId`, and keep the
 *  library's entry in step, as the classic card's edit does. False when it is gone. */
function replaceCustomSpell(next: CustomSpell): boolean {
  const store = useCharacterStore.getState();
  const doc = store.character;
  // `setCharacter` does not check the read-only flag, so the write does.
  if (!doc || store.readonly) return false;
  const idx = doc.character.spells.findIndex(
    (row) => "custom" in row && row.instanceId === next.instanceId
  );
  if (idx < 0) return false;
  const spells = [...doc.character.spells];
  spells[idx] = next;
  const character = { ...doc.character, spells };
  store.setCharacter({ ...doc, character });
  useLibraryStore.getState().syncFromCharacter(character, "spell", next.instanceId);
  return true;
}

/** The Play screen's edit of a homebrew spell (#1610), with the 5 s undo, which puts
 *  the spell as it was back on the sheet and in the library. */
export function editCustomSpellUndoable(
  before: CustomSpell,
  after: CustomSpell,
  message: string
): void {
  if (after === before) return;
  registerUndoableToast(
    { message },
    () => (replaceCustomSpell(after) ? () => void replaceCustomSpell(before) : null),
    { turnScoped: false }
  );
}
