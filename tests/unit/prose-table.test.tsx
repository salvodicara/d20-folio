/**
 * Catalogue prose may hold a table (a d100 roll, a charge-cost list) as a Markdown pipe
 * table. `parseProseTable` reads one paragraph; `InlineMarkdown` draws it as a table
 * instead of running its rows together.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InlineMarkdown } from "@/components/shared/InlineMarkdown";
import { parseProseTable } from "@/components/shared/prose-table";

const TABLE = [
  "| d100 | Effect |",
  "| --- | --- |",
  "| 01–50 | **Calm** |",
  "| 51–00 | Storm |",
].join("\n");

describe("parseProseTable", () => {
  it("reads a header, a separator and rows", () => {
    expect(parseProseTable(TABLE)).toEqual({
      head: ["d100", "Effect"],
      rows: [
        ["01–50", "**Calm**"],
        ["51–00", "Storm"],
      ],
    });
  });

  it("accepts aligned separators and no outer pipes", () => {
    expect(parseProseTable("Cost | Spell\n:-- | --:\n1 | Augury")).toEqual({
      head: ["Cost", "Spell"],
      rows: [["1", "Augury"]],
    });
  });

  it("is not a table without the separator line", () => {
    expect(parseProseTable("| a | b |\n| c | d |")).toBeNull();
    expect(parseProseTable("A sentence with a | pipe.")).toBeNull();
  });
});

describe("InlineMarkdown with a table", () => {
  it("draws the table between its paragraphs", () => {
    render(<InlineMarkdown text={`Roll on the table.\n\n${TABLE}\n\nThen rest.`} />);
    const table = screen.getByRole("table");
    expect(screen.getAllByRole("columnheader").map((c) => c.textContent)).toEqual([
      "d100",
      "Effect",
    ]);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(table.querySelector("strong")?.textContent).toBe("Calm");
    expect(screen.getByText("Then rest.")).toBeTruthy();
  });
});
