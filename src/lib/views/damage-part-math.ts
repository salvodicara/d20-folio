/**
 * How one part of a hit reads after the character's defenses: "12 → 6" plus the
 * words for what changed it (Immune, Reduced by 3, Resistance, Vulnerable). The
 * classic HP popover and the new sheet's «Danni e cure» show the same line.
 */
import type { ResolvedDamagePart } from "@/lib/damage-intake";

export function partMath(
  p: ResolvedDamagePart,
  t: (key: string, opts?: Record<string, unknown>) => string
): string {
  const verdicts: string[] = [];
  if (p.immune) verdicts.push(t("combat.damageMathImmune"));
  if (p.flatReduction > 0)
    verdicts.push(t("combat.damageMathReduced", { n: p.flatReduction }));
  if (p.resisted) verdicts.push(t("common.resistance"));
  if (p.doubled) verdicts.push(t("combat.damageMathVulnerable"));
  const arrow = `${p.amount} → ${p.net}`;
  return verdicts.length > 0 ? `${arrow} · ${verdicts.join(" · ")}` : arrow;
}
