/**
 * chronicle-versions (D27) — the capped restore-history helpers. Guards the
 * Firebase-size ceiling (count + bytes), the no-op snapshot skip, and the
 * "you're wiping a lot of the story" reduction signal.
 */

import { describe, expect, it } from "vitest";
import type { ChronicleVersion } from "@/types/campaign";
import {
  capVersions,
  pushVersion,
  isLargeReduction,
  MAX_VERSIONS,
} from "@/features/campaigns/chronicle-versions";

function v(text: string, i = 0): ChronicleVersion {
  return {
    timestamp: new Date(2026, 0, 1 + i),
    editedBy: `u${i}`,
    editedByName: `Editor ${i}`,
    textSnapshot: text,
  };
}

describe("capVersions", () => {
  it("keeps at most MAX_VERSIONS, dropping the oldest (tail)", () => {
    const many = Array.from({ length: MAX_VERSIONS + 5 }, (_, i) => v(`r${i}`, i));
    const kept = capVersions(many);
    expect(kept).toHaveLength(MAX_VERSIONS);
    expect(kept[0]?.textSnapshot).toBe("r0"); // newest first preserved
  });

  it("drops oldest until under the byte budget but never below one", () => {
    const big = "x".repeat(1000);
    const list = Array.from({ length: 5 }, (_, i) => v(big, i));
    const kept = capVersions(list, 10, 2500); // budget fits ~2 snapshots
    expect(kept.length).toBeLessThan(5);
    expect(kept.length).toBeGreaterThanOrEqual(1);
  });

  it("keeps a single huge snapshot even past the byte budget", () => {
    const kept = capVersions([v("y".repeat(5000))], 10, 100);
    expect(kept).toHaveLength(1);
  });

  it("counts UTF-8 bytes, not characters: accented text that fits by length is trimmed", () => {
    // 5 x 1000 "è" = 5000 characters (fits a 5000 budget by .length) but 10,000 bytes.
    const list = Array.from({ length: 5 }, (_, i) => v("è".repeat(1000), i));
    const kept = capVersions(list, 10, 5000);
    expect(kept).toHaveLength(2); // 2 x 2000 bytes = 4000 <= 5000; 3 would be 6000
    expect(kept[0]).toBe(list[0]);
  });

  it("counts an emoji as its 4 UTF-8 bytes (UTF-16 length says 2)", () => {
    // 3 x 500 dragons = 3000 by .length, 6000 bytes.
    const list = Array.from({ length: 3 }, (_, i) => v("🐉".repeat(500), i));
    const kept = capVersions(list, 10, 4000);
    expect(kept).toHaveLength(2);
    expect(kept[0]).toBe(list[0]);
  });
});

describe("pushVersion", () => {
  it("prepends the new snapshot (newest first)", () => {
    const out = pushVersion([v("old", 1)], v("older-now-newest", 2), "live");
    expect(out[0]?.textSnapshot).toBe("older-now-newest");
  });

  it("skips an empty snapshot (nothing to restore to)", () => {
    expect(pushVersion([], v(""), "live")).toEqual([]);
    expect(pushVersion([], v("   "), "live")).toEqual([]);
  });

  it("skips a snapshot identical to the current newest (no duplicate)", () => {
    const existing = [v("same", 1)];
    expect(pushVersion(existing, v("same", 2), "live")).toEqual(existing);
  });

  it("leaves room for the live text: a large text squeezes the history", () => {
    const history = Array.from({ length: 5 }, (_, i) => v("a".repeat(20_000), i + 1));
    const newest = v("b".repeat(20_000), 0);
    // A small live text: all six 20 KB snapshots fit the fixed history ceiling.
    expect(pushVersion(history, newest, "short")).toHaveLength(6);
    // ~850 KB of live accented text (2 bytes each) leaves ~50 KB for the history.
    const live = "è".repeat(425_000);
    const kept = pushVersion(history, newest, live);
    expect(kept).toHaveLength(2);
    expect(kept[0]).toBe(newest);
  });

  it("still keeps the newest snapshot when the live text uses the whole budget", () => {
    const history = [v("a".repeat(100), 1)];
    const newest = v("b".repeat(100), 0);
    const kept = pushVersion(history, newest, "x".repeat(2_000_000));
    expect(kept).toEqual([newest]);
  });
});

describe("isLargeReduction", () => {
  it("is true when clearing a non-empty chronicle", () => {
    expect(isLargeReduction("the whole story is here", "")).toBe(true);
  });

  it("is true when losing more than ~40% of the characters", () => {
    expect(isLargeReduction("a".repeat(100), "a".repeat(50))).toBe(true);
  });

  it("is false for a small trim or an addition", () => {
    expect(isLargeReduction("a".repeat(100), "a".repeat(95))).toBe(false);
    expect(isLargeReduction("short", "short and then much longer")).toBe(false);
  });

  it("is false when there was nothing there to begin with", () => {
    expect(isLargeReduction("", "")).toBe(false);
  });
});
