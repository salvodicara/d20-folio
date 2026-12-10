/**
 * The Speed pane's movement list: every speed the character has (walk, climb, swim,
 * fly, burrow) and its jumps, running and from a standstill. A speed's number opens
 * a field under its row to set it by hand, as the classic sheet's speed editor does.
 */
import { Fragment, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { playMovementView } from "@/domains/play/play-number-view";
import { computedRanges } from "@/features/character/range-overrides";
import type { Locale } from "@/lib/locale";
import { localeDistance } from "@/lib/utils";
import type { CharacterDoc } from "@/types/character";

import { PlayRangeField } from "./PlayRangeField";
import { RangeLink } from "./PlayRangeLink";

/** The other speeds the character has and its jumps (gap #15); the owner sets a
 *  speed's range by hand under its row (#1608). */
export function MovementList({
  doc,
  locale,
  readonly,
}: {
  doc: CharacterDoc;
  locale: Locale;
  readonly: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  // the speed whose hand-set range is open under its row (#1608)
  const [editing, setEditing] = useState<string | null>(null);
  const { speeds, jump } = playMovementView(doc);
  const ft = (n: number) => localeDistance(n, locale);
  return (
    <div className="f-stack f-num-move">
      <span className="f-lbl" id={id}>
        {t("combat.movement")}
      </span>
      <ul className="f-ab-parts" aria-labelledby={id}>
        {speeds.map((s) => {
          const name = t(`character.speed_${s.kind}`);
          return (
            <Fragment key={s.kind}>
              <li>
                <span>{name}</span>
                {readonly ? (
                  <b>{ft(s.ft)}</b>
                ) : (
                  <RangeLink
                    {...{ name, readonly }}
                    shown={ft(s.ft)}
                    expanded={editing === s.kind}
                    onClick={() => setEditing(editing === s.kind ? null : s.kind)}
                  />
                )}
              </li>
              {editing === s.kind && (
                <li>
                  <PlayRangeField
                    doc={doc}
                    field="speedOverrides"
                    kind={s.kind}
                    name={name}
                    computedFt={computedRanges(doc).speeds[s.kind] ?? s.ft}
                    locale={locale}
                    onDone={() => setEditing(null)}
                  />
                </li>
              )}
            </Fragment>
          );
        })}
        <JumpRows jump={jump} ft={ft} />
      </ul>
    </div>
  );
}

/** The jumps, running and from a standstill, and a leap a feature grants. */
function JumpRows({
  jump,
  ft,
}: {
  jump: ReturnType<typeof playMovementView>["jump"];
  ft: (n: number) => string;
}) {
  const { t } = useTranslation();
  const jumpValue = (running: number, standing: number) =>
    t("play.number.jumpValue", { running: ft(running), standing: ft(standing) });
  return (
    <>
      <li>
        <span>{t("abilities.longJump")}</span>
        <b>{jumpValue(jump.long, jump.standingLong)}</b>
      </li>
      <li>
        <span>{t("abilities.highJump")}</span>
        <b>{jumpValue(jump.high, jump.standingHigh)}</b>
      </li>
      {jump.leap && (
        <li>
          <span>{t("abilities.leap")}</span>
          <b>
            {t("abilities.leapValue", {
              distance: ft(jump.leap.distanceFt),
              cost: ft(jump.leap.movementCostFt),
            })}
          </b>
        </li>
      )}
    </>
  );
}
