/**
 * #1502 — the header's fight flag on a phone hides its full label; while the player
 * still owes the initiative roll it keeps one word, «Tira!», instead of a bare portrait.
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { CombatPipBody } from "@/domains/combat/ui/CombatPipBody";

const status = (gathering: boolean) =>
  ({
    view: { rows: [], currentId: null },
    gathering,
    isMyTurn: false,
    round: 1,
    characterId: "c1",
  }) as never;

const short = (gathering: boolean) => {
  const { container } = render(
    <MemoryRouter>
      <CombatPipBody status={status(gathering)} />
    </MemoryRouter>
  );
  return container.querySelector(".f-pip-short")?.textContent ?? null;
};

describe("the fight flag's phone word", () => {
  it("says «Roll!» while the roll is owed", () => {
    expect(short(true)).toBe("Roll!");
  });
  it("says nothing extra once the fight runs", () => {
    expect(short(false)).toBeNull();
  });
});
