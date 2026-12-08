/**
 * The new sheet lists every skill, as D&D Beyond's skills box does (#1480): all 18 with
 * the proficient ones marked, no «show all» toggle. The six saves: play-ability-save.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import i18n from "@/i18n";
import { PlayLeft } from "@/domains/play/ui/PlayLeft";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

const doc = makeCharacterDoc({
  classId: "bard",
  level: 5,
  abilityScores: { STR: 8, DEX: 14, CON: 12, INT: 10, WIS: 10, CHA: 16 },
  savingThrows: ["DEX", "CHA"],
  skills: {
    perception: "proficient",
    performance: "expertise",
    persuasion: "proficient",
  },
});

afterEach(async () => {
  if (i18n.language !== "en") await i18n.changeLanguage("en");
});

beforeEach(() => {
  useCharacterStore.setState({ character: doc, readonly: false });
});

describe("PlayLeft: every skill, the proficient ones marked", () => {
  it("lists all 18 skills with no toggle", () => {
    render(<PlayLeft doc={doc} locale="en" />);
    expect(document.querySelectorAll("button.f-skill > .f-skill-dot")).toHaveLength(18);
    expect(screen.queryByRole("button", { name: /^All 18/ })).toBeNull();
  });

  it("lists them in the reader's alphabet (Italian: Inganno after Indagare)", async () => {
    await i18n.changeLanguage("it");
    render(<PlayLeft doc={doc} locale="it" />);
    const names = [...document.querySelectorAll("button.f-skill > .f-skill-dot")].map(
      (dot) => dot.parentElement?.querySelector(".f-skill-t")?.textContent ?? ""
    );
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "it")));
    expect(names.indexOf("Inganno")).toBeGreaterThan(names.indexOf("Indagare"));
  });

  it("marks proficiency and expertise in words a screen reader hears", () => {
    render(<PlayLeft doc={doc} locale="en" />);
    const row = (name: string) => {
      const found = [...document.querySelectorAll<HTMLElement>("button.f-skill")].find(
        (b) => b.textContent.includes(name)
      );
      if (!found) throw new Error(`no row ${name}`);
      return within(found);
    };
    expect(row("Perception").getByText("Proficient")).toBeTruthy();
    expect(row("Performance").getByText("Expertise")).toBeTruthy();
    expect(row("Arcana").queryByText(/Proficient|Expertise/)).toBeNull();
  });
});
