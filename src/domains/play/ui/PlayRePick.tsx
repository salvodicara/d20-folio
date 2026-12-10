/**
 * Change a "pick N" choice outside level-up: Eldritch Invocations, Metamagic,
 * maneuvers, mastered weapons. Pattern source: D&D Beyond's «Manage» on a class
 * feature in Features & Traits (the feature's choices, changed in place). The options,
 * the total and the write are the classic Features tab's re-pick (`rePickGroups`,
 * `applyRePick`); the grid is the level-up's (`PickGrid`, with its inspect card), and
 * a pick past the total drops the oldest, as there. «Salva» writes with a 5 s undo.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { RE_PICK_TITLE, saveRePick } from "@/domains/play/re-pick";
import type { InfoKind } from "@/domains/spells/option-info";
import { PickGrid } from "@/domains/spells/ui/PickGrid";
import { togglePick } from "@/lib/creation/picks";
import type { Locale } from "@/lib/locale";
import type { RePickGroup, RePickKey } from "@/lib/views/re-pick-view";
import { Button, Dialog, type ArtKind } from "@/ui";

const INFO: Record<RePickKey, InfoKind> = {
  maneuvers: "maneuver",
  metamagic: "metamagic",
  invocations: "invocation",
  "weapon-mastery": "weapon",
};

const ART: Partial<Record<RePickKey, ArtKind>> = { "weapon-mastery": "equipment" };

export function PlayRePick({
  docId,
  group,
  locale,
  onClose,
}: {
  docId: string;
  group: RePickGroup;
  locale: Locale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>(group.current);
  const title = t(RE_PICK_TITLE[group.key]);
  return (
    <Dialog
      open
      onClose={onClose}
      color="act"
      title={title}
      closeLabel={t("common.close")}
      actions={
        <>
          <Button kind="quiet" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            kind="primary"
            onClick={() => {
              saveRePick(
                docId,
                group,
                picked,
                t("play.features.rePicked", { name: title })
              );
              onClose();
            }}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <PickGrid
        label={title}
        options={group.options}
        picked={picked}
        art={ART[group.key]}
        info={INFO[group.key]}
        count={group.max}
        locale={locale}
        onToggle={(id) => setPicked((p) => togglePick(p, id, group.max))}
      />
    </Dialog>
  );
}
