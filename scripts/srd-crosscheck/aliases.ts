/**
 * Our id → the SRD slug both references use, where the two differ. Kept explicit so
 * every rename is a reviewed line, never a fuzzy match.
 */
import type { AliasTable } from "./compare.ts";

export const ALIASES: AliasTable = {
  spell: {
    "bigbys-hand": "arcane-hand",
    "drawmijs-instant-summons": "instant-summons",
    "evards-black-tentacles": "black-tentacles",
    "leomunds-secret-chest": "secret-chest",
    "leomunds-tiny-hut": "tiny-hut",
    "melfs-acid-arrow": "acid-arrow",
    "mordenkainens-faithful-hound": "faithful-hound",
    "mordenkainens-magnificent-mansion": "magnificent-mansion",
    "mordenkainens-private-sanctum": "private-sanctum",
    "mordenkainens-sword": "arcane-sword",
    "nystuls-magic-aura": "arcanists-magic-aura",
    "otilukes-freezing-sphere": "freezing-sphere",
    "otilukes-resilient-sphere": "resilient-sphere",
    "rarys-telepathic-bond": "telepathic-bond",
    "tashas-hideous-laughter": "hideous-laughter",
  },
};
