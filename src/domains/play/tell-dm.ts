/**
 * «Tell the DM» (#1646): the sentences a player says out loud when the DM is not in
 * the app (a DM on paper, level 1 of the reset plan). Before a use, the roll to make
 * or the save to call («roll 1d20 + 4 to hit», «DC 13 Dexterity save»); after the
 * player types their d20, the total and what a hit or a failed save does. And the
 * standing «The DM should know» lines: resistances, a save Advantage a feature gives,
 * a reaction held ready, Concentration.
 *
 * Each line is a sentence key plus its numbers and ids, so the surface renders it and
 * never composes text (`tellText` is the one renderer). Only what the sheet knows:
 * never a hit chance or a monster's number.
 *
 * Pattern source: the player's own spoken line at the table; Roll20's 5e roll
 * template puts the to-hit, damage and save DC on one card.
 */
import i18n from "@/i18n";
import { localizeSrd } from "@/i18n/resolver";
import { damageDefensesFor } from "@/features/character/molecules/hp-commits";
import { aggregateCharacterGrants } from "@/lib/aggregate-character";
import type { DamageDefenses } from "@/lib/damage-intake";
import type { LocText } from "@/lib/loc-text";
import { resolveActions, type RawResolvedAction } from "@/lib/smart-tracker";
import { concentrationLabel } from "@/lib/views/concentration-label";
import { localizeText } from "@/lib/views/srd-i18n";
import type { Locale } from "@/lib/locale";
import type { CharacterDoc } from "@/types/character";

export type TellKey =
  | "rollToHit"
  | "toHit"
  | "onHit"
  | "save"
  | "onFail"
  | "heals"
  | "resistances"
  | "noResistances"
  | "resistAll"
  | "immunities"
  | "vulnerabilities"
  | "saveAdvantage"
  | "reactionReady"
  | "concentrating"
  | "notConcentrating";

export interface TellLine {
  key: TellKey;
  params: Readonly<Record<string, string | number>>;
  /** A name the renderer localizes: the feature behind a save Advantage. */
  source?: LocText;
}

type Action = Pick<RawResolvedAction, "summary">;

/** 4 → "+ 4", −1 → "− 1": the modifier as it is said after «1d20». */
const signedSpoken = (n: number) => (n < 0 ? `− ${String(-n)}` : `+ ${String(n)}`);

/** "1d4+2" → "1d4 + 2", as it is said. */
const spoken = (dice: string) => dice.replace(/\s*([+−-])\s*/g, " $1 ");

/** What to say before the roll: the attack roll to make, or the save to call. */
export function tellBeforeRoll(action: Action): TellLine | null {
  const s = action.summary;
  if (s.attackBonus !== undefined)
    return { key: "rollToHit", params: { bonus: s.attackBonus } };
  if (s.saveDC !== undefined && s.saveAbility)
    return { key: "save", params: { dc: s.saveDC, ability: s.saveAbility } };
  return null;
}

/** What to say after: the total the typed d20 makes, and what a hit or failed save does. */
export function tellAfterRoll(action: Action, d20?: number): TellLine[] {
  const s = action.summary;
  const lines: TellLine[] = [];
  if (s.attackBonus !== undefined && d20 !== undefined)
    lines.push({ key: "toHit", params: { total: d20 + s.attackBonus } });
  if (s.damage && s.damageType) {
    const key = s.attackBonus !== undefined ? "onHit" : "onFail";
    lines.push({ key, params: { dice: spoken(s.damage), type: s.damageType } });
  }
  if (s.healing) lines.push({ key: "heals", params: { dice: spoken(s.healing) } });
  return lines;
}

/** The standing lines a DM on paper should know about this hero. */
export function dmShouldKnow(
  doc: CharacterDoc,
  turn: { reactionUsed: boolean }
): TellLine[] {
  const grants = aggregateCharacterGrants(doc.character, doc.session);
  const lines = defenseLines(damageDefensesFor(doc));
  // A save Advantage against a condition (Fey Ancestry: Charmed), said with its source.
  for (const c of grants.advantages) {
    if (c.rollType !== "save" || !CONDITIONS.has(c.vs)) continue;
    lines.push({
      key: "saveAdvantage",
      params: { condition: c.vs },
      source: sourceName(c.description),
    });
  }
  // A reaction worth holding (Shield, Hellish Rebuke); everyone has the Opportunity Attack.
  const reactions = resolveActions(doc).filter(
    (a) => a.type === "reaction" && a.id !== "base-opportunity-attack"
  );
  if (!turn.reactionUsed && reactions.length > 0)
    lines.push({
      key: "reactionReady",
      params: { actions: reactions.map((a) => a.id).join(",") },
    });
  const held = doc.session.concentration;
  lines.push(
    held
      ? { key: "concentrating", params: { spell: held } }
      : { key: "notConcentrating", params: {} }
  );
  return lines;
}

/** A grant's description names its clause ("…grants.0"); the line names the trait or
 *  feature that holds it (Fey Ancestry), whose own entry is the key before it. */
function sourceName(description: LocText): LocText {
  if (typeof description !== "object" || !("srd" in description)) return description;
  const { kind, key } = description.srd;
  const owner = key.replace(/\.grants\.\d+$/, "");
  return owner === key ? description : { srd: { kind, key: owner, field: "name" } };
}

const CONDITIONS = new Set([
  "blinded",
  "charmed",
  "deafened",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
]);

/** Resistances, immunities and vulnerabilities, from the same defenses the damage
 *  math and the sheet's chips read; one «none» line when there are none. */
function defenseLines(d: DamageDefenses): TellLine[] {
  const lines: TellLine[] = [];
  if (d.allDamageResistance) lines.push({ key: "resistAll", params: {} });
  else if (d.resistances.size > 0)
    lines.push({ key: "resistances", params: { types: [...d.resistances].join(",") } });
  if (d.immunities.size > 0)
    lines.push({ key: "immunities", params: { types: [...d.immunities].join(",") } });
  if (d.vulnerabilities.size > 0)
    lines.push({
      key: "vulnerabilities",
      params: { types: [...d.vulnerabilities].join(",") },
    });
  return lines.length > 0 ? lines : [{ key: "noResistances", params: {} }];
}

/** The one renderer: a line as the player reads it, in the reader's language. */
export function tellText(
  line: TellLine,
  locale: Locale,
  actionName: (id: string) => string = (id) => id
): string {
  const t = i18n.getFixedT(locale);
  const p = line.params;
  const list = (value: string | number | undefined, name: (id: string) => string) =>
    String(value ?? "")
      .split(",")
      .map(name)
      .join(", ");
  switch (line.key) {
    case "save":
      return t("play.tellDm.save", {
        dc: p.dc,
        ability: t(`abilities.${String(p.ability)}`),
      });
    case "onHit":
    case "onFail":
      return t(`play.tellDm.${line.key}`, {
        damage: t(`play.tellDm.damage.${String(p.type)}`, { dice: p.dice }),
      });
    case "rollToHit":
      return t("play.tellDm.rollToHit", { bonus: signedSpoken(Number(p.bonus)) });
    case "resistances":
    case "immunities":
    case "vulnerabilities":
      return t(`play.tellDm.${line.key}`, {
        types: list(p.types, (d) => t(`srd.damage_${d}`)),
      });
    case "saveAdvantage":
      return t("play.tellDm.saveAdvantage", {
        source: line.source ? localizeText(line.source, locale) : "",
        condition: localizeSrd("condition", String(p.condition), "name", locale),
      });
    case "reactionReady":
      return t("play.tellDm.reactionReady", { actions: list(p.actions, actionName) });
    case "concentrating":
      return t("play.tellDm.concentrating", {
        spell: concentrationLabel(String(p.spell), locale),
      });
    default:
      return t(`play.tellDm.${line.key}`, p);
  }
}
