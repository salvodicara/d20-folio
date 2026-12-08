/**
 * The DM's «Danni e cure» on the Scontro tab: who it lands on (every chosen creature, each
 * one a chip the DM can drop), one number, the damage type when it matters, Danni or
 * Cura (D&D Beyond's combat tracker: tap the HP, type, Damage; dnd5e's apply tray: the
 * same entry on every target). With one creature chosen, its conditions toggle below.
 * The look follows the player's own «Danni e cure» (PlayHp).
 * «Per i giocatori» sets what the players see of the chosen monsters, all at once: hidden
 * (an ambush), exact HP shown, ally (the classic MonsterCard's toggles; Foundry's tracker
 * hides a combatant from the players the same way).
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { DmEntry, DmTarget } from "@/domains/combat/dm-hit-plan";
import type { FightMark } from "@/domains/combat/fight-rows-view";
import { SRD_CONDITIONS } from "@/data/conditions";
import type { Locale } from "@/lib/locale";
import { conditionLabel } from "@/lib/views/tracker-view";
import { DAMAGE_TYPES, type DamageType } from "@/types/damage";
import { Button, Chip, Dialog, Field } from "@/ui";

const COMMON: readonly DamageType[] = ["slashing", "piercing", "bludgeoning"];
/** Exhaustion has levels: it stays on the character's sheet. */
const TOGGLES = SRD_CONDITIONS.map((c) => c.id).filter((id) => id !== "exhaustion");
const SHOWS: readonly FightMark[] = ["hidden", "revealed", "ally"];
const shows = (x: DmTarget, mark: FightMark) =>
  mark === "hidden"
    ? x.hidden === true
    : mark === "revealed"
      ? x.revealed === true
      : x.side === "ally";

export function DmHitDialog({
  targets,
  locale,
  onHit,
  onCondition,
  onShow,
  onTempHp,
  onRemove,
  onCard,
  onDeathSave,
  onClose,
}: {
  targets: readonly DmTarget[];
  locale: Locale;
  onHit: (targets: readonly DmTarget[], entry: DmEntry) => void;
  onCondition: (target: DmTarget, conditionId: string, active: boolean) => void;
  /** Set one of «Per i giocatori» on the chosen monsters (all on, or all off). */
  onShow: (monsters: readonly DmTarget[], mark: FightMark, on: boolean) => void;
  /** Temporary HP on the chosen monsters (a hero's live on their own sheet). */
  onTempHp?: (monsters: readonly DmTarget[], amount: number) => void;
  /** Take the chosen monsters out of the fight (one undo). */
  onRemove?: (monsters: readonly DmTarget[]) => void;
  /** A lone monster's card: its stat block, name, AC and notes. */
  onCard?: (target: DmTarget) => void;
  /** A lone hero at 0 HP: the DM ticks a death save for them (additive). */
  onDeathSave?: (target: DmTarget, outcome: "success" | "failure") => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set());
  const [text, setText] = useState("");
  const [type, setType] = useState<DamageType | undefined>(undefined);
  const [allTypes, setAllTypes] = useState(false);
  const chosen = targets.filter((x) => !dropped.has(x.id));
  const amount = /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;
  const healable = chosen.some((x) => x.kind === "monster");
  const shown = allTypes ? DAMAGE_TYPES : COMMON;
  const only = chosen.length === 1 ? chosen[0] : undefined;
  const monsters = chosen.filter((x) => x.kind === "monster");
  const commit = (entry: DmEntry) => {
    onHit(chosen, entry);
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      color="ini"
      title={t("play.hp.title")}
      closeLabel={t("common.close")}
    >
      <div className="f-ask">
        <span className="f-lbl">{t("fight.dm.on")}</span>
        <div className="f-chips">
          {targets.map((x) => (
            <Chip
              key={x.id}
              pressed={!dropped.has(x.id)}
              onClick={() => {
                const next = new Set(dropped);
                if (next.has(x.id)) next.delete(x.id);
                else next.add(x.id);
                setDropped(next);
              }}
            >
              {x.name + "\u00a0· " + `${x.hp.current}/${x.hp.max}`}
              {/* its AC, so the DM reads a hit against it (#1500); the name stays the same */}
              {x.ac !== undefined && (
                <span className="f-chip-ac" aria-hidden="true">
                  {`${t("stats.ac")} ${String(x.ac)}`}
                </span>
              )}
            </Chip>
          ))}
        </div>
        {onCard && only?.kind === "monster" && (
          <Button kind="quiet" icon="u-edit" onClick={() => onCard(only)}>
            {t("fight.dm.card")}
          </Button>
        )}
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
      <div className="f-ask">
        <div className="f-chips">
          {shown.map((d) => (
            <Chip
              key={d}
              pressed={type === d}
              onClick={() => setType(type === d ? undefined : d)}
            >
              {t(`srd.damage_${d}`)}
            </Chip>
          ))}
          {!allTypes && (
            <Chip pressed={false} onClick={() => setAllTypes(true)}>
              {t("play.hp.otherType")}
            </Chip>
          )}
        </div>
      </div>
      <div className="f-hp-acts f-ask">
        <Button
          kind="danger"
          icon="g-hp-damage"
          wide
          disabled={!amount || chosen.length === 0}
          onClick={() =>
            amount && commit({ kind: "damage", amount, ...(type ? { type } : {}) })
          }
        >
          {t("mechanics.cast.optionDamage")}
        </Button>
        <Button
          kind="heal"
          icon="g-hp-heal"
          wide
          disabled={!amount || !healable}
          onClick={() => amount && commit({ kind: "heal", amount })}
        >
          {t("combat.heal")}
        </Button>
      </div>
      {onTempHp && monsters.length > 0 && (
        <div className="f-ask">
          <Button
            wide
            disabled={!amount}
            onClick={() => {
              if (!amount) return;
              onTempHp(monsters, amount);
              onClose();
            }}
          >
            {t("combat.tempHpRollLabel")}
          </Button>
        </div>
      )}
      {chosen.some((x) => x.kind === "pc") && (
        <p className="f-quiet f-ask">{t("fight.dm.pcRule")}</p>
      )}
      {monsters.length > 0 && (
        <div className="f-ask">
          <span className="f-lbl">{t("fight.dm.forPlayers")}</span>
          <div className="f-chips">
            {SHOWS.map((mark) => {
              const on = monsters.every((x) => shows(x, mark));
              return (
                <Chip key={mark} pressed={on} onClick={() => onShow(monsters, mark, !on)}>
                  {mark === "ally"
                    ? t("campaignHub.encounterAlly")
                    : t(`fight.dm.show.${mark}`)}
                </Chip>
              );
            })}
          </div>
        </div>
      )}
      {only && (
        <div className="f-ask">
          <span className="f-lbl">{t("combat.effectReview.conditions")}</span>
          <div className="f-chips">
            {TOGGLES.map((id) => {
              const on = only.conditions.includes(id);
              return (
                <Chip key={id} pressed={on} onClick={() => onCondition(only, id, !on)}>
                  {conditionLabel(id, locale)}
                </Chip>
              );
            })}
          </div>
        </div>
      )}
      {onRemove && monsters.length > 0 && (
        <div className="f-ask">
          <Button
            kind="quiet"
            icon="u-delete"
            onClick={() => {
              onRemove(monsters);
              onClose();
            }}
          >
            {t("fight.dm.remove")}
          </Button>
        </div>
      )}
      {onDeathSave && only?.kind === "pc" && only.hp.current === 0 && (
        <div className="f-ask">
          <span className="f-lbl">{t("fight.dm.deathSaves")}</span>
          <p className="f-quiet">
            {t("fight.dm.deathSaveMarks", {
              successes: only.deathSaves?.successes ?? 0,
              failures: only.deathSaves?.failures ?? 0,
            })}
          </p>
          <div className="f-chips">
            {(["success", "failure"] as const).map((outcome) =>
              (outcome === "success"
                ? (only.deathSaves?.successes ?? 0)
                : (only.deathSaves?.failures ?? 0)) < 3 ? (
                <Chip
                  key={outcome}
                  pressed={false}
                  onClick={() => onDeathSave(only, outcome)}
                >
                  {t(`fight.dm.deathSaveTick.${outcome}`)}
                </Chip>
              ) : null
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
