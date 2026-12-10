import { useTranslation } from "react-i18next";

import type { PlayHeaderView } from "@/domains/play/play-header-view";
import { HpRing, Icon } from "@/ui";
import type { SheetPortrait } from "./PlayPortrait";

/**
 * The header's medal: the HP ring around the portrait. For the owner it is a button
 * (D&D Beyond's portrait edit: tap the portrait itself). The badge invites a first
 * portrait; once there is one it shows only on hover or focus, and while a save runs
 * it turns, so the HP ring is never dimmed or covered.
 */
export function PlayMedal({
  view,
  size,
  portrait,
}: {
  view: PlayHeaderView;
  size: number;
  /** The owner's portrait controls; absent when read-only. */
  portrait?: SheetPortrait;
}) {
  const { t } = useTranslation();
  const ring = (
    <HpRing
      hp={view.hp.current}
      max={view.hp.max}
      temp={view.hp.temp}
      size={size}
      portrait={view.portraitUrl ?? undefined}
      crop={view.portraitCrop}
      name={view.name}
      ornate
    />
  );
  if (!portrait?.onMedal) return ring;
  const has = !!view.portraitUrl;
  return (
    <button
      type="button"
      className="f-char-portrait"
      aria-label={t(has ? "portrait.menu.edit" : "portrait.sheet.add")}
      aria-haspopup="dialog"
      aria-busy={portrait.busy || undefined}
      disabled={portrait.busy}
      data-has={has ? "" : undefined}
      onClick={portrait.onMedal}
    >
      {ring}
      <span className="f-char-portrait-badge" aria-hidden="true">
        <Icon name={has ? "u-edit" : "u-add"} size={14} />
      </span>
    </button>
  );
}
