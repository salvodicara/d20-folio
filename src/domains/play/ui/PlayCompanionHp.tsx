/**
 * A companion's hit points, and how many creatures a cast fields, on the new sheet
 * (#1614). Pattern source: D&D Beyond's companion card (HP with damage and healing),
 * and our classic companion HP stepper and summon count stepper. A tap on the
 * companion's vitals opens it: how many, «Danni» or «Cura»; for a group, the count.
 * Each change goes through the classic store's event (`set-companion-hp`,
 * `set-companion-count`) and comes with an undo toast. `CompanionVitals` is the
 * header's tap target that opens it.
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
import { Button, Dialog, Field, Stepper } from "@/ui";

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
  const changeHp = (intent: "damage" | "heal") => {
    setCompanionHpUndoable(companion, amount, intent, t);
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="ini"
      title={companion.name}
      closeLabel={t("common.close")}
    >
      <div className="f-ask">
        <p className="f-quiet">{companionVitals(companion, t)}</p>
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
      <CompanionCount companion={companion} />
    </Dialog>
  );
}

/** A companion's section header vitals: a button that opens its hit points, or plain
 *  text on a read-only sheet. */
export function CompanionVitals({
  companion,
  readonly,
}: {
  companion: PlayCompanion;
  readonly: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const vitals = companionVitals(companion, t);
  if (readonly) return <span className="f-gh-slots">{vitals}</span>;
  return (
    <>
      <button
        type="button"
        className="f-gh-slots f-link"
        aria-haspopup="dialog"
        aria-label={`${t("play.companions.hpAria", { name: companion.name })}: ${vitals}`}
        onClick={() => setOpen(true)}
      >
        {vitals}
      </button>
      {open && <PlayCompanionHp companion={companion} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A group's count: how many creatures the cast fields, with − and +. */
function CompanionCount({ companion }: { companion: PlayCompanion }) {
  const { t } = useTranslation();
  const count = companion.count;
  if (count === undefined) return null;
  // «Scheletro 2» → the group's name, «Scheletro»
  const groupName = companion.name.replace(/\s\d+$/, "");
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
    <div className="f-ask">
      <span className="f-lbl">{t("features.countLabel")}</span>
      <Stepper
        value={count}
        min={1}
        max={MAX_SUMMONED}
        label={t("features.countLabel")}
        less={t("features.countFewer", { name: groupName })}
        more={t("features.countMore", { name: groupName })}
        onChange={(n) => n !== count && changeCount(n)}
      />
    </div>
  );
}

type T = (key: string, opts?: Record<string, unknown>) => string;

/** «22/30 HP · AC 13». */
function companionVitals(c: PlayCompanion, t: T): string {
  return t("play.companions.vitals", { current: c.hp.current, max: c.hp.max, ac: c.ac });
}

/** The classic store's companion HP write, with an undo toast; nothing for no amount. */
function setCompanionHpUndoable(
  companion: PlayCompanion,
  amount: number,
  intent: "damage" | "heal",
  t: T
): void {
  if (amount <= 0) return;
  const current = companionHpAfter(companion.hp, amount, intent);
  registerUndoableToast(
    {
      message: t("play.companions.hpChanged", {
        name: companion.name,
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
}
