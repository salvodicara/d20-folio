/**
 * Free-tier resource caps (#29).
 *
 * The project runs on Firebase's free (Spark/Blaze-in-free-tier) budget, so every
 * user-owned collection must be BOUNDED — both to keep reads/writes/storage within
 * the free quota and to keep the UI snappy. These are the single source of truth for
 * the caps; the client guards create flows against them (disable + explain) and the
 * snapshot writer auto-prunes oldest-first, and `firestore.rules` mirrors them so a
 * cap can't be bypassed by a direct write.
 *
 * Pure constants — no Firebase import — so any layer (UI, lib, tests) can read them.
 */
export const FREE_TIER_LIMITS = {
  /** Max characters a single user can own. */
  characters: 20,
  /** Max campaigns a single user can own (be DM of). */
  campaigns: 5,
  /** Max version snapshots kept PER character (oldest auto-pruned beyond this).
   *  Snapshots auto-generate on every level-up, so this list is the one that grows
   *  unattended — it must self-bound. */
  snapshotsPerCharacter: 50,
  /** Max homebrew-library entries a single user can keep (`users/{uid}/library/index`).
   *  The library is ONE document rewritten whole on every save, so the cap bounds the
   *  doc size as well as the collection — `firestore.rules` mirrors it. */
  libraryEntries: 100,
} as const;

/**
 * The free-plan character cap for a roster of `owned` characters (retired and fallen
 * included: every stored character counts). At the cap every way to add a character
 * (create, import, duplicate) is disabled with `roster.atCharCap` as the reason. No one
 * is exempt. The cap is client-side only: `firestore.rules` holds no character count.
 */
export function characterCap(owned: number): { atCap: boolean; max: number } {
  const max = FREE_TIER_LIMITS.characters;
  return { atCap: owned >= max, max };
}
