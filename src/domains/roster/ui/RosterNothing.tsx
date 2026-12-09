/**
 * The shelf shows no card: the search matched nothing, or every character is retired.
 * Says why the list is empty and the way back, never an empty page that looks like a
 * lost account.
 */
import { useTranslation } from "react-i18next";

import { Button } from "@/ui";

export function RosterNothing({
  query,
  onClear,
}: {
  query: string;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const searching = query.trim() !== "";
  return (
    <div className="f-empty f-roster-nothing" role="status">
      <b>{searching ? t("roster.noMatchTitle") : t("roster.noneInPlayTitle")}</b>
      <p>
        {searching
          ? t("roster.noMatchBlurb", { query: query.trim() })
          : t("roster.noneInPlayBlurb")}
      </p>
      {searching && <Button onClick={onClear}>{t("roster.clearSearch")}</Button>}
    </div>
  );
}
