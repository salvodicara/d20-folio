/**
 * The Play screen's left column (approved prototype x-play): «Risorse», each pool with
 * what is left of it as pips (numbers alone past eight), and «Abilità», all 18 skills
 * with a proficiency dot each (D&D Beyond's skills box); a skill opens its pane.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  playLeftView,
  resourceRestore,
  resourceSpend,
  type PlayResource,
} from "@/domains/play/play-left-view";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { hasSrd, localizeSrd } from "@/i18n/resolver";
import type { Locale } from "@/lib/locale";
import { hitDiceLabel, hitDicePool } from "@/lib/play/hit-dice";
import { useItemResourceSpend } from "@/features/character/useItemResourceSpend";
import { buildItemResourceViewModels } from "@/lib/views/item-resource-view";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { Button, Icon, Panel } from "@/ui";

import { PlayConversions } from "./PlayConversions";
import { PlayProficiencies } from "./PlayFeatures";
import { PlayManageSlots } from "./PlayManageSlots";
import { PlayNumberPane } from "./PlayNumberPane";
import { PlaySenses } from "./PlaySenses";
import { PlayTrackerRolls } from "./PlayTrackerRolls";

const MAX_PIPS = 8;
const signed = (n: number) => (n >= 0 ? `+${String(n)}` : `−${String(Math.abs(n))}`);

export function PlayLeft({ doc, locale }: { doc: CharacterDoc; locale: Locale }) {
  const { t } = useTranslation();
  const view = playLeftView(doc, locale);
  const readonly = useSheetReadonly();
  const [skillOpen, setSkillOpen] = useState<string | null>(null);
  const [slotsOpen, setSlotsOpen] = useState(false);
  /** The recorded-roll pool whose rolls are open. */
  const [rollsOpen, setRollsOpen] = useState<string | null>(null);
  const hasSlots = view.resources.some((r) => r.row.kind === "spell-slot");
  const itemSpend = useItemResourceSpend();
  // in the reader's alphabet, as D&D Beyond lists them in each language
  const skills = view.skills
    .map((s) => ({ ...s, name: t(`skills.${s.id}`) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
  const label = (r: PlayResource) => {
    const row = r.row;
    if (row.kind === "spell-slot")
      return t(row.pact ? "play.pactSlot" : "play.slot", { level: row.level });
    if (row.kind === "class-resource") return row.name;
    if (row.kind === "hit-dice")
      return `${t("character.health.hitDice")} (${hitDiceLabel(hitDicePool(doc.character)).sizes})`;
    const name = hasSrd("magic-item", row.itemId, "name", locale)
      ? localizeSrd("magic-item", row.itemId, "name", locale)
      : row.itemId;
    return row.copyNumber ? `${name} ${String(row.copyNumber)}` : name;
  };
  return (
    <div className="f-stack">
      {view.resources.length > 0 && (
        <Panel
          color="res"
          title={t("character.hud.resources")}
          // D&D Beyond's spell-slot «Manage»: each level's maximum, set by hand
          foot={
            !readonly && hasSlots ? (
              <Button
                kind="quiet"
                aria-haspopup="dialog"
                onClick={() => setSlotsOpen(true)}
              >
                {t("play.res.manageSlots")}
              </Button>
            ) : undefined
          }
        >
          {view.resources.map((r) => {
            // an item's charges not rolled yet: the first tap asks for the roll
            const needsRoll = r.row.kind === "item-charges" && r.row.current === null;
            const body = (
              <>
                <span className="f-res-t">{label(r)}</span>
                {!needsRoll && r.max <= MAX_PIPS && (
                  <span className="f-pips" aria-hidden="true">
                    {Array.from({ length: r.max }, (_, i) => (
                      <i key={i} data-on={i < r.left || undefined} />
                    ))}
                  </span>
                )}
                <span className="f-res-n" data-override={r.slotOverridden || undefined}>
                  {needsRoll
                    ? t("magicItems.resourceNeedsRoll")
                    : `${String(r.left)}/${String(r.max)}`}
                  {/* a maximum set by hand («Gestisci slot»), D&D Beyond's mark */}
                  {r.slotOverridden && (
                    <>
                      <Icon name="u-edit" />
                      <span className="f-sr">{t("play.res.byHand")}</span>
                    </>
                  )}
                </span>
              </>
            );
            // A pool with something left spends one on a tap (prototype «Tocca per
            // spendere»), with its undo toast.
            const spend = readonly ? null : resourceSpend(r);
            // An item's charge spends through the item-resource commands, as the
            // classic rail's item row; one not rolled yet asks for its first roll
            // there (the same command, its question drawn by PlayPrompts).
            const charge =
              !readonly &&
              itemSpend.available &&
              r.row.kind === "item-charges" &&
              r.row.canSpend &&
              (needsRoll || r.left > 0)
                ? buildItemResourceViewModels(doc).resources.find(
                    (vm) => vm.identity.key === r.id
                  )
                : undefined;
            // A spell slot refills one spent use (Font of Inspiration), as the classic
            // rail's «Spend a slot →».
            // The classic rail's other ways back for a spent-out use: another pool
            // pays (Sorcery Incarnate), or a spell slot of a minimum level does.
            const altRecover =
              r.altRecover && !readonly ? (
                <Button
                  key={`${r.id}-alt`}
                  kind="quiet"
                  onClick={() => {
                    const alt = r.altRecover;
                    if (!alt) return;
                    registerUndoableToast(
                      { message: t("combat.altRecoverToast", { name: label(r) }) },
                      () =>
                        useCharacterStore
                          .getState()
                          .recoverTrackerByAltCost(r.id, alt.fromTracker, alt.amount),
                      { turnScoped: false }
                    );
                  }}
                >
                  {t("combat.altRecover", {
                    name: label(r),
                    count: r.altRecover.amount,
                  })}
                </Button>
              ) : null;
            const minSlotRecover =
              r.minSlotRecover !== undefined && !readonly ? (
                <Button
                  key={`${r.id}-minslot`}
                  kind="quiet"
                  onClick={() => {
                    const level = r.minSlotRecover;
                    if (level === undefined) return;
                    registerUndoableToast(
                      {
                        message: t("combat.slotToTrackerRecoverToast", {
                          name: label(r),
                        }),
                      },
                      () =>
                        useCharacterStore.getState().recoverTrackerByMinSlot(r.id, level),
                      { turnScoped: false }
                    );
                  }}
                >
                  {t("combat.slotMinToTrackerRecover", {
                    name: label(r),
                    level: r.minSlotRecover,
                  })}
                </Button>
              ) : null;
            const refill =
              r.slotRecover && !readonly ? (
                <Button
                  key={`${r.id}-refill`}
                  kind="quiet"
                  onClick={() =>
                    registerUndoableToast(
                      {
                        message: t("combat.slotToTrackerRecoverToast", {
                          name: label(r),
                        }),
                      },
                      () =>
                        useCharacterStore.getState().recoverTrackerFromSpellSlot(r.id),
                      { turnScoped: false }
                    )
                  }
                >
                  {t("combat.slotToTrackerRecover", { name: label(r) })}
                </Button>
              ) : null;
            const row = spend ? (
              <button
                key={r.id}
                type="button"
                className="f-res"
                data-kind={r.row.kind}
                aria-label={t("play.res.spendLabel", {
                  name: label(r),
                  left: r.left,
                  max: r.max,
                })}
                onClick={() =>
                  registerUndoableToast(
                    {
                      message: t("play.res.spent", {
                        name: label(r),
                        left: r.left - 1,
                        max: r.max,
                      }),
                    },
                    () => {
                      // By hand: the spend writes its report line; the undo removes it.
                      let undo: (() => void) | null = null;
                      return useCharacterStore.getState().changeResourceByHand(
                        () => {
                          undo = useCharacterStore.getState().dispatch(spend);
                        },
                        () => undo?.()
                      );
                    },
                    { turnScoped: false }
                  )
                }
              >
                {body}
              </button>
            ) : r.recordedRolls && !readonly ? (
              <button
                key={r.id}
                type="button"
                className="f-res"
                data-kind={r.row.kind}
                aria-haspopup="dialog"
                aria-label={`${t("combat.recordedRolls", { name: label(r) })}: ${String(r.left)}/${String(r.max)}`}
                onClick={() => setRollsOpen(r.id)}
              >
                {body}
              </button>
            ) : charge ? (
              <button
                key={r.id}
                type="button"
                className="f-res"
                data-kind={r.row.kind}
                aria-label={
                  needsRoll
                    ? `${label(r)}: ${t("magicItems.resourceNeedsRoll")}`
                    : t("play.res.spendLabel", {
                        name: label(r),
                        left: r.left,
                        max: r.max,
                      })
                }
                onClick={() => void itemSpend.spend(charge, label(r))}
              >
                {body}
              </button>
            ) : (
              <div key={r.id} className="f-res" data-kind={r.row.kind}>
                {body}
              </div>
            );
            // A use spent by mistake comes back by hand (D&D Beyond's unticked box),
            // beside the row, as one undoable write with its report line. A pool that
            // can give one back keeps the «+» column even when full, so its count
            // never moves under the finger.
            const restore = readonly ? null : resourceRestore(r);
            const restorable =
              !readonly &&
              (r.row.kind === "spell-slot" || r.row.kind === "class-resource");
            const restoreName = t("play.res.restoreLabel", { name: label(r) });
            const line = !restorable ? (
              row
            ) : (
              <div key={r.id} className="f-res-line" data-res-id={r.id}>
                {row}
                {restore ? (
                  <Button
                    kind="quiet"
                    icon="u-add"
                    aria-label={restoreName}
                    title={restoreName}
                    onClick={() => {
                      // the last one back fills the pool and the «+» goes: focus
                      // stays on the row, not lost to the page
                      const fills = r.left + 1 >= r.max;
                      registerUndoableToast(
                        {
                          message: t("play.res.restored", {
                            name: label(r),
                            left: r.left + 1,
                            max: r.max,
                          }),
                        },
                        () => {
                          let undo: (() => void) | null = null;
                          return useCharacterStore.getState().changeResourceByHand(
                            () => {
                              undo = useCharacterStore.getState().dispatch(restore);
                            },
                            () => undo?.()
                          );
                        },
                        { turnScoped: false }
                      );
                      if (fills)
                        requestAnimationFrame(() => {
                          document
                            .querySelector<HTMLElement>(
                              `[data-res-id="${r.id}"] > .f-res`
                            )
                            ?.focus();
                        });
                    }}
                  >
                    {/* the «+» alone: a narrow rail keeps the row's name whole */}
                    <span className="f-sr">{t("combat.restore")}</span>
                  </Button>
                ) : (
                  <span aria-hidden="true" />
                )}
              </div>
            );
            return [line, refill, altRecover, minSlotRecover].filter(Boolean);
          })}
          {/* Font of Magic's trades, under the pools they move */}
          {!readonly && <PlayConversions doc={doc} locale={locale} />}
        </Panel>
      )}
      <Panel color="abi" title={t("character.skills")}>
        {/* A tap opens the skill's pane: where the bonus comes from, «Personalizza». */}
        {skills.map((s) => (
          <button
            key={s.id}
            type="button"
            className="f-skill"
            data-prof={s.proficient || undefined}
            aria-haspopup="dialog"
            onClick={() => setSkillOpen(s.id)}
          >
            {/* D&D Beyond's proficiency dot: empty, filled, or ringed for Expertise */}
            <span
              className="f-skill-dot"
              data-p={s.expertise ? "expertise" : s.proficient ? "proficient" : undefined}
              aria-hidden="true"
            />
            {s.proficient && (
              <span className="f-sr">
                {t(
                  s.expertise ? "abilities.legendExpertise" : "abilities.legendProficient"
                )}
              </span>
            )}
            <span className="f-lbl">{t(`abilities.${s.ability}_short`)}</span>
            <span className="f-skill-t">{s.name}</span>
            <b>{signed(s.bonus)}</b>
          </button>
        ))}
        {/* what the dots mean, for a reader new to the sheet */}
        <p className="f-skill-key f-lbl" aria-hidden="true">
          <span>
            <span className="f-skill-dot" data-p="proficient" />
            {t("abilities.legendProficient")}
          </span>
          <span>
            <span className="f-skill-dot" data-p="expertise" />
            {t("abilities.legendExpertise")}
          </span>
        </p>
      </Panel>
      {/* D&D Beyond's Senses box under the skills: the passives and the senses */}
      <PlaySenses doc={doc} locale={locale} readonly={readonly} />
      {/* D&D Beyond's box under the skills; on a phone its own «Sezioni» tile */}
      <PlayProficiencies doc={doc} locale={locale} />
      {slotsOpen && <PlayManageSlots doc={doc} onClose={() => setSlotsOpen(false)} />}
      {(() => {
        const open = view.resources.find((r) => r.id === rollsOpen);
        return open?.recordedRolls ? (
          <PlayTrackerRolls
            trackerId={open.id}
            name={label(open)}
            left={open.left}
            min={open.recordedRolls.min}
            max={open.recordedRolls.max}
            rolls={open.recordedRolls.rolls}
            onClose={() => setRollsOpen(null)}
          />
        ) : null;
      })()}
      {skillOpen && (
        <PlayNumberPane
          key={skillOpen}
          numberKey={{ kind: "skill", id: skillOpen }}
          doc={doc}
          locale={locale}
          readonly={readonly}
          onClose={() => setSkillOpen(null)}
        />
      )}
    </div>
  );
}
