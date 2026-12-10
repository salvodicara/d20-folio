/**
 * What one «Risorse» row shows: its name, a pip per use for a small pool, and the
 * count left of the maximum, marked when a maximum was set by hand («Gestisci slot»,
 * D&D Beyond's mark). An item's charges not rolled yet say so instead of a count.
 */
import { useTranslation } from "react-i18next";

import type { PlayResource } from "@/domains/play/play-left-view";
import { needsFirstRoll } from "@/domains/play/play-resource-row";
import { Icon } from "@/ui";

const MAX_PIPS = 8;

export function ResourceBody({ r, name }: { r: PlayResource; name: string }) {
  const { t } = useTranslation();
  const needsRoll = needsFirstRoll(r);
  return (
    <>
      <span className="f-res-t">{name}</span>
      {!needsRoll && r.max <= MAX_PIPS && (
        <span className="f-pips" aria-hidden="true">
          {Array.from({ length: r.max }, (_, i) => (
            <i key={i} data-on={i < r.left || undefined} />
          ))}
        </span>
      )}
      <span className="f-res-n" data-override={r.slotOverridden || undefined}>
        {needsRoll
          ? t("magicItems.resourceNeedsRoll")
          : `${String(r.left)}/${String(r.max)}`}
        {r.slotOverridden && (
          <>
            <Icon name="u-edit" />
            <span className="f-sr">{t("play.res.byHand")}</span>
          </>
        )}
      </span>
    </>
  );
}
