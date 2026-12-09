/**
 * The states a player switches on by hand that no action of theirs lights: Studied
 * Attacks after a miss, Shadowy Form in dim light. The classic rail lists every
 * `while-active` group as a toggle; on the new Play an action row lights its own state
 * (Rage, Bladesong), so only the rest need a control of their own.
 *
 * A table state (a situation, cover, the light) also shows as a group, but only while
 * lit, and it has its own chip: a feature's toggle is a group the character carries
 * with nothing lit. A spell's own state (Bless on yourself) is lit by its cast and its
 * targets, never by hand.
 */
import { spellIndex } from "@/data/spells";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import type { Locale } from "@/lib/locale";
import { isBloodied } from "@/lib/smart-tracker";
import { localizeActions } from "@/lib/views/combat-action-view";
import { activatableToggles, type ActivatableToggleVM } from "@/lib/views/tracker-view";
import type { CharacterDoc } from "@/types/character";

export function armedToggles(doc: CharacterDoc, locale: Locale): ActivatableToggleVM[] {
  const groups = aggregateCharacterGrants(doc.character, doc.session).activatableGroups;
  if (groups.length === 0) return [];
  const carried = new Set(
    aggregateCharacterGrants(doc.character, {
      ...doc.session,
      activeFeatures: [],
    }).activatableGroups.map((g) => g.key)
  );
  // An action lights its state, or assumes it as a form (Wild Shape's picker).
  const lit = new Set(
    localizeActions(doc, locale).flatMap((a) => [a.activatesKey, a.assumesForm])
  );
  return activatableToggles(
    groups.filter(
      (g) =>
        carried.has(g.key) &&
        !lit.has(g.key) &&
        !g.activatedByCast &&
        !spellIndex.has(g.sourceId)
    ),
    locale,
    undefined,
    isBloodied(doc)
  );
}
