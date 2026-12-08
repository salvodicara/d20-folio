/**
 * A member's own character in the campaign, from the Gruppo panel (the classic party
 * card's picker; for the DM, the classic DM tile's «Collega un personaggio
 * (facoltativo)»): pick one of your own characters from the shared menu, swap it for
 * another, or let it go. Nothing changes mid-fight (the fight holds the character), as
 * for every member (`attachChoices`).
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { RosterCharacterDoc } from "@/lib/character-cache";
import { Button, Menu } from "@/ui";

export function DmpcControl({
  characterId,
  name,
  roster,
  inCombat,
  attachLabel,
  onAttach,
}: {
  characterId: string | null;
  /** The attached character's name (the detach says whom). */
  name?: string;
  roster: readonly RosterCharacterDoc[];
  inCombat: boolean;
  /** The attach button's words: a player's «Collega il tuo personaggio»; the DM's
   *  optional character by default. */
  attachLabel?: string;
  /** The chosen character's id; "" lets the attached one go. */
  onAttach: (characterId: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (inCombat) return null;
  // the one attached now is not offered again
  const choices = roster.filter((c) => c.id !== characterId);
  const menu = (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      title={t("campaignHub.attachCharacter")}
    >
      {choices.map((c) => (
        <button
          key={c.id}
          type="button"
          className="f-menu-it"
          onClick={() => {
            setOpen(false);
            onAttach(c.id);
          }}
        >
          {c.character.name}
        </button>
      ))}
      {choices.length === 0 && <p className="f-quiet">{t("campaignHub.attachNone")}</p>}
    </Menu>
  );
  if (characterId)
    return (
      <>
        <Button kind="quiet" onClick={() => setOpen(true)}>
          {t("campaignScreen.swapCharacter")}
        </Button>
        <Button kind="quiet" onClick={() => onAttach("")}>
          {name
            ? t("campaignScreen.dmpcDetach", { name })
            : t("campaignHub.detachCharacter")}
        </Button>
        {menu}
      </>
    );
  return (
    <>
      <Button kind="quiet" icon="u-add" onClick={() => setOpen(true)}>
        {attachLabel ?? t("campaignHub.encounterAttachDmpc")}
      </Button>
      {menu}
    </>
  );
}
