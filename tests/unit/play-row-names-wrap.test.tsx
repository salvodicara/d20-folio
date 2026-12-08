/**
 * #1469 — a row's name wraps between its words and never mid-word. The row used to glue
 * its last two words with a no-break space («Plasmare Incantesimi»): in a phone's 164 px
 * column the glued pair was wider than the column, so the app's `overflow-wrap:
 * break-word` cut it mid-word («Incantesim / i»). The stylesheet's `text-wrap: pretty`
 * already keeps a last word from standing alone, so the names carry ordinary spaces.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  functions: {},
  storage: {},
}));

import { PlaySheet } from "@/domains/play/ui/PlayScreen";
import { useCharacterStore } from "@/stores/characterStore";
import { makeCharacterDoc } from "./_helpers";

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const wizard = makeCharacterDoc({
  classId: "wizard",
  level: 3,
  spellSlots: [{ level: 1, total: 4 }],
  spells: [{ srdId: "magic-missile", prepared: true }],
});

describe("a row's name wraps between words", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    useCharacterStore.getState().setCharacter(wizard);
    useCharacterStore.setState({ readonly: false, error: null } as never);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("no row name glues two words with a no-break space", () => {
    render(
      <MemoryRouter>
        <PlaySheet
          characterId={wizard.id}
          campaign={null}
          back={{ to: "/characters", label: "Characters" }}
        />
      </MemoryRouter>
    );
    const names = [...document.querySelectorAll(".f-row-t")].map((e) => e.textContent);
    expect(names.some((n) => n.includes("Magic Missile"))).toBe(true);
    for (const n of names) expect(n).not.toMatch(/\p{L}\u00a0\p{L}/u);
  });

  it("the stylesheet keeps a last word from standing alone", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/ui.css"), "utf8");
    expect(css).toMatch(/\.fui \.f-row-t \{[^}]*text-wrap: pretty;/);
  });
});
