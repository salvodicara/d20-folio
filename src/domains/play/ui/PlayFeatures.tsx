/**
 * «Privilegi e tratti» and «Competenze e addestramento» on the Play screen (D&D
 * Beyond's Features & Traits and Proficiencies & Training). Features come grouped
 * by origin; each row says its name, where it comes from and the uses left, and a tap
 * opens its rules text, where rule words open the glossary. The player's own note on a
 * feature (the classic sheet's) shows under its row and is edited in the opened row, as
 * D&D Beyond's feature pane keeps its notes. The owner also adds a homebrew feature
 * after the list (D&D Beyond's «Add custom feature») and changes a feature's "pick N"
 * choices from its opened row (D&D Beyond's «Manage»). A homebrew feature's opened row
 * edits and removes it (D&D Beyond's custom feature «Edit» and «Remove», the classic
 * tab's pencil and bin), and a search box filters the list (D&D Beyond's filter box
 * over Features & Traits, the classic tab's search). Proficiencies are D&D Beyond's
 * four comma lists: armor, weapons, tools, languages.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { InlineMarkdown } from "@/components/shared/InlineMarkdown";
import { highlightRulesText } from "@/components/shared/highlightRulesText";
import {
  filterFeatureGroups,
  playFeaturesView,
  playProficienciesView,
  type PlayFeatureRow,
} from "@/domains/play/play-features-view";
import { saveFeatureNote } from "@/domains/play/feature-note";
import { removeCustomFeatureUndoable } from "@/features/character/custom-entry-commands";
import { RE_PICK_TITLE } from "@/domains/play/re-pick";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import type { Locale } from "@/lib/locale";
import type { FeatureGroup } from "@/lib/views/feature-list";
import { rePickGroups, rePickKeyOf, type RePickGroup } from "@/lib/views/re-pick-view";
import type { CharacterDoc, CustomFeature } from "@/types/character";
import { Button, Icon, Panel, TextArea } from "@/ui";

import { PlayCustomFeature } from "./PlayCustomFeature";
import { PlayFeatSpellRepair } from "./PlayFeatSpellRepair";
import { PlayManageProficiencies } from "./PlayManageProficiencies";
import { PlayRePick } from "./PlayRePick";

const MAX_PIPS = 8;

const GROUP_KEY: Record<FeatureGroup, string> = {
  class: "features.classFeatures",
  subclass: "features.subclassFeatures",
  race: "play.features.species",
  feat: "features.feats",
  custom: "features.custom",
};

export function PlayFeatures({ doc, locale }: { doc: CharacterDoc; locale: Locale }) {
  const { t } = useTranslation();
  const view = playFeaturesView(doc, locale);
  const [open, setOpen] = useState<string | null>(null);
  const highlight = highlightRulesText(locale, { tappable: true });
  const readonly = useSheetReadonly();
  const [adding, setAdding] = useState(false);
  // D&D Beyond's «Add custom feature»: after the list, for the owner only
  const add = !readonly && (
    <>
      <Button kind="quiet" aria-haspopup="dialog" onClick={() => setAdding(true)}>
        {t("play.features.addCustom")}
      </Button>
      {adding && <PlayCustomFeature locale={locale} onClose={() => setAdding(false)} />}
    </>
  );
  // the "pick N" choices the owner can change here (D&D Beyond's «Manage»)
  const rePicks = new Map(
    readonly ? [] : rePickGroups(doc, locale).map((g) => [g.key, g] as const)
  );
  const [rePicking, setRePicking] = useState<RePickGroup | null>(null);
  const [repairing, setRepairing] = useState<{ id: string; name: string } | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<CustomFeature | null>(null);
  // a homebrew feature's own controls (the classic tab's pencil and bin), owner only
  const customTools = (row: PlayFeatureRow) => {
    const stored =
      row.customIdx === undefined ? undefined : doc.character.features[row.customIdx];
    if (readonly || !stored || !("custom" in stored)) return undefined;
    return (
      <div className="f-acts">
        <Button
          kind="quiet"
          aria-haspopup="dialog"
          icon="u-edit"
          aria-label={t("common.editNamed", { name: row.name })}
          onClick={() => setEditing(stored)}
        >
          {t("common.edit")}
        </Button>
        <Button
          kind="quiet"
          icon="u-delete"
          aria-label={t("features.delete", { name: row.name })}
          onClick={() =>
            removeCustomFeatureUndoable(
              stored.instanceId,
              t("common.deleted", { name: row.name })
            )
          }
        >
          {t("common.delete")}
        </Button>
      </div>
    );
  };
  const rePickButton = (row: PlayFeatureRow) => {
    const key = rePickKeyOf(row.id);
    const group = key ? rePicks.get(key) : undefined;
    if (!group) return undefined;
    const name = t(RE_PICK_TITLE[group.key]);
    return (
      <Button kind="quiet" aria-haspopup="dialog" onClick={() => setRePicking(group)}>
        {group.current.length > 0
          ? t("play.features.changeFor", { name })
          : t("wizard.choose", { name })}
      </Button>
    );
  };
  if (view.groups.length === 0)
    return (
      <>
        <p className="f-note">{t("play.features.none")}</p>
        {add}
      </>
    );
  const groups = filterFeatureGroups(view, query);
  return (
    <div className="f-feats">
      {/* D&D Beyond's filter box over Features & Traits */}
      <label className="f-srch f-feat-srch">
        <Icon name="u-search" />
        <input
          type="search"
          value={query}
          placeholder={t("features.searchPlaceholder")}
          aria-label={t("features.searchPlaceholder")}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {groups.length === 0 && <p className="f-quiet">{t("features.noMatch")}</p>}
      {groups.map(({ group, rows }) => (
        <section key={group} className="f-act-group" data-group={group}>
          <h3 className="f-act-gh">{t(GROUP_KEY[group])}</h3>
          {rows.map((row) => (
            <FeatureRow
              key={row.id}
              row={row}
              open={open === row.id}
              onToggle={() => setOpen(open === row.id ? null : row.id)}
              highlight={highlight}
              // a note lives on the feature's stored row; a viewer only reads it
              onNote={
                readonly || row.noteIdx === null
                  ? undefined
                  : (value) => saveFeatureNote(doc.id, row.noteIdx ?? -1, row.id, value)
              }
              tools={rePickButton(row) ?? customTools(row)}
              // a feat whose spell choice never reached the sheet asks for it in
              // plain sight, as the classic card's «Completa le scelte»
              ask={
                !readonly && row.spellChoiceMissing ? (
                  <Button
                    aria-haspopup="dialog"
                    onClick={() => setRepairing({ id: row.id, name: row.name })}
                  >
                    {t("featChoices.complete")}
                  </Button>
                ) : undefined
              }
            />
          ))}
        </section>
      ))}
      {add}
      {editing && (
        <PlayCustomFeature
          locale={locale}
          edit={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {repairing && (
        <PlayFeatSpellRepair
          doc={doc}
          featId={repairing.id}
          name={repairing.name}
          locale={locale}
          onClose={() => setRepairing(null)}
        />
      )}
      {rePicking && (
        <PlayRePick
          docId={doc.id}
          group={rePicking}
          locale={locale}
          onClose={() => setRePicking(null)}
        />
      )}
    </div>
  );
}

function FeatureRow({
  row,
  open,
  onToggle,
  highlight,
  onNote,
  tools,
  ask,
}: {
  row: PlayFeatureRow;
  open: boolean;
  onToggle: () => void;
  highlight: (plain: string) => React.ReactNode;
  /** The owner's controls in the opened row (change the feature's picks). */
  tools?: React.ReactNode;
  /** A choice the feature still owes, always in view under the row. */
  ask?: React.ReactNode;
  /** Saves the player's note; absent when the note cannot be edited here. */
  onNote?: (value: string) => void;
}) {
  const { t } = useTranslation();
  const source = row.featCategory
    ? t(`feats.category_${row.featCategory}`)
    : (row.source ?? "");
  const recovery =
    row.uses?.recovery === "short"
      ? t("features.recoverShortRest")
      : row.uses?.recovery === "long"
        ? t("features.recoverLongRest")
        : null;
  const meta = [source, recovery].filter(Boolean).join(" · ");
  const head = (
    <>
      <span className="f-feat-t">
        <b>{row.name}</b>
        {meta && <span className="f-feat-m">{meta}</span>}
        {/* what it has picked (D&D Beyond lists the invocations under the feature) */}
        {row.choices && <span className="f-feat-c">{row.choices.join(", ")}</span>}
      </span>
      {row.uses && (
        <span
          className="f-feat-uses"
          aria-label={t("play.features.uses", { left: row.uses.left, max: row.uses.max })}
        >
          {row.uses.max <= MAX_PIPS && (
            <span className="f-pips" aria-hidden="true">
              {Array.from({ length: row.uses.max }, (_, i) => (
                <i key={i} data-on={(row.uses && i < row.uses.left) || undefined} />
              ))}
            </span>
          )}
          <span className="f-res-n" aria-hidden="true">
            {`${String(row.uses.left)}/${String(row.uses.max)}`}
          </span>
        </span>
      )}
    </>
  );
  // The saved note, always in view; in the opened row its box shows it instead.
  // A tap on it opens the row to edit it, as the classic post-it does (the row's
  // button stays the keyboard's way in).
  const note = row.notes && !(open && onNote) && (
    <p
      className="f-feat-n"
      data-edit={onNote ? "" : undefined}
      onClick={onNote ? onToggle : undefined}
    >
      {row.notes}
    </p>
  );
  // A feature with no rules text, no note to write and no picks to change has
  // nothing to open.
  const owed = ask && <div className="f-feat-ask">{ask}</div>;
  if (!row.description && !onNote && !tools)
    return note || owed ? (
      <div className="f-feat">
        <div className="f-feat-h">{head}</div>
        {note}
        {owed}
      </div>
    ) : (
      <div className="f-feat">{head}</div>
    );
  return (
    <div className="f-feat" data-open={open || undefined}>
      <button type="button" className="f-feat-h" aria-expanded={open} onClick={onToggle}>
        {head}
        <Icon name="u-expand" />
      </button>
      {note}
      {owed}
      {open && (
        <div className="f-feat-d">
          {row.description && (
            <InlineMarkdown
              text={row.description}
              className="f-cmp-prose"
              highlight={highlight}
            />
          )}
          {tools}
          {onNote && <FeatureNoteBox row={row} onNote={onNote} />}
        </div>
      )}
    </div>
  );
}

/** The opened row's note box: saves as the player types, like «Note». */
function FeatureNoteBox({
  row,
  onNote,
}: {
  row: PlayFeatureRow;
  onNote: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(row.notes);
  // A note changed elsewhere (another device, the classic sheet) replaces the draft;
  // the draft's own save (a blank draft stores no note) does not.
  const [seen, setSeen] = useState(row.notes);
  if (row.notes !== seen) {
    setSeen(row.notes);
    if (row.notes !== (draft.trim() ? draft : "")) setDraft(row.notes);
  }
  return (
    <TextArea
      label={t("play.notes.feature")}
      aria-label={t("play.notes.featureFor", { name: row.name })}
      value={draft}
      placeholder={t("common.notesPlaceholder")}
      rows={3}
      onChange={(e) => {
        setDraft(e.target.value);
        onNote(e.target.value);
      }}
    />
  );
}

/** D&D Beyond's Proficiencies & Training: four labelled comma lists, and for the
 *  owner «Gestisci competenze» (add or take away). */
export function PlayProficiencies({
  doc,
  locale,
}: {
  doc: CharacterDoc;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  const [managing, setManaging] = useState(false);
  const view = playProficienciesView(doc, locale);
  const weapons =
    view.weapons && view.weaponMastery
      ? `${view.weapons} · ${t("abilities.weaponMastery")}`
      : view.weapons;
  const rows = [
    ["abilities.armorProfs", view.armor],
    ["abilities.weaponProfs", weapons],
    ["abilities.toolProfs", view.tools],
    ["abilities.languages", view.languages],
  ] as const;
  return (
    <Panel color="abi" className="f-prof" title={t("play.sections.proficiencies")}>
      <dl className="f-prof-l">
        {/* a list with nothing in it is left out (a Wizard's armor), as the classic rail */}
        {rows
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key}>
              <dt className="f-lbl">{t(key)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {!readonly && (
        <Button kind="quiet" aria-haspopup="dialog" onClick={() => setManaging(true)}>
          {t("play.prof.manage")}
        </Button>
      )}
      {managing && (
        <PlayManageProficiencies
          doc={doc}
          locale={locale}
          onClose={() => setManaging(false)}
        />
      )}
    </Panel>
  );
}
