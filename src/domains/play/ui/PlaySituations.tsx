/**
 * The table's situations on the new Play screen (rules-gap board B, parity with the
 * classic sheet's SituationChips): one tap lights what the table sees (Unseen Target,
 * Unseen Attacker, Ranged in Melee, Long Range, Underwater, Mounted, Squeezing, the
 * light) and the attack rows net it into their Advantage / Disadvantage. An attack
 * fact ends with the turn; Underwater and Mounted when the fight ends; a second tap
 * clears it. A lit one says the rule line the sheet cannot apply for you. Cover (Half,
 * Three-Quarters) is one level at a time, as the classic sheet's cover toggle: its AC and
 * Dexterity-save bonus hold until the start of the next turn.
 *
 * On a phone the row is one line: only the lit chips, after a «Situation ▾» disclosure
 * that opens the full set (Foundry's collapsed status-effect tray); the desktop has the
 * width for all of them and shows the label alone.
 *
 * After them, a state the player switches on by hand that no action lights (Studied
 * Attacks after a miss, Shadowy Form in dim light), as the classic rail's «Active
 * features» toggles; it stays until switched off or its own timer ends. The row ends
 * on the «Rules Reference» dialog (cover, mounted, underwater, travel pace).
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { armedToggles } from "@/domains/play/armed-toggles";
import {
  commitCover,
  commitLight,
  commitSituation,
} from "@/features/character/center/action-state-commit";
import { useLocale } from "@/hooks/useLocale";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { COVER_STATES, litCoverLevel } from "@/lib/cover-states";
import { litLightLevel } from "@/lib/light-states";
import { sheetDarkvisionFt } from "@/lib/play/light";
import { localeDistance } from "@/lib/utils";
import { coverText, lightChipsView, situationChipsView } from "@/lib/views/tracker-view";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import { Chip, Icon } from "@/ui";
import { PlayRulesReference } from "./PlayRulesReference";

/** The toast a situation chip's tap shows: switched off, on for the fight, or on. */
function situationToastKey(chip: { on: boolean; lasts?: string }): string {
  if (chip.on) return "combat.situationOffToast";
  return chip.lasts === "fight"
    ? "combat.situationOnToastFight"
    : "combat.situationOnToast";
}

export function PlaySituations() {
  const { t } = useTranslation();
  const { language: locale } = useLocale();
  const readonly = useSheetReadonly();
  const doc = useCharacterStore((s) => s.character);
  const activeFeatures = doc?.session.activeFeatures;
  const flanking = doc?.session.tableRules?.flanking;
  const darkvisionFt = useMemo(() => (doc ? sheetDarkvisionFt(doc) : 0), [doc]);
  const [open, setOpen] = useState(false);
  const armed = useMemo(() => (doc ? armedToggles(doc, locale) : []), [doc, locale]);
  if (!doc) return null;
  const chips = situationChipsView(locale, flanking).map((chip) => ({
    ...chip,
    on: (activeFeatures ?? []).includes(chip.activeKey),
  }));
  const lit = litLightLevel({ activeFeatures });
  const lights = lightChipsView(locale, darkvisionFt);
  const cover = litCoverLevel({ activeFeatures });
  const covers = COVER_STATES.map((state) => ({
    level: state.level,
    ...coverText(state.level, locale),
  }));
  const litNotes = [
    ...chips
      .filter((c) => c.on)
      .flatMap((c) => c.notes.map((n) => `${c.name}: ${n.text}`)),
    ...lights
      .filter((l) => l.level === lit)
      .map(
        (l) =>
          `${l.name}: ${"text" in l.note ? l.note.text : t(l.note.key, { range: localeDistance(darkvisionFt, locale) })}`
      ),
    ...covers.filter((c) => c.level === cover).map((c) => `${c.name}: ${c.summary}`),
  ];
  return (
    <div className="f-ask f-situations" data-open={open || undefined}>
      <div className="f-chips" role="group" aria-label={t("combat.situations")}>
        <span className="f-lbl">{t("combat.situations")}</span>
        <button
          type="button"
          className="f-sit-more"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {t("combat.situations")}
          <Icon name="u-expand" />
        </button>
        {chips.map((chip) => (
          <Chip
            key={chip.id}
            pressed={chip.on}
            disabled={readonly}
            title={chip.summary}
            onClick={() =>
              registerUndoableToast(
                { message: t(situationToastKey(chip), { name: chip.name }) },
                () => commitSituation(chip.id, !chip.on),
                { turnScoped: true }
              )
            }
          >
            {chip.name}
          </Chip>
        ))}
        {lights.map((chip) => {
          const on = lit === chip.level;
          return (
            <Chip
              key={chip.level}
              pressed={on}
              disabled={readonly}
              onClick={() =>
                registerUndoableToast(
                  {
                    message: t(
                      on ? "combat.situationOffToast" : "combat.situationOnToastFight",
                      {
                        name: chip.name,
                      }
                    ),
                  },
                  () => commitLight(on ? null : chip.level),
                  { turnScoped: true }
                )
              }
            >
              {chip.name}
            </Chip>
          );
        })}
        {covers.map((chip) => {
          const on = cover === chip.level;
          return (
            <Chip
              key={chip.level}
              pressed={on}
              disabled={readonly}
              title={chip.summary}
              onClick={() =>
                registerUndoableToast(
                  {
                    message: on
                      ? t("character.vitals.coverClearedToast")
                      : t("character.vitals.coverToast", { name: chip.name }),
                  },
                  () => commitCover(on ? null : chip.level),
                  { turnScoped: true }
                )
              }
            >
              {chip.name}
            </Chip>
          );
        })}
        {armed.map((toggle) => (
          <Chip
            key={toggle.key}
            pressed={toggle.active}
            disabled={readonly}
            title={
              toggle.bloodiedGateUnmet
                ? t("character.health.bloodiedRequired")
                : undefined
            }
            onClick={() =>
              registerUndoableToast(
                {
                  message: t(
                    toggle.active ? "play.armed.offToast" : "play.armed.onToast",
                    {
                      name: toggle.label,
                    }
                  ),
                },
                () => {
                  const store = useCharacterStore.getState();
                  store.setActiveFeature(toggle.key, !toggle.active);
                  return () =>
                    useCharacterStore
                      .getState()
                      .setActiveFeature(toggle.key, toggle.active);
                },
                { turnScoped: false }
              )
            }
          >
            {toggle.label}
          </Chip>
        ))}
        <PlayRulesReference />
      </div>
      {litNotes.map((note) => (
        <p key={note} className="f-help">
          {note}
        </p>
      ))}
    </div>
  );
}
