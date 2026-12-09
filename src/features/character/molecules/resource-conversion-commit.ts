/**
 * One resource conversion (Font of Magic, Nature Magician, a pact-slot restore) from
 * its button label to its committed, undoable trade. Shared by the classic rail's
 * `ResourceConversions` and the new Play's left column, so both trade the same way.
 *
 * A tap captures the stable choice, then re-resolves the live grant and every owner
 * through `prepareMechanicsCommand` right before one atomic commit. Undo is the
 * receipt's exact inverse; redo prepares the same choice again against current facts.
 */
import {
  planMechanicsRevert,
  prepareMechanicsCommand,
  type ConversionOptionVM,
  type ResourceConversionSelection,
} from "@/lib/mechanics-command";
import type { ResourceConversionEntry } from "@/lib/grants";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { registerUndoableToast } from "@/stores/undoStore";

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/** The button that opens an entry's trades. */
export function conversionLabel(entry: ResourceConversionEntry, t: Translate): string {
  return entry.produces === "sorcery-points"
    ? t("character.convertSlotToPoints")
    : entry.produces === "pact-slot"
      ? t("character.restorePactSlots")
      : t("character.convertCreateSlot");
}

/** One trade's row text: the full trade, stated up front. */
export function conversionOptionLabel(
  opt: ConversionOptionVM,
  t: Translate,
  unit: string
): string {
  if (opt.kind === "create-slot")
    return t("character.convertOptionSlot", {
      level: opt.producedSlotLevel,
      cost: opt.costUnits,
      unit,
    });
  if (opt.kind === "restore-pact")
    return t("character.restorePactOption", { count: opt.pactRestored });
  return t("character.convertOptionPoints", {
    level: opt.slotLevelSpent,
    points: opt.pointsGained,
    unit,
  });
}

function reportConflict(t: Translate): void {
  useToastStore
    .getState()
    .showToast({ message: t("character.conversionConflict"), duration: 4000 });
}

function execute(
  characterId: string,
  entry: ResourceConversionEntry,
  selection: ResourceConversionSelection,
  t: Translate
) {
  const store = useCharacterStore.getState();
  const live = store.character;
  if (!live) {
    reportConflict(t);
    return null;
  }
  const prepared = prepareMechanicsCommand(live, {
    kind: "resource-conversion",
    occurrenceId: crypto.randomUUID(),
    characterId,
    sourceId: entry.sourceId,
    conversionId: entry.conversionId,
    selection,
  });
  if (prepared.status !== "planned") {
    reportConflict(t);
    return null;
  }
  const committed = store.applyMechanicsPlan(prepared.plan);
  if (committed.status !== "applied") {
    reportConflict(t);
    return null;
  }
  return () => {
    const reverted = useCharacterStore
      .getState()
      .applyMechanicsPlan(planMechanicsRevert(committed.receipt));
    if (reverted.status !== "applied") {
      reportConflict(t);
      return false;
    }
    return true;
  };
}

/** Commit one trade with its undo toast. */
export function commitConversion(
  characterId: string,
  entry: ResourceConversionEntry,
  opt: ConversionOptionVM,
  t: Translate,
  unit: string
): void {
  const message =
    opt.kind === "create-slot"
      ? t("character.convertedSlotToast", { level: opt.producedSlotLevel })
      : opt.kind === "restore-pact"
        ? t("character.restoredPactSlotsToast", { count: opt.pactRestored })
        : t("character.convertedPointsToast", { points: opt.pointsGained, unit });
  registerUndoableToast(
    { message },
    () => execute(characterId, entry, opt.selection, t),
    { turnScoped: false }
  );
}
