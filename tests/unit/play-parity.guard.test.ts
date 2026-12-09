/**
 * Play parity guard: every prompt the classic sheet raises has an answer on the new
 * Play screen — the new-UI module that covers it, or «pending (owner)» with who owns
 * the new control. A classic prompt with no entry fails the test, so none can be
 * dropped silently when the new UI ships (release gate, 2026-11-09).
 *
 * The classic prompts are read from the code: every component function in
 * `src/features/character` named like a prompt (…Banner, …Prompt, …Picker, …Row,
 * …Popover, …Dialog, …Tray). Prompts that live in a store selector rather than a
 * component (direction's inventory) are listed by hand below.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Answer =
  // the new-UI module that covers it; `ownWay` names each engine module the classic
  // prompt uses that the new UI deliberately replaces, and why
  | { covered: string; ownWay?: Record<string, string> }
  | { partial: string; missing: string } // a mounted new-UI module covers part; what is not
  | { model: string; pending: string } // the headless model is ready; the control is not
  | { pending: string } // the owner of the new control still to build
  | { na: string }; // not a prompt (a display row): why

/** Component-level classic prompts, by function name. */
const COMPONENTS: Record<string, Answer> = {
  AddDefensePicker: { covered: "src/domains/play/ui/PlayDefenses.tsx" },
  // a bestiary-pool form (Shapechange) opens the classic picker, lazily, from here
  BestiaryFormPicker: { covered: "src/domains/play/ui/PlayPrompts.tsx" },
  BestiarySummonPicker: {
    partial: "src/domains/play/ui/PlayCompanions.tsx",
    missing:
      "choosing the bestiary creature of a bestiary-pick summon (Planar Ally, Planar Binding, Gate, Awaken)",
  },
  ChoiceRePicker: {
    partial: "src/domains/play/ui/PlayRestSummary.tsx",
    missing:
      "re-picking maneuvers, metamagic, invocations or weapon masteries outside a level-up",
  },
  ChoiceResistancePicker: { covered: "src/domains/play/ui/PlayDefenses.tsx" },
  ConcentrationSaveBanner: { covered: "src/domains/play/ui/PlayConcentrationSave.tsx" },
  ConcentrationSavePrompt: { covered: "src/domains/play/ui/PlayConcentrationSave.tsx" },
  DamageTray: { covered: "src/domains/play/ui/PlayTray.tsx" },
  DefenseRow: { na: "a display row of the sheet's defenses" },
  DyingBanner: { covered: "src/domains/play/ui/PlayDown.tsx" },
  FamiliarFormPicker: { covered: "src/domains/play/ui/PlayFamiliarPicker.tsx" },
  HitReactionBanner: { covered: "src/domains/play/ui/PlayHitReaction.tsx" },
  HpEditPopover: { covered: "src/domains/play/ui/PlayHp.tsx" },
  ItemResourceRailRow: { covered: "src/domains/play/ui/PlayLeft.tsx" },
  LogEntryRow: {
    covered: "src/domains/play/ui/PlayRight.tsx",
    ownWay: {
      "src/lib/action-log-style.ts":
        "the new log draws its lines with the new UI's own type marks and time",
    },
  },
  OffListReactionRow: { covered: "src/domains/play/ui/PlayReactionExtras.tsx" },
  PipRow: { na: "the death-save gems, a display of the track" },
  PromptedBanner: {
    na: "a scroll-into-view wrapper for the tracker's prompts, not a prompt",
  },
  ReadiedSpellRow: { covered: "src/domains/play/ui/PlayReactionExtras.tsx" },
  RollReactionDialog: { covered: "src/domains/play/ui/PlayCentre.tsx" },
  SoloRepeatSaveBanner: { covered: "src/domains/combat/ui/SoloRepeatSavePrompt.tsx" },
  SpeciesChoicesBanner: { covered: "src/domains/play/ui/PlaySpeciesChoices.tsx" },
  SummaryRow: { covered: "src/domains/play/ui/PlayRest.tsx" },
  TransformFormPicker: { covered: "src/domains/play/ui/PlayFormPicker.tsx" },
};

/** Store-level classic prompts (direction's inventory, 2026-11-09). */
const SELECTORS: Record<string, Answer> = {
  applyFirstRollTopUps: { covered: "src/domains/play/sheet-initiative-roll.ts" },
  resolveStartOfTurnRegen: { covered: "src/domains/play/ui/PlayTurnStart.tsx" },
  resolveRound1DamageDoubles: { covered: "src/domains/play/ui/PlayTurnStart.tsx" },
  toggleSurprise: { covered: "src/domains/play/ui/PlayCentre.tsx" },
  // Solo and campaign fights alike (a campaign fight on my turn); the extra-turn offer
  // and the Time Stop count are solo-only on the classic sheet too (the DM's turn
  // order steps an extra turn in a shared fight).
  maintenancePrompts: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  pendingWish: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  timeStopTurns: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  extraTurnOffer: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  standUp: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  soloEndTurn: { covered: "src/domains/play/ui/PlaySoloTurn.tsx" },
  concentrationDrop: { covered: "src/domains/play/ui/PlayConcentration.tsx" },
  critAtZero: { covered: "src/domains/play/ui/PlayDown.tsx" },
  deathSaveAdvantage: { covered: "src/domains/play/ui/PlayDown.tsx" },
  heldInspiration: { covered: "src/domains/play/ui/PlayInspiration.tsx" },
  afterHitOptions: { covered: "src/domains/play/ui/PlayAfterHit.tsx" },
  checkEntry: { covered: "src/domains/play/ui/PlayCheck.tsx" },
};

/**
 * The campaign screen's classic-only features (the #940 inventory), by the classic file
 * they live in: model ready on the new side, or still pending.
 */
const CAMPAIGN: Record<string, { classic: string; answer: Answer }> = {
  "Invite: share the link, lock joins": {
    classic: "src/features/campaigns/CampaignInvite.tsx",
    // «Copia invito» in the header; the lock in «Gestisci» (gap map row 33).
    answer: { covered: "src/domains/campaign/ui/ManageCampaignDialog.tsx" },
  },
  "Hand over the DM role, remove a member, delete the campaign": {
    classic: "src/features/campaigns/DmTools.tsx",
    // «Gestisci» hands over and removes (row 33); delete is on the campaigns list (row 31).
    answer: { covered: "src/domains/campaign/ui/ManageCampaignDialog.tsx" },
  },
  "The DM's party summary": {
    classic: "src/features/campaigns/PartySummary.tsx",
    // The DM's table on the Gruppo tab (gap map row 28).
    answer: { covered: "src/domains/campaign/ui/PartyTable.tsx" },
  },
  "Sessions: create, rename, delete": {
    classic: "src/features/campaigns/Sessions.tsx",
    // The header sets the next session (gap map row 32); the sessions list is not here.
    answer: {
      partial: "src/domains/campaign/ui/NextSessionDialog.tsx",
      missing: "creating, renaming and deleting the evenings",
    },
  },
  "Next session and «Last time»": {
    classic: "src/features/campaigns/LastTime.tsx",
    // The DM sets the next session from the header (gap map row 32).
    answer: {
      partial: "src/domains/campaign/ui/NextSessionDialog.tsx",
      missing: "«Last time»: the latest evening and its notes",
    },
  },
  "Rename the campaign": {
    classic: "src/features/campaigns/CampaignHubPage.tsx",
    // The name in «Gestisci» (gap map row 34).
    answer: { covered: "src/domains/campaign/ui/ManageCampaignDialog.tsx" },
  },
  "Campaign art": {
    classic: "src/features/campaigns/CampaignArtControl.tsx",
    // «Gestisci»: add, change, reframe or remove the picture (gap map row 34).
    answer: { covered: "src/domains/campaign/ui/BannerCropDialog.tsx" },
  },
  "Attach a character": {
    classic: "src/features/campaigns/Party.tsx",
    // Every member's own character from the Gruppo panel: attach, swap, let go (gap map
    // row 29 for the DM; parity checklist gap 2 for a player).
    answer: { covered: "src/domains/campaign/ui/DmpcControl.tsx" },
  },
  "Hide a creature, reveal its HP, ally or enemy, reorder the turns": {
    classic: "src/features/campaigns/party-encounter.tsx",
    answer: {
      // combat-lifecycle-io's hide/reveal writes are ready; the new Fight tab only honours them.
      pending: "direction: the control on screen",
    },
  },
  "Custom monsters": {
    classic: "src/features/campaigns/encounter-custom-monsters.tsx",
    // «Nuovo mostro», edit and delete in «Aggiungi mostri» (gap map row 17); the
    // portrait upload stays classic-only for now.
    answer: { covered: "src/domains/combat/ui/AddMonstersDialog.tsx" },
  },
  "End-of-fight write-up": {
    classic: "src/features/campaigns/party-chronicle.tsx",
    // The DM's «Fine scontro» opens it (coordinator, 2026-11-26: classic parity).
    answer: { covered: "src/domains/combat/ui/use-end-fight.tsx" },
  },
  "Chronicle editing, versions, .md download": {
    classic: "src/features/campaigns/Chronicle.tsx",
    answer: {
      model: "src/domains/chronicle/chronicle-editor.ts",
      pending: "direction: the control on screen",
    },
  },
  "A DM-run character in the fight; join or skip a fight": {
    classic: "src/features/campaigns/Party.tsx",
    // The Scontro tab: a hero (the DMPC too) sits out and comes back in, «Rientra» on the
    // dimmed line (inventory gap 20); the DMPC itself from the Gruppo panel.
    answer: { covered: "src/domains/combat/ui/FightTab.tsx" },
  },
};

const PROMPT_FUNCTION =
  /^(?:export )?function ([A-Z][A-Za-z]*(?:Banner|Prompt|Picker|Row|Popover|Dialog|Tray))\b/gm;

const PLAY_SCREEN = "src/domains/play/ui/PlayScreen.tsx";
const CAMPAIGN_SCREEN = "src/domains/campaign/ui/CampaignScreen.tsx";

const IMPORT =
  /(?:import|export)[^"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

/** Resolve one import specifier to a source file, or null for a package. */
function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = join(from.replace(/\/[^/]*$/, ""), spec);
  else return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const path = `${base}${ext}`;
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

/** Every source file imported, step by step, from `entry` (the entry included). */
function reachableFrom(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const next = resolveImport(file, m[1] ?? m[2] ?? "");
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return seen;
}

/** The new-UI controls (src/domains/…/ui) on the screen that import `model` directly. */
function usersOnScreen(model: string, screen: string): string[] {
  return [...reachableFrom(screen)].filter(
    (file) =>
      /^src\/domains\/[^/]+\/ui\//.test(file) &&
      [...readFileSync(file, "utf8").matchAll(IMPORT)].some(
        (m) => resolveImport(file, m[1] ?? m[2] ?? "") === model
      )
  );
}

/** Every classic prompt component, by name, with the file that defines it. */
function classicPrompts(dir: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      for (const [n, f] of classicPrompts(path)) if (!found.has(n)) found.set(n, f);
    } else if (/\.tsx$/.test(entry) && !/\.(test|stories)\.tsx$/.test(entry)) {
      for (const m of readFileSync(path, "utf8").matchAll(PROMPT_FUNCTION)) {
        if (m[1] && !found.has(m[1])) found.set(m[1], path);
      }
    }
  }
  return found;
}

function classicPromptNames(dir: string): Set<string> {
  return new Set(classicPrompts(dir).keys());
}

const NAMED_IMPORT = /^import\s+(type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/gm;
const TOP_LEVEL = /^(?:export )?(?:async )?(?:function|const|class) /gm;

/** The engine modules (src/lib, a domain's non-UI files) whose values the body of
 *  component `name` in `file` uses: what it does, beyond how it looks. */
function engineUsedBy(name: string, file: string): string[] {
  const src = readFileSync(file, "utf8");
  const start = src.search(new RegExp(`^(?:export )?function ${name}\\b`, "m"));
  TOP_LEVEL.lastIndex = start + 1;
  const next = TOP_LEVEL.exec(src);
  const body = src.slice(start, next ? next.index : src.length);
  const used = new Set<string>();
  for (const m of src.matchAll(NAMED_IMPORT)) {
    const mod = resolveImport(file, m[3] ?? "");
    if (m[1] || !mod) continue;
    if (!/^src\/lib\//.test(mod) && !/^src\/domains\/[^/]+\/(?!ui\/)/.test(mod)) continue;
    const names = (m[2] ?? "")
      .split(",")
      .map((n) => n.trim())
      .filter((n) => n && !n.startsWith("type "))
      .map((n) => n.split(/\s+as\s+/).at(-1) ?? n);
    if (names.some((n) => new RegExp(`\\b${n}\\b`).test(body))) used.add(mod);
  }
  return [...used];
}

describe("Play parity: every classic prompt has an answer on the new Play screen", () => {
  it("each classic prompt component is in the table", () => {
    const missing = [...classicPromptNames("src/features/character")].filter(
      (name) => !(name in COMPONENTS)
    );
    expect(
      missing,
      "add each to COMPONENTS: covered by a new-UI module, or pending"
    ).toEqual([]);
  });

  it("each covering module exists", () => {
    const answers = [...Object.values(COMPONENTS), ...Object.values(SELECTORS)];
    const gone = answers.flatMap((a) => {
      const path =
        "covered" in a
          ? a.covered
          : "partial" in a
            ? a.partial
            : "model" in a
              ? a.model
              : null;
      return path && !existsSync(path) ? [path] : [];
    });
    expect(gone).toEqual([]);
  });

  // A covering module must be on screen: imported, step by step, from the Play screen.
  it("each covering module is mounted on the Play screen", () => {
    const mounted = reachableFrom(PLAY_SCREEN);
    const answers = [...Object.values(COMPONENTS), ...Object.values(SELECTORS)];
    const offScreen = answers.flatMap((a) =>
      "covered" in a && !mounted.has(a.covered)
        ? [a.covered]
        : "partial" in a && !mounted.has(a.partial)
          ? [a.partial]
          : []
    );
    expect(offScreen).toEqual([]);
  });

  // «Covered» means the new UI does what the prompt does, not just that some module
  // is on screen (BestiarySummonPicker was listed as covered by the companions list,
  // which could not pick a creature): the covering module reaches every engine
  // module the classic prompt's body uses, or says which one it replaces and why.
  it("each covering module reaches the engine its classic prompt uses", () => {
    const where = classicPrompts("src/features/character");
    const short = Object.entries(COMPONENTS).flatMap(([name, a]) => {
      const file = where.get(name);
      if (!("covered" in a) || !file) return [];
      const reached = reachableFrom(a.covered);
      const missing = engineUsedBy(name, file).filter(
        (mod) => !reached.has(mod) && !(a.ownWay && mod in a.ownWay)
      );
      return missing.length > 0 ? [`${name}: ${missing.join(", ")}`] : [];
    });
    expect(
      short,
      "cover it for real, mark it partial with what is missing, or name it in ownWay"
    ).toEqual([]);
  });

  // A «pending» row goes stale when a mounted control starts using its model: the
  // 11-09 rows stayed pending after their controls shipped (re-inventory, #1228).
  it("no pending prompt's model is already used by a control on the Play screen", () => {
    const stale = Object.entries({ ...COMPONENTS, ...SELECTORS }).flatMap(([name, a]) =>
      "model" in a && usersOnScreen(a.model, PLAY_SCREEN).length > 0
        ? [`${name}: ${usersOnScreen(a.model, PLAY_SCREEN).join(", ")}`]
        : []
    );
    expect(
      stale,
      "mark these covered by the control, or say what is still missing"
    ).toEqual([]);
  });

  it("each store-level prompt still exists in the classic code, or is retired here", () => {
    const classic = ["src/features", "src/stores", "src/lib", "src/app"]
      .map((d) => grepTree(d))
      .join("\n");
    const named = [
      "applyFirstRollTopUps",
      "resolveStartOfTurnRegen",
      "resolveRound1DamageDoubles",
      "toggleSurprise",
      "maintenancePrompts",
      "pendingWish",
      "timeStopTurns",
      "extraTurnOffer",
      "standUp",
    ];
    expect(named.filter((n) => !classic.includes(n))).toEqual([]);
  });
});

function grepTree(dir: string): string {
  let out = "";
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out += grepTree(path);
    else if (/\.tsx?$/.test(entry) && !/\.test\./.test(entry))
      out += readFileSync(path, "utf8");
  }
  return out;
}

describe("Campaign parity: every classic-only feature has an answer", () => {
  it("each classic file still exists (a move updates the table)", () => {
    const gone = Object.values(CAMPAIGN).flatMap(({ classic }) =>
      existsSync(classic) ? [] : [classic]
    );
    expect(gone).toEqual([]);
  });

  it("each model or covering module exists", () => {
    const gone = Object.values(CAMPAIGN).flatMap(({ answer }) => {
      const path =
        "covered" in answer ? answer.covered : "model" in answer ? answer.model : null;
      return path && !existsSync(path) ? [path] : [];
    });
    expect(gone).toEqual([]);
  });

  // No campaign row is covered yet, so this holds trivially until the first one is.
  it("each covering module is mounted on the campaign screen", () => {
    const mounted = reachableFrom(CAMPAIGN_SCREEN);
    const offScreen = Object.values(CAMPAIGN).flatMap(({ answer }) =>
      "covered" in answer && !mounted.has(answer.covered) ? [answer.covered] : []
    );
    expect(offScreen).toEqual([]);
  });

  it("no pending feature's model is already used by a control on the campaign screen", () => {
    const stale = Object.entries(CAMPAIGN).flatMap(([name, { answer }]) =>
      "model" in answer && usersOnScreen(answer.model, CAMPAIGN_SCREEN).length > 0
        ? [`${name}: ${usersOnScreen(answer.model, CAMPAIGN_SCREEN).join(", ")}`]
        : []
    );
    expect(
      stale,
      "mark these covered by the control, or say what is still missing"
    ).toEqual([]);
  });
});
