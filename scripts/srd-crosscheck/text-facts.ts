/**
 * A deliberately narrow reader of SRD 5.2 spell prose, used only when building the
 * vendored reference snapshots. Both references carry the SRD text, but some facts
 * are nowhere in their structured data (5e-bits has no healing dice for most spells;
 * neither encodes "this spell ends the Poisoned condition"). A handful of fixed SRD
 * sentence shapes recover them. Every value read this way is marked `fromText` in the
 * snapshot, so the report can tell data from prose.
 *
 * It never guesses: a sentence that does not match one of the shapes yields nothing.
 */
import { canonicalDice, idList } from "./model.ts";

export const CONDITIONS = [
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
] as const;

const CONDITION_WORD = new RegExp(`\\b(${CONDITIONS.join("|")})\\b`, "gi");

/** Foundry HTML and enrichers to plain SRD prose. */
export function plainText(html: string): string {
  return html
    .replace(/&(?:amp;)?Reference\[([a-zA-Z]+)[^\]]*\]/g, "$1")
    .replace(/\[\[lookup[^\]]*\]\]/g, "")
    .replace(/\[\[\/\w+ ([^\]]*)\]\]/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/);
}

const MOD = "plus your spellcasting ability modifier";

/** The healing a spell restores, and whether the spellcasting modifier is added. */
export function healFromText(text: string): { heal?: string; healMod?: boolean } {
  const equalTo = new RegExp(
    `Hit Points equal to (\\d+d\\d+(?: ?\\+ ?\\d+)?)( ${MOD})?`,
    "i"
  ).exec(text);
  if (equalTo) {
    return { heal: canonicalDice(equalTo[1]), healMod: equalTo[2] ? true : undefined };
  }
  const flat =
    /(?:regains?|restoring|restores?) (\d+d\d+(?: ?\+ ?\d+)?|\d+) Hit Points/i.exec(text);
  return flat ? { heal: canonicalDice(flat[1]) } : {};
}

/** True when the damage sentence adds the spellcasting modifier ("1d8 plus your ..."). */
export function damageModFromText(text: string): boolean | undefined {
  return new RegExp(`damage equal to [^.]*?${MOD}`, "i").test(text) ? true : undefined;
}

/** "The healing increases by 10 for each spell slot level above 6." */
export function upcastFromText(text: string): { damage?: string; heal?: string } {
  const match =
    /The (healing|damage)(?: \w+){0,3} increases? by (\d+d\d+|\d+) for (?:each|every) (?:spell )?slot level above/i.exec(
      text
    );
  const [, what = "", step] = match ?? [];
  const amount = canonicalDice(step);
  if (!amount) return {};
  return what.toLowerCase() === "healing" ? { heal: amount } : { damage: amount };
}

const CONDITION_LIST = "((?:[A-Z][a-z]+,? (?:and |or )?)*[A-Z][a-z]+) conditions?";
const ENDS = new RegExp(
  `\\b(?:ends?|ending|removes?) (?:the |one |all |any |either )?${CONDITION_LIST}\\b`,
  "g"
);
/** "... also have the Blinded, Deafened, and Poisoned conditions removed from them." */
const REMOVED = new RegExp(`\\bthe ${CONDITION_LIST} removed\\b`, "g");
const ENDS_ANY = new RegExp(`${ENDS.source}|${REMOVED.source}`);
const IMPOSES = new RegExp(
  `\\b(?:has|have|gains?|becomes?) the ${CONDITION_LIST}\\b`,
  "g"
);
/** "can't end the Prone condition", "an effect that would end ...": not an ending. */
const NEGATED = /\b(?:can't|cannot|would|doesn't|unless)\b/i;
const CONDITIONAL = /\b(?:if|while|unless|whether|immune|immunity|can't|advantage)\b/i;

function conditionWords(matches: IterableIterator<RegExpMatchArray>): string[] {
  return [...matches].flatMap((match) => (match[1] ?? "").match(CONDITION_WORD) ?? []);
}

/** The conditions a spell ends ("This spell also ends the Blinded, ... conditions"). */
export function conditionsEndedFromText(text: string): string[] | undefined {
  const found = sentences(text)
    .filter((sentence) => !NEGATED.test(sentence))
    .flatMap((sentence) => [
      ...conditionWords(sentence.matchAll(ENDS)),
      ...conditionWords(sentence.matchAll(REMOVED)),
    ]);
  return idList(found);
}

/** The conditions a spell imposes ("... or have the Paralyzed condition"). */
export function conditionsAppliedFromText(text: string): string[] | undefined {
  const found = sentences(text)
    .filter((sentence) => !CONDITIONAL.test(sentence) && !ENDS_ANY.test(sentence))
    .flatMap((sentence) => conditionWords(sentence.matchAll(IMPOSES)));
  return idList(found);
}
