/**
 * The Play screen's centre column (approved prototype x-play): the turn strip (round,
 * whose turn, Action · Bonus · Reaction · Movement, «Fine turno»), «Cosa ti conviene
 * fare», and the actions table with D&D Beyond's filters. Each row's button (Attacca,
 * Lancia, Usa, Reagisci) commits through the engine's one turn flow (`executeAction`);
 * its state is the shared `actionCtaView` for this turn, so it reads as the old sheet's.
 */
import { AttackOutcomeChips } from "@/features/character/center/AttackOutcomeChips";
import { SaveOutcomeChips } from "@/features/character/center/SaveOutcomeChips";
import { RollDialog } from "@/domains/combat/ui/FightActions";
import {
  checkEntriesFor,
  skillBonusFor,
  skillFaceFloorFor,
  type CheckEntry,
} from "@/domains/play/check-entry";
import { PlayMovementDialog, PlayMovementSlot } from "@/domains/play/ui/PlayMovement";
import { PlayCheck } from "@/domains/play/ui/PlayCheck";
import { AfterHitNote } from "@/domains/play/ui/PlayAfterHit";
import { useAfterHitStore } from "@/domains/play/after-hit-store";
import { ensureSrdKind } from "@/i18n";
import { aggregateCharacterGrants, effectiveConditions } from "@/lib/aggregate-character";
import { resolveConditionEffects } from "@/lib/condition-effects";
import { conditionFactsFor } from "@/lib/condition-sources";
import { conditionLabel } from "@/lib/views/tracker-view";
import { FIND_FAMILIAR_SPELL_ID } from "@/lib/familiar-ids";

import { OtherReactionRow, ReadiedNote } from "@/domains/play/ui/PlayReactionExtras";
import { PlayAddItem } from "./PlayAddItem";
import { PlayCoinPane, PlayItemPane } from "./PlayItemPane";
import { useSoloTurn } from "./PlaySoloTurn";
import { initiativeRollModel, toggleSurprise } from "@/domains/play/roll-dialog-state";
import { PlaySituations } from "./PlaySituations";
import { PlayTurnStart } from "./PlayTurnStart";
import { moves, useFightMove } from "@/domains/combat/ui/fight-moves";
import {
  initiativePaidAdvantage,
  rollInitiativeFromSheet,
} from "@/domains/play/sheet-initiative-roll";
import { playRollOffer } from "@/domains/play/play-roll-offer";
import { useAuthStore } from "@/stores/authStore";
import type { CampaignDoc } from "@/types/campaign";
import { turnMovementBudgetFt } from "@/lib/play/self-move";
import { Suspense, lazy, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  actionListView,
  playActionsView,
  type ActionFilter,
  type PlayActionRow,
  type PlayContext,
} from "@/domains/play/play-actions-view";
import { attackRollWords } from "@/lib/views/attack-roll-state";
import { useConditionEncounter } from "@/features/character/condition-encounter";
import { helpView, type HelpView } from "@/domains/play/help-view";
import {
  featureArtId,
  rollReactionView,
  type RollReactionView,
} from "@/features/character/center/roll-reaction-view";
import { RollReactionDialog } from "@/features/character/center/RollReactionDialog";
import { rollReactionOf } from "@/lib/play/roll-reactions";
import { spareView, type SpareView } from "@/domains/play/spare-view";
import {
  stateWeaponPickView,
  weaponPickView,
  type WeaponPick,
} from "@/domains/play/weapon-pick-view";
import {
  filterInventoryGroups,
  playInventoryView,
  type PlayInventoryView,
  type PlayItem,
} from "@/domains/play/play-inventory-view";
import {
  playSpellsView,
  type PlaySpell,
  type PlaySpellsView,
} from "@/domains/play/play-spells-view";
import { useSheetReadonly } from "@/hooks/useSheetReadonly";
import { useMarkCountered } from "@/features/character/center/use-mark-countered";
import { counterableCasts } from "@/lib/play/countered";
import { compactRange, rangeCellText } from "@/lib/views/compact-range";
import { localizeText } from "@/lib/views/srd-i18n";
import { resolveReplaceAttackWithCast } from "@/lib/smart-tracker";
import {
  blockReasonLine,
  type ActionCtaVerb,
  type ActionTurnState,
} from "@/lib/views/action-cta-view";
import { maxReplaceAttackSpellLevel } from "@/lib/views/combat-action-view";
import { playbookView } from "@/domains/play/playbook/playbook-view";
import { useTurnState, useSheetCombat } from "@/features/character/center/turn-state";
import { useTurnEconomy } from "@/features/character/center/useTurnEconomy";
import type { Locale } from "@/lib/locale";
import { formatWeight, localeDistance } from "@/lib/utils";
import { sheetNumbers } from "@/lib/views/sheet-numbers";
import { turnBarView, type TurnBarSlot } from "@/lib/views/turn-bar-view";
import { actionArt, actionIcon, type ActionIconKey } from "@/domains/play/action-icon";
import type { ActionGroup } from "@/lib/views/action-row-view";
import { useCampaignsReadStore } from "@/features/campaigns/campaigns-read";
import { useCombatStatusStore } from "@/features/campaigns/global-combat-context";
import { giveHelp } from "@/features/character/center/outcome-offer";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { registerUndoableToast } from "@/stores/undoStore";
import { useCombatStore } from "@/stores/combatStore";
import type { CharacterDoc } from "@/types/character";
import { Art, Button, Chip, Field, Filters, Icon, Tabs } from "@/ui";
import { PlayBio } from "./PlayBio";
import { PlayFeatures } from "./PlayFeatures";
import { PlayNotes } from "./PlayNotes";
import { END_TURN_WAITING, usePartyRosterStore } from "@/features/campaigns/party-roster";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { spells as allSpells } from "@/data/spells";
import { SpellArt } from "@/domains/spells/ui/SpellArt";

import { ActionGlyph, ActionIcon } from "./ActionIcon";
import { PlayAttuneRow } from "./PlayAttune";
import { PlayHelp } from "./PlayHelp";
import { PlayPrepare } from "./PlayPrepare";
import { PlayCompanions } from "./PlayCompanions";
import { PlayScrollPick } from "./PlayScrollPick";
import { saveAbilityShort } from "@/lib/views/save-ability-short";
import { PlaySpare } from "./PlaySpare";
import { PlayWeaponPick } from "./PlayWeaponPick";

// The familiar's forms read the monster corpus: a lazy leaf, like the classic picker.
const FamiliarPicker = lazy(() =>
  Promise.all([import("./PlayFamiliarPicker"), ensureSrdKind("monster")]).then(([m]) => ({
    default: m.PlayFamiliarPicker,
  }))
);

type Filter = ActionFilter;
const FILTERS: Filter[] = [
  "all",
  "pinned",
  "attacks",
  "actions",
  "bonus",
  "reactions",
  "other",
  "limited",
];
// Existing labels where the app already has them; the rest are Play's own.
const FILTER_KEY: Record<Filter, string> = {
  all: "play.filter.all",
  pinned: "common.pinned",
  attacks: "combat.attacksPerAction",
  actions: "combat.action",
  bonus: "combat.bonus",
  reactions: "combat.reaction",
  other: "report.types.other",
  limited: "play.filter.limited",
};
const GROUP_KEY: Record<ActionGroup, string> = {
  actions: "combat.actions",
  bonus: "play.group.bonus",
  reactions: "combat.reactions",
  other: "report.types.other",
};
/** The action types' shapes (BG3): a filter or a group of that type shows its own. */
const SHAPE: Partial<Record<Filter | ActionGroup, string>> = {
  actions: "action",
  bonus: "bonus",
  reactions: "reaction",
};
const signed = (n: number) => (n >= 0 ? `+${String(n)}` : `−${String(Math.abs(n))}`);

/** This turn as the combat store holds it, in the shape the button view reads. */
function usePlayTurn(doc: CharacterDoc): ActionTurnState {
  const selected = useCombatStore((s) => s.selected);
  const budget = useCombatStore((s) => s.budget);
  const attackBudget = useCombatStore((s) => s.attackBudget);
  const attacksUsed = useCombatStore((s) => s.attacksUsed);
  const attackSwings = useCombatStore((s) => s.attackSwings);
  const reactionUsed = useCombatStore((s) => s.reactionUsed);
  const reactionUsedId = useCombatStore((s) => s.reactionUsedId);
  const movementUsedFt = useCombatStore((s) => s.movementUsedFt);
  const warMagicMax = useMemo(
    () => maxReplaceAttackSpellLevel(resolveReplaceAttackWithCast(doc)),
    [doc]
  );
  return useMemo(
    () => ({
      selected,
      budget,
      attackBudget,
      attacksUsed,
      attackSwingIds: attackSwings.map((s) => s.actionId),
      reactionUsed,
      reactionUsedId,
      movementUsedFt,
      warMagicMax,
    }),
    [
      selected,
      budget,
      attackBudget,
      attacksUsed,
      attackSwings,
      reactionUsed,
      reactionUsedId,
      movementUsedFt,
      warMagicMax,
    ]
  );
}

/** The fight around the sheet, as the action rows' roll states read it: the round,
 *  the next-attack Advantage, and who is in sight (a Frightened source). */
function usePlayContext(doc: CharacterDoc): PlayContext {
  const { round } = useTurnState();
  const nextAttackAdvantage = useCombatStore((s) => s.nextAttackAdvantage);
  const encounter = useConditionEncounter(doc.id);
  return useMemo(
    () => ({ round, nextAttackAdvantage, ...(encounter ? { encounter } : {}) }),
    [round, nextAttackAdvantage, encounter]
  );
}

export type CentreTab = "actions" | "spells" | "inventory" | "features" | "bio" | "notes";

export function PlayCentre({
  doc,
  locale,
  campaign = null,
  onShortRest,
  tab: drivenTab,
  onTab,
}: {
  doc: CharacterDoc;
  locale: Locale;
  /** The campaign the character plays in, for «Tira l'iniziativa». */
  campaign?: CampaignDoc | null;
  /** Opens the Short Rest (the advice line's «riposo breve»); absent read-only. */
  onShortRest?: () => void;
  /** The open tab when the screen drives it (the phone's «Sezioni» opens Features). */
  tab?: CentreTab;
  onTab?: (tab: CentreTab) => void;
}) {
  const { t } = useTranslation();
  const [ownTab, setOwnTab] = useState<CentreTab>("actions");
  const tab = drivenTab ?? ownTab;
  const setTab = onTab ?? setOwnTab;
  const turn = usePlayTurn(doc);
  const context = usePlayContext(doc);
  const spells = playSpellsView(doc, locale, turn, context);
  const readonly = useSheetReadonly();
  // A tab lands with its content: Spells for a character with spells, and for its
  // owner always (a feat or an item can give a Fighter a spell: added there).
  const items = [
    { id: "actions" as const, label: t("combat.actions") },
    ...(spells.groups.length > 0 || !readonly
      ? [{ id: "spells" as const, label: t("character.tabs.spells") }]
      : []),
    { id: "inventory" as const, label: t("character.tabs.inventory") },
    // D&D Beyond's next tab: Features & Traits
    { id: "features" as const, label: t("character.tabs.features") },
    // then its Background tab: the character's details, personality and story
    { id: "bio" as const, label: t("character.tabs.bio") },
    // and its Notes tab: the player's own notes
    { id: "notes" as const, label: t("notes.combatRubric") },
  ];
  const shown = items.some((i) => i.id === tab) ? tab : "actions";
  return (
    <section className="f-pn f-centre" data-c="act" aria-label={t("combat.actions")}>
      {/* the tabs title the panel on screen; the outline needs its h2 (the groups are h3) */}
      <h2 className="f-sr">{items.find((i) => i.id === shown)?.label}</h2>
      <Tabs label={t("combat.actions")} items={items} value={shown} onChange={setTab} />
      <div className="f-pnb f-stack">
        <TurnStrip doc={doc} locale={locale} campaign={campaign} />
        {/* the tab's own content: a pick from «Sezioni» scrolls here, past the turn strip */}
        <div className="f-stack f-centre-pane">
          {shown === "actions" ? (
            <ActionsPane
              doc={doc}
              locale={locale}
              turn={turn}
              onShortRest={onShortRest}
            />
          ) : shown === "spells" ? (
            <SpellsPane doc={doc} view={spells} locale={locale} />
          ) : shown === "features" ? (
            <PlayFeatures doc={doc} locale={locale} />
          ) : shown === "bio" ? (
            <PlayBio doc={doc} />
          ) : shown === "notes" ? (
            <PlayNotes />
          ) : (
            <InventoryPane doc={doc} locale={locale} turn={turn} />
          )}
        </div>
      </div>
    </section>
  );
}

/** The actions every creature has (the SRD's Dash, Disengage, Help…), but the
 *  opportunity attack, which is the one reaction everyone keeps at hand. */
const isCommonAction = (id: string) =>
  id.startsWith("base-") && id !== "base-opportunity-attack";

const SPELL_SCHOOL = new Map(allSpells.map((s) => [s.id, s.school]));

/** A row's painted icon: a spell through its school's art, anything else its own art. */
function rowArt(row: PlayActionRow) {
  const school = row.spellId ? SPELL_SCHOOL.get(row.spellId) : row.school;
  // A homebrew spell has no painting: its school's glyph and colour.
  if (school) return <SpellArt id={row.spellId ?? row.id} school={school} size="fill" />;
  const painted = actionArt(row);
  return painted ? (
    <Art
      kind={painted.kind}
      id={painted.id}
      fallback={<ActionGlyph icon={actionIcon(row)} />}
    />
  ) : undefined;
}

function ActionsPane({
  doc,
  locale,
  turn,
  onShortRest,
}: {
  doc: CharacterDoc;
  locale: Locale;
  turn: ReturnType<typeof usePlayTurn>;
  onShortRest?: () => void;
}) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [commonOpen, setCommonOpen] = useState(false);
  const readonly = useSheetReadonly();
  const togglePin = useCharacterStore((st) => st.togglePinnedAction);
  const context = usePlayContext(doc);
  const actions = playActionsView(doc, locale, turn, "combat", context);
  // #1474: the whole list leads with the character's own actions; the ones every
  // creature has (Dash, Disengage…) close it in one «Azioni comuni» row (D&D Beyond's
  // «Actions in Combat» line). The opportunity attack stays a reaction. A pinned row
  // leads its group; a search unfolds the common actions.
  const list = actionListView(actions, filter, query, isCommonAction);
  const counts: Record<Filter, number> = { ...actions.counts, pinned: list.pinned };
  const common = list.common;
  const pin = (group: ActionGroup, row: PlayActionRow) =>
    readonly || group === "reactions"
      ? undefined
      : () => togglePin(row.action.id, row.action.defaultPinned);
  return (
    <>
      <Playbook doc={doc} locale={locale} onShortRest={onShortRest} />
      <PlaySituations />
      <Filters label={t("play.filterLabel")}>
        {FILTERS.filter((f) => counts[f] > 0).map((f) => (
          <Chip key={f} pressed={filter === f} onClick={() => setFilter(f)}>
            {SHAPE[f] && (
              <i className="f-shape" data-kind={SHAPE[f]} aria-hidden="true" />
            )}
            {t(FILTER_KEY[f])}
          </Chip>
        ))}
      </Filters>
      {/* D&D Beyond's filter box over its action list */}
      <label className="f-srch f-act-srch">
        <Icon name="u-search" />
        <input
          type="search"
          value={query}
          placeholder={t("combat.searchActions")}
          aria-label={t("combat.searchActions")}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {list.groups.length === 0 && common.length === 0 && (
        <p className="f-quiet">{t("combat.noActions")}</p>
      )}
      <div className="f-act-table">
        <TableHead />
        {list.groups.map(({ group, rows: kept, note }) => {
          return (
            <section key={group} className="f-act-group" data-group={group}>
              <h3 className="f-act-gh">
                {SHAPE[group] && (
                  <i className="f-shape" data-kind={SHAPE[group]} aria-hidden="true" />
                )}
                {t(GROUP_KEY[group])}
                {note && (
                  <span className="f-act-gn">
                    {note.kind === "attacks"
                      ? t("play.group.attacks", { count: note.count })
                      : note.kind === "spent"
                        ? t("play.group.spent")
                        : t("play.group.perRound")}
                  </span>
                )}
              </h3>
              {kept.map((row) => (
                <ActionLine
                  key={row.id}
                  row={row}
                  locale={locale}
                  onPin={pin(group, row)}
                />
              ))}
              {group === "reactions" && <OtherReactionRow locale={locale} />}
            </section>
          );
        })}
        {common.length > 0 && (
          <section className="f-act-group" data-group="common">
            {/* a disclosure button, not <details>: the open rows stay the table's
                subgrid rows, under its columns */}
            <button
              type="button"
              className="f-act-common"
              aria-expanded={commonOpen}
              onClick={() => setCommonOpen(!commonOpen)}
            >
              <span className="f-act-common-t">{t("play.group.common")}</span>
              <span className="f-act-common-names">
                {common.map((r) => r.name).join(", ")}
              </span>
            </button>
            {commonOpen &&
              common.map((row) => (
                <ActionLine
                  key={row.id}
                  row={row}
                  locale={locale}
                  onPin={pin("actions", row)}
                />
              ))}
          </section>
        )}
      </div>
      {/* a search reads the action rows only: the companions wait for it to clear */}
      {(filter === "all" || filter === "attacks") && !query.trim() && (
        <PlayCompanions doc={doc} locale={locale} />
      )}
    </>
  );
}

/** «Inventario» (prototype x-play-inv): weight, coins, then equipped, attuned and the
 *  pack, each item with its one line and «Usa» when the actions list has its use. */
function InventoryPane({
  doc,
  locale,
  turn,
}: {
  doc: CharacterDoc;
  locale: Locale;
  turn: ReturnType<typeof usePlayTurn>;
}) {
  const { t } = useTranslation();
  const { executeAction } = useTurnEconomy();
  const readonly = useSheetReadonly();
  const view = playInventoryView(doc, locale);
  const [scroll, setScroll] = useState<PlayItem["scroll"] | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [coinsOpen, setCoinsOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const shown = filterInventoryGroups(view.groups, query);
  const openItem = view.groups.flatMap((g) => g.items).find((i) => i.key === opened);
  const actions = new Map(
    playActionsView(doc, locale, turn)
      .groups.flatMap((g) => g.rows)
      .map((r) => [r.id, r])
  );
  const line = (i: PlayItem) => {
    const l = i.line;
    if (!l) return null;
    switch (l.kind) {
      case "damage":
        return `${l.dice} ${t(`srd.damage_${l.type}`)}`;
      case "ac":
        return t("play.inv.ac", { ac: l.base });
      case "ac-bonus":
        return t("play.inv.acBonus", { bonus: l.bonus });
      case "heal":
        // the dice and their unit stay on one line
        return t("play.healing", { amount: l.dice }).replace(/ /g, "\u00a0");
      case "charges":
        return t("play.inv.charges", { current: l.current, max: l.max });
    }
  };
  const groupTitle = (kind: PlayInventoryView["groups"][number]["kind"]) =>
    kind === "equipped"
      ? t("equipment.equipped")
      : kind === "attuned"
        ? t("play.inv.attuned")
        : t("play.inv.pack");
  const coins = (["pp", "gp", "ep", "sp", "cp"] as const).filter(
    (c) => view.coins[c] > 0
  );
  return (
    <>
      {/* the weight, and D&D Beyond's «Manage Inventory» at the same height */}
      <div className="f-inv-tools">
        {view.weight && (
          <p className="f-spell-sum" data-over={view.weight.over || undefined}>
            {t("play.inv.weight", {
              carried: formatWeight(view.weight.carried, locale),
              capacity: formatWeight(view.weight.capacity, locale),
            })}
          </p>
        )}
        {!readonly && (
          <Button kind="ghost" aria-haspopup="dialog" onClick={() => setAdding(true)}>
            {t("play.inv.add")}
          </Button>
        )}
      </div>
      {/* The coins open their pane (D&D Beyond's «Manage Coin»), even when empty. */}
      <button
        type="button"
        className="f-coins f-coins-open"
        aria-haspopup="dialog"
        aria-label={t("play.coins.open")}
        onClick={() => setCoinsOpen(true)}
      >
        {coins.length > 0 ? (
          coins.map((c) => (
            <span key={c} className="f-coin" data-coin={c}>
              <b>{view.coins[c]}</b> {t(`equipment.currencyAbbr.${c}`)}
            </span>
          ))
        ) : (
          <span className="f-coin" data-coin="gp">
            <b>0</b> {t("equipment.currencyAbbr.gp")}
          </span>
        )}
      </button>
      {view.formMerges && (
        <p className="f-note" data-c="res" role="status">
          {t("play.form.gearHint")}
        </p>
      )}
      {/* D&D Beyond's filter box over the inventory: the name, in either language */}
      {view.groups.length > 0 && (
        <Field
          label={t("play.inv.searchInventory")}
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {view.groups.length > 0 && shown.length === 0 && (
        <p className="f-quiet">{t("play.inv.noItemMatch")}</p>
      )}
      {shown.map(({ kind, items }) => (
        <section key={kind} className="f-act-group" data-group="items">
          <h3 className="f-act-gh">
            {groupTitle(kind)}
            {kind === "attuned" && (
              <span className="f-gh-slots">
                {t("play.rest.slotsLeft", {
                  left: view.attunement.bonded,
                  total: view.attunement.cap,
                })}
              </span>
            )}
          </h3>
          {items.map((i) => {
            const use = i.useActionId ? actions.get(i.useActionId) : undefined;
            const sub = [
              line(i),
              i.scroll ? (i.scroll.spellName ?? t("play.scroll.none")) : null,
              i.stealthDisadvantage ? t("play.inv.stealth") : null,
              i.needsAttunement ? t("magicItems.attunementRequired") : null,
            ].filter(Boolean);
            return (
              <div key={i.key} className="f-act f-item">
                <ItemIcon item={i} />
                <div className="f-row-main">
                  {/* The name opens the item's pane (D&D Beyond: tap the row). */}
                  <button
                    type="button"
                    className="f-row-t f-row-open"
                    aria-haspopup="dialog"
                    onClick={() => setOpened(i.key)}
                  >
                    {/* ordinary spaces: `text-wrap: pretty` keeps a last word from standing
                        alone, and a glued pair could not fit a phone's column (#1469) */}
                    {i.name}
                    {i.quantity > 1 && `\u00a0×\u2060${String(i.quantity)}`}
                  </button>
                  {sub.length > 0 && <div className="f-row-s">{sub.join(" · ")}</div>}
                  {/* Wild Shape merges gear: it works only if the table rules it worn. */}
                  {i.formGear && !readonly && (
                    <div className="f-chips">
                      <Chip
                        pressed={i.formGear.worn}
                        onClick={() => {
                          const gear = i.formGear;
                          if (!gear) return;
                          registerUndoableToast(
                            {
                              message: t(
                                gear.worn ? "play.form.gearMerged" : "play.form.gearWorn",
                                { name: i.name }
                              ),
                            },
                            () =>
                              useCharacterStore.getState().dispatch({
                                kind: "set-form-gear-worn",
                                key: gear.key,
                                worn: !gear.worn,
                              }),
                            { turnScoped: false }
                          );
                        }}
                      >
                        {t("play.form.worn")}
                      </Chip>
                    </div>
                  )}
                </div>
                <span className="f-act-c">
                  {formatWeight(i.weight * i.quantity, locale)}
                </span>
                {use && !readonly ? (
                  <Button
                    kind="ghost"
                    disabled={use.cta.state.disabled}
                    aria-label={`${t("common.use")}: ${i.name}`}
                    onClick={() => executeAction(use.action)}
                  >
                    {t("common.use")}
                  </Button>
                ) : i.scroll && !readonly ? (
                  <Button
                    kind="ghost"
                    aria-haspopup="dialog"
                    aria-label={`${t(i.scroll.spellId ? "common.edit" : "common.pick")}: ${i.name}`}
                    onClick={() => setScroll(i.scroll ?? null)}
                  >
                    {t(i.scroll.spellId ? "common.edit" : "common.pick")}
                  </Button>
                ) : (
                  <span />
                )}
                {i.attune && !readonly && (
                  <div className="f-attune">
                    <PlayAttuneRow attune={i.attune} name={i.name} locale={locale} />
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
      {openItem && (
        <PlayItemPane
          item={openItem}
          locale={locale}
          readonly={readonly}
          onClose={() => setOpened(null)}
        />
      )}
      {adding && <PlayAddItem locale={locale} onClose={() => setAdding(false)} />}
      {coinsOpen && (
        <PlayCoinPane
          coins={view.coins}
          locale={locale}
          readonly={readonly}
          onClose={() => setCoinsOpen(false)}
        />
      )}
      {scroll && (
        <PlayScrollPick
          doc={doc}
          index={scroll.index}
          current={scroll.spellId}
          locale={locale}
          onClose={() => setScroll(null)}
        />
      )}
    </>
  );
}

/** An inventory row's slot: the item's painted icon, or its glyph (homebrew, not painted yet). */
function ItemIcon({ item }: { item: PlayItem }) {
  const icon: ActionIconKey =
    item.line?.kind === "damage" && item.art
      ? { kind: "weapon", id: item.art.id }
      : { kind: "item", magic: item.art?.kind === "item" };
  const art = item.art ? (
    <Art kind={item.art.kind} id={item.art.id} fallback={<ActionGlyph icon={icon} />} />
  ) : undefined;
  return <ActionIcon icon={icon} art={art} />;
}

function TableHead() {
  const { t } = useTranslation();
  return (
    <div className="f-act f-act-head" aria-hidden="true">
      <span />
      <span>{t("common.name")}</span>
      <span>{t("spells.range")}</span>
      <span>{t("play.table.hit")}</span>
      <span>{t("play.table.effect")}</span>
      <span />
    </div>
  );
}

type SpellFilter = "all" | number | "ritual" | "concentration";

/** «Incantesimi» (prototype x-play-spells): the casting numbers, the spells by level
 *  with each level's slots, the same rows and cast buttons as the actions. */
function SpellsPane({
  doc,
  view,
  locale,
}: {
  doc: CharacterDoc;
  view: PlaySpellsView;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  const [managing, setManaging] = useState(false);
  const [filter, setFilter] = useState<SpellFilter>("all");
  const all = view.groups.flatMap((g) => g.spells);
  const filters: SpellFilter[] = [
    "all",
    ...view.groups.map((g) => g.level),
    ...(all.some((s) => s.row.ritual) ? (["ritual"] as const) : []),
    ...(all.some((s) => s.row.concentration) ? (["concentration"] as const) : []),
  ];
  const filterLabel = (f: SpellFilter) =>
    f === "all"
      ? t("play.filter.all")
      : f === "ritual"
        ? t("spells.ritual")
        : f === "concentration"
          ? t("spells.concentration")
          : f === 0
            ? t("spells.cantrips")
            : t("spells.level", { level: f });
  const keep = (level: number, spell: PlaySpell) =>
    filters.length <= 2 ||
    !filters.includes(filter) ||
    filter === "all" ||
    filter === level ||
    (filter === "ritual" && spell.row.ritual) ||
    (filter === "concentration" && spell.row.concentration);
  const summary = view.summary;
  // D&D Beyond's «Manage Spells», for every character: add, remove, and prepare
  const manage = readonly ? null : (
    <Button aria-haspopup="dialog" onClick={() => setManaging(true)}>
      {t("play.spells.manage")}
    </Button>
  );
  const dialog = managing && (
    <PlayPrepare doc={doc} locale={locale} onClose={() => setManaging(false)} />
  );
  // no spell yet: what the tab is for, and the way to add one (the window stays first
  // in both, so adding the first spell keeps it open where it was)
  if (view.groups.length === 0)
    return (
      <>
        {dialog}
        <div className="f-empty">
          <b>{t("play.spells.emptyTitle")}</b>
          <p>{t("play.spells.empty")}</p>
          {manage}
        </div>
      </>
    );
  return (
    <>
      {dialog}
      {summary && (
        <div className="f-spell-head">
          <p className="f-spell-sum">
            {[
              summary.saveDc !== null ? t("play.dc", { dc: summary.saveDc }) : null,
              summary.attack !== null
                ? t("play.spells.attack", { bonus: signed(summary.attack) })
                : null,
              summary.prepared
                ? t("play.spells.prepared", {
                    count: summary.prepared.count,
                    max: summary.prepared.max,
                  })
                : null,
            ]
              .filter(Boolean)
              .join("\u00a0· ")}
          </p>
          {manage}
        </div>
      )}
      {!summary && manage && (
        <div className="f-spell-head" data-only="">
          {manage}
        </div>
      )}
      {/* «Tutto» and one other chip would filter nothing: no chips then */}
      {filters.length > 2 && (
        <Filters label={t("play.filterLabel")}>
          {filters.map((f) => (
            <Chip key={String(f)} pressed={filter === f} onClick={() => setFilter(f)}>
              {filterLabel(f)}
            </Chip>
          ))}
        </Filters>
      )}
      <div className="f-act-table">
        <TableHead />
        {view.groups.map(({ level, slots, spells }) => {
          const kept = spells.filter((s) => keep(level, s));
          if (kept.length === 0) return null;
          return (
            <section key={level} className="f-act-group" data-group="spells">
              <h3 className="f-act-gh">
                {level === 0 ? t("spells.cantrips") : t("spells.level", { level })}
                {slots && (
                  <span className="f-gh-slots">
                    <span className="f-pips" aria-hidden="true">
                      {Array.from({ length: slots.total }, (_, i) => (
                        <i key={i} data-on={i < slots.left || undefined} />
                      ))}
                    </span>
                    {t("play.rest.slotsLeft", { left: slots.left, total: slots.total })}
                  </span>
                )}
              </h3>
              {kept.map((s) => (
                <ActionLine
                  key={s.row.id}
                  row={s.row}
                  locale={locale}
                  spell={{ prepared: s.prepared, ritual: s.ritual }}
                />
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}

function TurnStrip({
  doc,
  locale,
  campaign,
}: {
  doc: CharacterDoc;
  locale: Locale;
  campaign: CampaignDoc | null;
}) {
  const { t } = useTranslation();
  const readonly = useSheetReadonly();
  const uid = useAuthStore((st) => st.user?.uid) ?? "";
  const [rolling, setRolling] = useState(false);
  // «Movimento»: the movement spent by hand, from the strip's movement slot
  const [moving, setMoving] = useState(false);
  const move = useFightMove((message, undo) =>
    useToastStore
      .getState()
      .showToast({ message, duration: 5000, ...(undo ? { onUndo: undo } : {}) })
  );
  const markCountered = useMarkCountered(locale);
  const counterable = readonly ? [] : counterableCasts(doc.session.logEntries);
  const fight = useSheetCombat();
  const { handleEndTurn } = useTurnEconomy();
  // End Turn waits for this character's fight to reach the sheet: the button is busy.
  const endTurnWaiting = usePartyRosterStore((s) => s.castWaiting === END_TURN_WAITING);
  // The character's own document names a campaign (#1217): a campaign Play could not
  // read still never runs the solo fight.
  const attached = useCampaignsReadStore(
    (s) => s.attachment?.characterId === doc.id && s.attachment.attached
  );
  // A campaign fight's End Turn asks first, then passes the turn the classic way.
  const solo = useSoloTurn(locale, {
    passTurn: handleEndTurn,
    passing: endTurnWaiting,
    inCampaign: Boolean(campaign || fight || attached),
  });
  const { round, phase, currentActorName } = useTurnState();
  // «Tira l'iniziativa»: the first roll starts the campaign's fight, a late one joins it
  const rollOffer = readonly
    ? null
    : playRollOffer(
        campaign,
        uid,
        doc.id,
        sheetNumbers(doc).initiative.total,
        fight?.view.rows ?? []
      );
  const selected = useCombatStore((s) => s.selected);
  const budget = useCombatStore((s) => s.budget);
  const reactionUsed = useCombatStore((s) => s.reactionUsed);
  const movementUsedFt = useCombatStore((s) => s.movementUsedFt);
  const dashesThisTurn = useCombatStore((s) => s.dashesThisTurn);
  const extraMovementFt = useCombatStore((s) => s.extraMovementFt);
  // The turn's movement: Speed, once more per Dash, plus what a use added.
  const speedFt = turnMovementBudgetFt(sheetNumbers(doc).speed.total, {
    dashesThisTurn,
    extraMovementFt,
  });
  // what the active conditions forbid (Unconscious at 0 HP): struck in the strip, and
  // the first such condition named in its title (#1478)
  const conditions = effectiveConditions(doc);
  const conditionFacts = conditionFactsFor(doc);
  const effects = resolveConditionEffects(conditions, conditionFacts);
  const forbidding = conditions.find((id) => {
    const one = resolveConditionEffects([id], conditionFacts);
    return one.blockedSlots.size > 0 || one.speedZero;
  });
  const mode = fight || (solo.active && !campaign) ? "combat" : "exploration";
  const slots = turnBarView({
    mode,
    selected,
    budget,
    reaction: { used: reactionUsed },
    movement: { usedFt: movementUsedFt, speedFt },
    forbids: { slots: effects.blockedSlots, speedZero: effects.speedZero },
  });
  const title = !fight
    ? solo.active && !campaign
      ? [t("combatChronicle.round", { n: solo.round }), t("play.turnMine")].join(" · ")
      : t("diary.explore")
    : [
        t("combatChronicle.round", { n: round }),
        phase === "my-turn" || phase === "solo"
          ? t("play.turnMine")
          : (currentActorName ?? ""),
      ]
        .filter(Boolean)
        .join(" · ");
  const shownTitle = forbidding
    ? [title, conditionLabel(forbidding, locale)].join(" · ")
    : title;
  const slotLabel = (s: TurnBarSlot) =>
    s.kind === "move"
      ? localeDistance(Math.max(0, s.budget - s.used), locale)
      : t(`combat.${s.kind}`);
  return (
    <>
      <div className="f-turn" data-fight={fight ? "" : undefined}>
        <b className="f-turn-t">{shownTitle}</b>
        <ul className="f-turn-slots">
          {slots.map((s) => (
            <li
              key={s.kind}
              data-kind={s.kind}
              data-spent={s.state === "spent" || undefined}
              data-blocked={s.state === "blocked" || undefined}
            >
              {/* in a fight the movement is spent by hand, as the classic slider does */}
              {s.kind === "move" && mode === "combat" && !readonly ? (
                <PlayMovementSlot
                  budgetFt={s.budget}
                  locale={locale}
                  onOpen={() => setMoving(true)}
                />
              ) : (
                <>
                  <i aria-hidden="true" />
                  {slotLabel(s)}
                </>
              )}
            </li>
          ))}
        </ul>
        {/* solo: the whole fight; a campaign fight: my turn's End Turn and «Rialzati» */}
        {solo.controls}
        {/* whose turn it is has rolled already: «Fine turno» is the strip's one action */}
        {rollOffer && campaign && !(fight && phase === "my-turn") && (
          <Button
            kind={fight ? "primary" : "ghost"}
            aria-haspopup="dialog"
            onClick={() => setRolling(true)}
          >
            {t("campaignHub.encounterRollInitiative")}
          </Button>
        )}
      </div>
      {moving && mode === "combat" && !readonly && (
        <PlayMovementDialog
          budgetFt={speedFt}
          speedZero={effects.speedZero}
          locale={locale}
          onClose={() => setMoving(false)}
        />
      )}
      {rolling && rollOffer && campaign && (
        <RollDialog
          bonus={rollOffer.bonus}
          roll={{
            ...initiativeRollModel(doc),
            onSurprise: () => toggleSurprise(t),
            paidAdvantage: initiativePaidAdvantage(doc, locale, t),
          }}
          onClose={() => setRolling(false)}
          onRoll={(d20) =>
            rollInitiativeFromSheet({
              send: () =>
                move(
                  moves.roll(campaign.id, uid, d20, rollOffer.bonuses),
                  t("fight.rollDone", { total: d20 + rollOffer.bonus })
                ),
              t,
              locale,
            })
          }
        />
      )}
      {((solo.active && !campaign) || (fight && phase === "my-turn")) && (
        <PlayTurnStart doc={doc} round={fight ? round : solo.round} locale={locale} />
      )}
      {solo.notes}
      <ReadiedNote locale={locale} />
      {!fight && <AfterHitNote locale={locale} />}
      {/* A slot cast this turn may be marked countered: its slot comes back (M12). */}
      {counterable.map((cast) => {
        const name = localizeText(cast.action, locale);
        return (
          <div key={cast.entryId} className="f-countered" role="status">
            <span>{name}</span>
            <Button
              kind="quiet"
              aria-label={t("combat.counteredAria", { name, level: cast.level })}
              onClick={() => markCountered(cast)}
            >
              {t("combat.countered")}
            </Button>
          </div>
        );
      })}
    </>
  );
}

function Playbook({
  doc,
  locale,
  onShortRest,
}: {
  doc: CharacterDoc;
  locale: Locale;
  onShortRest?: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const fight = useSheetCombat();
  const { round } = useTurnState();
  // The engine's context builder is coming; for now the mode and the round.
  const view = playbookView(doc, locale, {
    mode: fight ? "combat" : "exploration",
    round,
  });
  const phone = useMediaQuery("(max-width: 640px)");
  // Closed, only its line, as in the prototype (x-play .tip); open, the steps and why.
  const lines = open ? view.steps : [];
  if (view.steps.length === 0 && view.plan.length === 0) return null;
  return (
    <div className="f-playbook">
      <button
        type="button"
        className="f-playbook-h"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {/* each mock's own compass: game-icons on a laptop, Phosphor on the phone */}
        <Icon name={phone ? "u-compass" : "g-compass"} />
        <span>{t("play.playbookTitle")}</span>
        <Icon name="u-expand" />
      </button>
      {open && (
        <ul className="f-playbook-lines">
          {lines.map((l) => (
            <li key={l.stepId} data-status={l.status}>
              <span data-prose="">
                {l.before}
                {l.strong &&
                  (l.opens === "short-rest" && onShortRest ? (
                    <button
                      type="button"
                      className="f-link"
                      aria-haspopup="dialog"
                      onClick={onShortRest}
                    >
                      {l.strong}
                    </button>
                  ) : (
                    <b>{l.strong}</b>
                  ))}
                {l.after}
              </span>
              {l.why && <span className="f-tl-by">{l.why}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const VERB_KEY: Record<ActionCtaVerb, string> = {
  attack: "combat.attack",
  cast: "spells.cast",
  use: "common.use",
  react: "play.react",
};

function ActionLine({
  row,
  locale,
  spell,
  onPin,
}: {
  row: PlayActionRow;
  locale: Locale;
  /** On the Spells tab: an unprepared spell is not cast, or is cast as a Ritual. */
  spell?: { prepared: boolean; ritual: boolean };
  /** The row's pin (the Actions tab, not a reaction, not read-only). */
  onPin?: () => void;
}) {
  const { t } = useTranslation();
  const { executeAction, commitRollReaction } = useTurnEconomy();
  const fight = useSheetCombat();
  const readonly = useSheetReadonly();
  // A cast that waits for the party (read just after the sheet opens) shows it works.
  const waiting = usePartyRosterStore((s) => s.castWaiting === row.action.id);
  const { cta } = row;
  const reason = cta.reason ? blockReasonLine(cta.reason, t, locale) : null;
  // A weapon-binding spell (Magic Weapon, Shillelagh) asks which weapon first.
  const doc = useCharacterStore((st) => st.character);
  const [picking, setPicking] = useState<WeaponPick[] | null>(null);
  // A zone that spares whom its caster designates (Spirit Guardians) asks whom.
  const [sparing, setSparing] = useState<SpareView | null>(null);
  // Help in a fight asks «Su chi?» then «Per chi?».
  const [helping, setHelping] = useState<HelpView | null>(null);
  const [checking, setChecking] = useState<CheckEntry[] | null>(null);
  // Find Familiar's form picker: open for a cast, or for a cast as a Ritual.
  const [familiar, setFamiliar] = useState<false | "cast" | "ritual">(false);
  // A use on another creature's roll (Cutting Words) asks on whom and which roll.
  const [rolling, setRolling] = useState<RollReactionView | null>(null);
  const cast = () => {
    const status = useCombatStatusStore.getState().status;
    const reaction = rollReactionOf(row.action);
    const rollView = reaction
      ? rollReactionView(
          reaction,
          status ? { myId: status.myId, rows: status.view.rows } : null,
          row.action.summary.uses
        )
      : null;
    if (rollView) {
      setRolling(rollView);
      return;
    }
    if (row.action.id === "base-help") {
      const help =
        status && doc && status.characterId === doc.id
          ? helpView({ myId: status.myId, rows: status.view.rows })
          : null;
      if (help) {
        setHelping(help);
        return;
      }
    }
    const spare =
      row.spellId && status && doc && status.characterId === doc.id
        ? spareView(row.spellId, { myId: status.myId, rows: status.view.rows })
        : null;
    if (spare) {
      setSparing(spare);
      return;
    }
    // Find Familiar asks the form (and its creature type), then casts.
    if (row.spellId === FIND_FAMILIAR_SPELL_ID && doc) {
      setFamiliar("cast");
      return;
    }
    // Hide, Escape, Search/Study/Influence ask the d20 rolled at the table first.
    const checks = doc
      ? checkEntriesFor(row.action, skillBonusFor(doc), skillFaceFloorFor(doc))
      : [];
    if (checks.length > 0) {
      setChecking(checks);
      return;
    }
    const choices = !doc
      ? []
      : row.spellId
        ? weaponPickView(doc, row.spellId, row.level ?? 0, locale)
        : row.action.source === "feature" && row.action.activatesKey
          ? stateWeaponPickView(doc, row.action.activatesKey, locale)
          : [];
    if (choices.length > 0) setPicking(choices);
    else {
      executeAction(row.action);
      // Outside a shared fight no tray asks what the hit adds: the strip's note does.
      if (row.action.weaponFacts && !fight && doc)
        useAfterHitStore.getState().offerFor({
          characterId: doc.id,
          actionId: row.action.id,
          round: useCombatStore.getState().round,
        });
    }
  };
  // A Ritual needs no slot and no free cast (2024: any Ritual spell you have
  // prepared, or a Wizard's from the book): never greyed out by spent slots. Find
  // Familiar still asks its form first.
  const castRitual = () => {
    if (row.spellId === FIND_FAMILIAR_SPELL_ID && doc) {
      setFamiliar("ritual");
      return;
    }
    executeAction(row.action, { ritual: true });
  };
  // The engine's netted Advantage / Disadvantage on this attack (D&D Beyond's ADV/DIS
  // beside the roll), the words the classic card says.
  const rollWords = row.attackRoll ? attackRollWords(row.attackRoll, t) : [];
  const sub = [
    // On the Spells tab the level is the group's header: not said again per row.
    spell
      ? null
      : row.level === 0
        ? t("spells.cantrip")
        : row.level !== null
          ? t("play.spellLevel", { level: row.level })
          : null,
    row.concentration ? t("play.concentration") : null,
    spell && !spell.prepared ? t("play.unprepared") : null,
    row.uses
      ? t("play.uses", { current: row.uses.current, total: row.uses.total })
      : null,
  ].filter(Boolean);
  const hit =
    row.attackBonus !== undefined
      ? signed(row.attackBonus)
      : row.saveDc !== undefined
        ? [
            // «CD 14» stays together; only the ability may go to the next line
            t("play.dc", { dc: row.saveDc }).replace(/ /g, "\u00a0"),
            row.saveAbility
              ? saveAbilityShort(row.saveAbility, row.saveAbilities, t)
              : null,
          ]
            .filter(Boolean)
            .join(" ")
        : "";
  // a dice expression never breaks at its minus («1d6‑1» keeps a non-breaking hyphen)
  // a Versatile weapon reads both grips, one hand first («1d8+3 / 1d10+3», the
  // inventory's weapon card), the pair kept on one line
  const dice = row.damageTwoHanded
    ? `${row.damage}\u00a0/\u00a0${row.damageTwoHanded}`
    : row.damage;
  const effect = dice
    ? [
        dice.replace(/-/g, "\u2011"),
        row.damageType ? t(`srd.damage_${row.damageType}`) : null,
      ]
        .filter(Boolean)
        // an ordinary space: in a narrow column the type wraps under the dice
        // («1d4‑1 / Contundente») instead of running into the row's button
        .join(" ")
    : row.healing
      ? t("play.healing", { amount: row.healing })
      : "";
  return (
    <div className="f-act" data-blocked={row.blocked || undefined}>
      <ActionIcon icon={actionIcon(row)} art={rowArt(row)} />
      <div className="f-row-main">
        {/* ordinary spaces: `text-wrap: pretty` keeps a last word from standing alone,
            and a glued pair could not fit a phone's column (#1469) */}
        <div className="f-row-t">
          {row.name}
          {onPin && (
            // the classic Play's «Fissa in cima», beside the name (D&D Beyond's favourite)
            <button
              type="button"
              className="f-act-pin"
              aria-pressed={row.action.pinned}
              aria-label={`${t("combat.pinToTop")}: ${row.name}`}
              title={t(row.action.pinned ? "combat.unpin" : "combat.pinToTop")}
              onClick={onPin}
            >
              <Icon name="u-pin" />
            </button>
          )}
        </div>
        {sub.length > 0 && <div className="f-row-s">{sub.join(" · ")}</div>}
        {rollWords.length > 0 && <div className="f-row-s">{rollWords.join(" · ")}</div>}
        {/* the phone reads the numbers under the name (D&D Beyond's phone row) */}
        {(hit || effect) && (
          <div className="f-row-s f-act-m">
            {[hit, effect].filter(Boolean).join("\u00a0· ")}
          </div>
        )}
        {reason && !cta.state.spent && <div className="f-row-s f-act-why">{reason}</div>}
      </div>
      {/* compact in the column («Sé · 4,5 m»), the catalogue's full text on hover */}
      <RangeCell range={row.range} />
      <span className="f-act-c">{hit}</span>
      <span className="f-act-c f-act-e">{effect}</span>
      {!readonly && spell && !spell.prepared ? (
        // not prepared: only a Ritual casts it (no slot), else nothing to cast
        <Button
          kind="ghost"
          disabled={!spell.ritual}
          aria-label={`${t(spell.ritual ? "spells.castRitual" : VERB_KEY[cta.verb])}: ${row.name}`}
          onClick={castRitual}
        >
          {t(spell.ritual ? "spells.castRitual" : VERB_KEY[cta.verb])}
        </Button>
      ) : (
        !readonly && (
          <>
            {/* a prepared Ritual spell can still be cast as a Ritual (the classic card's
              «Rituale» beside «Lancia») */}
            {spell?.ritual && (
              <Button
                kind="ghost"
                aria-label={`${t("spells.castRitual")}: ${row.name}`}
                onClick={castRitual}
              >
                {t("spells.castRitual")}
              </Button>
            )}
            <Button
              kind="ghost"
              disabled={cta.state.disabled}
              busy={waiting}
              data-live={cta.state.emphasis || undefined}
              data-dim={cta.state.dimmed || undefined}
              title={
                cta.attacksLeft
                  ? t("combat.attacksRemainingStatus", {
                      remaining: cta.attacksLeft.remaining,
                      total: cta.attacksLeft.total,
                    })
                  : undefined
              }
              aria-label={`${cta.state.spent ? t("combat.used") : t(VERB_KEY[cta.verb])}: ${row.name}`}
              onClick={cast}
            >
              {cta.state.spent ? t("combat.used") : t(VERB_KEY[cta.verb])}
            </Button>
          </>
        )
      )}
      {/* an attack with no target is completed on the row just used (Hit · Miss ·
          Critical, the damage), the classic sheet's chips: a line of its own under the
          row. A Miss also closes the «Did it hit?» panel for this attack. */}
      {!readonly && (
        <AttackOutcomeChips
          actionId={row.action.id}
          onOutcome={(outcome) => {
            const afterHit = useAfterHitStore.getState();
            if (outcome === "miss" && afterHit.offer?.actionId === row.action.id)
              afterHit.clear();
          }}
        />
      )}
      {/* A save spell with nothing to apply (Command): each creature's save, the same
          line-completion chips. */}
      {!readonly && <SaveOutcomeChips actionId={row.action.id} />}
      {familiar && doc && (
        <Suspense fallback={null}>
          <FamiliarPicker
            formIds={aggregateCharacterGrants(doc.character, doc.session).familiarFormIds}
            locale={locale}
            onClose={() => setFamiliar(false)}
            onSummoned={() =>
              executeAction(
                row.action,
                familiar === "ritual" ? { ritual: true } : undefined
              )
            }
          />
        </Suspense>
      )}
      {checking && (
        <PlayCheck
          action={row.action}
          entries={checking}
          onClose={() => setChecking(null)}
        />
      )}
      {rolling && (
        <RollReactionDialog
          name={row.name}
          featureId={featureArtId(row.action.nameLoc)}
          view={rolling}
          onClose={() => setRolling(null)}
          onUse={(rollPlan) => {
            setRolling(null);
            commitRollReaction(row.action, rollPlan);
          }}
        />
      )}
      {helping && doc && (
        <PlayHelp
          view={helping}
          onClose={() => setHelping(null)}
          onHelp={(targetId) => {
            setHelping(null);
            executeAction(row.action);
            const undo = giveHelp(targetId, doc.id);
            const ally = helping.allies.find((a) => a.id === targetId);
            const name =
              ally?.name ?? helping.enemies.find((e) => e.id === targetId)?.name ?? "";
            if (undo) {
              useToastStore.getState().showToast({
                message: t(ally ? "play.help.givenAlly" : "play.help.given", { name }),
                duration: 6000,
                onUndo: undo,
              });
            }
          }}
        />
      )}
      {sparing && (
        <PlaySpare
          spellName={row.name}
          view={sparing}
          onClose={() => setSparing(null)}
          onCast={(spared) => {
            setSparing(null);
            executeAction(row.action, { spared });
          }}
        />
      )}
      {picking && (
        <PlayWeaponPick
          spellName={row.name}
          verb={row.spellId ? "cast" : "use"}
          choices={picking}
          onClose={() => setPicking(null)}
          onCast={(pick, damageType) => {
            setPicking(null);
            executeAction(row.action, {
              weapon: pick.address,
              ...(damageType ? { damageType } : {}),
            });
          }}
        />
      )}
    </div>
  );
}

/** The range column: compact («Sé · 4,5 m»), with the full text as the tooltip when it
 *  says more. */
function RangeCell({ range }: { range: string | undefined }) {
  const compact = range ? compactRange(range) : "";
  return (
    <span className="f-act-c" title={range && compact !== range ? range : undefined}>
      {rangeCellText(compact)}
    </span>
  );
}
