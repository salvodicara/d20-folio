/**
 * The shelf shows no card: the search matched nothing here, or every character is
 * retired. Says why the list is empty and the way back, never an empty page that looks
 * like a lost account; a search that matches on the other shelf says so and opens it.
 */
import { useTranslation } from "react-i18next";

import type { RosterShelf } from "@/domains/roster/roster-view";
import { Button } from "@/ui";

export function RosterNothing({
  query,
  onClear,
  shelf,
  otherHits,
  onOther,
}: {
  query: string;
  onClear: () => void;
  shelf: RosterShelf;
  /** The cards the search finds on the other shelf. */
  otherHits: number;
  onOther: () => void;
}) {
  const { t } = useTranslation();
  const searching = query.trim() !== "";
  const toRetired = shelf === "play";
  return (
    <div className="f-empty f-roster-nothing" role="status">
      <b>
        {searching && !(toRetired && otherHits > 0)
          ? t("roster.noMatchTitle")
          : t("roster.noneInPlayTitle")}
      </b>
      <p>
        {!searching
          ? t("roster.noneInPlayBlurb")
          : otherHits > 0
            ? t(toRetired ? "roster.otherShelfRetired" : "roster.otherShelfInPlay", {
                count: otherHits,
              })
            : t("roster.noMatchBlurb", { query: query.trim() })}
      </p>
      {searching && (
        <span className="f-roster-nothing-acts">
          {otherHits > 0 && (
            <Button kind="primary" onClick={onOther}>
              {toRetired ? t("roster.showRetired") : t("roster.showInPlay")}
            </Button>
          )}
          <Button onClick={onClear}>{t("roster.clearSearch")}</Button>
        </span>
      )}
    </div>
  );
}
