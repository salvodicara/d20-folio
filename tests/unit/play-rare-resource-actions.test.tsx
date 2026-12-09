/**
 * The classic resource rail's rare actions, on the new sheet (#1615). Pattern
 * source: our classic `ResourceRail` and D&D Beyond's limited-use rows. Each one
 * goes through the classic store action, with its undo:
 *
 * - a fading D20 Test penalty (Raise Dead) starts and ends from «Conditions»;
 * - another pool buys back a spent-out use (Sorcery Incarnate: 2 Sorcery Points
 *   for a use of Innate Sorcery), and a minimum-level slot does (no SRD data);
 * - a pool of rolls made at the table takes each roll typed in and spends one;
 * - an item's charges not rolled yet ask for the first roll on the first tap.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

// One test-only item whose charges start from a roll at the table (no SRD item
// does: they all start full). It joins the real catalogue.
vi.mock("@/data/magic-items", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/data/magic-items")>();
  const rolled = {
    ...(real.SRD_MAGIC_ITEMS[0] as (typeof real.SRD_MAGIC_ITEMS)[number]),
    id: "test-rolled-wand",
    attunement: false,
    resources: [
      {
        kind: "counter" as const,
        id: "charges",
        unit: "charges" as const,
        capacity: { kind: "fixed" as const, amount: 6 },
        initial: { kind: "entered-roll" as const, roll: { dice: 1, sides: 6 } },
        recoveries: [],
      },
    ],
  };
  const items = [...real.SRD_MAGIC_ITEMS, rolled];
  const byId = new Map(items.map((i) => [i.id, i]));
  return {
    ...real,
    SRD_MAGIC_ITEMS: items,
    MAGIC_ITEMS_BY_ID: byId,
    getMagicItem: (id: string) => byId.get(id),
  };
});

import { trackerExtras } from "@/domains/play/play-left-view";
import { PlayConditions } from "@/domains/play/ui/PlayConditions";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { PlayPrompts } from "@/domains/play/ui/PlayPrompts";
import { ItemResourceCommandProvider } from "@/features/character/center/ItemResourceCommandProvider";
import i18n from "@/i18n";
import { buildScenario } from "@/lib/dev-scenarios";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";

import { customInstanceId } from "./__helpers__/custom-items";
import { makeCharacterDoc } from "./_helpers";

function LiveLeft() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayLeft doc={doc} locale="en" /> : null;
}
function LiveConditions() {
  const doc = useCharacterStore((s) => s.character);
  return doc ? <PlayConditions doc={doc} locale="en" /> : null;
}
const live = () => useCharacterStore.getState().character as CharacterDoc;
const undoLast = () => act(() => void useUndoStore.getState().undo());

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  await i18n.changeLanguage("en");
  useToastStore.setState({ toasts: [], timers: {} });
  useUndoStore.getState().clear(null);
  useCharacterStore.setState({ readonly: false });
});

describe("trackerExtras: the classic rail's answers for one pool", () => {
  const pool = (left: number | null) => () => left;
  const alt = { altRecoveryCost: { fromTracker: "font", amount: 2 } };
  it("another pool buys back a use only when spent out and affordable", () => {
    expect(trackerExtras({ total: 2, used: 2, ...alt }, pool(5), []).altRecover).toEqual({
      fromTracker: "font",
      amount: 2,
    });
    expect(
      trackerExtras({ total: 2, used: 1, ...alt }, pool(5), []).altRecover
    ).toBeUndefined();
    expect(
      trackerExtras({ total: 2, used: 2, ...alt }, pool(1), []).altRecover
    ).toBeUndefined();
  });
  it("a slot of at least the minimum level buys back a spent-out use", () => {
    const slot = { altRecoveryCost: { fromSpellSlot: 3 } };
    expect(
      trackerExtras({ total: 1, used: 1, ...slot }, pool(null), [1, 4]).minSlotRecover
    ).toBe(3);
    expect(
      trackerExtras({ total: 1, used: 1, ...slot }, pool(null), [1, 2]).minSlotRecover
    ).toBeUndefined();
    expect(
      trackerExtras({ total: 1, used: 0, ...slot }, pool(null), [5]).minSlotRecover
    ).toBeUndefined();
  });
  it("a pool of recorded rolls carries its bounds and its rolls", () => {
    expect(
      trackerExtras(
        { total: 2, used: 0, recordedRolls: { min: 1, max: 20 }, rolls: [17] },
        pool(null),
        []
      ).recordedRolls
    ).toEqual({ min: 1, max: 20, rolls: [17] });
  });
});

describe("a fading D20 Test penalty, from «Conditions»", () => {
  it("starts Raise Dead at −4, shows it, and «Remove» ends it; each undoes", () => {
    useCharacterStore.getState().setCharacter(makeCharacterDoc({}));
    render(
      <MemoryRouter>
        <LiveConditions />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: /Conditions/ }));
    fireEvent.click(screen.getByRole("button", { name: "Raise Dead (−4 to d20 Tests)" }));
    expect(live().session.fadingPenalties).toEqual({ "raise-dead": 4 });
    expect(screen.getByText(/^−4 to attack rolls, saving throws/)).toBeTruthy();
    undoLast();
    expect(live().session.fadingPenalties?.["raise-dead"]).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Raise Dead (−4 to d20 Tests)" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(live().session.fadingPenalties?.["raise-dead"]).toBeUndefined();
  });

  it("a read-only sheet still shows a running penalty on the chip", () => {
    const doc = makeCharacterDoc({});
    useCharacterStore.getState().setCharacter({
      ...doc,
      session: { ...doc.session, fadingPenalties: { resurrection: 3 } },
    });
    useCharacterStore.setState({ readonly: true });
    render(
      <MemoryRouter>
        <LiveConditions />
      </MemoryRouter>
    );
    expect(screen.getByRole("button", { name: /Resurrection/ })).toBeTruthy();
  });
});

describe("another pool buys back a spent-out use (Sorcery Incarnate)", () => {
  const INNATE = "sorcerer-innate-sorcery";
  const FONT = "sorcerer-font-of-magic";
  it("pays 2 Sorcery Points for a use of Innate Sorcery; undo gives both back", () => {
    useCharacterStore.setState({
      character: buildScenario({
        name: "Vyrm",
        raceId: "dragonborn",
        classId: "sorcerer",
        subclassId: "draconic-sorcery",
        level: 14,
        background: "noble",
        abilityScores: { STR: 8, DEX: 14, CON: 14, INT: 10, WIS: 12, CHA: 18 },
        sessionTrackers: { [INNATE]: { used: 2 } },
      }),
    });
    render(<LiveLeft />);
    const used = (id: string) => live().session.trackers[id]?.used ?? 0;
    const font = used(FONT);
    fireEvent.click(screen.getByRole("button", { name: /^Spend 2 → Innate Sorcery$/ }));
    expect(used(INNATE)).toBe(1);
    expect(used(FONT)).toBe(font + 2);
    undoLast();
    expect(used(INNATE)).toBe(2);
    expect(used(FONT)).toBe(font);
  });
});

describe("a pool of rolls made at the table", () => {
  const ID = "foretelling";
  const load = () => {
    const doc = structuredClone(MOCK_CHARACTER);
    doc.character.features = [
      {
        custom: true,
        title: "Foretelling",
        emoji: "",
        source: "Homebrew",
        tags: [],
        contentBlocks: [],
        trackers: [
          {
            id: ID,
            label: "Foretelling",
            total: "2",
            recovery: "long-rest",
            recordedRolls: { min: 1, max: 20 },
          },
        ],
        instanceId: customInstanceId("Foretelling"),
      },
    ];
    doc.session.trackers = {};
    useCharacterStore.getState().setCharacter(doc);
  };
  const tracker = () => live().session.trackers[ID];

  it("takes each roll typed in, spends one exact roll, and each undoes", () => {
    load();
    render(<LiveLeft />);
    // the row opens the rolls; a tap never spends a use without its roll
    fireEvent.click(
      screen.getByRole("button", { name: "Recorded rolls for Foretelling: 2/2" })
    );
    expect(tracker()?.used ?? 0).toBe(0);
    const first = screen.getByRole("spinbutton", {
      name: "Record roll 1 for Foretelling",
    });
    fireEvent.change(first, { target: { value: "17" } });
    fireEvent.keyDown(first, { key: "Enter" });
    expect(tracker()?.rolls).toEqual([17, null]);
    undoLast();
    expect(tracker()?.rolls ?? []).toEqual([]);
    fireEvent.change(first, { target: { value: "17" } });
    fireEvent.blur(first);
    const second = screen.getByRole("spinbutton", {
      name: "Record roll 2 for Foretelling",
    });
    fireEvent.change(second, { target: { value: "3" } });
    fireEvent.blur(second);
    expect(tracker()?.rolls).toEqual([17, 3]);
    fireEvent.click(screen.getByRole("button", { name: "Use Foretelling roll 17" }));
    expect(tracker()).toMatchObject({ used: 1, rolls: [3] });
    undoLast();
    expect(tracker()).toMatchObject({ rolls: [17, 3] });
    expect(tracker()?.used ?? 0).toBe(0);
  });
});

describe("an item's charges not rolled yet", () => {
  it("the first tap asks for the roll, then the charges count from it", async () => {
    const doc = makeCharacterDoc({ classId: "wizard", level: 5 });
    doc.character.equipment = [
      { srdId: "test-rolled-wand", quantity: 1, instanceId: "w1", equipped: true },
    ];
    useCharacterStore.setState({ character: doc });
    render(
      <MemoryRouter>
        <ItemResourceCommandProvider renderPrompts={false}>
          <LiveLeft />
          <PlayPrompts locale="en" />
        </ItemResourceCommandProvider>
      </MemoryRouter>
    );
    fireEvent.click(
      screen.getByRole("button", { name: "test-rolled-wand: Roll required" })
    );
    const dialog = await screen.findByRole("dialog", { name: "test-rolled-wand" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(live().session.itemResources?.w1?.resources.charges?.current).toBeTypeOf(
        "number"
      )
    );
  });
});
