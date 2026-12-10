/**
 * The chronicle-size survey counts, read-only and anonymous, how close each shared
 * chronicle (`campaigns/{campId}/chronicle/main`) is to Firestore's 1 MiB limit: the
 * documents per size bucket and the longest version history. Cases follow the stored
 * shape: `text` plus a `versions` array of `{ textSnapshot, ... }`.
 */
import { describe, expect, it } from "vitest";

import {
  chronicleBytes,
  sizeBucket,
  surveyChronicleSize,
} from "../../scripts/survey-chronicle-size";

/** A chronicle whose estimated size is exactly `bytes` (ASCII text, no versions). */
function sized(bytes: number): { data: Record<string, unknown> } {
  const overhead = chronicleBytes({ text: "" });
  return { data: { text: "a".repeat(bytes - overhead), versions: [] } };
}

describe("sizeBucket", () => {
  it.each([
    [99_999, "<100KB"],
    [100_000, "100-500KB"],
    [499_999, "100-500KB"],
    [500_000, "500-900KB"],
    [899_999, "500-900KB"],
    [900_000, ">900KB"],
  ])("puts %i bytes in %s", (bytes, bucket) => {
    expect(sizeBucket(bytes)).toBe(bucket);
  });
});

describe("chronicleBytes", () => {
  it("counts UTF-8 bytes of the text and every snapshot, plus overheads", () => {
    const base = chronicleBytes({ text: "" });
    const withAccent = chronicleBytes({ text: "è" });
    expect(withAccent - base).toBe(2);
    const oneVersion = chronicleBytes({ text: "", versions: [{ textSnapshot: "🐉" }] });
    const emptyVersion = chronicleBytes({ text: "", versions: [{ textSnapshot: "" }] });
    expect(oneVersion - emptyVersion).toBe(4);
  });
});

describe("surveyChronicleSize", () => {
  it("counts documents per bucket and the longest history", () => {
    const survey = surveyChronicleSize([
      sized(99_999),
      sized(100_000),
      sized(500_000),
      sized(899_999),
      sized(900_000),
      { data: { text: "x", versions: [{ textSnapshot: "a" }, { textSnapshot: "b" }] } },
      { data: { text: "x", versions: "not an array" } },
      { data: {} },
    ]);
    expect(survey).toEqual({
      format: "d20-folio-chronicle-size-survey-v1",
      documents: 8,
      bySize: { "<100KB": 4, "100-500KB": 1, "500-900KB": 2, ">900KB": 1 },
      maxVersions: 2,
    });
  });

  it("prints nothing from the documents but counts", () => {
    const survey = surveyChronicleSize([
      {
        data: {
          text: "Secret story",
          lastEditedBy: "uid-123",
          versions: [{ textSnapshot: "Old", editedBy: "uid-9", editedByName: "Ada" }],
        },
      },
    ]);
    expect(JSON.stringify(survey)).not.toMatch(/Secret|uid-|Ada|Old/);
  });
});
