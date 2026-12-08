/**
 * What a creation draft grants by itself, before any pick: the features of its
 * class, subclass, species and feats, and the spells those bring always prepared
 * (a subclass's expanded list, a species' or an origin feat's fixed spells).
 *
 * The build stores these spells itself, so they are never a class pick: the
 * ready-made fill skips them, or a duplicate pick would merge into the granted
 * copy and leave the class one short (#1407).
 *
 * Pure module — no React, no locale reads.
 */
import { SRD_BACKGROUNDS } from "@/data/backgrounds";
import { buildGrantedFeatures } from "@/lib/character-build";
import {
  getAlwaysPreparedFromGrants,
  getExpandedSpellsThroughLevel,
} from "@/lib/expanded-spells";
import { highestSpellSlotLevel } from "@/lib/multiclass-slots";
import { resolveGrantSourcesForFeatures } from "@/lib/resolve-grant-sources";
import type { SrdFeatureRef } from "@/types/character";

type GrantDraft = {
  classId: string;
  level: number;
  subclassId: string;
  humanFeat: string;
  backgroundId: string;
};

/** The granted feature set a draft confers (class/subclass + species + feats). */
export function draftGrantedFeatures(draft: GrantDraft, raceId: string): SrdFeatureRef[] {
  return buildGrantedFeatures({
    classId: draft.classId,
    level: draft.level,
    subclassId: draft.subclassId,
    raceId,
    originFeat: draft.humanFeat,
    bgFeat: SRD_BACKGROUNDS.find((b) => b.id === draft.backgroundId)?.feat,
  });
}

/** The spells the build adds always prepared: the subclass's expanded list
 *  first, then the always-prepared spells of the draft's feature and feat grants. */
export function draftGrantedSpells(draft: GrantDraft, raceId: string) {
  const { classId, subclassId, level } = draft;
  const classEntry = { classId, ...(subclassId ? { subclassId } : {}), level };
  return {
    expanded: getExpandedSpellsThroughLevel(classId, subclassId, level),
    granted: getAlwaysPreparedFromGrants(
      resolveGrantSourcesForFeatures(draftGrantedFeatures(draft, raceId)),
      { level, maxSlotLevel: highestSpellSlotLevel([classEntry]) }
    ),
  };
}

/** The ids of every spell `draftGrantedSpells` adds. */
export function draftGrantedSpellIds(draft: GrantDraft, raceId: string): Set<string> {
  const { expanded, granted } = draftGrantedSpells(draft, raceId);
  return new Set(
    [...expanded, ...granted].map((e) => (typeof e === "string" ? e : e.spellId))
  );
}
