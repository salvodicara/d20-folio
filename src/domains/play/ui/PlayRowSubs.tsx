/**
 * An action row's quiet lines under its name: what it is at a glance, then the netted
 * Advantage or Disadvantage on its attack roll in the classic card's words (D&D
 * Beyond's ADV/DIS beside the roll; #1630).
 */
import { useTranslation } from "react-i18next";

import { attackRollWords } from "@/lib/views/attack-roll-state";
import type { AttackRollView } from "@/lib/views/sheet-view";

export function RowSubs({
  sub,
  roll,
}: {
  /** Already filtered: the empty parts are gone. */
  sub: readonly (string | null)[];
  roll: AttackRollView | undefined;
}) {
  const { t } = useTranslation();
  const words = roll ? attackRollWords(roll, t) : [];
  return (
    <>
      {sub.length > 0 && <div className="f-row-s">{sub.join(" · ")}</div>}
      {words.length > 0 && <div className="f-row-s">{words.join(" · ")}</div>}
    </>
  );
}
