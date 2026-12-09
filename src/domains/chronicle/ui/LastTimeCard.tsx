/**
 * Gruppo's «L'ultima volta» (parity gap 16, the classic Live tab's «Last time…» card): the
 * newest evening's date and the first lines of its text, so the table picks up where it
 * stopped; «Leggi tutto» opens that evening in the Diario. It reads what the Diario reads
 * (the play logs, and the old session pages for their text) and shows nothing until an
 * evening has been played. The text is the table's shared session text: the player and
 * the DM see the same card. The next session lives in the page header.
 *
 * Cost: the landing tab reads only the few newest play logs (the Diario reads 20 with
 * all their lines), plus the old session pages the classic card read.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { BlockMarkdown } from "@/components/shared/BlockMarkdown";
import { lastTimeRecap, type LastTimeRecap } from "@/domains/chronicle/last-time-view";
import { listSessions } from "@/features/campaigns/campaign-io";
import { sessionLogStoreFor } from "@/features/campaigns/session-log-source";
import { diagnosticsLog } from "@/lib/diagnostics";
import { intlTag, type Locale } from "@/lib/locale";
import { Button, Panel } from "@/ui";

/** Enough to step over an evening opened with no line yet. */
const NEWEST_LOGS = 3;

export function LastTimeCard({
  campaignId,
  locale,
  onOpen,
}: {
  campaignId: string;
  locale: Locale;
  /** Open the evening (its play log id) in the Diario. */
  onOpen: (sessionId: string) => void;
}) {
  const { t } = useTranslation();
  const [recap, setRecap] = useState<LastTimeRecap | null>(null);

  useEffect(() => {
    let cancelled = false;
    const failed = (what: string) => (error: unknown) => {
      diagnosticsLog("warn", `last-time.${what}-read-failed`, { message: String(error) });
      return [];
    };
    // both reads settle first, so an evening's borrowed text never swaps in late
    void Promise.all([
      sessionLogStoreFor(campaignId).recent(NEWEST_LOGS).catch(failed("logs")),
      listSessions(campaignId).catch(failed("sessions")),
    ]).then(([evenings, legacy]) => {
      if (!cancelled) setRecap(lastTimeRecap(evenings, legacy));
    });
    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  if (!recap) return null;
  const day = recap.day.toLocaleDateString(intlTag(locale), {
    day: "numeric",
    month: "long",
  });
  return (
    <Panel
      color="log"
      title={t("campaignHub.lastTime")}
      foot={
        <Button kind="quiet" icon="u-next" onClick={() => onOpen(recap.id)}>
          {t("campaignScreen.readAll")}
        </Button>
      }
    >
      <p className="f-quiet f-last-meta">
        {[day, recap.title].filter(Boolean).join(" · ")}
      </p>
      {recap.text ? (
        <div className="f-last-text" data-user-text="">
          <BlockMarkdown className="f-prose" text={recap.text} softBreaks />
        </div>
      ) : (
        <p className="f-quiet">{t("campaignHub.lastTimeNoNotes")}</p>
      )}
    </Panel>
  );
}
