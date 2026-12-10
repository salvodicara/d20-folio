/**
 * The Play screen's actions table: every action in the engine's order (`sortActions`),
 * filed under D&D Beyond's groups (Azioni · Azioni bonus · Reazioni · Altro), with what
 * a row shows at a glance (range, to-hit or save DC, effect, the uses left) and the
 * filter chips' counts. Rows read the engine's own facts (`actionRowFacts`): a
 * condition that blocks a slot marks its rows blocked, and an attack row carries the
 * netted Advantage / Disadvantage the classic cards show (`attack-roll-state`).
 */
import type { SpellSchool } from "@/data/types";
import { effectiveConditions } from "@/lib/aggregate-character";
import { resolveConditionEffects } from "@/lib/condition-effects";
import { conditionFactsFor, type ConditionEncounter } from "@/lib/condition-sources";
import type { Locale } from "@/lib/locale";
import {
  actionFilterCounts,
  actionRowFacts,
  type ActionFilterCounts,
  type ActionGroup,
} from "@/lib/views/action-row-view";
import {
  localizeActions,
  sortActions,
  type CombatAction,
} from "@/lib/views/combat-action-view";
import {
  actionCtaView,
  type ActionCta,
  type ActionTurnState,
} from "@/lib/views/action-cta-view";
import {
  attackerSituations,
  attackRollForCard,
  characterAttackChips,
} from "@/lib/views/attack-roll-state";
import type { AttackRollView } from "@/lib/views/sheet-view";
import { matchesSearch } from "@/lib/search";
import { attacksPerActionForCharacter } from "@/lib/smart-tracker";
import type { CharacterDoc } from "@/types/character";

/** A turn with nothing taken yet (outside a fight every action is open). */
export const FRESH_TURN: ActionTurnState = {
  selected: { action: [], bonus: [], free: [] },
  budget: { action: 1, bonus: 1 },
  attackBudget: 1,
  attacksUsed: 0,
  attackSwingIds: [],
  reactionUsed: false,
  reactionUsedId: null,
  movementUsedFt: 0,
  warMagicMax: -1,
};

export interface PlayActionRow {
  id: string;
  action: CombatAction;
  name: string;
  spellId?: string;
  /** A homebrew spell's school (a catalogue spell's comes with its id). */
  school?: SpellSchool;
  /** Spell level (0 = cantrip), null for anything that is not a spell. */
  level: number | null;
  concentration: boolean;
  ritual: boolean;
  range?: string;
  attackBonus?: number;
  saveDc?: number;
  saveAbility?: string;
  /** The abilities the target picks from (Grapple, Shove). */
  saveAbilities?: string[];
  damage?: string;
  /** A Versatile weapon's damage held in two hands («1d10+3»), beside `damage`. */
  damageTwoHanded?: string;
  damageType?: string;
  healing?: string;
  uses?: { current: number; total: number };
  /** The netted Advantage / Disadvantage on this row's attack roll; only on a row
   *  with an attack roll. */
  attackRoll?: AttackRollView;
  attack: boolean;
  limited: boolean;
  blocked: boolean;
  /** Its button this turn: verb, spent or live, why it is blocked. */
  cta: ActionCta;
}

/** The note beside a group's heading (prototype .agroup__note): the attacks one Attack
 *  action makes, a bonus action or reaction already spent this turn, the one reaction
 *  a round. */
export type ActionGroupNote =
  | { kind: "attacks"; count: number }
  | { kind: "spent" }
  | { kind: "per-round" };

export interface PlayActionsView {
  groups: { group: ActionGroup; rows: PlayActionRow[]; note?: ActionGroupNote }[];
  counts: ActionFilterCounts;
}

const ORDER: readonly ActionGroup[] = ["actions", "bonus", "reactions", "other"];

/** The fight around the sheet: what a condition's facts and an attack's roll read. */
export interface PlayContext {
  /** The fight, so a Frightened source's sight can be derived. */
  encounter?: ConditionEncounter;
  /** The combat round (a first-round Advantage counts only in round 1). */
  round?: number;
  /** The turn holds «your next attack has Advantage». */
  nextAttackAdvantage?: boolean;
}

export function playActionsView(
  doc: CharacterDoc,
  locale: Locale,
  turn: ActionTurnState = FRESH_TURN,
  /** "spellbook" keeps the spells that aren't prepared too (the Spells tab). */
  scope: "combat" | "spellbook" = "combat",
  context: PlayContext = {}
): PlayActionsView {
  const conditions = effectiveConditions(doc);
  const conditionFacts = conditionFactsFor(doc, context.encounter);
  const effects = resolveConditionEffects(conditions, conditionFacts);
  const blocked = effects.blockedSlots;
  const all = sortActions(localizeActions(doc, locale, scope));
  const ctas = actionCtaView(doc, all, turn, {
    list: conditions,
    effects,
    facts: conditionFacts,
  });
  // Two-Weapon Fighting: an off-hand attack is not offered (nor counted) yet.
  const actions = all.filter((a) => !ctas.get(a.id)?.hidden);
  const facts = actions.map((a) => actionRowFacts(doc, a, blocked, effects.speedZero));
  const rollOf = attackRollsFor(doc, conditionFacts, context);
  const rows = actions.map((a, i): { group: ActionGroup; row: PlayActionRow } => {
    const f = facts[i] ?? actionRowFacts(doc, a, blocked, effects.speedZero);
    const s = a.summary;
    // actionCtaView keys every action it was given.
    const cta = ctas.get(a.id);
    if (!cta) throw new Error(`no button state for action ${a.id}`);
    const row: PlayActionRow = {
      id: a.id,
      action: a,
      name: a.name,
      ...(a.spellId ? { spellId: a.spellId } : {}),
      ...homebrewSchool(doc, a),
      level: a.spellLevel,
      concentration: a.concentration,
      ritual: f.ritual,
      range: a.weaponFacts?.range ?? s.range,
      attackBonus: a.weaponFacts?.attackBonus ?? s.attackBonus,
      ...rollOf(a),
      saveDc: f.saveDc?.total ?? s.saveDC,
      saveAbility: s.saveAbility,
      ...(s.saveAbilities ? { saveAbilities: s.saveAbilities } : {}),
      damage: a.weaponFacts?.damageOneHanded ?? s.damage,
      ...(a.weaponFacts?.damageTwoHanded
        ? { damageTwoHanded: a.weaponFacts.damageTwoHanded }
        : {}),
      damageType: a.weaponFacts?.damageTypeId ?? s.damageType,
      healing: s.healing,
      ...(s.uses ? { uses: { current: s.uses.current, total: s.uses.total } } : {}),
      attack: f.attack,
      limited: f.limitedUse,
      blocked: f.availability.kind === "blocked",
      cta,
    };
    return { group: f.group, row };
  });
  return { groups: groupedRows(rows, doc, turn), counts: actionFilterCounts(facts) };
}

/** The rows filed under D&D Beyond's groups, in order, each with its note. */
function groupedRows(
  rows: ReadonlyArray<{ group: ActionGroup; row: PlayActionRow }>,
  doc: CharacterDoc,
  turn: ActionTurnState
): PlayActionsView["groups"] {
  return ORDER.flatMap((group) => {
    const inGroup = rows.filter((r) => r.group === group).map((r) => r.row);
    if (inGroup.length === 0) return [];
    const note = groupNote(doc, group, inGroup, turn);
    return [note ? { group, rows: inGroup, note } : { group, rows: inGroup }];
  });
}

/** Each attack row's netted Advantage / Disadvantage, as the classic cards show it;
 *  nothing on a row with no attack roll. */
function attackRollsFor(
  doc: CharacterDoc,
  conditionFacts: ReturnType<typeof conditionFactsFor>,
  context: PlayContext
): (a: CombatAction) => { attackRoll?: AttackRollView } {
  const chips = characterAttackChips(doc, {
    conditionFacts,
    ...(context.round !== undefined ? { round: context.round } : {}),
    ...(context.nextAttackAdvantage ? { nextAttackAdvantage: true } : {}),
  });
  const attacker = attackerSituations(doc);
  return (a) =>
    (a.weaponFacts?.attackBonus ?? a.summary.attackBonus) === undefined
      ? {}
      : { attackRoll: attackRollForCard(chips, attacker, a) };
}

function groupNote(
  doc: CharacterDoc,
  group: ActionGroup,
  rows: readonly PlayActionRow[],
  turn: ActionTurnState
): ActionGroupNote | undefined {
  if (group === "actions" && rows.some((r) => r.attack))
    return { kind: "attacks", count: attacksPerActionForCharacter(doc) };
  if (
    group === "bonus" &&
    turn.budget.bonus > 0 &&
    turn.selected.bonus.length >= turn.budget.bonus
  )
    return { kind: "spent" };
  if (group === "reactions")
    return turn.reactionUsed ? { kind: "spent" } : { kind: "per-round" };
  return undefined;
}

/** A homebrew spell's school, read from its place in the spell list. */
function homebrewSchool(doc: CharacterDoc, a: CombatAction): { school?: SpellSchool } {
  if (a.customSpellIndex === undefined) return {};
  const ref = doc.character.spells[a.customSpellIndex];
  return ref && "custom" in ref ? { school: ref.school } : {};
}

/** The actions table's filter chips: «Fissato» and D&D Beyond's type filters. */
export type ActionFilter =
  | "all"
  | "pinned"
  | "attacks"
  | "actions"
  | "bonus"
  | "reactions"
  | "other"
  | "limited";

/** What the table shows under a chip and a search: each group with its pinned rows
 *  first (the classic's «Fissa in cima»), and the common actions folded into their one
 *  line only when the whole list shows; a search unfolds them, so «Scatto» is found. */
export interface ActionListView {
  groups: PlayActionsView["groups"];
  common: PlayActionRow[];
  /** How many rows are pinned (a reaction never is: the classic keeps them apart). */
  pinned: number;
}

/** A row's pin, as the classic Play reads it (`pinnedActions`, a weapon by default). */
export const isPinned = (group: ActionGroup, row: PlayActionRow): boolean =>
  group !== "reactions" && row.action.pinned;

export function actionListView(
  view: PlayActionsView,
  filter: ActionFilter,
  query: string,
  isCommon: (id: string) => boolean
): ActionListView {
  const q = query.trim();
  const keep = (group: ActionGroup, row: PlayActionRow) =>
    (filter === "all" ||
      (filter === "pinned" && isPinned(group, row)) ||
      (filter === "attacks" && row.attack) ||
      (filter === "limited" && row.limited) ||
      filter === group) &&
    (!q || matchesSearch(q, row.name, row.action.nameEn));
  const folds = (group: ActionGroup, row: PlayActionRow) =>
    filter === "all" && !q && isCommon(row.id) && !isPinned(group, row);
  const common: PlayActionRow[] = [];
  const groups = view.groups.flatMap(({ group, rows, note }) => {
    const kept = rows.filter((r) => keep(group, r));
    common.push(...kept.filter((r) => folds(group, r)));
    const shown = kept.filter((r) => !folds(group, r));
    if (shown.length === 0) return [];
    const ordered = [
      ...shown.filter((r) => isPinned(group, r)),
      ...shown.filter((r) => !isPinned(group, r)),
    ];
    return [note ? { group, rows: ordered, note } : { group, rows: ordered }];
  });
  const pinned = view.groups.reduce(
    (n, { group, rows }) => n + rows.filter((r) => isPinned(group, r)).length,
    0
  );
  return { groups, common, pinned };
}
