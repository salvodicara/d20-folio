/**
 * Foundry dnd5e `spells24` documents → cross-check spell records. Structured data
 * (activities, properties, templates) wins; the SRD prose fills only the facts the
 * data does not carry (see `text-facts.ts`).
 */
import {
  canonicalDice,
  defined,
  idList,
  span,
  type CrosscheckRecord,
  type FieldValue,
} from "./model.ts";
import { CONDITIONS } from "./text-facts.ts";
import { spellTextFacts, withTextFallback } from "./spell-text.ts";

/** The parts of a Foundry document the normalisers read. */
export interface FoundryDoc {
  name: string;
  type: string;
  system: Record<string, unknown> & {
    identifier?: string;
    source?: { rules?: string; license?: string };
    description?: { value?: string };
  };
  effects?: ReadonlyArray<{ statuses?: ReadonlyArray<string> }>;
  items?: ReadonlyArray<FoundryDoc>;
}

interface DamagePart {
  number?: number | null;
  denomination?: number | string | null;
  bonus?: string;
  types?: ReadonlyArray<string>;
  custom?: { enabled?: boolean; formula?: string };
  scaling?: { mode?: string; number?: number | null; formula?: string };
}

interface Activity {
  type: string;
  attack?: { type?: { value?: string } };
  save?: { ability?: string | ReadonlyArray<string> };
  damage?: { parts?: ReadonlyArray<DamagePart> };
  healing?: DamagePart;
}

const SCHOOLS: Record<string, string> = {
  abj: "abjuration",
  con: "conjuration",
  div: "divination",
  enc: "enchantment",
  evo: "evocation",
  ill: "illusion",
  nec: "necromancy",
  trs: "transmutation",
};

const DURATION_WORDS: Record<string, string> = {
  inst: "inst",
  disp: "until-dispelled",
  dstr: "until-dispelled-or-triggered",
  perm: "permanent",
  spec: "special",
};

const RANGE_WORDS: Record<string, string> = {
  self: "self",
  touch: "touch",
  spec: "special",
  any: "unlimited",
};

interface Timed {
  type?: string;
  units?: string;
  value?: string | number | null;
}

function castingTime(activation: Timed): string | undefined {
  const type = activation.type ?? "";
  if (["action", "bonus", "reaction"].includes(type)) return type;
  return span(Number(activation.value ?? 1), type);
}

function duration(value: Timed): string | undefined {
  const units = value.units ?? "";
  const amount = Number(value.value || 1);
  return (
    DURATION_WORDS[units] ?? (Number.isFinite(amount) ? span(amount, units) : undefined)
  );
}

function range(value: Timed): string | undefined {
  const units = value.units ?? "";
  if (RANGE_WORDS[units]) return RANGE_WORDS[units];
  const amount = Number(value.value);
  if (!Number.isFinite(amount)) return undefined;
  return units === "ft" || units === "mi" ? `${amount}${units}` : undefined;
}

function area(
  template: { type?: string; size?: string } | undefined
): string | undefined {
  if (!template?.type || !/^\d+$/.test(template.size ?? "")) return undefined;
  return `${template.type === "radius" ? "emanation" : template.type}:${template.size}`;
}

/** A damage or healing part as dice, plus whether it adds the ability modifier. */
function partDice(part: DamagePart): { dice?: string; mod?: true } {
  if (part.custom?.enabled) {
    const formula = part.custom.formula ?? "";
    return {
      dice: canonicalDice(formula.replace(/\+?\s*@mod/g, "")),
      mod: formula.includes("@mod") ? true : undefined,
    };
  }
  const bonus = part.bonus ?? "";
  const flat = bonus.replace(/\+?\s*@mod/g, "").trim();
  const die =
    part.number && part.denomination ? `${part.number}d${part.denomination}` : "";
  return {
    dice: canonicalDice(`${die}${flat && die ? "+" : ""}${flat}`),
    mod: bonus.includes("@mod") ? true : undefined,
  };
}

function partUpcast(part: DamagePart): string | undefined {
  const scaling = part.scaling;
  if (!scaling?.mode) return undefined;
  if (scaling.formula) return canonicalDice(scaling.formula);
  if (scaling.number && part.denomination)
    return `${scaling.number}d${part.denomination}`;
  return undefined;
}

/** Healing, temporary or maximum Hit Points ride Foundry damage/heal parts too. */
const NOT_DAMAGE = new Set(["healing", "temphp", "maxhp"]);

function damageFields(activities: ReadonlyArray<Activity>, level: number) {
  const part = activities
    .flatMap((activity) => activity.damage?.parts ?? [])
    .find((candidate) => {
      const types = candidate.types ?? [];
      return !types.length || !types.every((type) => NOT_DAMAGE.has(type));
    });
  if (!part) return {};
  const { dice, mod } = partDice(part);
  return {
    damage: dice,
    damageMod: mod,
    damageTypes: idList(part.types),
    damageUpcast: level > 0 ? partUpcast(part) : undefined,
  };
}

function healFields(activities: ReadonlyArray<Activity>) {
  const healing = activities.find((activity) => activity.type === "heal")?.healing;
  if (!healing?.types?.includes("healing")) return {};
  const { dice, mod } = partDice(healing);
  return { heal: dice, healMod: mod, healUpcast: partUpcast(healing) };
}

function appliedStatuses(doc: FoundryDoc): string[] | undefined {
  const statuses = (doc.effects ?? []).flatMap((effect) => effect.statuses ?? []);
  return idList(
    statuses.filter((status) => (CONDITIONS as ReadonlyArray<string>).includes(status))
  );
}

/** One Foundry spell as a cross-check record. */
export function foundrySpell(doc: FoundryDoc): CrosscheckRecord {
  const system = doc.system as Record<string, unknown> & {
    level: number;
    school: string;
    properties?: ReadonlyArray<string>;
    activation: Timed;
    duration: Timed;
    range: Timed;
    target?: { template?: { type?: string; size?: string } };
    activities?: Record<string, Activity>;
  };
  const activities = Object.values(system.activities ?? {});
  const properties = system.properties ?? [];
  const attack = activities.find((activity) => activity.type === "attack")?.attack;
  const save = activities.find((activity) => activity.type === "save")?.save?.ability;
  const fields: Record<string, FieldValue | undefined> = {
    level: system.level,
    school: SCHOOLS[system.school],
    castingTime: castingTime(system.activation),
    ritual: properties.includes("ritual"),
    concentration: properties.includes("concentration"),
    duration: duration(system.duration),
    range: range(system.range),
    area: area(system.target?.template),
    attack: attack?.type?.value,
    save: idList(
      (typeof save === "string" ? [save] : (save ?? [])).filter(Boolean)
    )?.join("|"),
    ...damageFields(activities, system.level),
    ...healFields(activities),
    conditionsApplied: appliedStatuses(doc),
  };
  return withTextFallback(
    defined(fields),
    spellTextFacts(doc.system.description?.value ?? "")
  );
}
