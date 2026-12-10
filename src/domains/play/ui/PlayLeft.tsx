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
import type { Locale } from "@/lib/locale";
import { useItemResourceSpend } from "@/features/character/useItemResourceSpend";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";
import { Button, Panel } from "@/ui";

import {
  itemChargeFor,
  needsFirstRoll,
  resourceLabel,
} from "@/domains/play/play-resource-row";
import { PlayConversions } from "./PlayConversions";
import { PlayProficiencies } from "./PlayFeatures";
import { PlayManageSlots } from "./PlayManageSlots";
import { PlayNumberPane } from "./PlayNumberPane";
import { ResourceBody } from "./PlayResourceBody";
import { resourceRecovers } from "./PlayResourceRecovers";
import { PlaySenses } from "./PlaySenses";
import { PlayTrackerRolls } from "./PlayTrackerRolls";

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
  const label = (r: PlayResource) => resourceLabel(r, doc, locale, t);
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
            const needsRoll = needsFirstRoll(r);
            const body = <ResourceBody r={r} name={label(r)} />;
            // A pool with something left spends one on a tap (prototype «Tocca per
            // spendere»), with its undo toast.
            const spend = readonly ? null : resourceSpend(r);
            const charge = itemChargeFor(r, doc, !readonly && itemSpend.available);
            // A spell slot refills one spent use (Font of Inspiration), as the classic
            // rail's «Spend a slot →».
            // The classic rail's other ways back for a spent-out use.
            const recovers = readonly ? [] : resourceRecovers(r, label(r), t);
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
            return [line, refill, ...recovers].filter(Boolean);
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
