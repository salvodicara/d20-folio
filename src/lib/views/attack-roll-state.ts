/**
 * The netted Advantage / Disadvantage on a character's attack rolls right now, as
 * every attack surface reads it: the classic combat cards and the new sheet's
 * action rows (#1630). One derivation, so the two sheets never disagree.
 *
 * The clauses come from three places, merged before netting (2024 RAW: any
 * Advantage plus any Disadvantage is a straight roll):
 * - the character's grants (`aggregateCharacterGrants`, e.g. Reckless Attack);
 * - the active conditions' self-side clauses (`resolveConditionEffects`, e.g.
 *   Poisoned → Disadvantage on attack rolls);
 * - armor worn without training (Disadvantage on Str/Dex attacks, a scoped clause).
 * A first-round clause (a subclass's opening strike) counts only in round 1, and the turn's «your
 * next attack has Advantage» joins as a blanket clause. Lit situations (Long Range,
 * Underwater) reach each card by its own attack kind.
 *
 * Pure: no React, store or Firebase. The words a card shows (`attackRollWords`) take
 * the caller's `t`.
 */
import type { TFunction } from "i18next";

import { aggregateCharacterGrants, effectiveConditions } from "@/lib/aggregate-character";
import { resolveConditionEffects, type ConditionFacts } from "@/lib/condition-effects";
import { attackCardFacts, situationalAttackChips } from "@/lib/play/situations";
import { litSituations, type SituationId } from "@/lib/situational-states";
import { armorDisadvantageClauses } from "@/lib/smart-tracker";
import { uiText } from "@/lib/loc-text";
import { deriveCharacter } from "@/lib/views/derive-character";
import {
  attackScopeReachesCard,
  deriveAdvantageChips,
  deriveAttackRollView,
  type AdvantageChip,
  type AttackRollView,
  type RollState,
} from "@/lib/views/sheet-view";
import type { CharacterDoc } from "@/types/character";

/** The fight facts an attack's roll state depends on. */
export interface AttackRollContext {
  /** The combat round (a first-round clause counts only in round 1). */
  round?: number;
  /** The turn holds «your next attack has Advantage». */
  nextAttackAdvantage?: boolean;
  /** Whether each condition fact holds (a Frightened source in sight). */
  conditionFacts?: ConditionFacts;
}

/** The character's attack-roll chips this round, before any card's situations. */
export function characterAttackChips(
  doc: CharacterDoc,
  ctx: AttackRollContext = {}
): AdvantageChip[] {
  const aggregate = aggregateCharacterGrants(doc.character, doc.session);
  const conditions = resolveConditionEffects(
    effectiveConditions(doc),
    ctx.conditionFacts ?? {}
  );
  const chips = deriveAdvantageChips(aggregate, {
    advantages: conditions.advantages,
    disadvantages: [...conditions.disadvantages, ...armorDisadvantageClauses(doc)],
  })
    .filter((c) => c.rollType === "attack")
    .filter((c) => !c.round1 || ctx.round === 1);
  if (ctx.nextAttackAdvantage)
    chips.push({
      sourceId: "turn-next-attack-advantage",
      mode: "advantage",
      rollType: "attack",
      vs: "next-attack",
      description: uiText("combat.nextAttack"),
    });
  return chips;
}

/** What the attacker brings to every card: the lit situations and a swim speed. */
export interface AttackerSituations {
  situations: ReadonlyArray<SituationId>;
  hasSwimSpeed: boolean;
}

export function attackerSituations(doc: CharacterDoc): AttackerSituations {
  const situations = litSituations(doc.session);
  const hasSwimSpeed =
    situations.includes("underwater") &&
    deriveCharacter(doc).speeds.some((s) => s.kind === "swim" && s.rangeFt > 0);
  return { situations, hasSwimSpeed };
}

/** The card a roll state is for: its source and the facts its situations read. */
type AttackCard = Parameters<typeof attackCardFacts>[0];

/**
 * One card's roll state: the character's chips plus the lit situations that reach
 * this card's attack kind, netted. Scoped lines this card can never be in (a
 * Str/Dex clause on a spell attack) are dropped here, so every reader shows only
 * what applies.
 */
export function attackRollForCard(
  chips: ReadonlyArray<AdvantageChip>,
  attacker: AttackerSituations,
  card: AttackCard
): AttackRollView {
  const view =
    attacker.situations.length === 0
      ? deriveAttackRollView(chips)
      : deriveAttackRollView([
          ...chips,
          ...situationalAttackChips(attacker.situations, attackCardFacts(card), {
            hasSwimSpeed: attacker.hasSwimSpeed,
          }),
        ]);
  return {
    state: view.state,
    scoped: view.scoped.filter((s) => attackScopeReachesCard(s.scope, card.source)),
  };
}

/**
 * The ONE word for a netted d20 posture. A straight roll is a word too: a scoped
 * clause that cancels the verdict (Reckless Attack under Prone) must read as the
 * straight roll it is, never as a second claim beside the verdict.
 */
export function rollStateWord(state: RollState, t: TFunction): string {
  if (state === "advantage") return t("abilities.advantage");
  if (state === "disadvantage") return t("abilities.disadvantage");
  return t("abilities.straightRoll");
}

/**
 * The words an attack card shows for its roll state: the verdict (only when it is
 * not a straight roll), then one «polarity + scope» line per scoped clause
 * («Advantage vs marked target»), whose reach the sheet cannot know.
 */
export function attackRollWords(view: AttackRollView, t: TFunction): string[] {
  return [
    ...(view.state === "none" ? [] : [rollStateWord(view.state, t)]),
    ...view.scoped.map(
      (s) => `${rollStateWord(s.state, t)} ${t(`combat.attackScope_${s.scope}`)}`
    ),
  ];
}
