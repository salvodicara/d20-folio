/**
 * The Concentration chip on the Play header (the classic StatusLedge's concentration
 * row, on the rules lane's `concentration-model`): it opens the same popover as
 * «Effetti», with the spell, the rounds it still holds, the condition that breaks it
 * (Incapacitated) as a warning, and «Interrompi concentrazione», with the store's undo.
 */
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import {
  concentrationModel,
  dropConcentration,
} from "@/domains/play/concentration-model";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import type { Locale } from "@/lib/locale";
import { remainingOf } from "@/lib/views/effect-chips-view";
import type { CharacterDoc } from "@/types/character";
import { Button, Chip, Icon, Panel, PanelClose } from "@/ui";
import { usePopover } from "./use-popover";

/** The time the Concentration still holds, read as «Effects» reads it (#1633):
 *  rounds under a minute, minutes from a minute up; null when it has no clock. */
function timeLeft(roundsLeft: number | null, t: TFunction): string | null {
  const remaining = remainingOf(roundsLeft ?? undefined);
  if (remaining === null) return null;
  return "rounds" in remaining
    ? t("play.effectsRounds", { count: remaining.rounds })
    : t("equipment.armorTimeMinutes", { count: remaining.minutes });
}

export function PlayConcentration({
  doc,
  locale,
}: {
  doc: CharacterDoc;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  const { open, setOpen, close, ref } = usePopover();
  const model = concentrationModel(doc, locale);
  if (!model.spell) return null;
  const left = timeLeft(model.roundsLeft, t);
  return (
    <div className="f-condwrap" ref={ref}>
      <Chip kind="conc" pressed={open} onClick={() => setOpen((o) => !o)}>
        {/* it says what it is: a beginner reads «Trama Ipnotica» alone as an effect */}
        <Icon name="g-concentration" />
        {[t("combat.concentration"), model.spell.name, left].filter(Boolean).join(" · ")}
      </Chip>
      {open && (
        <div className="f-condpop" role="dialog" aria-label={model.spell.name}>
          <Panel
            color="res"
            title={t("combat.concentration")}
            aside={<PanelClose label={t("common.close")} onClose={close} />}
          >
            <div className="f-cond-row">
              <div className="f-cond-main">
                <span className="f-row-t">{model.spell.name}</span>
                {left && <span className="f-row-s">{left}</span>}
              </div>
            </div>
            {model.blockedBy && (
              <p className="f-note" data-c="cond" role="status">
                {t("combat.concentrationBlockedNote", {
                  condition: model.blockedBy.name,
                })}
              </p>
            )}
            {!readonly && (
              <div className="f-acts">
                <Button
                  kind={model.blockedBy ? "primary" : "ghost"}
                  onClick={() => {
                    dropConcentration();
                    setOpen(false);
                  }}
                >
                  {t("combat.clearConcentration")}
                </Button>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
