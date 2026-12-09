/**
 * The hand-set numbers' write moves (#1230, gap map E2), shared by the new Play
 * screen's number panes («Personalizza», D&D Beyond's «Customize») and the classic
 * sheet's inline editors, so both UIs write a hand-set number the same way.
 *
 * Every value is the number's TOTAL as the sheet shows it (an AC of 21, a Stealth of
 * +9, an effective Strength of 19), in feet for speed. `null` resets to the computed
 * value. The stored shapes, as the classic editors write them:
 * - AC writes `acOverride` and its roster snapshot `ac` together; reset puts the
 *   computed AC back in the snapshot.
 * - initiative, speed and proficiency each have one nullable field.
 * - saves, skills and ability scores are keyed maps; reset drops the key.
 * - max HP is stored as its INPUT (#1315): `hpBonus` = typed max − derived max, so a
 *   level-up or a CON change still moves it; reset drops the bonus.
 * - each passive score has its own nullable field.
 */
import type { AbilityCode } from "@/data/types";
import {
  aggregateCharacterGrants,
  computeCharacterAC,
  deriveMaxHp,
  withConScore,
  withMaxHpEdit,
  withoutMaxHpBonus,
} from "@/lib/aggregate-character";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterData } from "@/types/character";

import { patchCharacter } from "./patch-character";

export type SheetNumberKey =
  | { kind: "ac" }
  | { kind: "initiative" }
  | { kind: "speed" }
  | { kind: "proficiency" }
  | { kind: "maxHp" }
  | { kind: "ability"; ability: AbilityCode }
  | { kind: "save"; ability: AbilityCode }
  | { kind: "skill"; id: string }
  | { kind: "passive"; id: PassiveId };

export type PassiveId = "perception" | "insight" | "investigation";

/** The stored field of each passive score's hand-set value. */
const PASSIVE_FIELD = {
  perception: "passivePerceptionOverride",
  insight: "passiveInsightOverride",
  investigation: "passiveInvestigationOverride",
} as const satisfies Record<PassiveId, keyof CharacterData>;

/** The hand-set total stored for this number, or null when it is computed. */
export function storedOverride(c: CharacterData, key: SheetNumberKey): number | null {
  switch (key.kind) {
    case "ac":
      return c.acOverride ?? null;
    case "initiative":
      return c.initiativeBonusOverride ?? null;
    case "speed":
      return c.speedOverride ?? null;
    case "proficiency":
      return c.proficiencyBonusOverride ?? null;
    case "maxHp":
      // Hand-set when it carries a correction (the breakdown's «Correzione manuale»
      // row); the max is derived at read (#1334), so a stale stored number is not.
      return c.hpBonus ? deriveMaxHp(c) : null;
    case "ability":
      return c.abilityScoreOverrides?.[key.ability] ?? null;
    case "save":
      return c.savingThrowBonusOverrides?.[key.ability] ?? null;
    case "skill":
      return c.skillBonusOverrides?.[key.id] ?? null;
    case "passive":
      return c[PASSIVE_FIELD[key.id]] ?? null;
  }
}

/** A keyed map with `id` set to `value`, or without `id` when `value` is null. */
function withKey<K extends string>(
  map: Partial<Record<K, number>> | undefined,
  id: K,
  value: number | null
): Partial<Record<K, number>> {
  const others = Object.entries(map ?? {}).filter(([k]) => k !== id);
  return Object.fromEntries(
    value === null ? others : [...others, [id, value]]
  ) as Partial<Record<K, number>>;
}

function overridePatch(
  doc: NonNullable<ReturnType<typeof useCharacterStore.getState>["character"]>,
  key: SheetNumberKey,
  value: number | null
): Partial<CharacterData> {
  const c = doc.character;
  switch (key.kind) {
    case "ac":
      return {
        acOverride: value,
        ac:
          value ??
          computeCharacterAC(
            c,
            aggregateCharacterGrants(c, doc.session),
            doc.session.itemResources
          ),
      };
    case "initiative":
      return { initiativeBonusOverride: value };
    case "speed":
      return { speedOverride: value };
    case "proficiency":
      return { proficiencyBonusOverride: value };
    case "maxHp": {
      const next = value === null ? withoutMaxHpBonus(c) : withMaxHpEdit(c, value);
      return { hpBonus: next.hpBonus, hp: next.hp };
    }
    case "ability": {
      const abilityScoreOverrides = withKey(c.abilityScoreOverrides, key.ability, value);
      // A CON pin moves max HP across every level (#1318): re-derive it with the pin.
      return key.ability === "CON"
        ? {
            abilityScoreOverrides,
            hp: { ...c.hp, max: deriveMaxHp({ ...c, abilityScoreOverrides }) },
          }
        : { abilityScoreOverrides };
    }
    case "save":
      return {
        savingThrowBonusOverrides: withKey(
          c.savingThrowBonusOverrides,
          key.ability,
          value
        ),
      };
    case "skill":
      return {
        skillBonusOverrides: withKey(c.skillBonusOverrides, key.id, value) as Record<
          string,
          number
        >,
      };
    case "passive":
      return { [PASSIVE_FIELD[key.id]]: value };
  }
}

/**
 * Hand-set one number (or reset it with `null`), with the 5 s undo that puts back
 * exactly the fields it changed. Inert on a read-only sheet (`patchCharacter`).
 */
export function setNumberOverride(
  key: SheetNumberKey,
  value: number | null,
  message: string
): void {
  const doc = useCharacterStore.getState().character;
  if (!doc) return;
  patchUndoable(doc.character, overridePatch(doc, key, value), message);
}

/**
 * An ability's BASE score (#1607): the stored score before species, feat and item
 * bonuses, which the total then follows. A CON change re-derives the max HP across
 * every level (RA-22, 2024 RAW). The classic sheet's edit-mode score field writes
 * this same patch.
 */
export function baseScorePatch(
  c: CharacterData,
  ability: AbilityCode,
  score: number
): Partial<CharacterData> {
  if (ability === "CON") {
    const next = withConScore(c, score);
    return { abilityScores: next.abilityScores, hp: next.hp };
  }
  return { abilityScores: { ...c.abilityScores, [ability]: score } };
}

/** Set an ability's base score, with the 5 s undo. Inert on a read-only sheet. */
export function setBaseScore(ability: AbilityCode, score: number, message: string): void {
  const doc = useCharacterStore.getState().character;
  if (!doc) return;
  patchUndoable(doc.character, baseScorePatch(doc.character, ability, score), message);
}

/** Write `patch` with an undo toast that puts back exactly the fields it changed. */
function patchUndoable(
  c: CharacterData,
  patch: Partial<CharacterData>,
  message: string
): void {
  if (useCharacterStore.getState().readonly) return;
  const before = Object.fromEntries(
    Object.keys(patch).map((k) => [k, c[k as keyof CharacterData]])
  ) as Partial<CharacterData>;
  registerUndoableToast(
    { message },
    () => {
      patchCharacter(patch);
      return () => patchCharacter(before);
    },
    { turnScoped: false }
  );
}

/** A skill's or a save's own proficiency, as the pane sets it by hand. */
export type OwnProficiency = "none" | "proficient" | "expertise";

/**
 * The stored dots after a hand edit: a skill's own tier (`skills`, absent = none),
 * a save's own proficiency (`savingThrows`). Grants stay on top at read
 * (`mergeSkillProficiencies` / `mergeSaveProficiencies`), so this never removes one.
 */
export function proficiencyPatch(
  c: CharacterData,
  key: { kind: "skill"; id: string } | { kind: "save"; ability: AbilityCode },
  tier: OwnProficiency
): Partial<CharacterData> {
  if (key.kind === "save") {
    const rest = c.savingThrows.filter((a) => a !== key.ability);
    return { savingThrows: tier === "none" ? rest : [...rest, key.ability] };
  }
  const skills = Object.fromEntries(
    Object.entries(c.skills).filter(([id]) => id !== key.id)
  ) as CharacterData["skills"];
  if (tier !== "none") skills[key.id] = tier;
  return { skills };
}

export function setProficiency(
  key: { kind: "skill"; id: string } | { kind: "save"; ability: AbilityCode },
  tier: OwnProficiency,
  message: string
): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const patch = proficiencyPatch(doc.character, key, tier);
  const before = Object.fromEntries(
    Object.keys(patch).map((k) => [k, doc.character[k as keyof CharacterData]])
  ) as Partial<CharacterData>;
  registerUndoableToast(
    { message },
    () => {
      patchCharacter(patch);
      return () => patchCharacter(before);
    },
    { turnScoped: false }
  );
}
