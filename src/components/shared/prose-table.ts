/**
 * A Markdown pipe table inside catalogue prose: a magic item's d100 roll or a list of
 * charge costs. Without it such a table ran together as one line of words. One
 * paragraph is a table when its second line is the separator (`| --- | --- |`), as
 * GitHub-flavoured Markdown reads it; anything else stays prose.
 */

export interface ProseTable {
  head: string[];
  rows: string[][];
}

const SEPARATOR_CELL = /^:?-+:?$/;

/** The cells of one table line: outer pipes dropped, each cell trimmed. */
function cellsOf(line: string): string[] {
  const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split("|").map((cell) => cell.trim());
}

/** The paragraph as a table, or null when it is prose. */
export function parseProseTable(paragraph: string): ProseTable | null {
  const [headLine, separatorLine, ...rowLines] = paragraph.split("\n");
  if (headLine === undefined || separatorLine === undefined) return null;
  const separator = cellsOf(separatorLine);
  if (!separator.every((cell) => SEPARATOR_CELL.test(cell))) return null;
  const head = cellsOf(headLine);
  if (head.length !== separator.length) return null;
  return { head, rows: rowLines.filter((l) => l.trim() !== "").map(cellsOf) };
}
