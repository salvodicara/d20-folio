/**
 * The row above the cards (D&D Beyond's "My Characters" toolbar): a search by name or
 * class, and which shelf is shown, «In gioco» or «Ritirati» (the retired stay out of
 * sight until asked for).
 */
import { useTranslation } from "react-i18next";

import type { RosterShelf } from "@/domains/roster/roster-view";
import { Chip, Filters, Icon } from "@/ui";

export function RosterTools({
  query,
  onQuery,
  shelf,
  onShelf,
  retiredCount,
}: {
  query: string;
  onQuery: (query: string) => void;
  shelf: RosterShelf;
  onShelf: (shelf: RosterShelf) => void;
  retiredCount: number;
}) {
  const { t } = useTranslation();
  const searchText = t("roster.searchPlaceholder");
  return (
    <div className="f-roster-tools">
      {/* the compendium's search box: the icon and the hint inside the field */}
      <label className="f-srch">
        <Icon name="u-search" />
        <input
          type="search"
          autoComplete="off"
          value={query}
          placeholder={searchText}
          aria-label={searchText}
          onChange={(e) => onQuery(e.target.value)}
        />
      </label>
      {retiredCount > 0 && (
        <Filters label={t("roster.shelfLabel")}>
          <Chip pressed={shelf === "play"} onClick={() => onShelf("play")}>
            {t("roster.inPlay")}
          </Chip>
          <Chip pressed={shelf === "retired"} onClick={() => onShelf("retired")}>
            {`${t("roster.retiredShelf")} · ${String(retiredCount)}`}
          </Chip>
        </Filters>
      )}
    </div>
  );
}
