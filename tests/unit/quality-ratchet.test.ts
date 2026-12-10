/**
 * The quality ratchet (scripts/quality/ratchet-core.ts) compares a measurement with
 * a baseline that may only go down. Cases come from what the CI gate must catch: a new
 * long function, a legacy one that grows, a baseline loosened by hand, and a move of a
 * legacy file, which must stay allowed.
 */
import { describe, expect, it } from "vitest";
import {
  type Baseline,
  compareLoose,
  compareStrict,
  toBaseline,
} from "../../scripts/quality/ratchet-core";

const base: Baseline = {
  "src/a.ts": { "max-lines-per-function Function 'big'": [120] },
  "src/b.ts": { "complexity Arrow function": [40, 20] },
};

describe("the quality ratchet", () => {
  it("passes a measurement equal to the baseline", () => {
    expect(compareStrict(base, base)).toEqual({ worse: [], better: [] });
  });

  it("refuses a new violation in a file the baseline does not list", () => {
    const now = { ...base, "src/c.ts": { "max-lines File": [450] } };
    expect(compareStrict(base, now).worse).toEqual([
      "src/c.ts: new «max-lines File» (450)",
    ]);
  });

  it("refuses a legacy function that grew", () => {
    const now = {
      ...base,
      "src/a.ts": { "max-lines-per-function Function 'big'": [121] },
    };
    expect(compareStrict(base, now).worse).toEqual([
      "src/a.ts: «max-lines-per-function Function 'big'» grew from 120 to 121",
    ]);
  });

  it("refuses one more anonymous violation, whatever its order in the file", () => {
    const now = { ...base, "src/b.ts": { "complexity Arrow function": [16, 40, 20] } };
    expect(compareStrict(base, now).worse).toEqual([
      "src/b.ts: new «complexity Arrow function» (16)",
    ]);
  });

  it("reports a fixed or shrunk violation, so the baseline is tightened", () => {
    const now = { "src/b.ts": { "complexity Arrow function": [30, 20] } };
    expect(compareStrict(base, now)).toEqual({
      worse: [],
      better: [
        "src/a.ts: «max-lines-per-function Function 'big'» is gone",
        "src/b.ts: «complexity Arrow function» went from 40 to 30",
      ],
    });
  });

  it("lets a legacy file move, but never lets the baseline loosen", () => {
    const moved: Baseline = {
      "src/lib/a.ts": base["src/a.ts"] ?? {},
      "src/b.ts": base["src/b.ts"] ?? {},
    };
    expect(compareLoose(base, moved)).toEqual([]);
    const loosened: Baseline = {
      ...base,
      "src/a.ts": { "max-lines-per-function Function 'big'": [200] },
    };
    expect(compareLoose(base, loosened)).toEqual([
      "«max-lines-per-function Function 'big'» grew from 120 to 200",
    ]);
  });

  it("builds a sorted baseline from raw findings", () => {
    expect(
      toBaseline([
        { file: "src/b.ts", group: "complexity Arrow function", value: 20 },
        { file: "src/b.ts", group: "complexity Arrow function", value: 40 },
        { file: "src/a.ts", group: "max-lines-per-function Function 'big'", value: 120 },
      ])
    ).toEqual(base);
  });
});
