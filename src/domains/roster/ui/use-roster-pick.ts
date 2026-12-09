/**
 * Several characters at once on the new roster: the classic selection state and bulk
 * actions (`useRosterSelection`, `useRosterBulkActions`), bound to the cards on screen.
 * Unlike the classic, a card hidden by the search or the shelf is never acted on: what
 * the player cannot see is not deleted or retired with the rest.
 */
import { useMemo } from "react";

import type { RosterCard } from "@/domains/roster/roster-view";
import { useRosterBulkActions } from "@/features/roster/use-roster-bulk-actions";
import { useRosterSelection } from "@/features/roster/use-roster-selection";
import type { RosterCharacterDoc } from "@/lib/character-cache";

export function useRosterPick(
  shown: readonly RosterCard[],
  docs: ReadonlyMap<string, RosterCharacterDoc>
) {
  const selection = useRosterSelection();
  const shownIds = useMemo(() => shown.map((c) => c.id), [shown]);
  const selectedDocs = useMemo(
    () =>
      shownIds
        .filter((id) => selection.isSelected(id))
        .map((id) => docs.get(id))
        .filter((d): d is RosterCharacterDoc => d !== undefined),
    [shownIds, selection, docs]
  );
  const bulk = useRosterBulkActions(selectedDocs, selection.cancel);
  return {
    selecting: selection.selecting,
    isSelected: selection.isSelected,
    toggle: selection.toggle,
    enter: () => selection.enter(),
    cancel: selection.cancel,
    count: selectedDocs.length,
    allSelected: selection.allSelected(shownIds),
    canSelectAll: shownIds.length > 0,
    toggleAll: () => selection.toggleAll(shownIds),
    actions: bulk.actions,
    busyKey: bulk.busyKey,
  };
}
