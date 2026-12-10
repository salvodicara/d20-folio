/**
 * A fading D20 Test penalty (Raise Dead: −4, one less each Long Rest) in the new
 * sheet's conditions panel, as on the classic sheet's conditions: a row counting down
 * while it runs, and a «Situazioni» chip to start one. Both write through the store
 * with the classic sheet's undo toasts.
 */
import { useTranslation } from "react-i18next";
import { Button, Chip } from "@/ui";
import type { useFadingPenalties } from "./use-fading-penalties";

type Penalties = ReturnType<typeof useFadingPenalties>;

export function FadingPenaltyRows({ p, readonly }: { p: Penalties; readonly: boolean }) {
  const { t } = useTranslation();
  return p.running.map(([id, n]) => (
    <div key={id} className="f-cond-row">
      <div className="f-cond-main">
        <span className="f-row-t">{p.name(id)}</span>
        <span className="f-row-s">{t("play.conditions.penaltyNote", { n })}</span>
      </div>
      {!readonly && <Button onClick={() => p.toggle(id)}>{t("common.remove")}</Button>}
    </div>
  ));
}

export function FadingPenaltyStart({ p, readonly }: { p: Penalties; readonly: boolean }) {
  const { t } = useTranslation();
  if (readonly || p.startable.length === 0) return null;
  return (
    <div className="f-ask">
      <span className="f-lbl">{t("play.conditions.penalties")}</span>
      <div className="f-chips">
        {p.startable.map(([id, def]) => (
          <Chip key={id} pressed={false} onClick={() => p.toggle(id)}>
            {t("character.fadingPenaltyOption", { name: p.name(id), n: def.start })}
          </Chip>
        ))}
      </div>
    </div>
  );
}
