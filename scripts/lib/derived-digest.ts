/**
 * The before/after derived-sheet harness (ADR-0010, step M0): every stored character
 * family (the parent document and its `combat/state` child, as Firestore holds them)
 * goes through the real read path (`hydrateStoredCharacter`) and the real derived
 * sheet (`deriveCharacter`, the trackers, the actions and the spells views), and comes
 * out as a short hash per derived section. Two digests of the same sheets, taken on two
 * commits, are compared section by section: a migration step that must not move a
 * number shows zero changed sections.
 *
 * Pure reads: no Firebase, no network, no writes. The CLI is `scripts/derived-digest.ts`.
 *
 * A digest is deterministic by construction: keys sorted by code unit, Sets sorted,
 * rows with an id keyed by it, display text, Dates and functions left out, a fixed
 * document id, no timestamp. A digest of live sheets is PRIVATE (a hash of a small
 * section such as AC can be guessed back): never commit one, keep it owner-only.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// ── The engine seam ───────────────────────────────────────────────────────────
// Loaded at run time and typed structurally, like the derived-sheet probe: the
// scripts project never type-imports the app (its graph needs the DOM library).

type RawMap = Record<string, unknown>;
/** The stored character as the read path returns it (`CharacterDoc`). */
interface StoredSheet {
  character: {
    classes: ReadonlyArray<{ classId: string }>;
    languageIds?: readonly string[];
    customLanguages?: readonly string[];
    toolProficiencyIds?: readonly string[];
    customToolProficiencies?: readonly string[];
    armorProficiencyOverrides?: Record<string, boolean>;
    weaponProficiencyOverrides?: Record<string, boolean>;
  };
  session: unknown;
}
/** The grant aggregate's proficiency and language sets (`AggregatedGrants`). */
interface GrantedTraining {
  armorProficiencies: ReadonlySet<string>;
  weaponProficiencies: ReadonlySet<string>;
  toolProficiencies: ReadonlySet<string>;
  languages: ReadonlySet<string>;
}
type TokensOf = (
  ids: readonly string[],
  custom: readonly string[],
  aggregate: GrantedTraining,
  locale: string
) => unknown;
interface Engine {
  hydrateStoredCharacter: (
    id: string,
    parent: RawMap,
    combat: unknown
  ) => Promise<StoredSheet>;
  deriveCharacter: (doc: StoredSheet) => RawMap;
  deriveSavesAndChecks: (
    character: StoredSheet["character"],
    session: StoredSheet["session"]
  ) => unknown;
  sheetNumbers: (doc: StoredSheet) => RawMap;
  resolveTrackers: (doc: StoredSheet) => unknown[];
  resolveActions: (doc: StoredSheet) => Array<{ summary: RawMap }>;
  buildSpellsViewModel: (
    doc: StoredSheet,
    classId: string,
    locale: string,
    isEdit: boolean
  ) => unknown;
  aggregateCharacterGrants: (
    character: StoredSheet["character"],
    session: unknown
  ) => GrantedTraining & RawMap;
  getClassTable: (
    classId: string
  ) => { armorProficiencies?: string[]; weaponProficiencies?: string[] } | undefined;
  applySetOverride: (
    computed: Iterable<string>,
    override: Record<string, boolean> | undefined
  ) => string[];
  effectiveToolTokens: TokensOf;
  effectiveLanguageTokens: TokensOf;
}

/** `file` is relative to `src/`, without the extension. */
async function engineFunction(file: string, name: string): Promise<unknown> {
  const module = (await import(
    new URL(`../../src/${file}.ts`, import.meta.url).href
  )) as RawMap;
  if (typeof module[name] !== "function") throw new TypeError(`${file} has no ${name}`);
  return module[name];
}

let engine: Promise<Engine> | undefined;

/** The real read path and derived sheet, loaded once. */
export function loadEngine(): Promise<Engine> {
  engine ??= (async () => ({
    hydrateStoredCharacter: (await engineFunction(
      "lib/character-read",
      "hydrateStoredCharacter"
    )) as Engine["hydrateStoredCharacter"],
    deriveCharacter: (await engineFunction(
      "lib/views/derive-character",
      "deriveCharacter"
    )) as Engine["deriveCharacter"],
    deriveSavesAndChecks: (await engineFunction(
      "lib/views/saves-checks-view",
      "deriveSavesAndChecks"
    )) as Engine["deriveSavesAndChecks"],
    resolveTrackers: (await engineFunction(
      "lib/smart-tracker",
      "resolveTrackers"
    )) as Engine["resolveTrackers"],
    resolveActions: (await engineFunction(
      "lib/smart-tracker",
      "resolveActions"
    )) as Engine["resolveActions"],
    sheetNumbers: (await engineFunction(
      "lib/views/sheet-numbers",
      "sheetNumbers"
    )) as Engine["sheetNumbers"],
    buildSpellsViewModel: (await engineFunction(
      "lib/views/spells-view",
      "buildSpellsViewModel"
    )) as Engine["buildSpellsViewModel"],
    aggregateCharacterGrants: (await engineFunction(
      "lib/aggregate-character",
      "aggregateCharacterGrants"
    )) as Engine["aggregateCharacterGrants"],
    getClassTable: (await engineFunction(
      "data/classes",
      "getClassTable"
    )) as Engine["getClassTable"],
    applySetOverride: (await engineFunction(
      "lib/views/sheet-view",
      "applySetOverride"
    )) as Engine["applySetOverride"],
    effectiveToolTokens: (await engineFunction(
      "lib/views/sheet-view",
      "effectiveToolTokens"
    )) as Engine["effectiveToolTokens"],
    effectiveLanguageTokens: (await engineFunction(
      "lib/views/sheet-view",
      "effectiveLanguageTokens"
    )) as Engine["effectiveLanguageTokens"],
  }))();
  return engine;
}

export const DIGEST_FORMAT = "d20-folio-derived-digest-v1";

/** The derived sections, in report order. `other` catches any sheet field a later
 *  engine adds before this list names it, so nothing is silently left out. */
export const SECTIONS = [
  "level",
  "abilities",
  "saves",
  "skills",
  "proficiencies",
  "languages",
  "passives",
  "ac",
  "hp",
  "initiative",
  "speed",
  "senses",
  "spellcasting",
  "conditions",
  "defenses",
  "resources",
  "attacks",
  "actions",
  "spells",
  "rolls",
  "grants",
  "breakdowns",
  "other",
] as const;
export type Section = (typeof SECTIONS)[number];

/** Which section each `deriveCharacter` field (`CharacterSheet`) belongs to. */
const SHEET_SECTION: Readonly<Partial<Record<string, Section>>> = {
  level: "level",
  proficiencyBonus: "level",
  abilities: "abilities",
  saves: "saves",
  skills: "skills",
  passives: "passives",
  ac: "ac",
  hp: "hp",
  initiativeBonus: "initiative",
  walkingSpeedFt: "speed",
  speeds: "speed",
  senses: "senses",
  unlimitedSenses: "senses",
  detections: "senses",
  spellcasting: "spellcasting",
  conditions: "conditions",
  suppressedConditions: "conditions",
  defenses: "defenses",
  conditionImmunities: "defenses",
  sourceConditionImmunities: "defenses",
};

/**
 * The roll-time rows every roll and damage reader takes from the character's
 * aggregate (advantage clauses, rerolls, floors, dice on a roll, damage and spell
 * riders). The sheet sections above never show them, so a moved roll rule shows here.
 */
const ROLL_ROWS = [
  "advantages",
  "disadvantages",
  "incomingAttackAdvantages",
  "incomingAttackDisadvantages",
  "d20Rerolls",
  "rollFloors",
  "rollDieAdjustments",
  "concentrationDamageProof",
  "damageRiders",
  "damageDieModifiers",
  "damageDieReductions",
  "spellResistancePenetration",
  "resistancePenetration",
  "round1DamageDoubles",
  "saveDamageRules",
  "spellDamageBonuses",
  "spellDamageTypeOverrides",
  "spellDieAugments",
  "cantripDamageBonuses",
  "cantripRangeBonuses",
  "healBonuses",
  "maximizeSpellHealing",
] as const;

/**
 * Passive aggregate rows that no sheet section shows and no roll reads: spell
 * components waived, familiar forms, casting in a form, Metamagic per spell, ritual
 * casting, the HP floor a lit state holds, companion and familiar upgrades, an
 * effect copied to a second target, healing yourself when you heal another, spell
 * damage on a miss or a save, a cantrip's push, a bound weapon, defense notes, the
 * AC formula candidates (with their source and state), the Medium armor DEX cap, the
 * always-prepared spells and the weapon attack and damage bonuses (with their source
 * and state).
 * A moved passive rule shows here (#1534).
 */
const GRANT_ROWS = [
  "componentWaivers",
  "familiarFormIds",
  "formCasting",
  "metamagicPerSpell",
  "ritualSpells",
  "ritualAnyClasses",
  "zeroHpFloors",
  "companionMods",
  "familiarEnhancements",
  "copyToTargets",
  "selfHealOnOther",
  "spellDamageOutcomes",
  "cantripEffectRiders",
  "weaponBindings",
  "defenseNotes",
  "acFormulas",
  "mediumArmorDexCap",
  "alwaysPrepared",
  "weaponAttackBonuses",
  "weaponDamageBonuses",
] as const;

/** Passive rows the aggregate holds only when a grant gives them: the Hit Die floor. */
const OPTIONAL_GRANT_ROWS = ["hitDieFloor"] as const;

export type SheetDigest =
  | { sheet: string; sections: Record<Section, string> }
  | { unreadable: string };

export interface Digest {
  format: typeof DIGEST_FORMAT;
  /** Whether the private pack took part: two digests compare only when equal. */
  composed: boolean;
  sheets: Record<string, SheetDigest>;
}

// ── Canonical form ────────────────────────────────────────────────────────────

/** Display text (labels, names, descriptions, notes): a copy edit is not a rules
 *  change. Ids, enums and numbers stay. */
const TEXT_KEY =
  /^(label|name|nameEn|title|subtitle|description|text|tooltip|hint|notes?|emoji|icon)$|(Label|Text|Tooltip|Hint|Description)$/;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The value as plain, order-stable JSON, or `undefined` for what a sheet does not
 *  show (functions, Dates, `undefined`, display text). */
export function canonical(value: unknown, seen = new Set<object>()): Json | undefined {
  if (value === null || typeof value === "boolean" || typeof value === "string")
    return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value !== "object" || value instanceof Date) return undefined;
  if (seen.has(value)) return "[cycle]";
  seen.add(value);
  try {
    if (value instanceof Set) {
      const items = [...(value as Set<unknown>)].map((item) => canonical(item, seen));
      return items
        .filter((item): item is Json => item !== undefined)
        .sort((a, b) => compareText(JSON.stringify(a), JSON.stringify(b)));
    }
    if (value instanceof Map)
      return canonical(Object.fromEntries(value as Map<unknown, unknown>), seen);
    if (Array.isArray(value)) {
      // Rows with an id are keyed by it (a repeated id gets `#2`, `#3`…).
      if (
        value.length > 0 &&
        value.every((row) => isRecord(row) && typeof row.id === "string")
      ) {
        const keyed: Record<string, unknown> = {};
        for (const row of value as Array<{ id: string }>) {
          let key = row.id;
          for (let n = 2; key in keyed; n += 1) key = `${row.id}#${n}`;
          keyed[key] = row;
        }
        return canonical(keyed, seen);
      }
      return value.map((item) => canonical(item, seen) ?? null);
    }
    const out: { [key: string]: Json } = {};
    for (const key of Object.keys(value).sort(compareText)) {
      if (TEXT_KEY.test(key)) continue;
      const child = canonical((value as Record<string, unknown>)[key], seen);
      if (child !== undefined) out[key] = child;
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

/** Code-unit order: independent of the machine's locale. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function hashOf(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(canonical(value) ?? null))
    .digest("hex")
    .slice(0, 16);
}

/** A report or digest as JSON text: every key sorted, two-space indented,
 *  newline-terminated. Nothing is dropped (unlike {@link canonical}). */
export function stableText(value: unknown): string {
  const sorted = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sorted)
      : isRecord(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort(compareText)
              .map((key) => [key, sorted(v[key])])
          )
        : v;
  return `${JSON.stringify(sorted(value), null, 2)}\n`;
}

// ── The derived sheet, by section ─────────────────────────────────────────────

/** The derived sheet of one character, grouped by section (plain values). */
export function derivedSections(
  engine: Engine,
  doc: StoredSheet
): Record<Section, unknown> {
  const sections = Object.fromEntries(SECTIONS.map((section) => [section, {}])) as Record<
    Section,
    RawMap
  >;
  for (const [field, value] of Object.entries(engine.deriveCharacter(doc)))
    sections[SHEET_SECTION[field] ?? "other"][field] = value;
  // Each number's explanation (the parts the sheet shows), carrying capacity, jumps.
  sections.breakdowns.numbers = engine.sheetNumbers(doc);
  sections.resources.trackers = engine.resolveTrackers(doc);
  const aggregate = engine.aggregateCharacterGrants(doc.character, doc.session);
  for (const row of ROLL_ROWS) {
    if (!(row in aggregate)) throw new TypeError(`the aggregate has no ${row}`);
    sections.rolls[row] = aggregate[row];
  }
  sections.rolls.savesAndChecks = engine.deriveSavesAndChecks(doc.character, doc.session);
  for (const row of GRANT_ROWS) {
    if (!(row in aggregate)) throw new TypeError(`the aggregate has no ${row}`);
    sections.grants[row] = aggregate[row];
  }
  for (const row of OPTIONAL_GRANT_ROWS) sections.grants[row] = aggregate[row] ?? null;
  const actions = engine.resolveActions(doc);
  const isAttack = (a: { summary: RawMap }) => typeof a.summary.attackBonus === "number";
  sections.attacks.rows = actions.filter(isAttack);
  sections.actions.rows = actions.filter((a) => !isAttack(a));
  for (const { classId } of doc.character.classes)
    sections.spells[classId] = engine.buildSpellsViewModel(doc, classId, "en", false);
  Object.assign(sections, training(engine, doc));
  return sections;
}

/**
 * Armour, weapon and tool proficiencies and languages: each class's training with the
 * player's overrides, the grant aggregate's sets, and the merged tool and language
 * tokens the sheet shows (by id; their labels are display text).
 */
function training(
  engine: Engine,
  doc: StoredSheet
): Pick<Record<Section, RawMap>, "proficiencies" | "languages"> {
  const cd = doc.character;
  const granted = engine.aggregateCharacterGrants(cd, doc.session);
  const tables = cd.classes.map(({ classId }) => engine.getClassTable(classId));
  const fromClasses = (key: "armorProficiencies" | "weaponProficiencies") =>
    tables.flatMap((table) => table?.[key] ?? []);
  return {
    proficiencies: {
      armor: {
        classes: engine.applySetOverride(
          fromClasses("armorProficiencies"),
          cd.armorProficiencyOverrides
        ),
        granted: granted.armorProficiencies,
      },
      weapons: {
        classes: engine.applySetOverride(
          fromClasses("weaponProficiencies"),
          cd.weaponProficiencyOverrides
        ),
        granted: granted.weaponProficiencies,
      },
      tools: engine.effectiveToolTokens(
        cd.toolProficiencyIds ?? [],
        cd.customToolProficiencies ?? [],
        granted,
        "en"
      ),
    },
    languages: {
      tokens: engine.effectiveLanguageTokens(
        cd.languageIds ?? [],
        cd.customLanguages ?? [],
        granted,
        "en"
      ),
    },
  };
}

/** The stable reason a family could not be read: a short code, never a message. */
export function unreadableReason(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const code = /^Invalid (?:character document|combat state): ([a-z0-9-]{1,40})$/.exec(
    message
  )?.[1];
  return code ?? "threw";
}

export async function digestFamily(
  parent: RawMap,
  combat: unknown
): Promise<SheetDigest> {
  const run = await loadEngine();
  let doc: StoredSheet;
  try {
    // A fixed id: the derived sheet never depends on which document it came from.
    doc = await run.hydrateStoredCharacter("sheet", parent, combat ?? null);
  } catch (error) {
    return { unreadable: unreadableReason(error) };
  }
  try {
    const derived = derivedSections(run, doc);
    const sections = Object.fromEntries(
      SECTIONS.map((section) => [section, hashOf(derived[section])])
    ) as Record<Section, string>;
    return { sheet: hashOf(sections), sections };
  } catch {
    return { unreadable: "derive-threw" };
  }
}

// ── The stored sheets on disk ─────────────────────────────────────────────────

/** One stored Firestore document: its path and its data. */
export interface StoredDocument {
  path: string;
  data: Record<string, unknown>;
}

export interface Family {
  /** The parent document's path: `users/<uid>/characters/<id>`. */
  key: string;
  parent: Record<string, unknown>;
  combat: Record<string, unknown> | undefined;
}

const PARENT = /^users\/[^/]+\/characters\/[^/]+$/;
const CHILD = /^(users\/[^/]+\/characters\/[^/]+)\/combat\/state$/;

/** Parents with their `combat/state` child, by path; other documents are ignored. */
export function familiesOf(documents: readonly StoredDocument[]): Family[] {
  const children = new Map<string, Record<string, unknown>>();
  for (const { path, data } of documents) {
    const parent = CHILD.exec(path)?.[1];
    if (parent) children.set(parent, data);
  }
  return documents
    .filter(({ path }) => PARENT.test(path))
    .map(({ path, data }) => ({ key: path, parent: data, combat: children.get(path) }))
    .sort((a, b) => compareText(a.key, b.key));
}

function isStoredDocument(value: unknown): value is StoredDocument {
  return isRecord(value) && typeof value.path === "string" && isRecord(value.data);
}

/** Every `*.json` file in `directory`: one stored document `{path, data}` or a list of
 *  them (a fixture family, or a whole collection-group dump). */
export async function readStoredDocuments(directory: string): Promise<StoredDocument[]> {
  const files = (await readdir(directory)).filter((f) => f.endsWith(".json")).sort();
  const documents: StoredDocument[] = [];
  for (const file of files) {
    // A file is named by its index, never by its name or a parse message: a live
    // dump's names and contents carry ids and values.
    const place = `file #${files.indexOf(file) + 1}`;
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(join(directory, file), "utf8"));
    } catch {
      throw new TypeError(`${place} is not readable JSON`);
    }
    const list: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of list) {
      if (!isStoredDocument(item)) throw new TypeError(`${place} holds a non-document`);
      documents.push(item);
    }
  }
  return documents;
}

export async function digestDocuments(
  documents: readonly StoredDocument[],
  composed: boolean
): Promise<Digest> {
  const sheets: Record<string, SheetDigest> = {};
  for (const family of familiesOf(documents))
    sheets[family.key] = await digestFamily(family.parent, family.combat);
  return { format: DIGEST_FORMAT, composed, sheets };
}

// ── The comparison ────────────────────────────────────────────────────────────

export interface Comparison {
  sheets: number;
  /** Sheets read on both sides, so their sections were compared. */
  compared: number;
  /** Compared sheets with no section moved. */
  unchanged: number;
  /** Sheet → the sections whose hash moved. */
  changed: Record<string, Section[]>;
  onlyBefore: string[];
  onlyAfter: string[];
  /** Sheets unreadable on at least one side, with each side's reason (null: read). */
  unreadable: Record<string, { before: string | null; after: string | null }>;
}

export function parseDigest(value: unknown): Digest {
  if (!isRecord(value) || value.format !== DIGEST_FORMAT || !isRecord(value.sheets))
    throw new TypeError(`not a ${DIGEST_FORMAT} file`);
  if (typeof value.composed !== "boolean")
    throw new TypeError("digest has no composed flag");
  return value as unknown as Digest;
}

export function compareDigests(before: Digest, after: Digest): Comparison {
  if (before.composed !== after.composed)
    throw new Error(
      `composed: before ${String(before.composed)}, after ${String(after.composed)}. ` +
        "Digest both sides with the pack linked, or both without it."
    );
  const keys = [
    ...new Set([...Object.keys(before.sheets), ...Object.keys(after.sheets)]),
  ].sort(compareText);
  const result: Comparison = {
    sheets: keys.length,
    compared: 0,
    unchanged: 0,
    changed: {},
    onlyBefore: [],
    onlyAfter: [],
    unreadable: {},
  };
  for (const key of keys) {
    const a = before.sheets[key];
    const b = after.sheets[key];
    if (!a) {
      result.onlyAfter.push(key);
      continue;
    }
    if (!b) {
      result.onlyBefore.push(key);
      continue;
    }
    if ("unreadable" in a || "unreadable" in b) {
      result.unreadable[key] = {
        before: "unreadable" in a ? a.unreadable : null,
        after: "unreadable" in b ? b.unreadable : null,
      };
      continue;
    }
    result.compared += 1;
    const moved = SECTIONS.filter(
      (section) => a.sections[section] !== b.sections[section]
    );
    if (moved.length === 0) result.unchanged += 1;
    else result.changed[key] = moved;
  }
  return result;
}

/** True unless every sheet was read and compared on both sides with no section
 *  moved: a sheet unreadable even on both sides is not a pass. */
export function hasChanges(comparison: Comparison): boolean {
  return comparison.unchanged !== comparison.sheets;
}

/** The named report: which sheet, which sections. For fixtures and owner-only runs. */
export function namedReport(comparison: Comparison): string {
  const lines = [
    `derived sheets: ${comparison.sheets}, compared ${comparison.compared}, unchanged ${comparison.unchanged}, ` +
      `changed ${Object.keys(comparison.changed).length}, only before ${comparison.onlyBefore.length}, ` +
      `only after ${comparison.onlyAfter.length}, unreadable ${Object.keys(comparison.unreadable).length}`,
  ];
  for (const [key, sections] of Object.entries(comparison.changed))
    lines.push(`changed      ${key}: ${sections.join(", ")}`);
  for (const key of comparison.onlyBefore) lines.push(`only before  ${key}`);
  for (const key of comparison.onlyAfter) lines.push(`only after   ${key}`);
  for (const [key, { before, after }] of Object.entries(comparison.unreadable))
    lines.push(
      `unreadable   ${key}: before ${before ?? "read"}, after ${after ?? "read"}`
    );
  return `${lines.join("\n")}\n`;
}

export interface CountsReport {
  sheets: number;
  compared: number;
  unchanged: number;
  changed: number;
  onlyBefore: number;
  onlyAfter: number;
  /** Sheets unreadable before / after, and those whose readability or reason moved. */
  unreadableBefore: number;
  unreadableAfter: number;
  unreadableChanged: number;
  /** Section → sheets whose section moved (every section listed, zeros included). */
  bySection: Record<Section, number>;
}

/** The counts-only report for live sheets: numbers only, never a key, a hash, a
 *  reason or a value. */
export function countsReport(comparison: Comparison): CountsReport {
  const unreadable = Object.values(comparison.unreadable);
  const bySection = Object.fromEntries(SECTIONS.map((s) => [s, 0])) as Record<
    Section,
    number
  >;
  for (const sections of Object.values(comparison.changed))
    for (const section of sections) bySection[section] += 1;
  return {
    sheets: comparison.sheets,
    compared: comparison.compared,
    unchanged: comparison.unchanged,
    changed: Object.keys(comparison.changed).length,
    onlyBefore: comparison.onlyBefore.length,
    onlyAfter: comparison.onlyAfter.length,
    unreadableBefore: unreadable.filter((u) => u.before !== null).length,
    unreadableAfter: unreadable.filter((u) => u.after !== null).length,
    unreadableChanged: unreadable.filter((u) => u.before !== u.after).length,
    bySection,
  };
}
