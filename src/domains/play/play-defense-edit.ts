/**
 * «Gestisci difese» on the Play screen (parity checklist gap 8c): the character's
 * permanent resistances, immunities, vulnerabilities and condition immunities.
 * Pattern source: D&D Beyond's «Defenses» customize, where each kind lists what you
 * have and a way to add one.
 *
 * The build's set is the grants with the classic sheet's override maps on top
 * (`damageResistanceOverrides`, `damageImmunityOverrides`,
 * `damageVulnerabilityOverrides`, `conditionImmunityOverrides`). A defense a grant
 * gives is locked and named by its source; only one added by hand can be taken away.
 * This screen never writes a force-remove (`false`) pin: adding a granted one the
 * classic sheet switched off clears that pin instead.
 *
 * Every change is one undoable write. Pure view + store writes; no React.
 */
import type { TFunction } from "i18next";

import { localizeSrd, type SrdKind } from "@/i18n/resolver";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import type { Locale } from "@/lib/locale";
import { applySetOverride } from "@/lib/views/sheet-view";
import { conditionOptions } from "@/lib/views/tracker-view";
import { patchCharacter } from "@/features/character/patch-character";
import { useCharacterStore } from "@/stores/characterStore";
import { registerUndoableToast } from "@/stores/undoStore";
import type { CharacterData, CharacterDoc, SessionDefenseKind } from "@/types/character";
import { DAMAGE_TYPES } from "@/types/damage";

export interface DefenseItem {
  id: string;
  label: string;
  /** The character has it permanently. */
  on: boolean;
  /** A grant gives it: it cannot be taken away here. */
  locked: boolean;
  /** What gives it, when a grant does and the catalogue names it. */
  source: string | null;
}

export type DefenseEditView = Record<SessionDefenseKind, DefenseItem[]>;

const FIELD = {
  resistance: "damageResistanceOverrides",
  immunity: "damageImmunityOverrides",
  vulnerability: "damageVulnerabilityOverrides",
  conditionImmunity: "conditionImmunityOverrides",
} as const satisfies Record<SessionDefenseKind, keyof CharacterData>;

/** The rule flag a grant of each kind folds into (`grants.ts`). */
const FLAG = {
  resistance: "defense:resist:",
  immunity: "defense:immune:",
  vulnerability: "defense:vulnerable:",
  conditionImmunity: "defense:condition-immune:",
} as const satisfies Record<SessionDefenseKind, string>;

type Aggregate = ReturnType<typeof aggregateCharacterGrants>;

function computed(aggregate: Aggregate, kind: SessionDefenseKind): Set<string> {
  return new Set<string>(
    kind === "resistance"
      ? aggregate.damageResistances
      : kind === "immunity"
        ? aggregate.damageImmunities
        : kind === "vulnerability"
          ? aggregate.damageVulnerabilities
          : aggregate.conditionImmunities
  );
}

export function defenseEditView(
  doc: CharacterDoc,
  locale: Locale,
  t: TFunction
): DefenseEditView {
  const cd = doc.character;
  const aggregate = aggregateCharacterGrants(cd, doc.session);
  const byLabel = (a: { label: string }, b: { label: string }) =>
    a.label.localeCompare(b.label, locale);
  const damage = DAMAGE_TYPES.map((d) => ({ id: d, label: t(`srd.damage_${d}`) })).sort(
    byLabel
  );
  const conditions = conditionOptions(locale).sort(byLabel);
  const sourceOf = (kind: SessionDefenseKind, id: string): string | null => {
    const origin = aggregate.ruleOrigins.find(
      (o) => o.rule.op === "flag" && o.rule.target === `${FLAG[kind]}${id}`
    );
    return origin?.source
      ? localizeSrd(origin.source.kind as SrdKind, origin.source.key, "name", locale)
      : null;
  };
  const kindView = (kind: SessionDefenseKind): DefenseItem[] => {
    const granted = computed(aggregate, kind);
    const permanent = new Set(applySetOverride(granted, cd[FIELD[kind]]));
    const options = kind === "conditionImmunity" ? conditions : damage;
    return options.map(({ id, label }) => {
      const on = permanent.has(id);
      const locked = on && granted.has(id);
      return { id, label, on, locked, source: locked ? sourceOf(kind, id) : null };
    });
  };
  return {
    resistance: kindView("resistance"),
    immunity: kindView("immunity"),
    vulnerability: kindView("vulnerability"),
    conditionImmunity: kindView("conditionImmunity"),
  };
}

/** The stored override map after turning one defense on or off: minimal, and never
 *  a `false` pin (a granted defense is not taken away here). */
export function defensePatch(
  cd: CharacterData,
  granted: ReadonlySet<string>,
  kind: SessionDefenseKind,
  id: string,
  on: boolean
): Partial<CharacterData> {
  const field = FIELD[kind];
  const next: Record<string, boolean> = Object.fromEntries(
    Object.entries(cd[field] ?? {}).filter(([k]) => k !== id)
  );
  if (on && !granted.has(id)) next[id] = true;
  return { [field]: Object.keys(next).length ? next : undefined };
}

export function setDefense(
  kind: SessionDefenseKind,
  id: string,
  on: boolean,
  message: string
): void {
  const state = useCharacterStore.getState();
  const doc = state.character;
  if (!doc || state.readonly) return;
  const granted = computed(aggregateCharacterGrants(doc.character, doc.session), kind);
  const patch = defensePatch(doc.character, granted, kind, id, on);
  const field = FIELD[kind];
  const before = { [field]: doc.character[field] } as Partial<CharacterData>;
  registerUndoableToast(
    { message },
    () => {
      patchCharacter(patch);
      return () => patchCharacter(before);
    },
    { turnScoped: false }
  );
}
