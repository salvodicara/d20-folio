/**
 * The new sheet's rules reference (#1609; parity with the classic sheet's
 * SituationalRules). A quiet «Rules Reference» action at the end of the situations row
 * opens a read-only dialog: Cover, Mounted Combat, Underwater Combat and Travel Pace,
 * one short section each, as D&D Beyond and Foundry open a rule's reference from the
 * situation it belongs to. The SRD lines come localized from the same presenter the
 * classic panel reads (`buildSituationalRulesView`); travel distances localize through
 * the shared distance helpers. Nothing here is per character, and nothing is applied.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useLocale } from "@/hooks/useLocale";
import { localeDistance, localeMiles } from "@/lib/utils";
import {
  buildSituationalRulesView,
  type RuleLineVM,
} from "@/lib/views/situational-rules-view";
import { Button, Dialog } from "@/ui";

/** A reference row; travel pace adds its effect on a line of its own. */
type Row = RuleLineVM & { note?: string | null };

function Section({ title, rows }: { title: string; rows: readonly Row[] }) {
  return (
    <section className="f-rules-ref">
      <h3 className="f-act-gh">{title}</h3>
      <dl className="f-prof-l">
        {rows.map((r) => (
          <div key={r.id}>
            <dt className="f-lbl">{r.term}</dt>
            <dd>{r.desc}</dd>
            {r.note && <dd className="f-help">{r.note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PlayRulesReference() {
  const { t } = useTranslation();
  const { language: locale } = useLocale();
  const [open, setOpen] = useState(false);
  const title = t("combat.rulesReference.title");
  return (
    <>
      <Button kind="quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {title}
      </Button>
      {open && (
        <RulesReferenceDialog
          title={title}
          locale={locale}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function RulesReferenceDialog({
  title,
  locale,
  onClose,
}: {
  title: string;
  locale: ReturnType<typeof useLocale>["language"];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const view = buildSituationalRulesView(locale);
  return (
    <Dialog open onClose={onClose} title={title} closeLabel={t("common.close")}>
      <p className="f-help">{t("combat.rulesReference.hint")}</p>
      <Section title={t("combat.rulesReference.cover")} rows={view.cover} />
      <Section title={t("combat.rulesReference.mounted")} rows={view.mounted} />
      <Section title={t("combat.rulesReference.underwater")} rows={view.underwater} />
      <Section
        title={t("combat.rulesReference.travel")}
        rows={view.travel.map((p) => ({
          id: p.id,
          term: p.name,
          desc: [
            t("combat.rulesReference.perMinute", {
              dist: localeDistance(p.perMinuteFt, locale),
            }),
            t("combat.rulesReference.perHour", {
              dist: localeMiles(p.perHourMiles, locale),
            }),
            t("combat.rulesReference.perDay", {
              dist: localeMiles(p.perDayMiles, locale),
            }),
          ].join(" · "),
          note: p.effect,
        }))}
      />
    </Dialog>
  );
}
