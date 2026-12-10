/**
 * The «Condizioni» chip's count and, when there is exactly one, its name for the
 * chip's accessible label: the conditions, the fire burning on the hero, and each
 * fading D20 Test penalty (Raise Dead) count as one each.
 */
export function conditionsChip(
  view: { count: number; rows: ReadonlyArray<{ name: string }> },
  /** The fire's name when the hero is burning, else null. */
  fire: string | null,
  fadingNames: readonly string[]
): { total: number; single: string | null } {
  const total = view.count + (fire ? 1 : 0) + fadingNames.length;
  if (total !== 1) return { total, single: null };
  const only = view.rows.length === 1 ? view.rows[0]?.name : fadingNames[0];
  return { total, single: fire ?? only ?? null };
}
