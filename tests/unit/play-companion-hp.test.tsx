/**
 * A companion's hit points and a group's count on the new sheet (#1614), as the
 * classic companion HP stepper and summon count stepper set them: a tap on the
 * vitals opens the window, «Damage» and «Heal» stop at 0 and at the max, «one more
 * creature» changes how many a cast fields, and every change undoes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { companionHpAfter, playCompanions } from "@/domains/play/play-companions-view";
import i18n from "@/i18n";
import { PlayCompanions } from "@/domains/play/ui/PlayCompanions";
import { concentrationValue } from "@/lib/concentration";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useToastStore } from "@/stores/toastStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterDoc } from "@/types/character";

const summoning = (
  spell: string,
  extra: Partial<CharacterDoc["session"]>
): CharacterDoc => ({
  ...MOCK_CHARACTER,
  character: {
    ...MOCK_CHARACTER.character,
    spells: [{ srdId: spell, prepared: true }],
  },
  session: {
    ...MOCK_CHARACTER.session,
    concentration: concentrationValue(spell),
    ...extra,
  },
});
const insect = summoning("giant-insect", {
  companionVariant: { "giant-insect": "spider" },
});
const objects = summoning("animate-objects", {
  companionVariant: { "animate-objects": "medium" },
  companionCount: { "animate-objects": 3 },
});

const live = () => useCharacterStore.getState().character as CharacterDoc;
const first = (doc: CharacterDoc) => {
  const c = playCompanions(doc, "en", i18n.t.bind(i18n))[0];
  if (!c) throw new Error("a companion on the field");
  return c;
};

function show(doc: CharacterDoc, readonly = false) {
  useCharacterStore.setState({ character: doc, readonly, loading: false });
  const view = render(
    <MemoryRouter>
      <PlayCompanions doc={doc} locale="en" />
    </MemoryRouter>
  );
  return view;
}

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useUndoStore.getState().clear();
  await i18n.changeLanguage("en");
});

describe("companionHpAfter", () => {
  it("damage stops at 0, healing at the max", () => {
    expect(companionHpAfter({ current: 10, max: 20 }, 4, "damage")).toBe(6);
    expect(companionHpAfter({ current: 3, max: 20 }, 9, "damage")).toBe(0);
    expect(companionHpAfter({ current: 18, max: 20 }, 9, "heal")).toBe(20);
  });
});

describe("a companion's hit points on the new sheet", () => {
  it("«Damage» takes them off, with a toast, and undo gives them back", () => {
    const c = first(insect);
    show(insect);
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(`^Hit points: ${c.name}`) })
    );
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    expect(live().session.companionHp?.[c.key]?.current).toBe(c.hp.max - 4);
    expect(useToastStore.getState().toasts.at(-1)?.message).toBe(
      `${c.name}: ${String(c.hp.max - 4)}/${String(c.hp.max)} HP`
    );
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().session.companionHp?.[c.key]?.current ?? c.hp.max).toBe(c.hp.max);
  });

  it("«Heal» stops at the max", () => {
    const c = first(insect);
    const hurt = {
      ...insect,
      session: { ...insect.session, companionHp: { [c.key]: { current: 2 } } },
    };
    show(hurt);
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(`^Hit points: ${c.name}`) })
    );
    fireEvent.change(screen.getByLabelText("How many hit points?"), {
      target: { value: "999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Heal" }));
    expect(live().session.companionHp?.[c.key]?.current).toBe(c.hp.max);
  });

  it("a group's count: one more creature, undoable", () => {
    const c = first(objects);
    expect(c.count).toBe(3);
    show(objects);
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(`^Hit points: ${c.name}`) })
    );
    fireEvent.click(screen.getByRole("button", { name: /one more creature/ }));
    expect(live().session.companionCount?.["animate-objects"]).toBe(4);
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().session.companionCount?.["animate-objects"]).toBe(3);
  });

  it("a read-only sheet shows the vitals without the button", () => {
    const c = first(insect);
    show(insect, true);
    expect(
      screen.queryByRole("button", { name: new RegExp(`^Hit points: ${c.name}`) })
    ).toBeNull();
  });

  it("speaks Italian", async () => {
    await i18n.changeLanguage("it");
    const c = first(insect);
    useCharacterStore.setState({ character: insect, readonly: false, loading: false });
    render(
      <MemoryRouter>
        <PlayCompanions doc={insect} locale="it" />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Punti ferita: `) }));
    expect(screen.getByRole("button", { name: "Cura" })).toBeTruthy();
    expect(c.name).toBeTruthy();
  });
});
