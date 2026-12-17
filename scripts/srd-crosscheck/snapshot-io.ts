/**
 * Reads and writes the vendored reference snapshots. The JSON is written with sorted
 * keys and one record per line, so a pin bump shows as a readable line diff.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import type { RecordSet, ReferenceId, ReferenceSnapshot } from "./model.ts";

const REFERENCES = path.join(import.meta.dirname, "references");

function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortedKeys((value as Record<string, unknown>)[key])])
    );
  }
  return value;
}

function recordsJson(records: RecordSet): string {
  const kinds = Object.keys(records).sort() as Array<keyof RecordSet>;
  const blocks = kinds.map((kind) => {
    const byslug = records[kind] ?? {};
    const lines = Object.keys(byslug)
      .sort()
      .map(
        (slug) =>
          `    ${JSON.stringify(slug)}: ${JSON.stringify(sortedKeys(byslug[slug]))}`
      );
    return `  ${JSON.stringify(kind)}: {\n${lines.join(",\n")}\n  }`;
  });
  return `{\n${blocks.join(",\n")}\n}`;
}

/** A snapshot as stable, diff-friendly JSON text. */
export function snapshotJson(snapshot: ReferenceSnapshot): string {
  const { records, ...meta } = snapshot;
  const head = JSON.stringify(sortedKeys(meta), null, 2).replace(/\n}$/, "");
  return `${head},\n"records": ${recordsJson(records)}\n}\n`;
}

/** One vendored snapshot. */
export function readSnapshot(id: ReferenceId): ReferenceSnapshot {
  const file = path.join(REFERENCES, `${id}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as ReferenceSnapshot;
}
