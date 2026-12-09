/**
 * The card menu's lifecycle row, as on the classic card: «Ritira» for a character in
 * play, «Riporta in gioco» for one retired or fallen (the classic `isActive` rule).
 */
import { useTranslation } from "react-i18next";

import type { RosterCard } from "@/domains/roster/roster-view";
import { Icon } from "@/ui";

export function RetireItem({
  state,
  onPick,
}: {
  state: RosterCard["state"];
  /** true: retire it; false: bring it back into play. */
  onPick: (retire: boolean) => void;
}) {
  const { t } = useTranslation();
  const retire = state === "active";
  return (
    <button type="button" role="menuitem" onClick={() => onPick(retire)}>
      <Icon name={retire ? "g-rest-long" : "u-back"} />
      {retire ? t("roster.retire") : t("roster.bringBack")}
    </button>
  );
}
