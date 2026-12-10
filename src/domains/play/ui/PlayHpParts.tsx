/**
 * A hit in several parts on «Danni e cure» (8 slashing + 7 fire, #1613), as the classic
 * HP popover stages it: «Aggiungi altro» keeps the part typed so far and empties the
 * field for the next; each part has its type and, when the character resists a source
 * (damage from spells), that source. Danni commits every part together. The state lives
 * in `useDamageParts`; this draws the source chips, the parts entered with their maths,
 * the total and «Aggiungi altro».
 */
import { useTranslation } from "react-i18next";

import type { HpEntryNote } from "@/domains/play/hp-entry-view";
import type { DamageParts } from "@/domains/play/use-damage-parts";
import type { DamageSource } from "@/data/types";
import type { DamageInstance } from "@/lib/damage-intake";
import { partMath } from "@/lib/views/damage-part-math";
import { Button, Chip, Icon } from "@/ui";

export function PlayHpParts({
  parts,
  note,
  resistedSources,
  dead,
}: {
  parts: DamageParts;
  note: HpEntryNote | null;
  resistedSources: readonly DamageSource[];
  dead: boolean;
}) {
  const { t } = useTranslation();
  const { source, setSource, staged } = parts;
  return (
    <>
      <SourceChips sources={resistedSources} source={source} onPick={setSource} />
      {staged.length > 0 && note && (
        <>
          <ul className="f-ab-parts">
            {staged.map((part, i) => (
              <li key={i}>
                <span>
                  {partLabel(part, t)} ·{" "}
                  {note.parts[i] ? partMath(note.parts[i], t) : part.amount}
                </span>
                <Button
                  kind="quiet"
                  aria-label={t("combat.removeDamagePart", { label: partLabel(part, t) })}
                  onClick={() => parts.unstage(i)}
                >
                  <Icon name="u-close" />
                </Button>
              </li>
            ))}
          </ul>
          <p className="f-quiet">
            {t("combat.damageTotalPreview", { raw: note.raw, net: note.net })}
          </p>
        </>
      )}
      {parts.current && !dead && (
        <Button kind="quiet" icon="u-add" onClick={parts.stage}>
          {t("combat.addDamagePart")}
        </Button>
      )}
    </>
  );
}

type T = (key: string, opts?: Record<string, unknown>) => string;

/** A staged part's name: its type, else the source it came from, else «untyped». */
function partLabel(p: DamageInstance, t: T): string {
  if (p.type) return t(`srd.damage_${p.type}`);
  if (p.source) return t(`character.damageSource_${p.source}`);
  return t("combat.damageUntyped");
}

/** The sources the character resists (damage from spells): a part's other fact. */
function SourceChips({
  sources,
  source,
  onPick,
}: {
  sources: readonly DamageSource[];
  source: DamageSource | undefined;
  onPick: (source: DamageSource | undefined) => void;
}) {
  const { t } = useTranslation();
  if (sources.length === 0) return null;
  return (
    <div className="f-chips">
      {sources.map((src) => (
        <Chip
          key={src}
          pressed={source === src}
          onClick={() => onPick(source === src ? undefined : src)}
        >
          {t(`character.damageSource_${src}`)}
        </Chip>
      ))}
    </div>
  );
}
