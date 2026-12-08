/**
 * A companion's attack row reads like the character's own (#1487, D&D Beyond's attack
 * rows): the name, then to-hit and damage under it on a phone; what the attack does
 * beyond damage waits behind a tap on the name, never squeezed into the row.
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

import { playCompanions } from "@/domains/play/play-companions-view";
import i18n from "@/i18n";
import { PlayCompanions } from "@/domains/play/ui/PlayCompanions";
import { concentrationValue } from "@/lib/concentration";
import { MOCK_CHARACTER } from "@/lib/mock";
import { useCharacterStore } from "@/stores/characterStore";
import type { CharacterDoc } from "@/types/character";

const insect: CharacterDoc = {
  ...MOCK_CHARACTER,
  character: {
    ...MOCK_CHARACTER.character,
    spells: [{ srdId: "giant-insect", prepared: true }],
  },
  session: {
    ...MOCK_CHARACTER.session,
    concentration: concentrationValue("giant-insect"),
    companionVariant: { "giant-insect": "spider" },
  },
};

beforeEach(() => {
  useCharacterStore.setState({ character: insect, readonly: false, loading: false });
});

const attack = () => {
  const withRider = playCompanions(insect, "en", i18n.t.bind(i18n))[0]?.attacks.find(
    (a) => a.rider
  );
  if (!withRider?.rider) throw new Error("the spider has an attack with a rider");
  return withRider as typeof withRider & { rider: string };
};

describe("a companion's attack row", () => {
  it("shows to-hit and damage under the name, the rider only on a tap", () => {
    const a = attack();
    render(
      <MemoryRouter>
        <PlayCompanions doc={insect} locale="en" />
      </MemoryRouter>
    );
    const name = screen.getByRole("button", { name: a.name });
    const row = name.closest(".f-act");
    expect(row?.querySelector(".f-act-m")?.textContent).toContain(a.damage);
    expect(screen.queryByText(a.rider)).toBeNull();
    expect(name.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(name);
    expect(name.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(a.rider)).toBeTruthy();
  });
});
