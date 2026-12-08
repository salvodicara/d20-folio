/**
 * The creation «Choices» step: what the old ready-made fill decided silently (class
 * skills, cantrips and spells, the origin languages, the class's own picks) the
 * player now sees and may change, pre-selected the ready-made way so «Next» still
 * works in one tap. An untouched creation stores exactly what the ready-made fill
 * produced before the step existed.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { classTables } from "@/data/classes";
import {
  classChoiceSections,
  suggestedBonus,
  suggestedScores,
} from "@/domains/creation/creation-view";
import { CreationScreen } from "@/domains/creation/ui/CreationScreen";
import { buildNewCharacter } from "@/lib/creation/build";
import {
  creationDraftReducer,
  creationFacts,
  initialCreationDraft,
  type CreationDraft,
  type CreationDraftAction,
} from "@/lib/creation/draft";
import { useAuthStore } from "@/stores/authStore";

const { createCharacterMock, navigateMock } = vi.hoisted(() => ({
  createCharacterMock: vi.fn<(...args: unknown[]) => Promise<string>>(() =>
    Promise.resolve("new-id")
  ),
  navigateMock: vi.fn(),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/lib/firestore", () => ({
  queueCreateCharacter: (...args: unknown[]) =>
    createCharacterMock(...args).then((id) => ({
      id,
      written: new Promise<void>(() => undefined),
    })),
}));
vi.mock("react-router", async (orig) => ({
  ...(await orig<typeof import("react-router")>()),
  useNavigate: () => navigateMock,
}));

function renderScreen() {
  const router = createMemoryRouter(
    [
      { path: "/characters/new", element: <CreationScreen /> },
      { path: "*", element: null },
    ],
    { initialEntries: ["/characters/new"] }
  );
  return render(<RouterProvider router={router} />);
}

const next = () => screen.getByRole("button", { name: "Next" });
const enabled = (b: HTMLElement) => b.getAttribute("aria-disabled") !== "true";

/** The draft the screen holds when the player only taps Next and the forced picks. */
function untouchedDraft(classId: string): CreationDraft {
  const run = (d: CreationDraft, ...actions: CreationDraftAction[]) =>
    actions.reduce(creationDraftReducer, d);
  let d = run(
    initialCreationDraft(),
    { type: "selectClass", classId },
    { type: "selectBackground", backgroundId: "acolyte" },
    { type: "selectRace", raceId: "dwarf" }
  );
  const scores = suggestedScores(classId);
  d = run(
    d,
    { type: "setUsePointBuy", usePointBuy: false },
    { type: "setAbilityScores", abilityScores: scores }
  );
  if (Object.keys(d.bgAsiChoices).length === 0) {
    d = run(d, { type: "switchAbilityBonusMode", mode: "+2/+1" });
    const eligible = creationFacts(d).backgroundData?.abilityOptions ?? [];
    for (const code of suggestedBonus(scores, eligible))
      d = run(d, { type: "toggleAbilityBonus", code });
  }
  d = run(d, { type: "fillReadyMade" });
  // The class's bundle (Divine Order, Primal Order…): the first option that owes
  // nothing more (Protector, not Thaumaturge and its extra cantrip).
  for (const s of classChoiceSections(d, creationFacts(d), "en")) {
    if (s.kind !== "bundle") continue;
    const done = s.options
      .map((o) =>
        run(d, { type: "setLineageChoice", bundleKey: s.bundleKey, optionId: o.id })
      )
      .find((made) => creationFacts(made).classChoicesComplete);
    if (done) d = done;
  }
  return run(d, { type: "fillReadyMade" }, { type: "setName", name: "Ada" });
}

/** The class's bundle options the player taps when the step waits for them. */
function bundleLabels(classId: string): string[] {
  const d = untouchedDraft(classId);
  return classChoiceSections(d, creationFacts(d), "en").flatMap((s) =>
    s.kind === "bundle"
      ? s.options.filter((o) => o.id === s.picked).map((o) => o.label)
      : []
  );
}

/** The walk: the class, Acolyte, Dwarf, then Next (and a bundle's first option) to the end. */
async function walk(className: string, classId: string) {
  fireEvent.click(screen.getByRole("button", { name: className }));
  fireEvent.click(next());
  fireEvent.click(screen.getByRole("button", { name: /^Acolyte/ }));
  fireEvent.click(next());
  fireEvent.click(screen.getByRole("button", { name: /^Dwarf/ }));
  fireEvent.click(next());
  for (let i = 0; i < 8 && !screen.queryByLabelText("Character Name"); i++) {
    if (!enabled(next()))
      for (const label of bundleLabels(classId))
        fireEvent.click(screen.getByRole("button", { name: label }));
    fireEvent.click(next());
  }
  fireEvent.change(screen.getByLabelText("Character Name"), {
    target: { value: "Ada" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create Ada" }));
  await waitFor(() => expect(createCharacterMock).toHaveBeenCalled());
}

beforeEach(() => {
  localStorage.clear();
  createCharacterMock.mockClear();
  useAuthStore.setState({ user: { uid: "u1", displayName: "Tester" } as never });
});

describe("an untouched creation stores what the ready-made fill made", () => {
  it.each(classTables.map((c) => [c.id] as const))(
    "%s",
    async (classId) => {
      renderScreen();
      const name = classTables.find((c) => c.id === classId)?.id ?? classId;
      await walk(name.charAt(0).toUpperCase() + name.slice(1), classId);
      const [, payload] = createCharacterMock.mock.calls[0] as unknown as [
        string,
        unknown,
      ];
      const expected = buildNewCharacter(untouchedDraft(classId), {
        displayName: "Tester",
      });
      expect(expected.ok).toBe(true);
      expect(payload).toEqual(expected.ok ? expected.payload : null);
    },
    20_000
  );
});

/** Class, background, species and abilities chosen: the Choices step is open. */
function toChoices(className: string) {
  renderScreen();
  fireEvent.click(screen.getByRole("button", { name: className }));
  fireEvent.click(next());
  fireEvent.click(screen.getByRole("button", { name: /^Acolyte/ }));
  fireEvent.click(next());
  fireEvent.click(screen.getByRole("button", { name: /^Dwarf/ }));
  fireEvent.click(next());
  fireEvent.click(next());
}

describe("the Choices step", () => {
  it("is its own step, between Abilities and Equipment, each pick counted", () => {
    toChoices("Cleric");
    expect(screen.getByText("Choices", { selector: ".f-ttl" })).toBeTruthy();
    const steps = screen.getByRole("list", { name: "Creation steps" });
    expect(
      within(steps)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label"))
    ).toEqual([
      "1. Class",
      "2. Background",
      "3. Species",
      "4. Abilities",
      "5. Choices",
      "6. Equipment",
      "7. Review",
    ]);
    // Divine Order owed; class skills, cantrips, prepared spells, the feat's
    // cantrips and spell, and the languages all made the ready-made way.
    expect(screen.getAllByText(/^Picked: \d+ of \d+$/).map((e) => e.textContent)).toEqual(
      [
        "Picked: 0 of 1",
        "Picked: 2 of 2",
        "Picked: 3 of 3",
        "Picked: 4 of 4",
        "Picked: 2 of 2",
        "Picked: 1 of 1",
        "Picked: 2 of 2",
      ]
    );
    // The class's own question is explained by its feature's text.
    expect(screen.getByText(/one of the following sacred roles/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Protector" }));
    fireEvent.click(next());
    // Equipment holds the gear alone.
    expect(screen.getByText("Equipment", { selector: ".f-ttl" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Protector" })).toBeNull();
  });

  it("a cantrip given back makes Next wait until another is picked", () => {
    toChoices("Cleric");
    fireEvent.click(screen.getByRole("button", { name: "Protector" }));
    expect(enabled(next())).toBe(true);
    // Answered questions sit closed: «Edit» opens the cantrips.
    expect(screen.queryByRole("button", { name: "Light" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit Cantrips" }));
    const [guidance] = screen.getAllByRole("button", { name: "Guidance", pressed: true });
    if (guidance) fireEvent.click(guidance);
    expect(enabled(next())).toBe(false);
    // the waiting «Next» names the question it waits for
    expect(screen.getByRole("button", { name: "Choose: Cantrips." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Light", pressed: false }));
    expect(enabled(next())).toBe(true);
  });

  it("the Review lists every pick, grouped", () => {
    toChoices("Cleric");
    fireEvent.click(screen.getByRole("button", { name: "Protector" }));
    fireEvent.click(next());
    fireEvent.click(next());
    const row = (label: string) =>
      screen.getByText(label, { selector: ".f-row-t" }).closest(".f-row")?.textContent;
    expect(row("Class features")).toContain("Divine Order: Protector");
    expect(row("Skills and tools")).toMatch(/Insight/);
    expect(row("Spells")).toMatch(/Cantrips: .*Guidance/);
    expect(row("Spells")).toMatch(/Magic Initiate \(Cleric\)/);
    expect(row("Languages")).toMatch(/^LanguagesCommon, /);
  });
});
