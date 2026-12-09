/**
 * The bar for several characters at once (Gmail and Google Drive's selection bar): leave
 * the selection, how many are chosen, select all on the shelf, then the classic bulk
 * actions (`useRosterBulkActions`: export, retire, bring back, delete with its confirm).
 * A floating bar at the bottom on a laptop, the full width on a phone.
 */
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { RosterBulkAction } from "@/features/roster/use-roster-bulk-actions";
import { Button, Icon, type IconName } from "@/ui";

/** The new UI's icon and words for each classic bulk action, by its key. */
const LOOK: Record<string, { icon: IconName; label?: string }> = {
  export: { icon: "u-export" },
  retire: { icon: "g-rest-long" },
  restore: { icon: "u-back", label: "roster.bringBack" },
  delete: { icon: "u-delete" },
};

export function RosterBulkBar({
  count,
  allSelected,
  canSelectAll,
  onToggleAll,
  onCancel,
  actions,
  busyKey,
}: {
  count: number;
  allSelected: boolean;
  canSelectAll: boolean;
  onToggleAll: () => void;
  onCancel: () => void;
  actions: readonly RosterBulkAction[];
  busyKey: string | null;
}) {
  const { t } = useTranslation();
  const busy = busyKey !== null;
  // Focus moves into the bar when it opens, and back to «Seleziona» when it closes.
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    return () => document.getElementById("roster-select")?.focus();
  }, []);
  // Esc leaves the selection, unless a dialog (the delete confirm) is the one open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy && !document.querySelector("dialog[open]"))
        onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);
  return (
    <div className="f-roster-bar" role="region" aria-label={t("roster.selectionActions")}>
      <div className="f-roster-bar-lead">
        <button
          ref={cancelRef}
          type="button"
          className="f-tb-back"
          aria-label={t("roster.exitSelection")}
          disabled={busy}
          onClick={onCancel}
        >
          <Icon name="u-close" size={20} />
        </button>
        <span className="f-roster-bar-count" role="status">
          {t("roster.selectedCount", { count })}
        </span>
        <Button kind="quiet" disabled={busy || !canSelectAll} onClick={onToggleAll}>
          {allSelected ? t("roster.deselectAll") : t("roster.selectAll")}
        </Button>
      </div>
      <div className="f-roster-bar-acts">
        {actions.map((action) => {
          const look = LOOK[action.key];
          return (
            <Button
              key={action.key}
              kind={action.tone === "danger" ? "danger" : "ghost"}
              {...(look ? { icon: look.icon } : {})}
              disabled={busy || count === 0}
              busy={busyKey === action.key}
              onClick={() => void action.run()}
            >
              {look?.label ? t(look.label) : action.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
