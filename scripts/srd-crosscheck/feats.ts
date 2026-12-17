/**
 * Feats on all three sides → cross-check records: category, whether the feat can be
 * taken more than once, and the ability-score prerequisite.
 */
import type { SrdFeatData } from "@/data/types";

import type { FoundryDoc } from "./foundry-spells.ts";
import { defined, type CrosscheckRecord } from "./model.ts";

const FOUNDRY_CATEGORIES: Record<string, string> = {
  origin: "origin",
  general: "general",
  fightingStyle: "fighting-style",
  epicBoon: "epic-boon",
};

export function foundryFeat(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as unknown as {
    type?: { subtype?: string };
    prerequisites?: { repeatable?: boolean };
  };
  return {
    fields: defined({
      category: FOUNDRY_CATEGORIES[system.type?.subtype ?? ""],
      repeatable: system.prerequisites?.repeatable ?? false,
    }),
  };
}

export interface BitsFeat {
  index: string;
  type: string;
  repeatable?: string;
  prerequisite_options?: {
    from: {
      options: ReadonlyArray<{
        ability_score?: { index: string };
        minimum_score?: number;
      }>;
    };
  };
}

/** "dex|str:13": the abilities any one of which must reach the minimum. */
function abilityPrereq(abilities: ReadonlyArray<string>, min: number | undefined) {
  if (!abilities.length || min === undefined) return undefined;
  return `${[...abilities].sort().join("|")}:${min}`;
}

export function bitsFeat(feat: BitsFeat): CrosscheckRecord {
  const options = feat.prerequisite_options?.from.options ?? [];
  return {
    fields: defined({
      category: feat.type,
      repeatable: feat.repeatable !== undefined,
      abilityPrereq: abilityPrereq(
        options.flatMap((option) => option.ability_score?.index ?? []),
        options[0]?.minimum_score
      ),
    }),
  };
}

export function ourFeat(feat: SrdFeatData): CrosscheckRecord {
  const ability = feat.prereq?.abilities?.[0];
  return {
    fields: defined({
      category: feat.category,
      repeatable: feat.repeatable,
      abilityPrereq: ability
        ? abilityPrereq(
            ability.anyOf.map((code) => code.toLowerCase()),
            ability.min
          )
        : undefined,
    }),
  };
}
