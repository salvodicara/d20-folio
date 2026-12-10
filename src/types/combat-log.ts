/**
 * Combat-log events — the events-as-data contract (mirrors toasts-as-data §3.2).
 *
 * The action/combat log is a play NARRATIVE: it records the deterministic session
 * events (HP changes, conditions, concentration, rests, death saves, turn advance,
 * action/reaction commits), not just "used X". The store / engine NEVER stores a
 * pre-localized line — that was the mixed-language bug (a stored EN/IT string is
 * frozen in whatever language it was written in, so the same log read half in each
 * language). Instead it stores a STRUCTURED {@link CombatEvent}: a `kind`
 * discriminant plus raw args (numbers + STABLE ids / stored labels, never a
 * translatable display string). The presenter `lib/views/combat-log-view.ts`
 * localizes each event to its display line at render, so the SAME stored log
 * renders fully in the active language and a language switch re-localizes the
 * whole feed.
 *
 * Living in `types/` keeps the store (engine-core) free of any `lib/views`
 * dependency while the presenter that consumes this type lives in the views layer
 * (exactly the {@link import("./toast").ToastIntent} arrangement).
 *
 * NO event carries a frozen single-language display string (golden rule 7 — the
 * code speaks only ids / localizable references). An action AND a rider are each a
 * {@link LocText} (the engine's localizable reference — an `srd` catalogue id-ref, a
 * `custom` user string, or a `lit` bilingual engine constant), concentration a
 * {@link ConcentrationRef} (id / `custom:`), conditions/sources by id. The presenter
 * resolves every one at render, so the SAME stored event re-localizes on a language
 * switch. The only verbatim strings are genuinely user-authored (a `custom`
 * {@link LocText} — a homebrew name with no SRD id).
 */

import type { RiderEffect } from "@/lib/activities/riders";
import type { ExtraTurnSource } from "@/lib/play/extra-turns";
import type { ActionType } from "@/data/types";
import type { ConcentrationRef } from "@/types/ids";
import type { LocText } from "@/lib/loc-text";
import type { AbilityCode } from "@/types/ability";
import type { DamageInstance } from "@/lib/damage-intake";

/** What a rest gave back: Hit Points, Hit Dice spent (a short rest's healing) or
 *  regained (a long rest), and each class resource's uses (a tracker id, named at
 *  render). Every field is optional and set only when something came back. */
// A type, not an interface: an older reader's index-signature event accepts it.
export type RestRecovery = {
  hpRegained?: number;
  hitDiceSpent?: number;
  hitDiceRegained?: number;
  recovered?: ReadonlyArray<{ resource: string; count: number }>;
};

/**
 * The economy slot a committed action consumed — drives the log row's COLOUR
 * (`action`=green, `bonus`=blue, `reaction`=red, `free`=grey), the same family the
 * cockpit cards paint with. A subset of {@link ActionType}.
 */
export type LogSlot = ActionType;

/** What the attacker declared for one attack roll against one target (the table
 *  rolled it; the app never does). A critical hit doubles the damage dice. */
export type AttackOutcome = "hit" | "miss" | "critical";

/** Each target's save against a use, as the damage tray declared it. */
export type SaveResults = Record<string, "saved" | "failed">;

/** The key a save cast with nobody named is written under in `saves` (a Firestore
 *  map key must not be empty). */
export const ALONE_SAVE_ID = "target";

/**
 * One structured combat-log event. Each variant carries ONLY ids/tokens + numbers
 * (and the documented free-text action/spell labels) — never a pre-localized
 * sentence. The presenter maps each `kind` to its i18n template + glyph + hue.
 */
export type CombatEvent =
  /** An action was committed into an economy slot (the play-time "used X"). */
  | {
      kind: "action-use";
      /** The action's NAME as the engine's localizable {@link LocText} reference
       *  (`srd` catalogue id-ref / `custom` user string / `lit` constant — golden
       *  rule 7; localized at render, re-localizes on a language switch). */
      action: LocText;
      /** Semantic effect kind → the row GLYPH (heal/damage/spell-cast/attack/…). */
      effect: ActionEffect;
      /** Economy slot consumed → the row COLOUR. */
      slot: LogSlot;
      /**
       * ATTACK-PIPS — the swing count within an Attack action ("attack 2 of 2"),
       * present only on a weapon/War-Magic swing of an Extra-Attack character
       * (`total > 1`); absent for every ordinary single-attack commit.
       */
      attackOf?: { n: number; total: number };
      /** Who the action was aimed at, when the player says (`pc-<uid>` / `monster-<n>`).
       *  Optional by design: often completed after the tap, or never. */
      targets?: string[];
      /** The attack's declared result, when the damage tray said one for every target. */
      outcome?: AttackOutcome;
      /** The damage the player typed for an attack with no target in Folio (the tray's
       *  "no target" state): the report says it on this line. An older reader ignores it. */
      amount?: number;
      /** Each target's save, when the damage tray said it (Faerie Fire: Goblin saved,
       *  Orc failed). An older reader ignores it. */
      saves?: SaveResults;
      /** Every target saved and the use left nothing on any of them (unlike a save for
       *  half). */
      noEffect?: true;
      /** The check entered with the use (Search, Study, Influence): the skill id, the
       *  total and the DC when one was set. An older reader ignores it. */
      check?: { skill: string; total: number; dc?: number };
      /** The cast readied the spell (2024 Ready): it goes off on its release. */
      readied?: true;
      /** The spell slot the cast paid, so a Counterspell can give it back. An older
       *  reader ignores it. */
      paidSlot?: { level: number; pactMagic?: true };
      /** The cast spell's own level, so a higher `paidSlot` reads as an upcast in the
       *  session report. An older reader ignores it. */
      spellLevel?: number;
      /** The Metamagic options the cast was made with (Extended Spell gives its
       *  Concentration saves Advantage). An older reader ignores it. */
      metamagic?: string[];
    }
  /** The cast logged as `entryId` was countered: it kept its slot (Counterspell 2024),
   *  the action stays spent. */
  | {
      kind: "spell-countered";
      action: LocText;
      entryId: string;
      level: number;
      pactMagic?: true;
    }
  /** A reaction was used (always the reaction slot → red). */
  | {
      kind: "reaction-use";
      action: LocText;
      effect: ActionEffect;
      /** Who the reaction was aimed at, when the player says (see `action-use`). */
      targets?: string[];
      /** The attack's declared result (see `action-use`). */
      outcome?: AttackOutcome;
      /** The targets' saves (see `action-use`). */
      saves?: SaveResults;
      noEffect?: true;
      /** The Reaction released a readied spell. */
      released?: true;
    }
  /**
   * An on-hit RIDER was spent on an attack (Psi Warrior Psionic Strike → a
   * Psionic Energy Die; Lifedrinker → a Hit Point Die). Carries the rider's
   * provenance (`riderName`) + the attack it rode (`actionName`, both stored
   * user-facing labels — see the module note) so the play narrative reads "Spent
   * Psionic Strike on Longsword". The GLYPH follows the rider's semantic effect
   * (extra damage → red Sword, on-hit heal → green Heart); no economy slot (a
   * rider rides an attack already committed), so the row hue is its semantic hue.
   */
  | {
      kind: "rider-use";
      /** The attack the rider rode, as the engine's localizable {@link LocText}
       *  reference (re-localizes at render — golden rule 7). */
      action: LocText;
      /** The rider's provenance as the engine's localizable {@link LocText} reference
       *  (`srd` catalogue id / `custom` user string / `lit` constant) — re-localizes. */
      rider: LocText;
      effect: ActionEffect;
    }
  /** The character took damage (HP reduced). `amount` is the total incoming hit.
   *  `source` (on these four kinds): the character's own action that caused it, when
   *  the damage tray after a use says so. */
  | {
      kind: "hp-damage";
      amount: number;
      current: number;
      max: number;
      source?: LocText;
      /** Current + Temporary HP this hit removed, recorded when the hero stood above 0
       *  (#1631): striking the line gives it back. Absent: a record only. */
      applied?: number;
      /** The part of `applied` the Temporary Hit Points took. */
      tempAbsorbed?: number;
      /** This hit dropped the hero to 0 and made them Unconscious. */
      downed?: true;
    }
  /** The character regained HP (a heal — NOT a rest, which has its own kind). */
  | { kind: "hp-heal"; amount: number; current: number; max: number; source?: LocText }
  /** Temporary HP were gained (pool set to `amount`; temp HP don't stack). */
  | { kind: "temp-hp-gain"; amount: number; source?: LocText }
  /** The Hit Point maximum reduction changed to `reduction` (0 = restored); `max`
   *  is the maximum after it. */
  | { kind: "hp-max-reduction"; reduction: number; max: number }
  /** A fading D20 Test penalty (Raise Dead) now stands at `amount` (0 = ended). */
  | { kind: "fading-penalty"; penaltyId: string; amount: number }
  /** A condition was gained. */
  | { kind: "condition-gain"; conditionId: string; source?: LocText }
  /**
   * A generic rider landed on the character (pushed 15 ft, Speed −10 ft, its Hit
   * Point maximum drained, swallowed), from `source` when the sheet knows it. The
   * conditions and the maximum it changes log their own lines; this one says what
   * the table plays. An older reader shows a neutral line.
   */
  | { kind: "rider-taken"; rider: RiderEffect; source?: LocText }
  /**
   * The character's action did something to ANOTHER creature, declared on the
   * damage tray after the use (owner 2026-10-12): healed Aria 8, the goblin
   * took 9, the goblin failed the save and is Paralyzed. `target` is the combatant id
   * (`pc-<uid>` / `monster-<n>`); `targetName` is the user-authored name this sheet's
   * log shows (the session report resolves names from the party and the encounter).
   */
  | {
      kind: "effect-given";
      effect: "heal" | "damage" | "temp-hp" | "condition";
      target: string;
      targetName: string;
      amount?: number;
      conditionId?: string;
      source?: LocText;
      /** The attack roll's result against this target ("critical, 14 damage"). */
      outcome?: AttackOutcome;
      /** The target was killed outright (Power Word Kill): the line says it dies. */
      killed?: true;
      /** A melee hit dealt to knock out, not kill (2024): if it would drop the target
       *  to 0, whoever applies it leaves it at 1 HP and Unconscious (`damageMonster`). */
      knockOut?: true;
      /** A hit on a monster: each damage type before the monster's defenses
       *  (`rowDamageParts`), so the DM's screen applies them through its stat block
       *  (#1628). Absent when the tray's own number stands. */
      parts?: DamageInstance[];
      /** Written since the DM's screen applies a hit on a monster by itself (#1628).
       *  An older line has none: its DM typed the damage by hand, so it is never
       *  replayed. */
      dmApplies?: true;
    }
  /** A condition was lost / removed. */
  | { kind: "condition-loss"; conditionId: string }
  /**
   * Concentration started — `spell` is the concentration VALUE (a stable srdId, or a
   * `custom:`-marked name), localized at render by `concentrationLabel`. The branded
   * `ConcentrationRef` makes a bare display name a compile error (golden rule 7).
   */
  | { kind: "concentration-start"; spell: ConcentrationRef }
  /** Concentration ended — `spell` as in `concentration-start` (id / `custom:` name). */
  | { kind: "concentration-end"; spell: ConcentrationRef }
  /** A Concentration save entered on the sheet, kept or lost: its DC and total (a lost
   *  one is followed by the spell's `concentration-end`). */
  | {
      kind: "concentration-save";
      spell: ConcentrationRef;
      dc: number;
      total?: number;
      passed: boolean;
    }
  /** A death-saving-throw mark changed. */
  | {
      kind: "death-save";
      outcome: "success" | "failure";
      successes: number;
      failures: number;
    }
  /** A rest was taken, with what it gave back when anything came back (each field is
   *  absent when nothing did; an older line carries none of them). */
  | ({ kind: "rest"; restKind: "short" | "long" } & RestRecovery)
  /** The character went up a level in `classId`. An older reader shows its "entry from
   *  a newer version" row. */
  | { kind: "level-up"; from: number; to: number; classId: string }
  /** A solo fight began («Start combat», or the first Initiative roll) or ended («End
   *  combat»). Each End Turn between them logs its round (`turn-end`). An older reader
   *  shows its "entry from a newer version" row. */
  | { kind: "fight-start" }
  | { kind: "fight-end" }
  /** Minutes passed outside the turn order ("10 minutes pass"). */
  | { kind: "time-passes"; minutes: number }
  /** Mixing potions (the DM's optional d100 table): the roll entered, the potions it
   *  mixed, and the table's outcome when the table is known. */
  | { kind: "potion-mixing"; roll: number; potions: LocText[]; outcome?: string }
  /** The character used its Action to repeat a save against a condition (Otto's
   *  Irresistible Dance): which condition, the save's ability, and the result. */
  | { kind: "repeat-save"; conditionId: string; ability: AbilityCode; passed: boolean }
  /**
   * A turn ended → a new round started (`round` = the new round number). With
   * `extraTurn`, the turn ended and an EXTRA turn started in the SAME round
   * (`round` unchanged): turn `n` of `of` granted by `source` (Thief's Reflexes or
   * Time Stop, catalogue ids). Additive: an older reader shows the plain round line.
   */
  | {
      kind: "turn-end";
      round: number;
      extraTurn?: { source: ExtraTurnSource; n: number; of: number };
    }
  /**
   * FRONTIER-S3 — a timed `while-active` state's round countdown reached 0 and
   * AUTO-EXPIRED at End Turn (Rage after 100 rounds). `sourceId` is the granting
   * feature id; the presenter localizes its name (provenance), so the narrative
   * reads "Rage ended (duration elapsed)".
   */
  | { kind: "effect-expired"; sourceId: string }
  /** Casting a spell refilled a feature's pool (Arcane Ward regains 2× the slot
   *  level); `trackerId` is the feature's stable id. */
  | { kind: "tracker-regain"; trackerId: string; amount: number }
  /** A class resource spent by hand (Bardic Inspiration, Rage, Second Wind…);
   *  `trackerId` is the feature's stable id. An older reader shows its "entry from a
   *  newer version" row. */
  | { kind: "tracker-spent"; trackerId: string; amount: number }
  /** Casting a spell gave back one expended spell slot (Expert Divination). */
  | { kind: "slot-regain"; level: number }
  /** The character bought or sold a catalogue item with their coins; `cp` is the
   *  price paid or received, in copper (rendered as gp / sp / cp). An older app
   *  version reads it as its "entry from a newer version" row. */
  | { kind: "item-trade"; trade: "buy" | "sell"; item: LocText; cp: number }
  /**
   * The Exhaustion level changed by hand or by an effect (`to` 0 = it ended). Lines
   * from `@/lib/play/resource-log`; an older reader shows a neutral line.
   */
  | { kind: "exhaustion-change"; from: number; to: number; source?: LocText }
  /** `count` spell slots of `level` were spent (a pip ticked); `pactMagic`: the Pact
   *  Magic pool. An older reader shows a neutral line. */
  | {
      kind: "slot-spent";
      level: number;
      count: number;
      pactMagic?: true;
      source?: LocText;
    }
  /** `count` spell slots of `level` were regained by hand (a pip cleared). */
  | {
      kind: "slot-restored";
      level: number;
      count: number;
      pactMagic?: true;
      source?: LocText;
    }
  /** Heroic Inspiration was gained or spent. An older reader shows a neutral line. */
  | { kind: "inspiration-change"; gained: boolean; source?: LocText }
  /**
   * Read-normalization ONLY (the bounded one-way boundary, golden rule 10): a
   * pre-events-as-data persisted entry that carried a frozen localized `text`.
   * Rendered verbatim so an existing user's history stays visible; the engine
   * NEVER emits this kind — every new event is structured. Carries the legacy
   * `type`/`slot` so its glyph/hue still resolve.
   */
  | { kind: "legacy"; text: string; legacyType?: string; slot?: LogSlot };

/** Every `CombatEvent.kind` discriminant (for the presenter's exhaustiveness). */
export type CombatEventKind = CombatEvent["kind"];

/**
 * The semantic EFFECT of a committed action — the GLYPH axis of an `action-use` /
 * `reaction-use` row (heal = green Heart, damage = red Sword, spell = Sparkles,
 * attack = Sword, feature = Diamond, generic = Dot). Computed by
 * `combat-action-view.logTypeForAction` at commit time.
 */
export type ActionEffect =
  | "heal"
  | "damage"
  | "spell-cast"
  | "attack"
  | "tracker-use"
  | "generic";
