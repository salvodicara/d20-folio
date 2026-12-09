/**
 * The row above the cards (D&D Beyond's "My Characters" toolbar): which shelf is shown,
 * «In gioco» or «Ritirati» (the retired stay out of sight until asked for).
 */
import { useTranslation } from "react-i18next";

import type { RosterShelf } from "@/domains/roster/roster-view";
import { Chip, Filters } from "@/ui";

export function RosterTools({
  shelf,
  onShelf,
  retiredCount,
}: {
  shelf: RosterShelf;
  onShelf: (shelf: RosterShelf) => void;
  retiredCount: number;
}) {
  const { t } = useTranslation();
  return (
    <div className="f-roster-tools">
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
