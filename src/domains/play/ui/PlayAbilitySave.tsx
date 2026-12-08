/**
 * An ability tile's saving throw on the Play header (D&D Beyond's saving-throw block):
 * «TS +6» under every modifier, gold with a dot when proficient, so all six saves read
 * at a glance as D&D Beyond's six save boxes do. A tap opens the
 * save's pane, as every other number on the sheet does: where the total comes from
 * (the modifier, proficiency, «Aura di Bren +3») and «Personalizza».
 */
import { useTranslation } from "react-i18next";

import type { PlayHeaderView } from "@/domains/play/play-header-view";

type Ability = PlayHeaderView["abilities"][number];

const signed = (n: number) => (n >= 0 ? `+${String(n)}` : `−${String(Math.abs(n))}`);

export function PlayAbilitySave({
  ability,
  onOpen,
}: {
  ability: Ability;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const title = `${t("abilities.savingThrowHead")} · ${t(`abilities.${ability.id}`)}`;
  return (
    <dd className="f-ab-save" data-prof={ability.save || undefined}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={[
          title,
          signed(ability.saveTotal),
          ability.save ? `(${t("abilities.legendProficient")})` : null,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={onOpen}
      >
        {`${t("abilities.save")} ${signed(ability.saveTotal)}`}
      </button>
    </dd>
  );
}
