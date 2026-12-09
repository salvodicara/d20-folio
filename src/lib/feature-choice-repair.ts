/** Detect feat spell choices whose free-cast provenance never reached the sheet.
 * This is the read-boundary repair signal for grandfathered/imported characters:
 * it never guesses the player's spell, only asks them to resolve the original
 * declarative choice through the normal picker. */
import { FEATS_BY_ID } from "@/data/feats";
import { deriveOriginFeats } from "@/lib/character-build";
import {
  applySpellChoicePicks,
  isSpellChoicesComplete,
  pendingSpellChoicesForFeat,
  type SpellChoicePicks,
  type SpellChoiceSlot,
} from "@/lib/feat-spell-choices";
import type { CharacterData } from "@/types/character";

export function incompleteFreeCastChoiceFeatIds(character: CharacterData): string[] {
  const featIds = new Set(
    character.features.flatMap((feature) => ("custom" in feature ? [] : [feature.srdId]))
  );
  for (const feat of deriveOriginFeats({
    background: character.background,
    bgFeat: character.bgFeat,
    humanOriginFeat: character.humanOriginFeat,
  })) {
    featIds.add(feat.srdId);
  }

  const sourceCounts = new Map<string, number>();
  for (const spell of character.spells) {
    if ("custom" in spell || !spell.freeCastSource) continue;
    const sourceId = spell.freeCastSource.sourceId;
    sourceCounts.set(sourceId, (sourceCounts.get(sourceId) ?? 0) + 1);
  }

  return [...featIds].filter((featId) => {
    const feat = FEATS_BY_ID.get(featId);
    if (!feat) return false;
    const requiredBySource = new Map<string, number>();
    for (const slot of pendingSpellChoicesForFeat(feat)) {
      const sourceId = slot.freeCastSource?.sourceId;
      if (!sourceId) continue;
      requiredBySource.set(sourceId, (requiredBySource.get(sourceId) ?? 0) + slot.count);
    }
    return [...requiredBySource].some(([sourceId, required]) => {
      const present = [...sourceCounts].reduce(
        (count, [storedId, amount]) =>
          storedId === sourceId || storedId.startsWith(`${sourceId}:`)
            ? count + amount
            : count,
        0
      );
      return present < required;
    });
  });
}

/** The spell choices a feat asks, for the repair prompt. */
export function featSpellRepairSlots(featId: string): ReadonlyArray<SpellChoiceSlot> {
  return pendingSpellChoicesForFeat(FEATS_BY_ID.get(featId) ?? {});
}

/**
 * The spells the repair prompt cannot offer: the free-cast spells another source
 * already gave. The feat's own ones (its source id, or one under it) stay offerable,
 * so a half-made choice can be completed.
 */
export function featSpellRepairUnavailable(
  spells: CharacterData["spells"],
  slots: ReadonlyArray<SpellChoiceSlot>
): Set<string> {
  const ownSources = new Set(
    slots.flatMap((slot) => (slot.freeCastSource ? [slot.freeCastSource.sourceId] : []))
  );
  return new Set(
    spells.flatMap((spell) => {
      if ("custom" in spell || !spell.freeCastSource) return [];
      const sourceId = spell.freeCastSource.sourceId;
      const belongsHere = [...ownSources].some(
        (own) => sourceId === own || sourceId.startsWith(`${own}:`)
      );
      return belongsHere ? [] : [spell.srdId];
    })
  );
}

/**
 * The character with the feat's spell choices made, each new spell naming the feat
 * that granted it; null while a slot still lacks its picks.
 */
export function applyFeatSpellRepair<T extends { character: CharacterData }>(
  doc: T,
  featId: string,
  picks: SpellChoicePicks
): T | null {
  const slots = featSpellRepairSlots(featId);
  if (!isSpellChoicesComplete(slots, picks)) return null;
  const spells = applySpellChoicePicks(
    doc.character.spells,
    picks,
    slots.map((slot) => ({ ...slot, sourceId: featId })),
    doc.character.abilityScores
  );
  return { ...doc, character: { ...doc.character, spells } };
}
