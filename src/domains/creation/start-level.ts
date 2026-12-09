/**
 * Creation above level 1 (parity gap 14; D&D Beyond's «Starting level»): the
 * character is built at level 1 by creation (`buildNewCharacter`), then taken up one
 * level at a time through the level-up screen's own engine — `levelUpAsks` says what
 * each level owes (subclass, Ability Score Improvement or feat, spells, Hit Points),
 * `commitLevelUp` applies it. One rules path: a level-5 character made here is the
 * level-1 character levelled four times, never a second build at level 5.
 *
 * Pure: the draft, the target level and one answer set per level in, the levels to
 * ask and (once all are answered) the payload to save out.
 */
import i18n from "i18next";

import {
  levelUpAsks,
  NO_ANSWERS,
  type LevelUpAnswers,
  type LevelUpAsks,
} from "@/domains/leveling/level-up-asks";
import {
  buildNewCharacter,
  type CreationBuildContext,
  type NewCharacterPayload,
} from "@/lib/creation/build";
import type { CreationDraft } from "@/lib/creation/draft";
import { effectiveAC } from "@/lib/aggregate-character";
import { commitLevelUp } from "@/lib/level-up-commit";
import type { Locale } from "@/lib/locale";
import { ALIGNMENT_IDS } from "@/lib/lore-utils";
import type { CharacterDoc } from "@/types/character";

export const MAX_START_LEVEL = 20;

/** One level above the first: what it asks, as answered so far. */
export interface StartLevelStep {
  /** The level this step reaches (2 … target). */
  level: number;
  asks: LevelUpAsks;
}

export interface StartLevelBuild {
  /** The levels to ask, in order, up to the first one still owing a pick. */
  steps: StartLevelStep[];
  /** Every level up to the target is answered. */
  complete: boolean;
  /** The character the last complete level made (level 1 before any). */
  reached: CharacterDoc | null;
  /** What «Crea» saves, once complete. */
  payload: NewCharacterPayload | null;
}

/** The level-1 character creation builds, as a document the level-up engine reads. */
function levelOneDoc(
  draft: CreationDraft,
  ctx: CreationBuildContext
): CharacterDoc | null {
  // The name is typed on the last step: the rules never read it, a stand-in will do.
  const built = buildNewCharacter(
    { ...draft, level: 1, name: draft.name.trim() || "—" },
    ctx
  );
  if (!built.ok) return null;
  const at = new Date(0);
  return { id: "", createdAt: at, updatedAt: at, revision: 0, ...built.payload };
}

function payloadOf(doc: CharacterDoc): NewCharacterPayload {
  const { portraitUrl, portraitCrop, shared, status, character, session } = doc;
  // The commit stores a plain Armor Class; creation stores the grant-aware one (a
  // Fighting Style's +1), as `buildNewCharacter` does.
  return {
    portraitUrl,
    portraitCrop,
    shared,
    status,
    character: { ...character, ac: effectiveAC(character, session) },
    session,
  };
}

/**
 * The draft taken from level 1 to `target`, `answers[i]` answering level i + 2. A
 * level is asked only once the one before it is complete: its questions depend on
 * the earlier picks (the subclass chosen at 3 shapes level 4).
 */
export function startLevelBuild(
  draft: CreationDraft,
  target: number,
  answers: readonly LevelUpAnswers[],
  locale: Locale,
  ctx: CreationBuildContext = { displayName: null }
): StartLevelBuild {
  let doc = levelOneDoc(draft, ctx);
  const steps: StartLevelStep[] = [];
  const top = Math.max(1, Math.min(MAX_START_LEVEL, target));
  for (let level = 2; doc && level <= top; level++) {
    const asks = levelUpAsks(
      doc,
      draft.classId,
      answers[level - 2] ?? NO_ANSWERS,
      locale
    );
    steps.push({ level, asks });
    if (!asks.complete) return { steps, complete: false, reached: doc, payload: null };
    doc = commitLevelUp(doc, asks.picks);
  }
  return {
    steps,
    complete: doc !== null,
    reached: doc,
    payload: doc ? payloadOf(doc) : null,
  };
}

/**
 * The answers once level i + 2's change to `next`: the later levels ask again (their
 * questions may differ now), keeping only the Hit Point rolls already entered.
 */
export function answersAfterChange(
  answers: readonly LevelUpAnswers[],
  i: number,
  next: LevelUpAnswers
): LevelUpAnswers[] {
  const before = Array.from({ length: i }, (_, k) => answers[k] ?? NO_ANSWERS);
  const after = answers.slice(i + 1).map((a) => ({ ...NO_ANSWERS, rolled: a.rolled }));
  return [...before, next, ...after];
}

/**
 * The alignment grid at creation: law across, good to evil down, then «Nessuno» (no
 * alignment, as BG3 leaves it). The id is the stored value; "" clears it.
 */
export function alignmentChoices(locale: Locale): { id: string; label: string }[] {
  const t = i18n.getFixedT(locale);
  return [
    ...ALIGNMENT_IDS.filter((id) => id !== "unaligned").map((id) => ({
      id,
      label: t(`lore.alignments.${id}`),
    })),
    { id: "", label: t("lore.alignmentNone") },
  ];
}
