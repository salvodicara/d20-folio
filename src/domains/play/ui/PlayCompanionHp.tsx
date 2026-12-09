/**
 * A companion's hit points, and how many creatures a cast fields, on the new sheet
 * (#1614). Pattern source: D&D Beyond's companion card (HP with damage and healing),
 * and our classic companion HP stepper and summon count stepper. A tap on the
 * companion's vitals opens it: how many, «Danni» or «Cura»; for a group, the count.
 * Each change goes through the classic store's event (`set-companion-hp`,
 * `set-companion-count`) and comes with an undo toast.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  companionHpAfter,
  type PlayCompanion,
} from "@/domains/play/play-companions-view";
import { MAX_SUMMONED } from "@/lib/summon-count";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import { Button, Dialog, Field } from "@/ui";

export function PlayCompanionHp({
  companion,
  onClose,
}: {
  companion: PlayCompanion;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const amount = /^\d+$/.test(text.trim()) ? Number(text.trim()) : 0;
  const name = companion.name;

  const changeHp = (intent: "damage" | "heal") => {
    if (amount <= 0) return;
    const current = companionHpAfter(companion.hp, amount, intent);
    registerUndoableToast(
      {
        message: t("play.companions.hpChanged", {
          name,
          current,
          max: companion.hp.max,
        }),
      },
      () =>
        useCharacterStore
          .getState()
          .dispatch({ kind: "set-companion-hp", featureId: companion.key, current }),
      { turnScoped: false }
    );
    onClose();
  };

  const count = companion.count;
  // «Scheletro 2» → the group's name, «Scheletro»
  const groupName = count ? name.replace(/\s\d+$/, "") : name;
  const changeCount = (next: number) =>
    registerUndoableToast(
      { message: t("play.companions.countChanged", { name: groupName, count: next }) },
      () =>
        useCharacterStore.getState().dispatch({
          kind: "set-companion-count",
          groupId: companion.groupId,
          count: next,
        }),
      { turnScoped: false }
    );

  return (
    <Dialog
      open
      onClose={onClose}
      color="ini"
      title={name}
      closeLabel={t("common.close")}
    >
      <div className="f-ask">
        <p className="f-quiet">
          {t("play.companions.vitals", {
            current: companion.hp.current,
            max: companion.hp.max,
            ac: companion.ac,
          })}
        </p>
      </div>
      <div className="f-ask">
        <Field
          label={t("play.hp.amount")}
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          className="f-in f-in-big"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="f-hp-acts f-ask">
        <Button
          kind="danger"
          icon="g-hp-damage"
          wide
          disabled={amount <= 0 || companion.hp.current === 0}
          onClick={() => changeHp("damage")}
        >
          {t("mechanics.cast.optionDamage")}
        </Button>
        <Button
          kind="heal"
          icon="g-hp-heal"
          wide
          disabled={amount <= 0 || companion.fallen}
          onClick={() => changeHp("heal")}
        >
          {t("combat.heal")}
        </Button>
      </div>
      {count !== undefined && (
        <div className="f-ask">
          <span className="f-lbl">{t("features.countLabel")}</span>
          <div className="f-acts">
            <Button
              disabled={count <= 1}
              aria-label={t("features.countFewer", { name: groupName })}
              onClick={() => changeCount(count - 1)}
            >
              −
            </Button>
            <b className="f-count" aria-live="polite">
              {count}
            </b>
            <Button
              disabled={count >= MAX_SUMMONED}
              aria-label={t("features.countMore", { name: groupName })}
              onClick={() => changeCount(count + 1)}
            >
              +
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
