/**
 * Campaign & Session Types
 *
 * Defines the shape of campaign documents and related data
 * stored in Firestore.
 */

import type { TableRulesOverrides } from "@/lib/table-rules";
import type { CampaignClock } from "@/lib/play/clock";
import type {
  CreatureType,
  CurrencyUnit,
  HomebrewMonsterMechanics,
  MonsterConditionImmunity,
  QualifiedDefense,
  QualifiedDefenseNote,
} from "@/data/types";
import type { DamageType } from "@/types/damage";
import type { PortraitCrop, ClassEntry } from "@/types/character";
import type { NonEmptyString } from "@/lib/non-empty-string";
import type { RaceId } from "@/types/ids";
import type { CombatChronicleEvent } from "@/types/combat-chronicle";
import type { CombatEffectOp } from "@/types/combat-effect";

// ============================================================
// Campaign Document
// ============================================================

/**
 * D29 — a DENORMALIZED snapshot of a member's attached character, written into
 * the campaign doc by that member (rules deny reading another member's character
 * doc). A snapshot, not live — refreshed when the member re-attaches.
 */
export interface MemberCharacterSnapshot {
  /** The hero's display name — a {@link NonEmptyString} (built through the snapshot
   *  builder, which derives it from the already-non-empty `character.name`), so a
   *  party-member snapshot can NEVER carry an empty name. */
  name: NonEmptyString;
  /**
   * LEGACY pre-localized identity line (e.g. "Elf · Bard 9"). It froze in whatever
   * language wrote it and never followed a language switch, so new writes store the
   * structured slugs below and localize at render via `CharacterIdentityLine`. Kept
   * only as a read-time fallback for snapshots written before that change.
   */
  summary?: string;
  /** Stable {@link RaceId} (e.g. "elf") — localized reactively at render via
   *  `localizeRaceName`. Never a display name (golden rule 7). */
  race?: RaceId;
  /**
   * R4 — the character's `classes[]` breakdown (ids + levels), the source of truth
   * for the party identity line + total level. New writes carry this; the legacy
   * `class`/`subclass`/`level` below are a read-fallback for OLD snapshots written
   * before R4 (a denormalized cross-doc cache, refreshed on the member's next save).
   */
  classes?: ClassEntry[];
  /** pre-R4 snapshot fallback — English class name (e.g. "Bard"). */
  class?: string;
  /** pre-R4 snapshot fallback — subclass srdId / English name. */
  subclass?: string;
  /** pre-R4 snapshot fallback — total level. Use classes[]. */
  level?: number;
  ac?: number;
  hpMax?: number;
  /** The character's portrait (Storage URL + CSS crop) so the party shows the HERO's
   *  face, not just an initial. Null/absent → the character's tinted-initial fallback. */
  portraitUrl?: string | null;
  portraitCrop?: PortraitCrop | null;
  /** The passive scores the party reads (the sheet's own derivation); absent on a
   *  card written before they were added, until the member's next save. */
  passives?: { perception: number; investigation: number; insight: number };
}

// ============================================================
// Encounter / group-initiative tracker (DM tool)
// ============================================================

/**
 * One combatant in the DM's encounter tracker — a discriminated union on `kind`.
 *
 * A `pc` is a PURE REFERENCE (uid + character id), NOT a copy of the hero's statline:
 * its name / AC / HP / conditions / initiative / identity are read LIVE from the
 * player's character doc + its `combat/state` subdoc at render time (single source of
 * truth — golden rule 6). A `monster` IS genuine encounter-owned state (the DM types
 * it; it lives nowhere else), so it carries its own facts. NO localized display
 * strings live here (golden rule 7): `conditions` is an array of stable
 * condition IDs. The ONLY free string is a monster's `name` (user content the DM
 * types) — a PC's name is resolved live from its doc, never stored here.
 */
export type EncounterCombatant = EncounterPc | EncounterMonster;

/** Serializable defense facts copied when a monster template enters an encounter.
 * They are encounter-owned defaults: the DM may override the applied result, and a
 * later bestiary correction never rewrites an active fight. */
export interface CombatDefenseSnapshot {
  damageVulnerabilities?: DamageType[];
  damageResistances?: DamageType[];
  damageImmunities?: DamageType[];
  conditionImmunities?: MonsterConditionImmunity[];
  /** Conditional defenses are surfaced for table adjudication; they are never
   * silently applied without the table declaring that the qualifier is satisfied. */
  qualifiedDefenses?: Array<QualifiedDefense | QualifiedDefenseNote>;
}

/** Fields shared by every combatant regardless of kind. */
interface EncounterCombatantBase {
  /** Stable per-encounter id (PC: `pc-<memberUid>`; monster: `monster-<n>`). */
  id: string;
  /**
   * DM-only "hidden combatant" flag — an ambush the DM stages before revealing it.
   * Filtered out of every non-DM view; absent/`false` = visible to all.
   */
  hidden?: boolean;
}

/**
 * A player character at the table — a PURE REFERENCE, never a copy. Every displayed
 * stat (name · AC · current/max HP · temp · conditions · initiative · race · classes ·
 * portrait) is derived LIVE from the member's character doc + `combat/state` subdoc by
 * the feature-layer view selector (`encounter-view.ts`), so the encounter never holds
 * a second, drifting copy of a fact the sheet already owns.
 */
export interface EncounterPc extends EncounterCombatantBase {
  kind: "pc";
  /** The owning member's uid (the combatant id stem + the live-read key). */
  memberUid: string;
  /** The attached character's id (the live-read key + sheet cross-reference). */
  characterId: string;
}

/**
 * A monster/NPC the DM adds. UNLIKE a PC, this IS genuine encounter-owned state: one
 * combatant is one independently targetable creature with one scalar HP record.
 */
export interface EncounterMonster extends EncounterCombatantBase {
  kind: "monster";
  /** Table allegiance, independent of creature kind. NPC allies use the exact same
   * combatant model and automation as enemies; omission denotes enemy. */
  side?: "ally" | "enemy";
  /** User content — the monster/NPC name the DM types (never an SRD label). */
  name: string;
  /**
   * OPTIONAL reference to the bestiary statblock this creature was seeded from
   * (`MonsterStatBlock.id`, e.g. "goblin-warrior") — set by the encounter picker,
   * absent on hand-typed monsters and every pre-picker doc (additive-only; live
   * fixtures load unchanged). DISPLAY-ONLY: it powers the DM statblock disclosure,
   * resolved at render via `getMonster(srdId)` behind the lazy `monster` catalogue
   * gate; a stale/unknown id degrades to a quiet empty state (the getBeast-undefined
   * precedent), NEVER an error. It is never a mechanics source and never overrides
   * the stored AC/HP/name (which remain the encounter-owned truth the DM may
   * edit). `name` stays genuine user content — pre-filled from the localized
   * monster name at add time, renameable after (golden rule 7).
   */
  srdId?: string;
  /**
   * The library entry id of the homebrew monster this creature was added from —
   * the homebrew twin of `srdId`: its stat block resolves from the DM's library
   * (`homebrewMonsterLookup`), and a deleted entry degrades to no stat block.
   * READER FIRST: parsed since this field existed; nothing writes it until a deploy
   * carrying the reader is live (older clients reject unknown monster keys).
   */
  homebrewId?: string;
  /** Armor Class (informational; the DM may edit). */
  ac: number;
  /** The DM's walking-speed override in feet (e.g. after the Slow weapon mastery).
   *  Absent = the stat block's printed walking speed; a whole number in
   *  `[0, MONSTER_SPEED_MAX_FT]` (`@/lib/monster-speed`). */
  speed?: number;
  /** Typed initiative (no dice — the DM enters it); `null` = not yet entered. */
  initiative: number | null;
  /** Active conditions as stable condition IDS (never localized names). */
  conditions: string[];
  /** The sole HP home for this creature. Every value is a non-negative integer;
   * `current` is clamped to `max`, and Temporary HP never stack. */
  hp: { current: number; temp: number; max: number };
  /** Stable identity of the batch this creature was added with. Creatures in the same
   * batch share the DM-entered initiative by default but remain independently targetable,
   * damageable, conditionable, renameable, and removable. Absent for a lone creature and
   * a creature added alone. */
  groupId?: string;
  /** One-based label within `groupId` (Goblin 1, Goblin 2, …). */
  groupIndex?: number;
  /** Original batch size, used only to disambiguate otherwise-identical display names. */
  groupSize?: number;
  /**
   * DM-only "reveal exact HP" flag (CARD-5). By default players see only a qualitative
   * HP BAND (Healthy / Bloodied / Near Death) derived from current/max — never the
   * number. With `revealed` set, players read the EXACT current/max for this monster.
   * The DM/admin always sees the exact number regardless; omission means band-only.
   */
  revealed?: boolean;
  /**
   * DM-only free-text notes — tactics, legendary-resistance tally, spell list,
   * motivations, whatever the DM wants to jot. Plain text (no structure imposed).
   * Omission means no notes; only ever written/read inside the DM disclosure.
   */
  notes?: string;
  /**
   * XP value of this creature (SRD Step 3 — "every creature has an XP value
   * in its stat block"), seeded at ADD time: picker path = `monsterXp(statblock)`; custom
   * path = `xpForCr(chosen CR)`; ABSENT when unknown (for example, a custom monster with
   * no CR) — the DM budget readout then reports the creature as un-costed, never
   * guesses. A genuine harmless `xp: 0` (a CR-0 statblock) is a valid COSTED value, not
   * "unknown" (existence, never truthiness, decides).
   *
   * ENCOUNTER-OWNED like `ac`/`hp`: the statblock is a SEED, not a live source — a
   * later corpus CR correction does NOT retro-update existing encounter docs (accepted,
   * identical to the stale-`ac` hazard; there is no reconciliation because no reader
   * treats the statblock as live). The lair toggle (§D.5) rewrites it between the base
   * and `xpInLair` prints.
   */
  xp?: number;
  /**
   * The creature type (2024 identity noun), seeded at ADD time: picker path = the
   * statblock `type`; custom path = the DM's chosen type (or absent for a stat-less
   * improv NPC). ENCOUNTER-OWNED like `ac`/`xp` — it carries the monster's identity
   * on the combatant WITHOUT the lazy bestiary corpus.
   */
  creatureType?: CreatureType;
  /**
   * A custom combatant's uploaded portrait, copied from its library template so every
   * viewer reads the same art. Database monsters leave these fields absent and resolve
   * canonical art live from `srdId`. `portraitUrl` is the Firebase Storage download URL
   * (`users/{uid}/portraits/monster-*.jpeg`); `portraitCrop` frames it.
   */
  portraitUrl?: string;
  portraitCrop?: PortraitCrop;
  /** Defenses seeded from the statblock/custom template for deterministic damage math. */
  defenses?: CombatDefenseSnapshot;
  /** Held Bardic Inspiration die granted during this encounter. */
  bardicInspirationDie?: string;
  /** Held Heroic Inspiration for non-PC combatants. PCs read combat/state. */
  heroicInspiration?: boolean;
  /**
   * Spent limited uses of the stat block, keyed by `monsterLimitedUses` keys
   * (`<section>:<entryId>` for a Recharge or N/Day entry, `legendary` for the
   * legendary action pool). Absent or missing key = nothing spent.
   */
  spent?: Readonly<Record<string, number>>;
  /**
   * The spell id the monster is concentrating on (SRD Concentration), set when it
   * casts a Concentration spell from its stat block. Absent = not concentrating.
   * READER FIRST: parsed since this field existed; nothing writes it until a deploy
   * carrying the reader is live (older clients reject unknown monster keys).
   */
  concentration?: string;
}

/**
 * A REUSABLE custom monster the DM authors once and re-adds to any encounter — the
 * 5th account-level {@link import("@/lib/library").LibraryEntry} kind ("custom IS the
 * library"). It is a TEMPLATE: the identity facts of one creature MINUS every
 * per-encounter play value (`hp`, `initiative`, `conditions`, the
 * `count`, the turn/reveal/hidden flags), which the encounter re-seeds at add time
 * (`customMonsterToInput`). Stored in the library doc, capped by
 * `FREE_TIER_LIMITS.libraryEntries`.
 *
 * IDs / user content only (golden rule 7): `name` + `notes` are the DM's free strings;
 * `creatureType`/`cr` are ids the picker binds to. The portrait is the DM's uploaded
 * art, kept WITH the template so a re-added custom monster keeps its face (Part B).
 */
export interface CustomMonster {
  /** User content — the monster/NPC name the DM types (the library identity key). */
  name: string;
  /** Armor Class (informational; the DM may edit per encounter after adding). */
  ac: number;
  /** Maximum hit points used to seed a creature's encounter HP record. */
  maxHp: number;
  /** The creature type id (2024 identity noun) — the monster's identity type;
   *  absent for a stat-less improv NPC. */
  creatureType?: CreatureType;
  /** Challenge Rating as its stringified number ("0.25", "5"); seeds the encounter XP
   *  via `xpForCr` at add time and re-shows in the edit form. Absent → un-costed. */
  cr?: string;
  /** Optional DM free-text notes carried onto the added combatant. */
  notes?: string;
  /** The DM's uploaded portrait (`users/{uid}/portraits/monster-{entryId}.jpeg`) +
   *  its crop frame; absent → the tinted-initial fallback. Kept WITH the template. */
  portraitUrl?: string;
  portraitCrop?: PortraitCrop;
  /** Optional homebrew defenses; omitted means none. Stable ids only. */
  defenses?: CombatDefenseSnapshot;
  /**
   * The structured stat block, in the catalogue's own shape (attacks, saves,
   * limited uses, legendary actions, spellcasting, trait facts, Multiattack) —
   * each entry structured or written as text. Read only through
   * `homebrewMonsterStatBlock` (`lib/homebrew-monsters.ts`), which conforms each
   * field and leaves out of play what it rejects. Every library reader since
   * v0.25.0 passes it through untouched; absent on a text-only template.
   */
  mechanics?: HomebrewMonsterMechanics;
}

/**
 * The live encounter on a campaign — null/absent when no encounter is running.
 * Persisted on the campaign doc so leaving + returning to the hub resumes mid-combat.
 * Round-based (a plain counter, never a Timestamp) so the read boundary needs no
 * date normalization.
 */
/** Why a fight ended: all enemies down, a rest, an idle hour, or by hand. */
export type EncounterEndReason = "enemies-defeated" | "rest" | "idle" | "manual";

export interface EncounterEnded {
  reason: EncounterEndReason;
  at: number;
}

export interface EncounterClock {
  startedAt: number;
  lastActivityAt: number;
  turnStartedAt: number;
  /** A turn has been passed: from then on a late roll no longer takes the top. */
  turnsBegun: boolean;
}

/** One player line the DM's screen applied (`EncounterState.playerHits`). */
export interface PlayerHitMark {
  /** The session line's id (`pc:<characterId>:<entryId>`). */
  line: string;
  /** The fight's beats the hit added (empty when it changed nothing). */
  beats: string[];
  /** The player took the line back and its beats were reversed. */
  retracted?: true;
}

export interface EncounterState {
  /** Every combatant at the table (PC refs + individual creatures), insertion order. */
  combatants: EncounterCombatant[];
  /** First unallocated monster ordinal. This high-water mark only moves forward, so
   * removing a creature can never make a later creature reuse its identity. */
  nextMonsterOrdinal: number;
  /** Combat round, starts at 1; increments when the turn order wraps. */
  round: number;
  /**
   * Whose turn it is — a STABLE combatant id (not a sort index). Initiative is read
   * LIVE for PCs, so the sorted order can reorder between renders; an id pointer keeps
   * "current turn" pinned to the SAME combatant regardless. `null` = no current turn:
   * either an empty table OR the "gathering initiative" phase at the start of a fresh
   * encounter (the DM presses "Begin turns" to point it at the top of the live order).
   */
  currentCombatantId: string | null;
  /**
   * The FROZEN turn order — combatant ids in the sequence turns proceed, snapshotted
   * ONCE when the DM presses "Begin turns" ({@link "@/lib/play/encounter".beginEncounterTurns}).
   *
   * This is the SINGLE HOME of "what order do turns take" (the disease it cures: the
   * order used to be recomputed LIVE at every caller from each member's
   * initiative-gated `combat/state` subdoc — which the sheet cannot even read for its
   * peers — so the order diverged per surface and the turn wrapped every advance).
   * Frozen on the encounter doc, every surface (sheet · hub · pip) and every advance
   * read the IDENTICAL order with NO cross-member reads. `advanceTurn`/`prevTurn` step
   * THIS array (never a fresh live sort), so a mid-fight PC initiative change can't
   * silently re-target the current turn (RAW: the order locks once combat starts; the
   * DM owns every reorder). Includes HIDDEN combatants — hidden is a DISPLAY filter,
   * never a turn-order filter, so a staged ambush still takes its turn.
   *
   * Absent or empty means "turns not begun yet" (the gathering phase), so a fresh
   * {@link "@/lib/play/encounter".startEncounter} leaves it unset. A member advancing
   * the turn writes ONLY `{currentCombatantId, round}` (never `order`), so the frozen
   * order stays DM-only by construction (firestore.rules `turnFieldsOnlyChanged`).
   */
  order?: string[];
  /** Alert's Initiative Swap choices made while initiative is gathering. Each source
   *  is an Alert-bearing PC and each target is a willing ally; the view applies the
   *  swaps over the current live initiative order, then `beginEncounterTurns` freezes
   *  the resulting ids. Explicit encounter state keeps raw d20 rolls untouched and
   *  lets the DM correct or remove a table decision before turns begin. */
  initiativeSwaps?: Array<{ sourceId: string; targetId: string }>;
  /**
   * Second turns in round 1 (Thief's Reflexes), set by the DM's Begin turns: `id` acts
   * again just before `beforeId` (`null` = at the round's end). `started` turns true
   * when the turn pointer reaches that second turn, which is how a pointer on `id`
   * tells the first turn from the second. Additive: older clients ignore it and step
   * the plain order. See `@/lib/play/extra-turns`.
   */
  extraTurns?: Array<{ id: string; beforeId: string | null; started?: boolean }>;
  /**
   * Who rides whom (SRD Mounted Combat): `mountId` carries `riderId`; `controlled`
   * when the mount accepts the rider's control (it acts right after the rider, with
   * Dash, Disengage or Dodge only). An ENCOUNTER key, never a monster key: older
   * readers keep unknown encounter keys but reject unknown monster keys. Read through
   * `mountLinks` (`@/lib/play/mounts`), which drops a stale or malformed link.
   * READER FIRST: nothing writes it until the Play UI wires `mountCreature`.
   */
  mounts?: Array<{ mountId: string; riderId: string; controlled: boolean }>;
  /**
   * Who summoned whom: `summonId` shares `casterId`'s Initiative count and acts right
   * after it (Summon Dragon, Staff of the Python). An ENCOUNTER key, never a monster
   * key, for the same reason as `mounts`. Read through `summonLinks`
   * (`@/lib/play/summon-initiative`), which drops a stale or malformed link.
   * READER FIRST: nothing writes it until the encounter UI wires `linkSummon`.
   */
  summons?: Array<{ summonId: string; casterId: string }>;
  /**
   * The per-encounter identity STAMP, set once at {@link startEncounter} (a monotonic
   * `Date.now()`). Identifies ONE fight across surfaces — the pip's "most recently
   * started" default when the viewer is in several fights, and the debounced writer's
   * same-fight guard (B04). (It is no longer an initiative-invalidation gate: PC rolls
   * live in the campaign's `encounterInit` table, which the DM resets atomically with
   * starting a fight.) Required: every encounter is started through `startEncounter`.
   */
  epoch: number;
  /**
   * The players' logged hits on monsters the DM's screen has applied this fight
   * (#1628): each session line once, with the beats it added (the player's take-back
   * reverses them). Present, even empty, only on a fight started since the DM's
   * screen applies them, so a fight running before never replays a hit the DM
   * already typed by hand. Written by the DM's device inside the fight's transaction.
   */
  playerHits?: PlayerHitMark[];
  /** Lifecycle marker (only "active" today; ending the encounter clears the field). */
  status: "active";
  /**
   * When the fight started, when anything last happened and when the current turn
   * began (ms since epoch), and whether a turn has been passed yet. It lets combat
   * start on the first initiative roll and never block: a stalled turn can be passed
   * by anyone, and an hour with nothing happening ends the fight. Written by any
   * member (a roll, a turn passed), so a malformed value reads as absent; absent on
   * a fight started before it existed. See `@/features/campaigns/encounter-lifecycle`.
   */
  clock?: EncounterClock;
  /**
   * In a fight a roll started (one with a `clock`): each PC's initiative total the order
   * was sorted by, by combatant id, so a creature that joins later takes its place by
   * initiative (`lifecycleOrdered`). A creature's own is `EncounterMonster.initiative`.
   * Additive; a client that predates it ignores it.
   */
  initiatives?: Record<string, number>;
  /**
   * The fight is over but kept, so ending it is never a disaster (owner,
   * 2026-10-24): it says why and when, reopening removes it, and the next initiative
   * roll starts a fresh fight. Absent while the fight goes on.
   */
  ended?: EncounterEnded;
  /**
   * THE COMBAT CHRONICLE feed — the factual, structured log the DM's tracker edits
   * accumulate over the fight ({@link CombatChronicleEvent}: ids + numbers only, never
   * a localized string — golden rule 7). EPHEMERAL: it rides the SAME debounced
   * encounter writer (no new write cadence), survives a reload, and is DROPPED when the
   * encounter clears at "End encounter", where the DM renders it to ONE Chronicle
   * chapter (the single persisted Chronicle write per fight). Absent/empty means no
   * events logged yet. DM-authored only (the emit seams are DM-gated;
   * firestore.rules keep the whole `encounter` structure DM-write-only).
   */
  events?: CombatChronicleEvent[];
  /** Legacy queue of reviewed effects aimed at a PC (last appended by v0.23.1). No
   * client reads or drains it any more (#1215); the key stays so a stored campaign that
   * still holds one loads, and the Firestore rule keeps it append-only. */
  memberEffects?: MemberCombatEffect[];
  /** Append-only source of truth for standing, target-bound combat effects. */
  effectOps?: CombatEffectOp[];
  /**
   * The campaign roster creatures in this fight (edge-case M19), by monster id: each
   * joined by its roster id, so its Hit Points go back to the entry when the fight
   * ends. Kept on the encounter, never on the monster: the v0.25 reader rejects a
   * monster with an unknown key but passes unknown encounter keys through.
   */
  rosterLinks?: Record<string, string>;
  /**
   * The canonical shared-combat engine layer for THIS fight (a schema-4
   * `SharedMaterialState`): the action journal, mechanic occurrences
   * (condition facts with end rules), ordinal allocators, turn economies and
   * the material timeline — everything ONLY the engine owns. Written by the
   * engine command boundary (`encounter-world-command.ts`) in the same motion
   * as the mirrored legacy fields; re-proved FAIL-CLOSED at every read by
   * `encounterWorldState` (`src/lib/encounter-world-store.ts`), which overlays
   * the encounter-owned facts (membership, hp, AC, round/turn) on top. Typed
   * `unknown` deliberately: the ONLY reader is that fail-closed parser, and
   * no surface may reach into it unproven. Absent until the first engine
   * action of a fight; dropped with the whole field at "End encounter".
   */
  world?: unknown;
}

export type MemberCombatEffect =
  | {
      id: string;
      targetId: string;
      kind: "damage" | "healing" | "temp-hp";
      amount: number;
    }
  | {
      id: string;
      targetId: string;
      kind: "condition";
      conditionId: string;
      active: boolean;
    };

export interface CampaignDoc {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  dmUid: string;
  members: string[];
  memberDetails: Record<
    string,
    {
      displayName: string;
      /** The member's Google account photo (written at create/join). The party shows
       *  it for a member who has NOT attached a character; null/absent → their tinted
       *  initial. (When a character IS attached, the party shows the hero portrait.) */
      photoURL?: string | null;
      characterId: string | null;
      role: "dm" | "player";
      /** D29 — the attached character's denormalized snapshot (see
       *  {@link MemberCharacterSnapshot}); null/absent until one is attached. */
      character?: MemberCharacterSnapshot | null;
      /** Aura of Protection the member's paladin publishes for the party (written by
       *  their own sheet: on change, plus a heartbeat); absent when it has none. */
      aura?: { bonus: number; reachFt: number; at: number };
    }
  >;
  status: "active" | "archived";
  inviteCode: string;
  /** Rules this table varies from RAW (`effectiveTableRules`); absent = RAW. */
  tableRules?: TableRulesOverrides;
  /** The table's game clock (`lib/play/campaign-clock.ts`): every member's sheet reads
   *  its time of day and countdowns from it. Absent: minute 0, no time of day set. */
  gameClock?: CampaignClock;
  treasury: CampaignTreasury;
  treasuryLog: TreasuryLogEntry[];
  /**
   * N4 — a custom campaign banner any member can upload + crop. The original is
   * stored once at quality in Storage (`campaigns/{id}/banner.jpeg`); `bannerCrop`
   * is the % rectangle (`{x,y,width,height}` of the original) the cropper produces
   * at 16:9. Null/absent → the bundled default banner art. The crop is shown two
   * ways from that ONE rectangle: the 16:9 list card (`.cmp-banner`) renders it
   * EXACTLY via the cover-fit PortraitImg, while the immersive full-window backdrop
   * honours BOTH its focal (`cropToBackgroundPosition`) AND its zoom (`cropZoomFactor`
   * → a `scale()` around the focal), so a tight crop frames the backdrop the same way
   * it frames the card. LIVE pre-16:9 docs may still carry a ~3:1 `bannerCrop`;
   * cover-fit renders them undistorted (centred on the focal, at their implied zoom).
   */
  bannerUrl?: string | null;
  bannerCrop?: PortraitCrop | null;
  /**
   * The live encounter / group-initiative tracker, rendered INLINE in the hub Party
   * section (no overlay) — an optional combat LAYER over the resting party dashboard.
   * OPTIONAL + additive — absent/null means no encounter is running, so the 6 live
   * fixtures and every pre-feature campaign doc keep loading unchanged. Only the DM
   * (or admin) writes its STRUCTURE (firestore.rules); every member reads it live, and
   * each PC's live combat state comes from the player's own `combat/state` subdoc.
   */
  encounter?: EncounterState | null;
  /**
   * THE ENCOUNTER-INITIATIVE TABLE (the initiative single source of truth) — each
   * member's RAW d20 initiative roll for the CURRENT encounter, keyed by member uid
   * (`uid → raw roll`; never the total — every consumer derives `total = roll +
   * engine bonus` at the edge). An absent key = that member has not rolled THIS
   * fight. Lives on the CAMPAIGN doc — the one document both writers are already
   * authorized on — so setting a PC's initiative never crosses a user boundary:
   *   - the DM/admin writes ANY row (the unconstrained `isDm()` update branch);
   *   - a member writes ONLY their own row (`firestore.rules`
   *     `encounterInitOwnEntryOnly()` — a map-diff scoped to their uid).
   * Every write is a per-key field-path `updateDoc` (`setEncounterInitiative`), so
   * concurrent rolls COMPOSE (offline-queueable, never a whole-map clobber); the
   * DM's debounced whole-`encounter` structural writer never touches this SIBLING
   * field, so a mid-gathering monster edit can never wipe a player's roll. The DM
   * RESETS it to `{}` atomically with starting a fight (`persistStartEncounter`) —
   * the per-fight invalidation that replaced the old per-character
   * `initiativeEpoch` stamp. OPTIONAL + additive — absent means "nobody rolled",
   * so every pre-feature campaign doc keeps loading unchanged. Monsters are
   * unaffected: a monster's typed initiative stays on its combatant (DM-only
   * structure).
   */
  encounterInit?: Record<string, number>;
  /** Per-encounter participation opt-out (`uid → true`). A player may change only their
   * own entry; the DM may also omit unrolled PCs when beginning turns. Reset with every
   * start/end, so an old skip never leaks into the next encounter. */
  encounterSkipped?: Record<string, boolean>;
  /**
   * DM-only kill switch for the invite link. OPTIONAL + additive — absent/`false`
   * means joins are OPEN; `true` INVALIDATES the invite: the `firestore.rules`
   * self-join path requires `joinsLocked != true`, so a leaked link stops admitting
   * new members WITHOUT rotating the code (the invite code IS the doc id, so a true
   * rotation would need a migration — this is the no-migration answer). Current
   * members are unaffected; the DM re-opens joins by clearing it. Only the DM/admin
   * writes it (the unconstrained `isDm()` update branch).
   */
  joinsLocked?: boolean;
  /** When the table meets next (epoch ms), set by the DM on the Live tab; absent/null
   *  means not fixed yet. Additive and optional: older docs simply have none. */
  nextSessionAt?: number | null;
}

export interface CampaignTreasury {
  pp: number;
  gp: number;
  ep: number;
  sp: number;
  cp: number;
}

export interface TreasuryLogEntry {
  amount: number;
  currency: CurrencyUnit;
  type: "add" | "remove";
  note: string;
  by: string;
  at: Date;
}

/** What sits in the chest: a catalogue item (SRD or pack id, as the bag stores it) or a
 *  free-text one. */
export type ChestItemRef = { srdId: string } | { custom: true; name: string };

/** Coins by denomination, only the ones present. */
export type CoinPurse = Partial<Record<CurrencyUnit, number>>;

/** One stack in the party's shared chest: `campaigns/{id}/chest/{chestItemId}`. */
export interface ChestItem {
  id: string;
  item: ChestItemRef;
  quantity: number;
  note?: string;
  addedBy: string;
  at: number;
}

/**
 * Coins and/or an item on their way into ONE player's sheet:
 * `campaigns/{id}/pickups/{pickupId}`. Nobody writes another player's sheet: the owner's
 * own sheet collects its pickups when it next loads (a share of split loot, an item taken
 * from the chest, loot kept "a me").
 */
export interface Pickup {
  id: string;
  ownerUid: string;
  coins?: CoinPurse;
  item?: ChestItemRef;
  quantity?: number;
  reason: "share" | "take" | "loot";
  by: string;
  at: number;
}

/** One line of «Chi ha preso cosa» for items: `campaigns/{id}/chestLog/{entryId}`. Coins
 *  stay in `treasuryLog`, which v0.25.0 renders. */
export interface ChestLogEntry {
  id: string;
  kind: "put" | "take" | "loot";
  by: string;
  at: number;
  item?: ChestItemRef;
  quantity?: number;
  coins?: CoinPurse;
  /** Where loot went. */
  to?: "me" | "chest" | "split";
}

/**
 * A shared campaign note — one document at `/campaigns/{campId}/notes/{noteId}`
 * (the doc id IS {@link SharedNote.id}). Stored per-note (NOT as an array on the
 * campaign doc) so the content-sharing soft-reveal can be enforced by
 * `firestore.rules` at the READ boundary: a non-DM member is served only notes
 * whose `dmOnly` is not `true`. Read via `subscribeToCampaignNotes`, written via
 * `setCampaignNote` / `deleteCampaignNote`.
 */
export interface SharedNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdBy: string;
  updatedAt: Date;
  /**
   * Content-sharing lens (SOFT model): when `true`, this note is HIDDEN from
   * players — `firestore.rules` denies a non-DM member the read entirely, so a
   * hidden note never reaches a player's client (server-enforced, not just a
   * render-level filter). Absent/`false` = visible to all members. Only the
   * DM/admin may set or clear it (the rules' write gate); a member may neither
   * author a hidden note nor reveal/hide one. The DM reveals on demand by clearing
   * the flag. Optional + additive: a note that omits it reads as visible.
   */
  dmOnly?: boolean;
}

// ============================================================
// Chronicle Document
// ============================================================

/** Single document at /campaigns/{campId}/chronicle/main */
export interface ChronicleDoc {
  /** Full markdown content (session-structured) */
  text: string;
  /** UID of last editor */
  lastEditedBy: string;
  /** Timestamp of last edit */
  lastEditedAt: Date;
  /** Version history, newest first: at most 10 entries and a UTF-8 byte budget
   *  (`capVersions` in chronicle-versions.ts) */
  versions: ChronicleVersion[];
}

export interface ChronicleVersion {
  timestamp: Date;
  editedBy: string;
  editedByName: string;
  textSnapshot: string;
}

// ============================================================
// Session Log Document
// ============================================================

/** /campaigns/{campId}/sessions/{sessId}.
 *  LEGACY, read-only fallback (2026-11-02): the play log (`sessionLogs/{id}`) is the one
 *  session record and holds the session's text. Build no new write on this doc. */
export interface SessionLogDoc {
  id: string;
  /** Session date (for listing) */
  date: Date;
  /** Session label: "Session 1", "Session 2" */
  label: string;
  /**
   * Shared one-line-or-more summary of what happened this session (D28) — what
   * the party did / found / where they left off. Markdown welcome. Distinct from
   * the Phase-6 per-participant `logs`; this is the at-a-glance "what happened".
   */
  notes: string;
  /** Whether a recap has been requested */
  recapRequested: boolean;
  recapRequestedBy: string | null;
  recapRequestedAt: Date | null;
  /** Logs from each participant, keyed by UID */
  logs: Record<
    string,
    {
      displayName: string;
      characterName: string;
      entries: Array<{ text: string; type: string; ts: number }>;
      notes: string;
      syncedAt: Date;
    }
  >;
  /** AI-generated recap draft (markdown) */
  generatedRecap: string | null;
  /** Whether recap has been saved to chronicle */
  addedToChronicle: boolean;
}
