/**
 * Shared steps for the release rehearsal. The emulator sandbox signs the browser in
 * as its DM (`owner@sandbox.dev`, a real Auth-emulator account); `?devActAs=<uid>`
 * presents a tab as a campaign member while the real token stays the DM's.
 */
import { execFileSync } from "node:child_process";
import { test as base, expect, type Page } from "@playwright/test";
import { visibleWithin } from "../e2e/visible-within";
import { devHeroName } from "../e2e/team-fixture";
import { SESSION_GAP_MS } from "../../src/lib/session-log/recorder";

/**
 * The rehearsal's `test`. When a test ends, passed or failed:
 * - the browser contexts it opened itself (a DM, a player) close. Playwright closes only
 *   the ones its fixtures made, so the next spec used to run beside every earlier spec's
 *   open tabs, still listening and writing;
 * - the sandbox campaign's fight, if one still runs, is removed on the emulator. The
 *   specs share one emulator and run in order: a fight one spec left open (failed before
 *   its end, or ended on screen with the write still on its way) ran into the next
 *   (CI, 2026-11-13). Every spec starts with no fight, whatever ran before it.
 */
export const test = base.extend<{ leaveTheTableClean: undefined }>({
  leaveTheTableClean: [
    async ({ browser }, use) => {
      const before = new Set(browser.contexts());
      await use(undefined);
      await Promise.all(
        browser
          .contexts()
          .filter((context) => !before.has(context))
          .map((context) => context.close())
      );
      await clearSandboxFight();
    },
    { auto: true },
  ],
});

export const SANDBOX_CAMPAIGN = "SANDBOX";
export const PLAYER_BARD = "dev-player-bard";

/** The sandbox heroes' names: the made-up ones the seed gives them (DEV_HERO_NAMES,
 *  `scripts/team-fixture.ts`), never a real player's character, so no CI log, trace or
 *  screenshot carries one. Empty without the pack. */
export const BARD_NAME = devHeroName("bard") ?? "";
export const BARD_FIRST = BARD_NAME.split(" ")[0] ?? "";
export const PALADIN_NAME = devHeroName("paladin") ?? "";

/** The emulator project's Firestore REST root (read-only checks; the writes are
 *  {@link startNewSitting}'s and the fixture's fight cleanup). */
const FIRESTORE =
  "http://127.0.0.1:8080/v1/projects/demo-d20folio/databases/(default)/documents";
const OWNER = { Authorization: "Bearer owner" };

/**
 * Make the sandbox campaign's next gesture open a new sitting of its session log, as
 * an evening played after a long pause does (`nextSessionId`): every stored sitting's
 * last write moves back past the gap. Lines already stored keep their own times. A
 * spec that reads one evening's report then reads only its own lines, whatever the
 * earlier specs of the same day recorded.
 */
export async function startNewSitting(): Promise<void> {
  const logs = `${FIRESTORE}/campaigns/${SANDBOX_CAMPAIGN}/sessionLogs`;
  const response = await fetch(`${logs}?pageSize=300&mask.fieldPaths=lastAt`, {
    headers: OWNER,
  });
  if (!response.ok) throw new Error(`session logs: HTTP ${String(response.status)}`);
  const body = (await response.json()) as {
    documents?: Array<{
      name: string;
      fields?: { lastAt?: { integerValue?: string; doubleValue?: number } };
    }>;
  };
  const sittings = (body.documents ?? []).map((doc) => ({
    id: doc.name.split("/").at(-1) ?? "",
    lastAt: Number(
      doc.fields?.lastAt?.integerValue ?? doc.fields?.lastAt?.doubleValue ?? Date.now()
    ),
  }));
  // Each one moves by the same span, so the newest stays the newest. The span puts the
  // newest a gap and an hour before now, even when a spec's faked clock wrote it in
  // the future (an hour ahead: it stayed the open sitting, and the next evening joined it).
  const newest = Math.max(Date.now(), ...sittings.map((s) => s.lastAt));
  const back = SESSION_GAP_MS + 60 * 60 * 1000 + (newest - Date.now());
  for (const { id, lastAt } of sittings) {
    const patched = await fetch(`${logs}/${id}?updateMask.fieldPaths=lastAt`, {
      method: "PATCH",
      headers: { ...OWNER, "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: { lastAt: { integerValue: String(Math.round(lastAt - back)) } },
      }),
    });
    if (!patched.ok) throw new Error(`session log ${id}: HTTP ${String(patched.status)}`);
  }
}

/** A Firestore REST value as plain JSON (read-only diagnostics). */
function plainValue(value: Record<string, unknown> | undefined): unknown {
  if (!value) return undefined;
  if ("mapValue" in value) {
    const fields = (
      value.mapValue as { fields?: Record<string, Record<string, unknown>> }
    ).fields;
    return Object.fromEntries(
      Object.entries(fields ?? {}).map(([key, inner]) => [key, plainValue(inner)])
    );
  }
  if ("arrayValue" in value) {
    const values = (value.arrayValue as { values?: Record<string, unknown>[] }).values;
    return (values ?? []).map((inner) => plainValue(inner));
  }
  if ("integerValue" in value) return Number(value.integerValue);
  if ("nullValue" in value) return null;
  return Object.values(value)[0];
}

/**
 * The sandbox campaign's session log as stored, one line per item (#1458): when a
 * Journal check fails, the failure shows what the log holds, not only what the page
 * drew. Ids, kinds, times and fight stamps only: no line text, no names.
 */
export async function sessionLogDump(): Promise<string> {
  const logs = `${FIRESTORE}/campaigns/${SANDBOX_CAMPAIGN}/sessionLogs`;
  const response = await fetch(`${logs}?pageSize=300`, { headers: OWNER });
  if (!response.ok) return `session logs: HTTP ${String(response.status)}`;
  const body = (await response.json()) as {
    documents?: Array<{ name: string; fields?: Record<string, Record<string, unknown>> }>;
  };
  const time = (ms: unknown) =>
    typeof ms === "number" ? new Date(ms).toISOString().slice(11, 23) : String(ms);
  const text = (v: unknown) =>
    typeof v === "string" || typeof v === "number" ? String(v) : "";
  const out: string[] = [];
  const docs = [...(body.documents ?? [])].sort(
    (a, b) => Number(plainValue(b.fields?.lastAt)) - Number(plainValue(a.fields?.lastAt))
  );
  for (const doc of docs.slice(0, 3)) {
    const id = doc.name.split("/").at(-1) ?? "";
    const items = (plainValue(doc.fields?.log) ?? []) as Array<Record<string, unknown>>;
    out.push(`session ${id} lastAt=${time(plainValue(doc.fields?.lastAt))}`);
    for (const item of items) {
      const event = item.event as Record<string, unknown> | undefined;
      const seen = item.seen as Record<string, unknown> | undefined;
      out.push(
        [
          `  ${time(item.at)}`,
          String(item.type),
          text(event?.kind),
          text(event?.encounterId ?? event?.round),
          `id=${String(item.id)}`,
          `by=${String(item.by)}`,
          `target=${text(item.target)}`,
          seen ? `seen=${String(seen.encounterId)}/${String(seen.round)}` : "",
        ].join(" ")
      );
    }
  }
  const campaign = await fetch(
    `${FIRESTORE}/campaigns/${SANDBOX_CAMPAIGN}?mask.fieldPaths=encounter&mask.fieldPaths=endedEncounter`,
    { headers: OWNER }
  );
  if (campaign.ok) {
    const fields = (
      (await campaign.json()) as { fields?: Record<string, Record<string, unknown>> }
    ).fields;
    for (const key of ["encounter", "endedEncounter"]) {
      const fight = plainValue(fields?.[key]) as
        | Record<string, unknown>
        | null
        | undefined;
      out.push(
        `${key}: ${fight ? `epoch=${String(fight.epoch)} round=${String(fight.round)} ended=${JSON.stringify(fight.ended ?? null)}` : String(fight)}`
      );
    }
  }
  return out.join("\n");
}

/** The spell a hero concentrates on, as stored on the emulator ("" when none). */
export async function storedConcentration(
  uid: string,
  characterId: string
): Promise<string> {
  const response = await fetch(
    `${FIRESTORE}/users/${uid}/characters/${characterId}/combat/state?mask.fieldPaths=playState.state.concentration`,
    { headers: OWNER }
  );
  if (!response.ok) throw new Error(`combat state: HTTP ${String(response.status)}`);
  const body = (await response.json()) as {
    fields?: {
      playState?: {
        mapValue?: {
          fields?: {
            state?: {
              mapValue?: { fields?: { concentration?: { stringValue?: string } } };
            };
          };
        };
      };
    };
  };
  return (
    body.fields?.playState?.mapValue?.fields?.state?.mapValue?.fields?.concentration
      ?.stringValue ?? ""
  );
}

/** Remove the sandbox campaign's fight on the emulator, as an end leaves it: no
 *  `encounter`, an empty `encounterInit`. A no-op with no fight running. */
async function clearSandboxFight(): Promise<void> {
  if (!(await encounterRunning())) return;
  const response = await fetch(
    `${FIRESTORE}/campaigns/${SANDBOX_CAMPAIGN}?updateMask.fieldPaths=encounter&updateMask.fieldPaths=encounterInit`,
    {
      method: "PATCH",
      headers: { ...OWNER, "Content-Type": "application/json" },
      // `encounter` is in the mask but not in the body: the field is deleted.
      body: JSON.stringify({ fields: { encounterInit: { mapValue: {} } } }),
    }
  );
  if (!response.ok) throw new Error(`campaign: HTTP ${String(response.status)}`);
}

/** Whether the sandbox campaign has a fight running, read straight from the emulator
 *  (an end deletes the campaign's `encounter`). */
export async function encounterRunning(): Promise<boolean> {
  const response = await fetch(
    `${FIRESTORE}/campaigns/${SANDBOX_CAMPAIGN}?mask.fieldPaths=encounter`,
    { headers: OWNER }
  );
  if (!response.ok) throw new Error(`campaign: HTTP ${String(response.status)}`);
  const body = (await response.json()) as {
    fields?: { encounter?: { nullValue?: null; mapValue?: unknown } };
  };
  return body.fields?.encounter?.mapValue !== undefined;
}

/**
 * End the sandbox campaign's running fight from the DM's hub, and wait until the server
 * has it. The hub can show «Run encounter» for a moment while it loads, and a click on
 * «End encounter» is shown at once while its write is still on its way: both read the
 * server instead (CI, 2026-11-13: a fight a spec left open ran into the next spec).
 */
export async function endEncounterOnServer(dm: Page): Promise<void> {
  await expect(async () => {
    if (!(await encounterRunning())) return;
    await dm.goto(`/campaigns/${SANDBOX_CAMPAIGN}`);
    await dm.getByRole("tab", { name: "Live" }).click();
    await dm.getByRole("button", { name: "End encounter" }).click({ timeout: 30_000 });
    await dm.getByRole("dialog").getByRole("button", { name: "Skip" }).click();
    await expect.poll(encounterRunning, { timeout: 15_000 }).toBe(false);
  }).toPass({ timeout: 150_000, intervals: [1_000, 5_000] });
}

/** The DM's characters, read straight from the emulator. */
export async function ownerCharacterIds(): Promise<string[]> {
  const response = await fetch(`${FIRESTORE}/users/dev-owner/characters`, {
    headers: OWNER,
  });
  const body = (await response.json()) as { documents?: Array<{ name: string }> };
  return (body.documents ?? []).map((doc) => doc.name.split("/").at(-1) ?? "");
}

/** The stored max-HP inputs of one of the owner's characters (`build.hp`, #1315),
 *  read straight from the emulator; `null` when the build has none. */
export async function storedHpInputs(
  id: string
): Promise<{ rolled?: number; bonus?: number } | null> {
  const response = await fetch(`${FIRESTORE}/users/dev-owner/characters/${id}`, {
    headers: OWNER,
  });
  type IntField = { integerValue?: string };
  const body = (await response.json()) as {
    fields?: {
      build?: {
        mapValue?: {
          fields?: {
            hp?: { mapValue?: { fields?: { rolled?: IntField; bonus?: IntField } } };
          };
        };
      };
    };
  };
  const hp = body.fields?.build?.mapValue?.fields?.hp?.mapValue?.fields;
  if (!hp) return null;
  const int = (f?: IntField) =>
    f?.integerValue === undefined ? undefined : Number(f.integerValue);
  return { rolled: int(hp.rolled), bonus: int(hp.bonus) };
}

/** Set one top-level integer field on an owner's character parent, as a migration
 *  script does (the emulator's owner token bypasses the rules). #1320 rehearsal. */
export async function setOwnerCharacterInt(
  id: string,
  field: string,
  value: number
): Promise<void> {
  const response = await fetch(
    `${FIRESTORE}/users/dev-owner/characters/${id}?updateMask.fieldPaths=${field}`,
    {
      method: "PATCH",
      headers: { ...OWNER, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { [field]: { integerValue: String(value) } } }),
    }
  );
  if (!response.ok) throw new Error(`set ${field}: HTTP ${String(response.status)}`);
}

/** Set the play document's `playState.version`, as a play-shape migration does. */
export async function setOwnerPlayVersion(id: string, version: number): Promise<void> {
  const response = await fetch(
    `${FIRESTORE}/users/dev-owner/characters/${id}/combat/state?updateMask.fieldPaths=playState.version`,
    {
      method: "PATCH",
      headers: { ...OWNER, "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          playState: {
            mapValue: { fields: { version: { integerValue: String(version) } } },
          },
        },
      }),
    }
  );
  if (!response.ok) throw new Error(`set play version: HTTP ${String(response.status)}`);
}

/** The stored current HP of an owner's character (its play document). */
export async function ownerCurrentHp(id: string): Promise<number | null> {
  const response = await fetch(
    `${FIRESTORE}/users/dev-owner/characters/${id}/combat/state`,
    { headers: OWNER }
  );
  const body = (await response.json()) as {
    fields?: { hp?: { mapValue?: { fields?: { current?: { integerValue?: string } } } } };
  };
  const value = body.fields?.hp?.mapValue?.fields?.current?.integerValue;
  return value === undefined ? null : Number(value);
}

/**
 * Wait until a freshly built character is stored, and return its stored HP.
 *
 * The builder opens the new sheet before its create write lands (the create is
 * offline-first and not awaited), so a single read right after `quickBuild` can find
 * nothing. The parent and `combat/state` are one atomic batch: once the HP is
 * stored, both documents are.
 */
export async function waitForStoredCharacter(id: string): Promise<number> {
  await expect
    .poll(() => ownerCurrentHp(id), {
      message: `the new character ${id} reaches the emulator (combat/state HP)`,
      timeout: 30_000,
    })
    .not.toBeNull();
  const hp = await ownerCurrentHp(id);
  if (hp === null) throw new Error(`no stored HP for ${id}`);
  return hp;
}

/** The stored generation (`revision`) of a sandbox character parent (the owner's, or
 *  a sandbox player's); 0 when none. */
export async function storedRevision(id: string): Promise<number> {
  const uid =
    Object.values(SANDBOX_USERS).find((user) => user.characterId === id)?.uid ??
    "dev-owner";
  const response = await fetch(`${FIRESTORE}/users/${uid}/characters/${id}`, {
    headers: OWNER,
  });
  const body = (await response.json()) as {
    fields?: { revision?: { integerValue?: string } };
  };
  return Number(body.fields?.revision?.integerValue ?? 0);
}

/** The stored total level of an owner's character (`build.classes[].level`). */
export async function storedLevel(id: string): Promise<number> {
  const response = await fetch(`${FIRESTORE}/users/dev-owner/characters/${id}`, {
    headers: OWNER,
  });
  type Entry = { mapValue?: { fields?: { level?: { integerValue?: string } } } };
  const body = (await response.json()) as {
    fields?: {
      build?: {
        mapValue?: { fields?: { classes?: { arrayValue?: { values?: Entry[] } } } };
      };
    };
  };
  const entries = body.fields?.build?.mapValue?.fields?.classes?.arrayValue?.values ?? [];
  return entries.reduce(
    (sum, entry) => sum + Number(entry.mapValue?.fields?.level?.integerValue ?? 0),
    0
  );
}

/** A string field of an owner's character build (`build.<field>`), or null. */
export async function ownerBuildString(
  id: string,
  field: string
): Promise<string | null> {
  const response = await fetch(`${FIRESTORE}/users/dev-owner/characters/${id}`, {
    headers: OWNER,
  });
  const body = (await response.json()) as {
    fields?: {
      build?: { mapValue?: { fields?: Record<string, { stringValue?: string }> } };
    };
  };
  return body.fields?.build?.mapValue?.fields?.[field]?.stringValue ?? null;
}

/** Fail fast on the app's error screen instead of waiting out a timeout. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /Maximum update depth|Unhandled/i.test(message.text())
    )
      errors.push(message.text());
  });
  return errors;
}

export async function expectNoCrash(page: Page): Promise<void> {
  await expect(
    page.getByText(/Something went wrong|Qualcosa è andato storto/)
  ).toHaveCount(0);
}

/** Quick build: a class, a species, a name → the new sheet. Returns its id. */
export async function quickBuild(
  page: Page,
  opts: { className: string; species: string; name: string }
): Promise<string> {
  await page.goto("/characters/new?rapid=1");
  await page.getByRole("button", { name: opts.className, exact: true }).click();
  await page
    .getByRole("button", { name: new RegExp(`^${opts.species}\\b`) })
    .first()
    .click();
  await page.getByRole("textbox", { name: /character name/i }).fill(opts.name);
  await page.getByRole("button", { name: `Create ${opts.name}` }).click();
  await expect(page).toHaveURL(/\/characters\/(?!new)[^/?]+/, { timeout: 30_000 });
  return new URL(page.url()).pathname.split("/")[2] ?? "";
}

/** Open a character of the sandbox account by its name, from the character list. */
export async function openCharacter(page: Page, name: string): Promise<string> {
  await page.goto("/characters");
  await page
    .getByRole("link", { name: new RegExp(name) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/characters\/[^/?]+$/, { timeout: 30_000 });
  await expect(page.locator(".f-char")).toBeVisible({ timeout: 60_000 });
  return new URL(page.url()).pathname.split("/")[2] ?? "";
}

/**
 * One level-up through the new screen, as a player in a hurry makes it: the average
 * Hit Points, the named subclass (or feat) when the level asks for one, and the first
 * options of every other open pick, until "Confirm level N" is all that is left.
 */
export async function levelUp(
  page: Page,
  id: string,
  opts: { level: number; className: string; prefer?: string[]; rollMax?: boolean }
): Promise<void> {
  await page.goto(`/characters/${id}/level-up`);
  const confirm = page.getByRole("button", { name: `Confirm level ${opts.level}` });
  // A loaded Mac took over a minute to open this screen once (2026-11-07).
  await expect(confirm).toBeVisible({ timeout: 120_000 });
  if (opts.rollMax) {
    // Roll the hit die instead of the average, and set the roll to the die's maximum.
    await page
      .getByRole("button", { name: /your roll/ })
      .first()
      .click();
    const higher = page.getByRole("button", { name: "Higher" }).first();
    while (await higher.isEnabled()) await higher.click();
  }
  for (const name of opts.prefer ?? []) {
    const option = page.getByRole("button", { name, exact: true }).first();
    if (
      (await option.count()) > 0 &&
      (await option.getAttribute("aria-pressed")) !== "true"
    )
      await option.click();
  }
  for (let round = 0; round < 10; round++) {
    let clicked = 0;
    for (const section of await page.locator("section.f-lvl-sec").all()) {
      const counter = (await section.innerText()).match(/(\d+)\/(\d+)/);
      if (!counter) continue;
      let need = Number(counter[2]) - Number(counter[1]);
      if (need <= 0) continue;
      const options = section
        .locator("[role=group]")
        .last()
        .locator("button[aria-pressed=false]:not([disabled])");
      for (const option of await options.all()) {
        if (need <= 0) break;
        await option.click();
        need -= 1;
        clicked += 1;
      }
    }
    if (clicked === 0) break;
  }
  await expect(page.getByText(/choices? still to make/)).toHaveCount(0);
  const stored = await storedRevision(id);
  await confirm.click();
  await expect(page).toHaveURL(new RegExp(`/characters/${id}$`), { timeout: 30_000 });
  await expect(page.locator("main")).toContainText(
    new RegExp(`${opts.className}\\s+${opts.level}\\b`)
  );
  // The level shows at once and its save lands a moment later (#1276, level-up works
  // offline), so wait for the server to hold it before the next page load.
  await expect
    .poll(() => storedRevision(id), { timeout: 30_000 })
    .toBeGreaterThan(stored);
}

/** The sandbox players (scripts/dev-seed-sandbox.ts), each a real Auth-emulator account. */
export const SANDBOX_USERS = {
  bard: {
    uid: PLAYER_BARD,
    email: "bard@sandbox.dev",
    characterId: "sandbox-bard",
    fixture: "bard",
  },
  paladin: {
    uid: "dev-player-paladin",
    email: "paladin@sandbox.dev",
    characterId: "sandbox-paladin",
    fixture: "paladin",
  },
} as const;

type SandboxHero = (typeof SANDBOX_USERS)[keyof typeof SANDBOX_USERS];

/**
 * Put a sandbox hero back the way a spec needs it: by default as the sandbox seed made
 * it (its own fixture, level 3), so a spec never depends on what an earlier spec, or an
 * earlier run, left on the sheet. `fixture`, `level`, `active` (claimed states) and
 * `state` (play-state fields) override it. The campaign's copy of the hero follows.
 */
export function reseedHero(
  hero: SandboxHero,
  options: {
    fixture?: string;
    level?: number;
    active?: readonly string[];
    state?: Record<string, unknown>;
  } = {}
): void {
  execFileSync(
    "node",
    [
      "--import",
      "./scripts/alias-loader.mjs",
      "scripts/rehearsal-set-character.ts",
      hero.uid,
      hero.characterId,
      options.fixture ?? hero.fixture,
      String(options.level ?? 3),
      ...(options.active ?? []),
      ...(options.state ? [`--state=${JSON.stringify(options.state)}`] : []),
    ],
    { stdio: "inherit" }
  );
}

/**
 * Sign this page's browser context in as a sandbox player with a real token (not the
 * `?devActAs` view, whose writes still carry the DM's token and so take the DM's rule
 * path). The sandbox's own sign-in waits for the saved session, so the player stays
 * signed in across reloads. The password is the sandbox seed's local-only one.
 */
export async function signInAs(page: Page, email: string): Promise<void> {
  await page.goto("/characters");
  await expect(page.locator("main")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(async (who) => {
    const source = await (await fetch("/src/lib/auth.ts")).text();
    const authPath = source.match(
      /\/node_modules\/\.vite[^/]*\/deps\/firebase_auth\.js\?v=[0-9a-f]+/
    )?.[0];
    if (!authPath) throw new Error("firebase/auth dep path not found");
    // Browser-side module paths (the dev server serves them); never resolved by tsc.
    const firebasePath = "/src/lib/firebase.ts";
    const firebase = (await import(/* @vite-ignore */ firebasePath)) as {
      auth: unknown;
    };
    const auth = (await import(/* @vite-ignore */ authPath)) as {
      signOut: (a: unknown) => Promise<void>;
      signInWithEmailAndPassword: (a: unknown, e: string, p: string) => Promise<unknown>;
    };
    await auth.signOut(firebase.auth);
    await auth.signInWithEmailAndPassword(firebase.auth, who, "d20-folio-local-only");
  }, email);
  await page.reload();
}

/** The toast the app shows after a move (its text), waiting for it. */
export async function expectToast(page: Page, text: RegExp): Promise<void> {
  await expect(
    page.locator("[role=status]").filter({ hasText: text }).first()
  ).toBeVisible();
}

/** A row of the Play screen's action list by its name, and its action button. */
/**
 * A name as a regex source where any space also matches a non-breaking one: the new
 * UI ties the last two words of row names, toasts and dialog titles together
 * («Warding\u00a0Bond»), so a typed space must not decide the match.
 */
export function spaced(name: string): string {
  return name.replace(/ /g, "\\s");
}

export function actionRow(page: Page, name: string) {
  return page
    .locator(".f-act")
    .filter({
      has: page.locator(".f-row-main", { hasText: new RegExp(`^${spaced(name)}`) }),
    })
    .first();
}

/** Open the campaign's Fight tab as whoever this page is signed in as. */
export async function openFightTab(page: Page): Promise<void> {
  await page.goto(`/campaigns/${SANDBOX_CAMPAIGN}`);
  await page
    .getByRole("tab", { name: "Fight" })
    .or(page.getByRole("button", { name: "Fight", exact: true }))
    .first()
    .click();
}

/**
 * The DM ends the campaign fight from the Fight tab. Since #1381 the DM's «End fight»
 * opens the write-up («Save this fight to the Chronicle», the classic hub's parity);
 * «Skip» ends the fight without a chapter, the DM's one path that saves nothing.
 */
export async function dmEndFight(dm: Page): Promise<void> {
  await dm.getByRole("button", { name: "End fight" }).click();
  await dm.getByRole("button", { name: "Skip", exact: true }).click();
}

/** The class level the open sheet shows ("Bard 3 · …" → 3). */
export async function classLevel(page: Page, className: string): Promise<number> {
  const text = await page.locator("main").innerText();
  return Number(text.match(new RegExp(`${className}\\s+(\\d+)`))?.[1] ?? 0);
}

/**
 * The classic campaign hub: the DM types an initiative for each hero still missing one.
 * A hero's own-sheet roll can land meanwhile and redraw the cards, taking the field the
 * DM just opened; then the loop opens the next one instead of typing into nothing.
 *
 * `pending`: how many heroes the DM should roll for. When some heroes rolled on their
 * own sheet just before, their rolls reach the DM's cards on their own time; waiting for
 * exactly `pending` «Roll initiative» buttons keeps the DM from rolling for them too
 * (a fixed 1.5 s wait sometimes did, #1222 follow-up).
 */
export async function rollEachHero(
  dm: Page,
  options?: { pending?: number }
): Promise<void> {
  await expect(
    dm.getByRole("button", { name: /^Begin (turns|with)/ }).first()
  ).toBeVisible();
  if (options?.pending !== undefined) {
    await expect(dm.getByRole("button", { name: "Roll initiative" })).toHaveCount(
      options.pending,
      { timeout: 30_000 }
    );
  } else {
    await dm.waitForTimeout(1_500);
  }
  const rolls = dm.getByRole("button", { name: "Roll initiative" });
  for (let i = 0; i < 6; i++) {
    const roll = rolls.first();
    if (!(await roll.isVisible())) break;
    const unrolled = await rolls.count();
    const opened = await roll.click({ timeout: 3_000 }).then(
      () => true,
      () => false
    );
    if (!opened) continue;
    // A committed roll keeps its field on the card: the one just opened has focus.
    const input = dm.locator("input.init-edit-input:focus");
    if (!(await visibleWithin(input, 5_000))) continue;
    await input.fill(String(15 - i));
    await input.press("Enter");
    // The hero's chip keeps «Roll initiative» until the committed roll reaches the card.
    // A click before that re-opens the SAME hero's roller instead of the next hero's.
    await expect
      .poll(() => rolls.count(), {
        message: "the committed roll shows on its hero's chip before the next roll",
        timeout: 15_000,
      })
      .toBeLessThan(unrolled);
  }
}

/**
 * Resolves once the page has sent the saved turn holding `actionId` (a Firestore write
 * of `turnEconomy` naming it). A reload waits for it: a reload within a second of an
 * act can still lose its write (#1178), which this step does not test.
 */
export function turnWriteSent(page: Page, actionId: string): Promise<unknown> {
  return page.waitForRequest(
    (request) => {
      if (!request.url().includes("Firestore/Write/channel")) return false;
      const body = decodeURIComponent((request.postData() ?? "").replace(/\+/g, " "));
      return body.includes("turnEconomy") && body.includes(actionId);
    },
    { timeout: 15_000 }
  );
}

/** Set the open sheet's quote through the live store, as the sheet's editors do. */
export async function setQuote(page: Page, quote: string): Promise<void> {
  await page.evaluate(async (next) => {
    // The live store (the module URL the app loaded), as rehearsal 11 does.
    const loadedUrl = performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .find((name) => name.includes("/src/stores/characterStore.ts"));
    const specifier = loadedUrl ?? "/src/stores/characterStore.ts";
    const mod = (await import(
      specifier
    )) as typeof import("../../src/stores/characterStore");
    const store = mod.useCharacterStore.getState();
    const doc = store.character;
    if (!doc) throw new Error("no character in store");
    store.setCharacter({ ...doc, character: { ...doc.character, quote: next } });
  }, quote);
}

/** The save carrying `quote` has left the tab (its trace is on the device). */
export async function savedLeft(page: Page, quote: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          (text) =>
            Object.keys(localStorage).some(
              (key) =>
                key.startsWith("folio.unacked.") &&
                (localStorage.getItem(key) ?? "").includes(text)
            ),
          quote
        ),
      { timeout: 15_000 }
    )
    .toBe(true);
}
