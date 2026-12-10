import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ModalShell } from "@/components/shared/ModalShell";
import { ModalBody, ModalFoot } from "@/components/ui/modal-head";
import { Button } from "@/components/ui/button";
import { FeatSpellChoicesPicker } from "@/components/sheet/FeatSpellChoicesPicker";
import { isSpellChoicesComplete, type SpellChoicePicks } from "@/lib/feat-spell-choices";
import {
  applyFeatSpellRepair,
  featSpellRepairSlots,
  featSpellRepairUnavailable,
} from "@/lib/feature-choice-repair";
import { useCharacterStore } from "@/stores/characterStore";

export function FeatSpellChoiceRepairModal({
  featId,
  name,
  onClose,
}: {
  featId: string;
  name: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const character = useCharacterStore((state) => state.character);
  const [picks, setPicks] = useState<SpellChoicePicks>({});
  const slots = useMemo(() => featSpellRepairSlots(featId), [featId]);
  const unavailableSpellIds = useMemo(
    () => featSpellRepairUnavailable(character?.character.spells ?? [], slots),
    [character?.character.spells, slots]
  );

  const save = (): void => {
    const current = useCharacterStore.getState().character;
    const next = current && applyFeatSpellRepair(current, featId, picks);
    if (!next) return;
    useCharacterStore.getState().setCharacter(next);
    onClose();
  };

  return (
    <ModalShell open onClose={onClose} title={t("featChoices.completeTitle", { name })}>
      <ModalBody>
        <FeatSpellChoicesPicker
          slots={slots}
          picks={picks}
          onChange={setPicks}
          existingSpellIds={unavailableSpellIds}
        />
      </ModalBody>
      <ModalFoot>
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="primary"
          disabled={!isSpellChoicesComplete(slots, picks)}
          onClick={save}
        >
          {t("common.save")}
        </Button>
      </ModalFoot>
    </ModalShell>
  );
}
