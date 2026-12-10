/**
 * Chronicle version history (D27) — pure helpers for the "restore a previous
 * revision" affordance, kept Firebase-free so they unit-test in isolation.
 *
 * A revision snapshot is taken whenever a member SAVES a real change to the shared
 * chronicle. Because each snapshot is a full copy of the text, an unbounded history
 * would blow the Firestore 1 MiB document ceiling — so `capVersions` bounds the list
 * by BOTH a count and a total UTF-8 bytes budget (oldest dropped first), keeping at
 * least the most recent one. The owner's brief: "store the last few revisions to
 * restore (mind Firebase limits → cap it)."
 */

import type { ChronicleVersion } from "@/types/campaign";

/** At most 10 revisions. */
export const MAX_VERSIONS = 10;

/**
 * Byte ceilings. Firestore's limit is 1 MiB (1,048,576) of stored BYTES, and the
 * chronicle's Italian text (accents: 2 bytes, emoji: 4) is longer in UTF-8 than its
 * `.length` says, so every size here is counted in UTF-8 bytes.
 *
 * - `MAX_VERSION_BYTES`: a fixed ceiling on the history, so a typical chronicle stays
 *   small (every listener downloads the whole document).
 * - `DOC_BYTE_BUDGET`: what the live `text` and the history may use together. The
 *   ~145 KB headroom under 1 MiB covers the field names, `lastEditedBy`, the timestamps
 *   and each version's `editedBy` / `editedByName` / `timestamp` (well under 1 KB each).
 *
 * The history gets `min(MAX_VERSION_BYTES, DOC_BYTE_BUDGET − bytes(live text))`. The live
 * text is the text WRITTEN next to this history (every writer passes it): a fixed history
 * budget guarantees nothing once the text itself is large.
 *
 * Known limit: the newest snapshot is always kept, so a huge live text plus a huge
 * newest snapshot can still pass 1 MiB; that write then fails instead of losing text.
 */
const MAX_VERSION_BYTES = 200_000;
const DOC_BYTE_BUDGET = 900_000;

const encoder = new TextEncoder();

/** The UTF-8 size of a string: what Firestore counts. */
export function utf8Bytes(text: string): number {
  return encoder.encode(text).length;
}

/**
 * Trim a newest-first version list to the count + byte budget (UTF-8 bytes). Oldest
 * revisions are dropped first; the newest is always kept even if it alone exceeds the
 * byte budget (a single huge revision is still worth one restore point).
 */
export function capVersions(
  versions: ChronicleVersion[],
  maxCount: number = MAX_VERSIONS,
  maxBytes: number = MAX_VERSION_BYTES
): ChronicleVersion[] {
  let kept = versions.slice(0, Math.max(1, maxCount));
  const sizes = kept.map((v) => utf8Bytes(v.textSnapshot));
  let total = sizes.reduce((sum, n) => sum + n, 0);
  while (kept.length > 1 && total > maxBytes) {
    total -= sizes[kept.length - 1] ?? 0;
    kept = kept.slice(0, -1);
  }
  return kept;
}

/**
 * Prepend a snapshot of the just-replaced text to the history (newest first),
 * then cap. A no-op snapshot (empty or unchanged prior text) is skipped — there's
 * nothing meaningful to restore to. `liveText` is the text written next to this
 * history: its bytes come off the history's budget.
 */
export function pushVersion(
  versions: ChronicleVersion[],
  snapshot: ChronicleVersion,
  liveText: string
): ChronicleVersion[] {
  const budget = Math.max(
    0,
    Math.min(MAX_VERSION_BYTES, DOC_BYTE_BUDGET - utf8Bytes(liveText))
  );
  const skip =
    snapshot.textSnapshot.trim() === "" ||
    versions[0]?.textSnapshot === snapshot.textSnapshot;
  return capVersions(skip ? versions : [snapshot, ...versions], MAX_VERSIONS, budget);
}

/**
 * Whether committing `next` over `prev` removes a large part of the chronicle —
 * the signal for a "you're about to wipe a lot of the story" confirm. True when
 * the text goes from non-empty to empty, or loses more than `lossFraction` (default
 * 40%) of its characters.
 */
export function isLargeReduction(
  prev: string,
  next: string,
  lossFraction = 0.4
): boolean {
  const before = prev.trim().length;
  if (before === 0) return false;
  const after = next.trim().length;
  if (after === 0) return true;
  return after < before * (1 - lossFraction);
}
