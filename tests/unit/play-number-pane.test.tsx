/**
 * A sheet number's pane (#1230, gap map E2; D&D Beyond's tap-a-number pane): the
 * total is the tile's number for every number the sheet shows, the pane lists where it
 * comes from, «Customize» sets a fixed value and «Use the computed value» takes it
 * back, speed is typed in the player's units (metres in Italian) and stored in feet,
 * and a read-only sheet shows the number with no controls.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen } from "@testing-library/react";

import { playHeaderView } from "@/domains/play/play-header-view";
import { playLeftView } from "@/domains/play/play-left-view";
import { playNumberView } from "@/domains/play/play-number-view";
import { deriveMaxHp } from "@/lib/aggregate-character";
import { PlayNumberPane } from "@/domains/play/ui/PlayNumberPane";
import i18n from "@/i18n";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import { ABILITY_CODES } from "@/types/ability";
import type { CharacterDoc } from "@/types/character";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
  useUndoStore.getState().clear();
  const doc = structuredClone(MOCK_CHARACTER);
  doc.character.acOverride = null;
  doc.character.speedOverride = null;
  useCharacterStore.setState({
    character: doc,
    loading: false,
    error: null,
    readonly: false,
  });
});

const live = () => useCharacterStore.getState().character as CharacterDoc;

describe("the pane's total is the tile's number", () => {
  it("for the header numbers, the six abilities, their saves and every skill", () => {
    const doc = live();
    const head = playHeaderView(doc, "en");
    const total = (key: Parameters<typeof playNumberView>[2]) =>
      playNumberView(doc, "en", key).total;
    expect(total({ kind: "ac" })).toBe(head.numbers.ac);
    expect(total({ kind: "initiative" })).toBe(head.numbers.initiative);
    expect(total({ kind: "speed" })).toBe(head.numbers.speedFt);
    expect(total({ kind: "proficiency" })).toBe(head.numbers.proficiency);
    expect(total({ kind: "maxHp" })).toBe(head.hp.max);
    for (const a of head.abilities) {
      expect(total({ kind: "ability", ability: a.id })).toBe(a.score);
      expect(total({ kind: "save", ability: a.id })).toBe(a.saveTotal);
    }
    expect(head.abilities.map((a) => a.id)).toEqual(ABILITY_CODES);
    for (const s of playLeftView(doc, "en").skills)
      expect(total({ kind: "skill", id: s.id })).toBe(s.bonus);
  });
});

function open(
  key: Parameters<typeof playNumberView>[2],
  locale: "en" | "it" = "en",
  readonly = false
) {
  return render(
    <PlayNumberPane
      numberKey={key}
      doc={live()}
      locale={locale}
      readonly={readonly}
      onClose={() => undefined}
    />
  );
}

describe("the pane", () => {
  it("lists where the number comes from", () => {
    open({ kind: "ac" });
    const parts = screen.getByRole("list", { name: "Breakdown" });
    const view = playNumberView(live(), "en", { kind: "ac" });
    expect(parts.querySelectorAll("li")).toHaveLength(view.parts?.length ?? 0);
    expect(view.parts?.length).toBeGreaterThan(0);
  });

  it.each([
    ["en", "Leather Armor", "Shield"],
    ["it", "Armatura di Cuoio", "Scudo"],
  ] as const)(
    "names the armor and shield worn, not «Armor» (%s) (#1634)",
    async (locale, armor, shield) => {
      await i18n.changeLanguage(locale);
      try {
        const doc = live();
        useCharacterStore.setState({
          character: {
            ...doc,
            character: {
              ...doc.character,
              armorNote: "",
              equipment: [
                ...doc.character.equipment,
                { srdId: "leather-armor", equipped: true },
                { srdId: "shield", equipped: true },
              ],
            },
          },
        });
        open({ kind: "ac" }, locale);
        const parts = screen.getByRole("list", {
          name: locale === "en" ? "Breakdown" : "Scomposizione",
        });
        expect(parts.textContent).toContain(`${armor}11`);
        expect(parts.textContent).toContain(`${shield}+2`);
      } finally {
        await i18n.changeLanguage("en");
      }
    }
  );

  it("Customize sets a fixed value; the pane then says so", () => {
    const first = open({ kind: "ac" });
    fireEvent.change(screen.getByLabelText("Fixed value"), { target: { value: "21" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(live().character.acOverride).toBe(21);
    first.unmount();
    open({ kind: "ac" });
    expect(screen.getByText("Fixed value", { selector: ".f-num-tag" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Use the computed value" }));
    expect(live().character.acOverride).toBeNull();
  });

  it("a value that is not a number can't be saved", () => {
    open({ kind: "initiative" });
    fireEvent.change(screen.getByLabelText("Fixed value"), { target: { value: "abc" } });
    expect(
      screen.getByRole("button", { name: "Save" }).getAttribute("aria-disabled")
    ).toBe("true");
  });

  it("speed is typed in metres in Italian and stored in feet", async () => {
    await i18n.changeLanguage("it");
    try {
      open({ kind: "speed" }, "it");
      fireEvent.change(screen.getByLabelText("Valore fisso (m)"), {
        target: { value: "12" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Salva" }));
      expect(live().character.speedOverride).toBe(40);
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("speed's parts are in the player's units, as its total", async () => {
    await i18n.changeLanguage("it");
    try {
      open({ kind: "speed" }, "it");
      const parts = screen.getByRole("list", { name: "Scomposizione" }).textContent;
      expect(parts).toMatch(/\+9\s?m/);
      expect(parts).not.toContain("+30");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("a read-only sheet shows the number and its parts, with no controls", () => {
    open({ kind: "skill", id: "stealth" }, "en", true);
    expect(screen.queryByLabelText("Fixed value")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });
});

describe("each pane says the rule its number follows (D&D Beyond's pane opens with the rule)", () => {
  const cases: [Parameters<typeof playNumberView>[2], string][] = [
    [{ kind: "ac" }, "armorClass"],
    [{ kind: "initiative" }, "initiative"],
    [{ kind: "speed" }, "speed"],
    [{ kind: "proficiency" }, "proficiencyBonus"],
    [{ kind: "ability", ability: "DEX" }, "abilityScores"],
    [{ kind: "save", ability: "WIS" }, "savingThrow"],
    [{ kind: "skill", id: "stealth" }, "skillCheck"],
    [{ kind: "maxHp" }, "hitPoints"],
    [{ kind: "passive", id: "perception" }, "passiveScore"],
  ];
  it.each(cases)("%o → the glossary's %s sentence", (key, term) => {
    open(key);
    const rule = i18n.t(`glossary.term.${term}`);
    expect(rule).not.toContain("glossary.");
    expect(screen.getByRole("dialog").textContent).toContain(rule);
  });

  it("in Italian too, and on a read-only sheet", async () => {
    await i18n.changeLanguage("it");
    try {
      open({ kind: "ac" }, "it", true);
      expect(screen.getByRole("dialog").textContent).toContain(
        i18n.t("glossary.term.armorClass")
      );
    } finally {
      await i18n.changeLanguage("en");
    }
  });
});

describe("the max HP pane says what is stored: a correction that keeps moving", () => {
  it("its field is the current maximum and its help names the correction typed", () => {
    const doc = live();
    doc.character.hpBonus = undefined;
    doc.character.hp = { max: deriveMaxHp(doc.character) };
    useCharacterStore.setState({ character: doc });
    open({ kind: "maxHp" });
    const max = playNumberView(live(), "en", { kind: "maxHp" }).total;
    expect(screen.queryByLabelText("Fixed value")).toBeNull();
    fireEvent.change(screen.getByLabelText("Current maximum"), {
      target: { value: String(max - 4) },
    });
    expect(screen.getByRole("dialog").textContent).toContain(
      "We save the difference as a correction (−4)"
    );
  });

  it("a corrected max is tagged «Adjusted», not «Set by hand»", () => {
    const doc = live();
    doc.character.hpBonus = 3;
    useCharacterStore.setState({ character: doc });
    open({ kind: "maxHp" });
    const text = screen.getByRole("dialog").textContent;
    expect(text).toContain("Adjusted");
    expect(text).not.toContain("Set by hand");
  });
});

describe("a fixed value says it is fixed, never a correction (only max HP is stored as one)", () => {
  const fixed: Parameters<typeof playNumberView>[2][] = [
    { kind: "ac" },
    { kind: "initiative" },
    { kind: "proficiency" },
    { kind: "ability", ability: "DEX" },
    { kind: "save", ability: "WIS" },
    { kind: "skill", id: "stealth" },
    { kind: "passive", id: "perception" },
  ];
  it.each(fixed)(
    "%o: tagged «Fixed value», no «Manual adjustment» row, the computed value named",
    (key) => {
      const computed = playNumberView(live(), "en", key).total;
      const first = open(key);
      fireEvent.change(screen.getByLabelText("Fixed value"), {
        target: { value: String(computed + 3) },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      first.unmount();
      open(key);
      const dialog = screen.getByRole("dialog");
      expect(screen.getByText("Fixed value", { selector: ".f-num-tag" })).toBeTruthy();
      expect(dialog.textContent).not.toContain("Set by hand");
      const parts = screen.getByRole("list", { name: "Breakdown" });
      expect(parts.textContent).not.toContain("Manual adjustment");
      const row = screen.getByText("Computed value").closest("li");
      expect(row?.textContent).toMatch(new RegExp(`${Math.abs(computed)}$`));
      expect(dialog.textContent).toContain("level or gear change");
    }
  );

  it("in Italian: «Valore fisso», «Valore calcolato», no «Correzione manuale»", async () => {
    await i18n.changeLanguage("it");
    try {
      const doc = live();
      doc.character.acOverride = 17;
      useCharacterStore.setState({ character: doc });
      open({ kind: "ac" }, "it");
      const text = screen.getByRole("dialog").textContent;
      expect(screen.getByText("Valore fisso", { selector: ".f-num-tag" })).toBeTruthy();
      expect(text).not.toContain("Impostato a mano");
      expect(text).not.toContain("Correzione manuale");
      expect(text).toContain("Valore calcolato");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("max HP keeps its correction row: that is what it stores", () => {
    const doc = live();
    doc.character.hpBonus = 3;
    useCharacterStore.setState({ character: doc });
    open({ kind: "maxHp" });
    expect(screen.getByRole("list", { name: "Breakdown" }).textContent).toContain(
      "Manual adjustment"
    );
    expect(screen.queryByText("Computed value")).toBeNull();
  });
});

// #1476: an ability's pane reads as D&D Beyond's ability box (the score and its modifier
// together), and «Customize» waits closed until the player opens it.
describe("an ability's pane", () => {
  it("shows the modifier the sheet shows, worked out from the score", () => {
    open({ kind: "ability", ability: "STR" });
    expect(screen.getByText("Modifier −1 = (8 − 10) ÷ 2, rounded down")).toBeTruthy();
  });

  it("keeps the worked-out formula on one line", () => {
    // a phone broke «(8 − 10) ÷» from «2» (browser check)
    open({ kind: "ability", ability: "STR" });
    const line = screen.getByText(/^Modifier /);
    expect(line.textContent).toContain("−1\u00a0=\u00a0(8\u00a0−\u00a010)\u00a0÷\u00a02");
  });

  it("lists the base score as a score, not as a bonus", () => {
    open({ kind: "ability", ability: "STR" });
    const first = screen.getByRole("list", { name: "Breakdown" }).querySelector("li b");
    expect(first?.textContent).toBe("8");
  });

  it("a save or a skill has no modifier line", () => {
    open({ kind: "save", ability: "STR" });
    expect(screen.queryByText(/^Modifier /)).toBeNull();
  });
});

describe("Customize", () => {
  const custom = () =>
    document.querySelector("details.f-num-custom") as HTMLDetailsElement;

  it("waits closed while no fixed value is set", () => {
    open({ kind: "ac" });
    expect(custom().open).toBe(false);
  });

  it("is open when a fixed value is set, so «Use the computed value» is at hand", () => {
    live().character.acOverride = 21;
    open({ kind: "ac" });
    expect(custom().open).toBe(true);
  });
});

describe("a check or save says its Advantage or Disadvantage (#1630)", () => {
  it.each([
    ["en", "Disadvantage · Poisoned"],
    ["it", "Svantaggio · Avvelenato"],
  ] as const)(
    "Poisoned: a skill check reads «%s»-language line",
    async (locale, line) => {
      useCharacterStore.setState({
        character: {
          ...live(),
          session: { ...live().session, conditions: ["poisoned"] },
        },
      });
      await i18n.changeLanguage(locale);
      try {
        open({ kind: "skill", id: "perception" }, locale);
        expect(screen.getByText(line)).toBeTruthy();
      } finally {
        await i18n.changeLanguage("en");
      }
    }
  );

  it("a straight roll says nothing, and a save Poisoned doesn't touch stays quiet", () => {
    useCharacterStore.setState({
      character: { ...live(), session: { ...live().session, conditions: ["poisoned"] } },
    });
    open({ kind: "save", ability: "CON" });
    expect(screen.queryByText(/Disadvantage|Advantage/)).toBeNull();
  });
});
