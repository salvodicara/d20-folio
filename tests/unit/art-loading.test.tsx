/**
 * #1475 — a painted icon never draws an empty square (BG3: a glyph stands in for art that
 * is not there). The glyph shows from the first frame; the painting loads beside it,
 * invisible, and takes its place once it has loaded. A painting that fails keeps the glyph.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import { Art } from "@/ui/Art";

const glyph = <svg data-testid="glyph" />;

function renderArt() {
  return render(
    <span className="slot">
      <Art kind="spell" id="magic-missile" fallback={glyph} />
    </span>
  );
}

describe("a painted icon while it loads", () => {
  afterEach(cleanup);

  it("shows the glyph until the painting has loaded, then only the painting", () => {
    const { container, queryByTestId } = renderArt();
    const img = container.querySelector("img");
    expect(queryByTestId("glyph")).not.toBeNull();
    expect(img).toHaveAttribute("data-loading");
    fireEvent.load(img as HTMLImageElement);
    expect(queryByTestId("glyph")).toBeNull();
    expect(container.querySelector("img")).not.toHaveAttribute("data-loading");
  });

  it("keeps the glyph when the painting fails", () => {
    const { container, queryByTestId } = renderArt();
    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(queryByTestId("glyph")).not.toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });
});
