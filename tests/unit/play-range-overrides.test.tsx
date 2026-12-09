/**
 * Hand-set ranges of the senses and the other speeds on the new sheet (#1608).
 * Pattern source: D&D Beyond's Speed and Senses manage panes, and our classic sheet's
 * inline range fields.
 *
 * - `rangeOverridePatch` stores what the classic fields stored: their code from `main`
 *   is copied here verbatim as the oracle, so the classic sheet reads them unchanged.
 * - The Senses box and the Speed pane show a hand-set range, set it with an undo and
 *   clear it with «Use the computed value»; a read-only sheet only shows it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/firebase", () => ({}));
import { fireEvent, render, screen } from "@testing-library/react";

import { PlayNumberPane } from "@/domains/play/ui/PlayNumberPane";
import { PlaySenses } from "@/domains/play/ui/PlaySenses";
import {
  rangeOverridePatch,
  computedRanges,
  type RangeField,
} from "@/features/character/range-overrides";
import i18n from "@/i18n";
import { MOCK_CHARACTER } from "@/lib/mock";
import { deriveCharacter } from "@/lib/views/derive-character";
import { useCharacterStore } from "@/stores/characterStore";
import { useUndoStore } from "@/stores/undoStore";
import type { CharacterData, CharacterDoc } from "@/types/character";

import { makeCharacterDoc } from "./_helpers";

/** The classic LeftHud fields' writes, verbatim from `main` (sense and speed alike). */
const legacy = {
  set: (charData: CharacterData, field: RangeField, kind: string, v: number) => ({
    [field]: { ...(charData[field] ?? {}), [kind]: v },
  }),
  reset: (charData: CharacterData, field: RangeField, kind: string) => ({
    [field]: Object.fromEntries(
      Object.entries(charData[field] ?? {}).filter(([k]) => k !== kind)
    ),
  }),
};

const with_ = (extra: Partial<CharacterData>): CharacterData => ({
  ...MOCK_CHARACTER.character,
  ...extra,
});

describe("rangeOverridePatch", () => {
  const cases: [string, CharacterData, RangeField, string, number | null][] = [
    [
      "a first sense",
      with_({ senseRangeOverrides: undefined }),
      "senseRangeOverrides",
      "darkvision",
      120,
    ],
    [
      "a second sense",
      with_({ senseRangeOverrides: { blindsight: 10 } }),
      "senseRangeOverrides",
      "darkvision",
      90,
    ],
    [
      "a sense cleared",
      with_({ senseRangeOverrides: { blindsight: 10, darkvision: 90 } }),
      "senseRangeOverrides",
      "darkvision",
      null,
    ],
    [
      "a sense cleared with no map",
      with_({ senseRangeOverrides: undefined }),
      "senseRangeOverrides",
      "darkvision",
      null,
    ],
    ["a speed set", with_({ speedOverrides: { swim: 30 } }), "speedOverrides", "fly", 60],
    [
      "a speed cleared",
      with_({ speedOverrides: { swim: 30, fly: 60 } }),
      "speedOverrides",
      "swim",
      null,
    ],
  ];
  it.each(cases)("%s stores what the classic field stored", (_n, c, field, kind, v) => {
    const expected =
      v === null ? legacy.reset(c, field, kind) : legacy.set(c, field, kind, v);
    expect(JSON.stringify(rangeOverridePatch(c, field, kind, v))).toBe(
      JSON.stringify(expected)
    );
  });

  it("the sheet shows the hand-set range; the computed one stays known", () => {
    const doc = {
      ...MOCK_CHARACTER,
      character: with_({ senseRangeOverrides: { darkvision: 120 } }),
    };
    expect(
      deriveCharacter(doc).senses.find((x) => x.kind === "darkvision")?.rangeFt
    ).toBe(120);
    expect(computedRanges(doc).senses.darkvision).toBe(60);
  });
});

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

const live = () => useCharacterStore.getState().character as CharacterDoc;

describe("the Senses box", () => {
  it("sets darkvision by hand, shows it, and undo puts it back", () => {
    useCharacterStore.setState({ character: MOCK_CHARACTER, readonly: false });
    const view = render(<PlaySenses doc={MOCK_CHARACTER} locale="en" readonly={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Darkvision: 60 ft" }));
    fireEvent.change(screen.getByLabelText("Fixed value · Darkvision (ft)"), {
      target: { value: "120" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save: Darkvision" }));
    expect(live().character.senseRangeOverrides?.darkvision).toBe(120);
    view.rerender(<PlaySenses doc={live()} locale="en" readonly={false} />);
    expect(screen.getByRole("button", { name: "Darkvision: 120 ft" })).toBeTruthy();
    expect(useUndoStore.getState().undo()).toBe(true);
    expect(live().character.senseRangeOverrides?.darkvision).toBeUndefined();
  });

  it("a hand-set range names the computed one and clears back to it", () => {
    const doc = {
      ...MOCK_CHARACTER,
      character: with_({ senseRangeOverrides: { darkvision: 90 } }),
    };
    useCharacterStore.setState({ character: doc, readonly: false });
    render(<PlaySenses doc={doc} locale="en" readonly={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Darkvision: 90 ft" }));
    expect(screen.getByText("Computed value: 60 ft")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Use the computed value" }));
    expect(live().character.senseRangeOverrides?.darkvision).toBeUndefined();
  });

  it("a read-only sheet shows the hand-set range, with no button", () => {
    const doc = {
      ...MOCK_CHARACTER,
      character: with_({ senseRangeOverrides: { darkvision: 90 } }),
    };
    render(<PlaySenses doc={doc} locale="en" readonly />);
    expect(screen.getByText("90 ft")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Darkvision/ })).toBeNull();
  });
});

describe("the Speed pane's other speeds", () => {
  const thief = (extra: Partial<CharacterData> = {}): CharacterDoc => {
    const doc = makeCharacterDoc({
      classId: "rogue",
      subclassId: "thief",
      level: 3,
      features: [{ srdId: "rogue-thief-second-story-work" }],
    });
    return { ...doc, character: { ...doc.character, ...extra } };
  };
  const pane = (doc: CharacterDoc, readonly = false) => {
    useCharacterStore.setState({ character: doc, readonly });
    return render(
      <PlayNumberPane
        numberKey={{ kind: "speed" }}
        doc={doc}
        locale="en"
        readonly={readonly}
        onClose={() => undefined}
      />
    );
  };

  it("sets the climb by hand", () => {
    pane(thief());
    fireEvent.click(screen.getByRole("button", { name: "Climb: 30 ft" }));
    fireEvent.change(screen.getByLabelText("Fixed value · Climb (ft)"), {
      target: { value: "40" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save: Climb" }));
    expect(live().character.speedOverrides?.climb).toBe(40);
  });

  it("shows a hand-set speed, and «Use the computed value» clears it", () => {
    pane(thief({ speedOverrides: { climb: 40 } }));
    fireEvent.click(screen.getByRole("button", { name: "Climb: 40 ft" }));
    fireEvent.click(screen.getByRole("button", { name: "Use the computed value" }));
    expect(live().character.speedOverrides?.climb).toBeUndefined();
  });

  it("a read-only sheet shows it with no button", () => {
    pane(thief({ speedOverrides: { climb: 40 } }), true);
    expect(screen.queryByRole("button", { name: /^Climb/ })).toBeNull();
  });

  it("speaks Italian, in metres", async () => {
    await i18n.changeLanguage("it");
    const doc = thief();
    useCharacterStore.setState({ character: doc, readonly: false });
    render(
      <PlayNumberPane
        numberKey={{ kind: "speed" }}
        doc={doc}
        locale="it"
        readonly={false}
        onClose={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /: 9 m$/ }));
    fireEvent.change(screen.getByLabelText(/^Valore fisso · .+ \(m\)$/), {
      target: { value: "12" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Salva: / }));
    expect(live().character.speedOverrides?.climb).toBe(40);
  });
});
