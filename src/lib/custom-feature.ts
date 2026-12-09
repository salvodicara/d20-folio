/**
 * A homebrew feature as the sheet stores it (`CustomFeature` in `features[]`), built
 * from what a form asks: the name, the rules text, and optional uses with the rest
 * that brings them back. The ONE builder the classic sheet's «Create Custom Feature»
 * form and the new Play screen's «Privilegi» add both use, so a homebrew feature
 * reads the same whichever sheet made it.
 */
import { DEFAULT_ALGO_ICON } from "@/components/shared/icon-registry";
import { createItemInstanceId } from "@/lib/item-resources";
import type { Locale } from "@/lib/locale";
import { editHomebrewText } from "@/lib/views/homebrew-text-view";
import type { CustomFeature } from "@/types/character";

export type CustomFeatureRecovery = "long-rest" | "short-rest" | "manual";

export const CUSTOM_FEATURE_RECOVERIES: readonly CustomFeatureRecovery[] = [
  "long-rest",
  "short-rest",
  "manual",
];

export interface CustomFeatureDraft {
  title: string;
  description: string;
  source: string;
  emoji: string;
  /** The uses, when the feature has a limited number: a number or a formula ("PB"). */
  tracker: {
    total: string;
    recovery: CustomFeatureRecovery;
    /** The roll range recorded on each use, when the form asks for it. */
    recordedRolls?: { min: number; max: number };
  } | null;
}

/** A blank draft with the classic form's defaults. */
export function customFeatureDraft(): CustomFeatureDraft {
  return {
    title: "",
    description: "",
    source: "Homebrew",
    emoji: DEFAULT_ALGO_ICON.id,
    tracker: null,
  };
}

/**
 * The stored feature. `seed` is the feature being edited: the fields a form does not
 * show (actions, grants, other languages) are kept, and an existing tracker keeps its
 * id so its spent uses survive a rename. Null when the name is blank.
 */
export function buildCustomFeature(
  draft: CustomFeatureDraft,
  locale: Locale,
  seed?: CustomFeature
): CustomFeature | null {
  const title = draft.title.trim();
  if (!title) return null;
  const instanceId = seed?.instanceId ?? createItemInstanceId();
  const initTracker = seed?.trackers?.[0];
  return {
    // Preserve any fields the form doesn't edit (e.g. custom actions) on edit.
    ...seed,
    custom: true,
    // An edit writes the viewer's language; the other authored ones are kept.
    title: editHomebrewText(seed?.title, locale, title),
    emoji: draft.emoji || "✨",
    source: draft.source,
    tags: seed?.tags ?? [],
    contentBlocks: [{ text: draft.description, type: "text" }],
    trackers: draft.tracker
      ? [
          {
            // Keep the existing tracker id on edit so its spent-uses survive.
            id: initTracker?.id ?? `custom-${instanceId}`,
            label: title,
            total: draft.tracker.total,
            recovery: draft.tracker.recovery,
            recordedRolls: draft.tracker.recordedRolls,
          },
        ]
      : [],
    actions: seed?.actions ?? [],
    instanceId,
  };
}
