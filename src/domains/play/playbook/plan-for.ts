/**
 * The playbook as the "My plan" surface calls it (#1644): `planFor(character,
 * declared)` returns at most three moves for this turn.
 *
 * Two kinds of facts drive it. The engine knows some itself: Hit Points, slots and uses
 * left, Concentration, conditions. The player declares the rest with one-tap
 * situations ("an enemy is next to me", "an ally is down"), because a player's device
 * has no map and no other heroes' sheets. A tap holds for the round it was made in and
 * then lapses, so a stale "ally down" never steers the next turn. A situation not
 * tapped is read as false, not unknown: the plan suggests only what the table said.
 *
 * Scoring is the playbook's own (`buildCombatPlaybook` and `planTurn`): each rule has a
 * fixed priority, one move per economy slot, one Concentration and one slot spell per
 * turn. On top, a move a tapped situation brought in goes first, since it answers what
 * the player just told the app. Movement is left out: it is not a choice to explain.
 */
import type { Locale } from "@/lib/locale";
import type { CharacterDoc } from "@/types/character";
import { buildCombatPlaybook } from "./build-combat-playbook";
import { actionName, playbookFacts, whyClauses } from "./playbook-view";
import type {
  EconomySlot,
  PlaybookContext,
  PlaybookSpend,
  PlaybookStep,
  PlaybookTrigger,
} from "./types";

/** The situations a player can tap; each matches a playbook trigger. */
export type Situation =
  | "enemy-adjacent"
  | "ally-down"
  | "target-far"
  | "enemies-grouped"
  | "tough-foe"
  | "can-hide";

/** One tap, stamped with the round it was made in. */
export interface Declared {
  situation: Situation;
  round: number;
}

export interface PlanMove {
  /** The playbook step (`bonus:heal-ally-down`): pin and hide key on it. */
  stepId: string;
  /** The resolved action it suggests; absent for a step with no action. */
  actionId?: string;
  /** The move's name, in the reader's language. */
  name: string;
  /** One or two reasons, each one full sentence. */
  reasons: string[];
  /** What it costs: the economy slot, plus the slot or use it spends. */
  cost: { economy: EconomySlot; spend?: PlaybookSpend };
  /** The roll it makes: the to-hit bonus, or the save DC the target makes. */
  check?:
    | { kind: "to-hit"; bonus: number }
    | { kind: "dc"; dc: number; ability?: string };
  /** The tapped situation that brought the move in; null for the usual turn. */
  because: Situation | null;
}

/** How many enemies "grouped" means: the playbook's area threshold. */
const GROUPED = 3;

/** The playbook context from this round's taps; untapped means false. */
export function situationContext(
  declared: ReadonlyArray<Declared>,
  round: number
): PlaybookContext {
  const now = new Set(declared.filter((d) => d.round === round).map((d) => d.situation));
  return {
    round,
    enemyAdjacent: now.has("enemy-adjacent"),
    allyDown: now.has("ally-down"),
    targetFar: now.has("target-far"),
    enemiesGrouped: now.has("enemies-grouped") ? GROUPED : 0,
    toughFoe: now.has("tough-foe"),
    canHide: now.has("can-hide"),
  };
}

const TRIGGER_SITUATION: Partial<Record<PlaybookTrigger["kind"], Situation>> = {
  "enemy-adjacent": "enemy-adjacent",
  "ally-down": "ally-down",
  "target-far": "target-far",
  "enemies-grouped": "enemies-grouped",
  "tough-foe": "tough-foe",
  "can-hide": "can-hide",
};

const MAX_MOVES = 3;

export function planFor(
  doc: CharacterDoc,
  declared: ReadonlyArray<Declared>,
  { round, locale }: { round: number; locale: Locale }
): PlanMove[] {
  const playbook = buildCombatPlaybook(doc, situationContext(declared, round));
  const facts = playbookFacts(doc, locale);
  const steps = new Map(playbook.steps.map((step) => [step.id, step]));
  const moves = playbook.plan.picks.flatMap((pick) => {
    const step = steps.get(pick.stepId);
    if (!step || step.slot === "movement" || step.slot === "anytime") return [];
    return [{ step, move: toMove(step, step.slot, pick.actionId, facts) }];
  });
  return moves
    .sort(
      (x, y) =>
        Number(y.move.because !== null) - Number(x.move.because !== null) ||
        y.step.priority - x.step.priority
    )
    .slice(0, MAX_MOVES)
    .map(({ move }) => move);
}

function toMove(
  step: PlaybookStep,
  economy: EconomySlot,
  actionId: string | undefined,
  facts: ReturnType<typeof playbookFacts>
): PlanMove {
  const option = step.options.find((o) => o.actionId === actionId);
  const summary = actionId ? facts.actions.get(actionId)?.summary : undefined;
  const check: PlanMove["check"] =
    summary?.attackBonus !== undefined
      ? { kind: "to-hit", bonus: summary.attackBonus }
      : summary?.saveDC !== undefined
        ? {
            kind: "dc",
            dc: summary.saveDC,
            ...(summary.saveAbility ? { ability: summary.saveAbility } : {}),
          }
        : undefined;
  return {
    stepId: step.id,
    ...(actionId ? { actionId } : {}),
    name: actionName(facts, actionId),
    reasons: whyClauses(step, facts)
      .slice(0, 2)
      .map(({ text }) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`),
    cost: { economy, ...(option?.spend ? { spend: option.spend } : {}) },
    ...(check ? { check } : {}),
    because: TRIGGER_SITUATION[step.when.kind] ?? null,
  };
}
