/**
 * Gruppo's «L'ultima volta» (parity gap 16, the classic Live tab's «Last time…» card): the
 * newest evening's number, date and the first lines of its text, so the table picks up
 * where it stopped; «Read all» opens that evening in the Diario. It reads what the Diario
 * reads (the play logs, and the old session pages for their text) and shows nothing until
 * an evening has been played. The text is the table's shared session text: the player
 * and the DM see the same card. The next session lives in the page header.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { BlockMarkdown } from "@/components/shared/BlockMarkdown";
import { lastTimeRecap } from "@/domains/chronicle/diary-view";
import { listSessions } from "@/features/campaigns/campaign-io";
import { useSessionReports } from "@/features/campaigns/useSessionReports";
import { diagnosticsLog } from "@/lib/diagnostics";
import { intlTag, type Locale } from "@/lib/locale";
import type { SessionLogDoc } from "@/types/campaign";
import { Button, Panel } from "@/ui";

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
  const { logs } = useSessionReports(campaignId);
  const [legacy, setLegacy] = useState<SessionLogDoc[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    listSessions(campaignId)
      .then((sessions) => {
        if (!cancelled) setLegacy(sessions);
      })
      .catch((error: unknown) => {
        diagnosticsLog("warn", "last-time.sessions-read-failed", {
          message: String(error),
        });
        if (!cancelled) setLegacy([]);
      });
    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  // wait for the old pages too, so an evening's borrowed text never swaps in late
  const recap = legacy && lastTimeRecap(logs, legacy);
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
        {[t("campaignHub.sessionN", { n: recap.n }), recap.title, day]
          .filter(Boolean)
          .join(" · ")}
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
