/**
 * Our id → the SRD slug both references use, where the two differ. Kept explicit so
 * every rename is a reviewed line, never a fuzzy match.
 */
import type { AliasTable } from "./compare.ts";

export const ALIASES: AliasTable = {
  feat: {
    "magic-initiate-cleric": "magic-initiate",
    "magic-initiate-druid": "magic-initiate",
    "magic-initiate-wizard": "magic-initiate",
  },
  "magic-item": {
    "armor-plus-1": "armor-1",
    "armor-plus-2": "armor-2",
    "armor-plus-3": "armor-3",
    "shield-plus-1": "shield-1",
    "shield-plus-2": "shield-2",
    "shield-plus-3": "shield-3",
    "weapon-plus-1": "weapon-1",
    "weapon-plus-2": "weapon-2",
    "weapon-plus-3": "weapon-3",
    "wand-of-the-war-mage-1-2-or-3": "wand-of-the-war-mage-1",
    "wand-of-the-war-mage-plus-2": "wand-of-the-war-mage-2",
    "wand-of-the-war-mage-plus-3": "wand-of-the-war-mage-3",
    "deck-of-many-things": "mysterious-deck",
  },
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
