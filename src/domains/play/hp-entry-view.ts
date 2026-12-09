/**
 * What entered damage will do, for the note of «Danni e cure» (approved prototype
 * x-play-hp): the damage after the character's own defenses, what a pool (Arcane Ward)
 * and the temporary HP take first, the HP before and after, and the concentration
 * save's DC. It runs the very path the Danni button commits (`resolveDamageIntake`,
 * then the engine's pure `takeDamage`), so the note and the result never disagree.
 *
 * A hit can have several parts (8 slashing + 7 fire, #1613), each with its type and the
 * source of the hit, as the classic HP popover stages them. They resolve together, so a
 * defense that the whole hit shares (Heavy Armor Master's reduction) applies once.
 */
import { concentrationSaveDc } from "@/lib/compute";
import {
  resolveDamageIntake,
  type DamageDefenses,
  type DamageInstance,
  type ResolvedDamagePart,
} from "@/lib/damage-intake";
import { takeDamage } from "@/lib/play/damage";
import type { CharacterDoc } from "@/types/character";

export interface HpEntryNote {
  /** The damage as entered, every part together. */
  raw: number;
  /** The damage after the character's defenses. */
  net: number;
  /** Each part after the defenses, in the order entered. */
  parts: ResolvedDamagePart[];
  /** The defense that changed a one-part hit, if one did (several parts show their own). */
  defense: "immune" | "resisted" | "doubled" | "reduced" | null;
  /** What absorbing pools (Arcane Ward) take first. */
  absorbed: number;
  /** Temporary HP it takes. */
  fromTemp: number;
  from: number;
  to: number;
  /** The concentration save's DC, 0 when there is no save to make. */
  concentrationDc: number;
}

export function hpEntryNote(
  doc: CharacterDoc,
  entered: ReadonlyArray<DamageInstance>,
  defenses: DamageDefenses
): HpEntryNote | null {
  const intake = resolveDamageIntake(entered, defenses);
  if (intake.parts.length === 0) return null;
  const part = intake.parts.length === 1 ? intake.parts[0] : undefined;
  const net = intake.netTotal;
  const { current, temp } = doc.session.hp;
  const taken = net > 0 ? takeDamage(doc, net) : null;
  const absorbed = Object.values(taken?.spent.pools ?? {}).reduce((a, b) => a + b, 0);
  const after = taken?.session.hp ?? { current, temp };
  return {
    raw: intake.rawTotal,
    net,
    parts: intake.parts,
    defense: !part
      ? null
      : part.immune
        ? "immune"
        : part.resisted
          ? "resisted"
          : part.doubled
            ? "doubled"
            : part.flatReduction > 0
              ? "reduced"
              : null,
    absorbed,
    fromTemp: Math.max(0, temp - after.temp),
    from: current,
    to: after.current,
    concentrationDc:
      doc.session.concentration && taken ? concentrationSaveDc(taken.dealt) : 0,
  };
}
