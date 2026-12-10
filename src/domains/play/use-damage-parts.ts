/**
 * The state of a hit in several parts on «Danni e cure» (#1613): the parts staged so
 * far, the one in the field, its resisted source, and what Danni commits. Drawn by
 * `PlayHpParts`.
 */
import { useState } from "react";

import type { DamageSource } from "@/data/types";
import type { DamageInstance } from "@/lib/damage-intake";
import { FALL_DAMAGE_TYPE } from "@/lib/play/fall";
import type { DamageType } from "@/types/damage";

export interface DamageParts {
  source: DamageSource | undefined;
  setSource: (source: DamageSource | undefined) => void;
  /** The parts already entered, before the one in the field. */
  staged: DamageInstance[];
  unstage: (index: number) => void;
  /** The part in the field, when it has an amount. */
  current: DamageInstance | null;
  /** What Danni commits: a fall's total, else every part entered. */
  entered: DamageInstance[];
  /** «Aggiungi altro»: keep the part in the field and empty it for the next. */
  stage: () => void;
}

export function useDamageParts(
  amount: number | null,
  type: DamageType | undefined,
  fall: boolean,
  clearField: () => void
): DamageParts {
  const [source, setSource] = useState<DamageSource | undefined>(undefined);
  const [staged, setStaged] = useState<DamageInstance[]>([]);
  const current: DamageInstance | null = amount
    ? { amount, ...(type ? { type } : {}), ...(source ? { source } : {}) }
    : null;
  const fallPart: DamageInstance[] = amount ? [{ amount, type: FALL_DAMAGE_TYPE }] : [];
  const entered = fall ? fallPart : [...staged, ...(current ? [current] : [])];
  const stage = () => {
    if (!current) return;
    setStaged((parts) => [...parts, current]);
    clearField();
    setSource(undefined);
  };
  const unstage = (index: number) =>
    setStaged((parts) => parts.filter((_, at) => at !== index));
  return { source, setSource, staged, unstage, current, entered, stage };
}
