/**
 * The pure parts of one row of the new sheet's «Risorse» panel: its name, and the item
 * charge a tap spends. Their own module so the panel stays a list of rows.
 */
import type { TFunction } from "i18next";

import type { PlayResource } from "@/domains/play/play-left-view";
import { hasSrd, localizeSrd } from "@/i18n/resolver";
import type { Locale } from "@/lib/locale";
import { hitDiceLabel, hitDicePool } from "@/lib/play/hit-dice";
import { buildItemResourceViewModels } from "@/lib/views/item-resource-view";
import type { CharacterDoc } from "@/types/character";

/** A row's name: «Slot 3°», a class resource's own name, the Hit Dice with their
 *  sizes, or a magic item's name (with its copy number when there are several). */
export function resourceLabel(
  r: PlayResource,
  doc: CharacterDoc,
  locale: Locale,
  t: TFunction
): string {
  const row = r.row;
  if (row.kind === "spell-slot")
    return t(row.pact ? "play.pactSlot" : "play.slot", { level: row.level });
  if (row.kind === "class-resource") return row.name;
  if (row.kind === "hit-dice")
    return `${t("character.health.hitDice")} (${hitDiceLabel(hitDicePool(doc.character)).sizes})`;
  const name = hasSrd("magic-item", row.itemId, "name", locale)
    ? localizeSrd("magic-item", row.itemId, "name", locale)
    : row.itemId;
  return row.copyNumber ? `${name} ${String(row.copyNumber)}` : name;
}

/** An item's charges not rolled yet: the first tap asks for the roll. */
export function needsFirstRoll(r: PlayResource): boolean {
  return r.row.kind === "item-charges" && r.row.current === null;
}

/**
 * The item charge a tap spends, through the item-resource commands as the classic
 * rail's item row; one not rolled yet asks for its first roll there (the same command,
 * its question drawn by PlayPrompts). Undefined when the row is not a spendable item.
 */
export function itemChargeFor(r: PlayResource, doc: CharacterDoc, canSpend: boolean) {
  if (!canSpend || r.row.kind !== "item-charges" || !r.row.canSpend) return undefined;
  if (!needsFirstRoll(r) && r.left <= 0) return undefined;
  return buildItemResourceViewModels(doc).resources.find(
    (vm) => vm.identity.key === r.id
  );
}
