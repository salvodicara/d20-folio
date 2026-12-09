/**
 * The roster's characters failed to load (new-UI inventory gap 18): one card in place
 * of the list, with the cause in plain words and «Riprova». The same tile the
 * campaigns screen shows on its own load failure, so the account never looks empty.
 */
import { useTranslation } from "react-i18next";

import { Button, Icon } from "@/ui";

export function RosterLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <section className="f-roster-empty" role="alert">
      <div className="f-tile">
        <Icon name={offline ? "u-offline" : "g-error"} size={48} />
        <b>{t("roster.loadFailedTitle")}</b>
        <span>{t(offline ? "roster.loadFailedOffline" : "roster.loadFailedOther")}</span>
        <Button kind="primary" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </section>
  );
}
