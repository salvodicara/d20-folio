/**
 * The new Play screen's death-save pips are set by hand, as on the classic sheet and on
 * D&D Beyond (parity checklist #27): a save rolled at the table is marked with a tap.
 * A tap fills the track up to that pip; a tap on the top filled pip clears it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { pipTapCount } from "@/domains/play/down-model";
import { PlayDown } from "@/domains/play/ui/PlayDown";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

function down(successes: number, failures: number, readonly = false) {
  const base = makeCharacterDoc(
    { classId: "fighter", level: 3 },
    { hp: { current: 0, temp: 0 } }
  );
  const doc = {
    ...base,
    session: { ...base.session, deathSucc: successes, deathFail: failures },
  };
  useCharacterStore.setState({ character: doc, readonly });
  return doc;
}

const saves = () => {
  const session = useCharacterStore.getState().character?.session;
  return { s: session?.deathSucc, f: session?.deathFail };
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

describe("pipTapCount", () => {
  it("fills up to the tapped pip, and a tap on the top filled pip clears it", () => {
    expect(pipTapCount(0, 0)).toBe(1);
    expect(pipTapCount(0, 2)).toBe(3);
    expect(pipTapCount(2, 1)).toBe(1);
    expect(pipTapCount(1, 2)).toBe(3);
    expect(pipTapCount(2, 0)).toBe(1);
  });
});

describe("PlayDown pips", () => {
  it("a tap on the second failure marks two failures", () => {
    const doc = down(1, 0);
    render(<PlayDown doc={doc} />);
    fireEvent.click(screen.getByRole("button", { name: "Failures 2" }));
    expect(saves()).toEqual({ s: 1, f: 2 });
  });

  it("a tap on the top filled success clears it", () => {
    const doc = down(2, 1);
    render(<PlayDown doc={doc} />);
    const pip = screen.getByRole("button", { name: "Successes 2" });
    expect(pip.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(pip);
    expect(saves()).toEqual({ s: 1, f: 1 });
  });

  it("a read-only sheet shows the pips but offers no tap", () => {
    const doc = down(1, 1, true);
    render(<PlayDown doc={doc} />);
    expect(screen.queryByRole("button", { name: "Failures 2" })).toBeNull();
  });
});
