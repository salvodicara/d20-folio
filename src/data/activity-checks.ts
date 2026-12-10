/**
 * The phrase catalogue behind «What do I roll for this?» (#1680): common table
 * activities, the checks each one calls for (best first), and the SRD spells and
 * speeds that help. Seeded from the SRD 5.2.1 skill examples.
 *
 * Phrases are match keys, never shown. Each phrase is one or more word STEMS: a
 * phrase matches when every stem starts some word of the player's text, and an
 * activity scores the letters of all its matching phrases, so «la storia del regno»
 * leans to History over plain recall. Matching stems means
 * «arrampic» finds «arrampicarmi» and «arrampicata». Write stems lower-case and
 * without accents (the matcher folds both). Keep a stem long enough not to start
 * unrelated words (Italian «dei» is also an article, so religion uses «divinit»).
 */
import type { AbilityCode } from "@/data/types";

/** One check an activity calls for: a skill, or a tool with its ability. */
export type ActivityCheck =
  | { kind: "skill"; skill: string }
  | { kind: "tool"; tool: string; ability: AbilityCode };

/** One activity: its phrases per locale, its checks (best first) and its helpers. */
export interface ActivityEntry {
  id: string;
  phrases: { en: readonly string[]; it: readonly string[] };
  checks: readonly ActivityCheck[];
  helpers?: {
    /** SRD spell ids that make this easier (Guidance is added to every answer). */
    spells?: readonly string[];
    /** A speed that does the job with no check (a climbing or swimming speed). */
    speed?: "climb" | "swim";
  };
}

const skill = (id: string): ActivityCheck => ({ kind: "skill", skill: id });

/** Catalogue order breaks ties: the more common reading of a word comes first. */
export const ACTIVITY_CHECKS: readonly ActivityEntry[] = [
  {
    id: "climb",
    phrases: { en: ["climb", "scale", "scaling"], it: ["arrampic", "scalar", "scalat"] },
    checks: [skill("athletics")],
    helpers: { spells: ["spider-climb"], speed: "climb" },
  },
  {
    id: "swim",
    phrases: { en: ["swim", "dive"], it: ["nuot", "immerg", "tuff"] },
    checks: [skill("athletics")],
    helpers: { spells: ["water-breathing"], speed: "swim" },
  },
  {
    id: "jump",
    phrases: { en: ["jump", "leap"], it: ["salt", "balz"] },
    checks: [skill("athletics")],
    helpers: { spells: ["jump"] },
  },
  {
    id: "force",
    phrases: {
      en: ["force", "break", "bash", "smash", "lift", "push"],
      it: ["forz", "sfond", "romper", "spacc", "sollev", "spinger"],
    },
    checks: [skill("athletics")],
    helpers: { spells: ["knock", "enhance-ability"] },
  },
  {
    id: "escape-grapple",
    phrases: {
      en: ["escape", "grapple", "break free", "wriggle"],
      it: ["liber", "scapp", "sfugg", "divincol", "presa", "lotta"],
    },
    checks: [skill("athletics"), skill("acrobatics")],
    helpers: { spells: ["misty-step", "freedom-of-movement"] },
  },
  {
    id: "balance",
    phrases: {
      en: ["balanc", "tightrope", "ledge", "slippery", "icy"],
      it: ["equilibr", "bilico", "ghiacc", "scivol", "cornicion"],
    },
    checks: [skill("acrobatics")],
  },
  {
    id: "tumble",
    phrases: {
      en: ["tumbl", "flip", "acrobat", "somersault"],
      it: ["capriol", "acrobaz", "rotol"],
    },
    checks: [skill("acrobatics")],
  },
  {
    id: "hide",
    phrases: { en: ["hide", "hiding", "conceal myself"], it: ["nascond", "celar"] },
    checks: [skill("stealth")],
    helpers: { spells: ["pass-without-trace", "invisibility"] },
  },
  {
    id: "sneak",
    phrases: {
      en: ["sneak", "stealth", "creep", "unseen", "unnoticed"],
      it: ["furtiv", "soppiatt", "intrufol", "inosservat", "senza farmi vedere"],
    },
    checks: [skill("stealth")],
    helpers: { spells: ["pass-without-trace", "invisibility"] },
  },
  {
    id: "pickpocket",
    phrases: {
      en: ["pickpocket", "steal", "sleight", "palm"],
      it: ["borseggi", "rubar", "sottrarr", "sfilar"],
    },
    checks: [skill("sleight-of-hand")],
  },
  {
    id: "pick-lock",
    phrases: {
      en: ["lock", "lockpick", "disarm", "pick the lock"],
      it: ["serratur", "scassin", "lucchett", "disinnesc", "disattiv"],
    },
    checks: [{ kind: "tool", tool: "thieves-tools", ability: "DEX" }],
    helpers: { spells: ["knock"] },
  },
  {
    id: "lie",
    phrases: {
      en: ["lie", "lying", "bluff", "deceiv", "trick"],
      it: ["menti", "bugi", "ingann", "bluff", "imbrogl", "raggir"],
    },
    checks: [skill("deception")],
  },
  {
    id: "disguise",
    phrases: {
      en: ["disguis", "pass myself off"],
      it: ["travest", "camuff", "spacciarmi"],
    },
    checks: [skill("deception")],
    helpers: { spells: ["disguise-self"] },
  },
  {
    id: "persuade",
    phrases: {
      en: ["persuad", "convinc", "negotiat", "haggl", "bargain", "plead"],
      it: ["persuad", "convinc", "trattar", "negozi", "contrattar", "suppl"],
    },
    checks: [skill("persuasion")],
    helpers: { spells: ["charm-person"] },
  },
  {
    id: "intimidate",
    phrases: {
      en: ["intimidat", "threaten", "scare", "menac", "frighten"],
      it: ["intimid", "minacc", "spavent", "terrorizz"],
    },
    checks: [skill("intimidation")],
  },
  {
    id: "read-someone",
    phrases: {
      en: ["insight", "motive", "suspect", "trust", "telling the truth", "sincer"],
      it: ["intuir", "sincer", "fidar", "sospett", "dice la verita", "intenzion"],
    },
    checks: [skill("insight")],
  },
  {
    id: "perform",
    phrases: {
      en: ["perform", "sing", "danc", "play music", "entertain"],
      it: ["esibir", "cantar", "ballar", "suonar", "recit", "intratten"],
    },
    checks: [skill("performance")],
  },
  {
    id: "search",
    phrases: {
      en: ["search", "trap", "look around", "find", "hidden", "secret door"],
      it: [
        "cercar",
        "trappol",
        "perquis",
        "trovar",
        "nascost",
        "porta segret",
        "guard intorn",
      ],
    },
    checks: [skill("perception"), skill("investigation")],
    helpers: { spells: ["find-traps", "detect-magic", "locate-object"] },
  },
  {
    id: "notice",
    phrases: {
      en: ["notice", "spot", "listen", "keep watch", "overhear"],
      it: ["notar", "accorg", "ascolt", "origliar", "fare la guardia", "scorg"],
    },
    checks: [skill("perception")],
  },
  {
    id: "investigate",
    phrases: {
      en: ["investigat", "examin", "clue", "deduc", "figure out", "inspect"],
      it: ["indag", "esamin", "indiz", "dedur", "capire come", "ispezion"],
    },
    checks: [skill("investigation")],
    helpers: { spells: ["identify", "comprehend-languages"] },
  },
  {
    id: "recall-lore",
    phrases: {
      en: ["recall", "remember", "know about", "lore"],
      it: ["ricord", "conosc", "so qualcosa", "sapere"],
    },
    checks: [skill("arcana"), skill("history"), skill("nature"), skill("religion")],
  },
  {
    id: "magic-lore",
    phrases: {
      en: ["magic", "spell", "arcan", "rune", "portal"],
      it: ["magi", "incantesim", "arcan", "run", "portal"],
    },
    checks: [skill("arcana")],
    helpers: { spells: ["detect-magic", "identify"] },
  },
  {
    id: "history-lore",
    phrases: {
      en: ["history", "legend", "ancient", "kingdom", "battle"],
      it: ["stori", "leggend", "antic", "regno", "guerr"],
    },
    checks: [skill("history")],
  },
  {
    id: "nature-lore",
    phrases: {
      en: ["plant", "weather", "terrain", "herb", "mushroom"],
      it: ["piant", "meteo", "terreno", "erb", "fung"],
    },
    checks: [skill("nature")],
  },
  {
    id: "religion-lore",
    phrases: {
      en: ["god", "deity", "religio", "undead", "holy", "temple", "cult"],
      it: ["dio", "divinit", "religi", "non mort", "sacr", "tempi", "cult"],
    },
    checks: [skill("religion")],
  },
  {
    id: "track",
    phrases: {
      en: ["track", "trail", "hunt", "footprint"],
      it: ["tracc", "pist", "cacc", "impront", "orm"],
    },
    checks: [skill("survival")],
    helpers: { spells: ["locate-creature", "hunters-mark"] },
  },
  {
    id: "navigate",
    phrases: {
      en: ["navigat", "forag", "find the way", "get lost", "shelter"],
      it: ["orient", "forag", "trovare la strada", "rifugio", "procurar cibo"],
    },
    checks: [skill("survival")],
    helpers: { spells: ["find-the-path"] },
  },
  {
    id: "handle-animal",
    phrases: {
      en: ["animal", "horse", "ride", "riding", "calm", "tame", "saddle"],
      it: ["animal", "cavall", "cavalc", "doma", "calmar", "bestia"],
    },
    checks: [skill("animal-handling")],
    helpers: { spells: ["animal-friendship", "speak-with-animals"] },
  },
  {
    id: "first-aid",
    phrases: {
      en: ["stabiliz", "first aid", "wound", "diagnos", "bandag", "dying", "poison"],
      it: ["stabilizz", "curar", "ferit", "diagnos", "bend", "morent", "veleno"],
    },
    checks: [skill("medicine")],
    helpers: { spells: ["spare-the-dying", "cure-wounds"] },
  },
];
