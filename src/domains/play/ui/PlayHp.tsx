/**
 * «Danni e cure» (approved prototype x-play-hp), opened from the header's Hit Points:
 * how many, the damage type when it matters (the common three, the ones the character
 * defends against, «Altro tipo» for the rest), Danni or Cura, a note that says what
 * the damage will do (`hpEntryNote`, the same path Danni commits), and the temporary
 * Hit Points, which don't add up. Every change goes through `useHpControls`, with its
 * undo toast. The max HP row opens its number pane (where it comes from, «Personalizza»),
 * as D&D Beyond's HP manager holds the max HP modifier and override. «Caduta» is the fall
 * preset (SRD «Falling», the classic HP popover's): the distance names the d6 to roll,
 * the rolled total goes in «how many» and lands as Bludgeoning, Prone when it hurts.
 *
 * A hit in several parts (8 slashing + 7 fire, #1613) is entered as the classic HP
 * popover stages it: «Aggiungi altro» keeps the part typed so far and empties the field
 * for the next; each part has its type and, when the character resists a source
 * (damage from spells), that source. Danni commits every part together.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { hpEntryNote } from "@/domains/play/hp-entry-view";
import { playNumberView } from "@/domains/play/play-number-view";
import { PlayDefenses } from "@/domains/play/ui/PlayDefenses";
import { useHpControls } from "@/features/character/molecules/use-hp-controls";
import { usesMetric, type Locale } from "@/lib/locale";
import { FALL_DAMAGE_TYPE, fallDamageDice } from "@/lib/play/fall";
import type { DamageInstance } from "@/lib/damage-intake";
import { concentrationLabel } from "@/lib/views/concentration-label";
import { partMath } from "@/lib/views/damage-part-math";
import type { DamageSource } from "@/data/types";
import type { CharacterDoc } from "@/types/character";
import { DAMAGE_TYPES, type DamageType } from "@/types/damage";
import { Button, Chip, Dialog, Field, Icon } from "@/ui";

/** The types a hit at the table most often has, offered first. */
const COMMON: readonly DamageType[] = ["slashing", "piercing", "bludgeoning"];

export function PlayHp({
  doc,
  locale,
  onClose,
  intent = "damage",
  onOpenMax,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onClose: () => void;
  /** The button that opened it: its action leads (filled) and colours the header. */
  intent?: "damage" | "heal";
  /** Opens the max HP's number pane; absent, the row is not shown. */
  onOpenMax?: () => void;
}) {
  const healing = intent === "heal";
  const { t } = useTranslation();
  const hp = useHpControls();
  const [text, setText] = useState("");
  const [type, setType] = useState<DamageType | undefined>(undefined);
  const [source, setSource] = useState<DamageSource | undefined>(undefined);
  // the parts of a hit already entered, before the one in the field
  const [staged, setStaged] = useState<DamageInstance[]>([]);
  // At 0 HP a Critical Hit is two death-save failures (the classic HP popover's toggle).
  const [crit, setCrit] = useState(false);
  const [allTypes, setAllTypes] = useState(false);
  const [tempText, setTempText] = useState(String(hp.temp));
  const [fall, setFall] = useState(false);
  const [fallDistance, setFallDistance] = useState("");
  const [fallProne, setFallProne] = useState(true);
  const fallUnit = usesMetric(locale) ? "m" : "ft";
  const fallDice = fall
    ? fallDamageDice(Number(fallDistance.replace(",", ".")), fallUnit)
    : 0;
  const amount = /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;
  // A fall's total is what its d6 can roll: from one per die to six per die.
  const fallTotalOk =
    amount !== null && fallDice > 0 && amount >= fallDice && amount <= fallDice * 6;
  const current: DamageInstance | null = amount
    ? { amount, ...(type ? { type } : {}), ...(source ? { source } : {}) }
    : null;
  // what Danni commits: a fall's total, else every part entered
  const entered: DamageInstance[] = fall
    ? amount
      ? [{ amount, type: FALL_DAMAGE_TYPE }]
      : []
    : [...staged, ...(current ? [current] : [])];
  const stage = () => {
    if (!current) return;
    setStaged((parts) => [...parts, current]);
    setText("");
    setType(undefined);
    setSource(undefined);
  };
  const shown = allTypes
    ? DAMAGE_TYPES
    : [...COMMON, ...hp.defendedTypes.filter((d) => !COMMON.includes(d))];
  const note = hpEntryNote(doc, entered, hp.defenses);
  const partLabel = (p: DamageInstance) =>
    p.type
      ? t(`srd.damage_${p.type}`)
      : p.source
        ? t(`character.damageSource_${p.source}`)
        : t("combat.damageUntyped");
  const tempValue = /^\d+$/.test(tempText.trim()) ? Number(tempText.trim()) : null;
  const lines = note
    ? [
        note.defense ? t(`play.hp.${note.defense}`, { net: note.net }) : null,
        note.absorbed > 0 ? t("play.hp.absorbed", { amount: note.absorbed }) : null,
        note.net === 0
          ? null
          : note.fromTemp > 0 && note.to === note.from
            ? t("play.hp.tempOnly", { from: note.from })
            : note.fromTemp > 0
              ? t("play.hp.fromTemp", {
                  temp: note.fromTemp,
                  from: note.from,
                  to: note.to,
                })
              : t("play.hp.plain", { from: note.from, to: note.to }),
        note.concentrationDc > 0
          ? t("play.hp.concentration", {
              spell: concentrationLabel(doc.session.concentration, locale),
              dc: note.concentrationDc,
            })
          : null,
      ].filter(Boolean)
    : [];
  return (
    <Dialog
      open
      onClose={onClose}
      color={healing ? "cmp" : "ini"}
      title={t("play.hp.title")}
      closeLabel={t("common.close")}
    >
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
          {!hp.dead && (
            <Chip pressed={fall} onClick={() => setFall((on) => !on)}>
              {t("combat.fallSource")}
            </Chip>
          )}
          {fall && (
            <Chip pressed={fallProne} onClick={() => setFallProne((on) => !on)}>
              {t("combat.fallProne")}
            </Chip>
          )}
        </div>
        {fall && (
          <div className="f-ask-row">
            <input
              className="f-in f-in-short"
              inputMode="decimal"
              aria-label={t("combat.fallDistanceAria", { unit: fallUnit })}
              value={fallDistance}
              onChange={(e) => setFallDistance(e.target.value)}
            />
            <span className="f-help">{fallUnit}</span>
            <b aria-live="polite">
              {fallDice > 0
                ? t("combat.fallDice", { n: fallDice })
                : t("combat.fallNoDamage")}
            </b>
          </div>
        )}
      </div>
      <div className="f-ask" hidden={fall}>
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
        {/* the sources the character resists (damage from spells): a part's other fact */}
        {hp.resistedSources.length > 0 && (
          <div className="f-chips">
            {hp.resistedSources.map((src) => (
              <Chip
                key={src}
                pressed={source === src}
                onClick={() => setSource(source === src ? undefined : src)}
              >
                {t(`character.damageSource_${src}`)}
              </Chip>
            ))}
          </div>
        )}
        {staged.length > 0 && note && (
          <ul className="f-ab-parts">
            {staged.map((part, i) => (
              <li key={i}>
                <span>
                  {partLabel(part)} ·{" "}
                  {note.parts[i] ? partMath(note.parts[i], t) : part.amount}
                </span>
                <Button
                  kind="quiet"
                  aria-label={t("combat.removeDamagePart", { label: partLabel(part) })}
                  onClick={() => setStaged((parts) => parts.filter((_, at) => at !== i))}
                >
                  <Icon name="u-close" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {staged.length > 0 && note && (
          <p className="f-quiet">
            {t("combat.damageTotalPreview", { raw: note.raw, net: note.net })}
          </p>
        )}
        {current && !hp.dead && (
          <Button kind="quiet" icon="u-add" onClick={stage}>
            {t("combat.addDamagePart")}
          </Button>
        )}
      </div>
      {hp.atZero && !hp.dead && !fall && (
        <div className="f-ask">
          <div className="f-chips">
            <Chip pressed={crit} onClick={() => setCrit((on) => !on)}>
              {t("combat.critHit")}
            </Chip>
          </div>
          {crit && <p className="f-quiet">{t("play.hp.critAtZero")}</p>}
        </div>
      )}
      <div className="f-hp-acts f-ask">
        <Button
          kind="danger"
          icon="g-hp-damage"
          wide
          disabled={entered.length === 0 || hp.dead || (fall && !fallTotalOk)}
          onClick={() => {
            if (entered.length === 0) return;
            if (fall) {
              if (amount) hp.applyFall(amount, { prone: fallProne });
            } else hp.handleApplyDamage(entered, { crit: hp.atZero && crit });
            onClose();
          }}
        >
          {t("mechanics.cast.optionDamage")}
        </Button>
        <Button
          kind="heal"
          icon="g-hp-heal"
          wide
          disabled={!amount || hp.dead}
          onClick={() => {
            if (!amount) return;
            hp.applyHeal(amount);
            onClose();
          }}
        >
          {t("combat.heal")}
        </Button>
      </div>
      {/* The classic popover's «Max HP −» (a life drain such as Harm, back on a Long
          Rest) takes the typed amount off the maximum; «Restore» gives it back. */}
      {!fall && (
        <div className="f-acts f-ask">
          <Button
            kind="quiet"
            title={t("combat.reduceMaxHpHint")}
            disabled={!amount || hp.dead}
            onClick={() => {
              if (!amount) return;
              hp.reduceMax(amount);
              onClose();
            }}
          >
            {t("combat.reduceMaxHp")}
          </Button>
          {hp.maxReduction > 0 && (
            <Button kind="quiet" onClick={() => hp.restoreMax()}>
              {t("combat.restoreMaxHp", { amount: hp.maxReduction })}
            </Button>
          )}
        </div>
      )}
      {lines.length > 0 && (
        <p className="f-note f-ask" data-c="ini" role="status">
          {lines.join(" ")}
        </p>
      )}
      <div className="f-ask f-field">
        <span className="f-lbl">{t("play.hp.temp")}</span>
        <div className="f-ask-row">
          <input
            className="f-in f-in-big f-in-short"
            inputMode="numeric"
            aria-label={t("play.hp.temp")}
            value={tempText}
            onChange={(e) => setTempText(e.target.value)}
          />
          <span className="f-help">{t("play.hp.tempHelp")}</span>
          <Button
            kind="ghost"
            disabled={tempValue === null || tempValue === hp.temp}
            onClick={() => {
              if (tempValue === null) return;
              if (tempValue === 0) hp.clearTemp();
              else hp.applyTemp(tempValue);
            }}
          >
            {t("play.hp.setTemp")}
          </Button>
        </div>
      </div>
      {onOpenMax && (
        <button type="button" className="f-hp-max f-ask" onClick={onOpenMax}>
          <span className="f-lbl">{t("character.health.maxHp")}</span>
          <b>{playNumberView(doc, locale, { kind: "maxHp" }).total}</b>
        </button>
      )}
      <PlayDefenses doc={doc} locale={locale} />
    </Dialog>
  );
}
