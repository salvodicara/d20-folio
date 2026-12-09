/**
 * The fight panel's foot: the turn's actions.
 *
 * - On a laptop: one row, the lit action first («Turno successivo», or «Tira
 *   l'iniziativa» for whoever still has to roll), then back, the other rolls and
 *   «Fine scontro».
 * - On a phone (#1501): one sticky bar at the thumb, «‹» back and the lit action, with the
 *   rarer actions behind «⋮». Pattern source: Foundry v13's tracker, which pins previous
 *   and next at its foot; D&D Beyond's phone keeps the one action in reach.
 * - A player who has to roll sees the roll as the lit action (#1502), never as a
 *   secondary beside «Fine scontro».
 */
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { FightControls } from "@/domains/combat/fight-controls";
import { Button, Icon, Menu } from "@/ui";

export interface FightFootActions {
  pass: () => void;
  back: () => void;
  roll: () => void;
  rollMissing: () => void;
  end: () => void;
}

export interface FightFootItem {
  key: string;
  label: string;
  run: () => void;
}

export function FightFoot({
  controls,
  actions,
  phone = false,
  more: extra = [],
}: {
  controls: FightControls;
  actions: FightFootActions;
  phone?: boolean;
  /** Rarer actions of the viewer's own (their hero sits out or comes back in). */
  more?: readonly FightFootItem[];
}) {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  // The one lit action: the turn when it can pass, else the roll still owed.
  const lit = controls.pass ? "pass" : controls.roll ? "roll" : null;
  const items: FightFootItem[] = [
    ...extra,
    ...(controls.roll && lit !== "roll"
      ? [
          {
            key: "roll",
            label: t("campaignHub.encounterRollInitiative"),
            run: actions.roll,
          },
        ]
      : []),
    ...(controls.rollMissing
      ? [{ key: "rollMissing", label: t("fight.rollMissing"), run: actions.rollMissing }]
      : []),
    ...(controls.end ? [{ key: "end", label: t("fight.end"), run: actions.end }] : []),
  ];
  const litButton: ReactNode =
    lit === "pass" ? (
      <Button kind="primary" wide icon="u-next" onClick={actions.pass}>
        {t("campaignHub.encounterNextTurn")}
      </Button>
    ) : lit === "roll" ? (
      <Button kind="primary" wide onClick={actions.roll}>
        {t("campaignHub.encounterRollInitiative")}
      </Button>
    ) : null;

  if (!phone)
    return (
      <>
        {litButton}
        {controls.back && (
          <Button icon="u-back" onClick={actions.back}>
            {t("fight.back")}
          </Button>
        )}
        {items.map((item) => (
          <Button
            key={item.key}
            kind={item.key === "end" ? "quiet" : "ghost"}
            onClick={item.run}
          >
            {item.label}
          </Button>
        ))}
      </>
    );

  return (
    <div className="f-fight-bar">
      {controls.back && (
        <button
          type="button"
          className="f-btn f-fight-bar-icon"
          data-kind="ghost"
          aria-label={t("fight.back")}
          onClick={actions.back}
        >
          <Icon name="u-back" />
        </button>
      )}
      {litButton}
      {items.length > 0 && (
        <>
          <button
            type="button"
            className="f-btn f-fight-bar-icon"
            data-kind="ghost"
            aria-label={t("fight.moreActions")}
            aria-haspopup="dialog"
            onClick={() => setMore(true)}
          >
            <Icon name="u-more" />
          </button>
          <Menu open={more} onClose={() => setMore(false)} title={t("fight.moreActions")}>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                className="f-menu-it"
                onClick={() => {
                  setMore(false);
                  item.run();
                }}
              >
                {item.label}
              </button>
            ))}
          </Menu>
        </>
      )}
    </div>
  );
}
