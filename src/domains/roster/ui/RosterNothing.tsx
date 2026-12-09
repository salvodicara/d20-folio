/**
 * The shelf shows no card: every character is retired. Says why the list is empty and
 * where the characters are, never an empty page that looks like a lost account.
 */
import { useTranslation } from "react-i18next";

export function RosterNothing() {
  const { t } = useTranslation();
  return (
    <div className="f-empty f-roster-nothing" role="status">
      <b>{t("roster.noneInPlayTitle")}</b>
      <p>{t("roster.noneInPlayBlurb")}</p>
    </div>
  );
}
