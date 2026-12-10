// UI strings and per-option table copy for direction A (Diretta), in Italian and English.
// Rules numbers come from ../engine.js (ENGINE.dump, spells, features, glossary) and BRIEF.md.
// The English spell lines are straight translations of the engine's Italian gist, because
// ENGINE.spells.*.en.gist is null in the fixture. Term names are ours: ENGINE.glossaryNames is empty.
window.LANG = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "it";

window.STR = {
  it: {
    appName: "d20 Folio",
    session: "La Torre Spezzata · sessione di stasera",
    langSwitch: "English",
    langHref: "?lang=en",
    search: "Cerca",
    tabs: { live: "Live", sheet: "Scheda", diary: "Diario" },
    tabsLabel: "Sezioni del personaggio",
    roster: "Personaggi",
    // score strip
    cls: "Bardo 3 · Elfo",
    hp: "PF",
    hpOf: "di",
    ac: "CA",
    init: "Iniziativa",
    speed: "Velocità",
    dc: "CD incantesimi",
    spAtk: "Attacco incant.",
    slots: "Slot",
    slotL1: "1°",
    slotL2: "2°",
    insp: "Ispirazione",
    cond: "Condizioni",
    condNone: "Nessuna",
    conc: "Concentrazione",
    concNone: "No",
    concShort: "Conc.",
    // now panel
    yourTurn: "Tocca a te",
    round: "Round 1",
    turnNote: "Tira i tuoi dadi al tavolo. Qui segni cosa hai fatto.",
    resetTurn: "Ricomincia turno",
    endTurn: "Fine turno",
    res: {
      action: "Azione",
      bonus: "Azione bonus",
      reaction: "Reazione",
      move: "Movimento",
    },
    resReady: "Pronta",
    resUsed: "Usata",
    moveLeft: (m) => `${m} m`,
    playbookTitle: "Le tue mosse",
    playbookNote:
      "Cosa fare, in base a cosa succede al tavolo. Solo quello che puoi ancora fare.",
    done: "Fatto",
    undo: "Annulla",
    sayToggle: "Cosa dire",
    sayLabel: "Di' al DM",
    rolledLabel: "Hai tirato il d20? Scrivi il numero",
    rolledSay: (t) => `Di' al DM: ${t} per colpire`,
    rolledCrit: "20 naturale: è un Colpo Critico. Tira due volte i dadi di danno.",
    allOptions: "Tutte le opzioni",
    allOptionsCount: (n) => `${n} opzioni`,
    emptyPlaybook:
      "Hai usato tutto quello che serviva. Quando hai finito, premi Fine turno.",
    // damage
    dmgTitle: "Ti hanno colpito?",
    dmgNote: "Scrivi il numero che dice il DM.",
    dmgLabel: "Punti detti dal DM",
    dmgKind: "Tipo",
    dmgDamage: "Danno",
    dmgHeal: "Cura",
    dmgApply: "Applica",
    dmgResist:
      "Resistenze: nessuna. Non ti stai concentrando, quindi niente tiro salvezza.",
    // feed
    feedTitle: "Cronaca",
    feedNote: "Diventa il resoconto della sessione.",
    now: "ora",
    // caption
    close: "Chiudi",
    more: "Altro",
    less: "Meno",
    yourNumber: "Il tuo numero",
    range: "Gittata",
    duration: "Durata",
    dice: "Dadi da tirare",
    cmdHint: "Cerca un'azione, un incantesimo o una regola",
    // sheet / diary
    abilities: "Caratteristiche",
    saves: "Tiri salvezza",
    skills: "Abilità",
    passives: "Passive",
    profMark: "competente",
    diaryTitle: "Resoconto di stasera",
    diaryNote: "Ogni cosa segnata in Live finisce qui, in ordine.",
    // roster
    rosterTitle: "I tuoi personaggi",
    newChar: "Nuovo personaggio",
    liveNow: "In combattimento ora",
    resume: "Torna al combattimento",
    open: "Apri",
    noCampaign: "Nessuna campagna",
    hpShort: "PF",
  },
  en: {
    appName: "d20 Folio",
    session: "The Broken Tower · tonight's session",
    langSwitch: "Italiano",
    langHref: "?",
    search: "Search",
    tabs: { live: "Live", sheet: "Sheet", diary: "Diary" },
    tabsLabel: "Character sections",
    roster: "Characters",
    cls: "Bard 3 · Elf",
    hp: "HP",
    hpOf: "of",
    ac: "AC",
    init: "Initiative",
    speed: "Speed",
    dc: "Spell save DC",
    spAtk: "Spell attack",
    slots: "Slots",
    slotL1: "1st",
    slotL2: "2nd",
    insp: "Inspiration",
    cond: "Conditions",
    condNone: "None",
    conc: "Concentration",
    concNone: "No",
    concShort: "Conc.",
    yourTurn: "Your turn",
    round: "Round 1",
    turnNote: "Roll your own dice at the table. Here you mark what you did.",
    resetTurn: "Reset turn",
    endTurn: "End turn",
    res: {
      action: "Action",
      bonus: "Bonus Action",
      reaction: "Reaction",
      move: "Movement",
    },
    resReady: "Ready",
    resUsed: "Used",
    moveLeft: (m) => `${m} ft`,
    playbookTitle: "Your plays",
    playbookNote:
      "What to do, depending on what happens at the table. Only what you can still do.",
    done: "Done",
    undo: "Undo",
    sayToggle: "What to say",
    sayLabel: "Tell the DM",
    rolledLabel: "Rolled the d20? Type the number",
    rolledSay: (t) => `Tell the DM: ${t} to hit`,
    rolledCrit: "Natural 20: a Critical Hit. Roll the damage dice twice.",
    allOptions: "All options",
    allOptionsCount: (n) => `${n} options`,
    emptyPlaybook:
      "You used everything that mattered. When you are done, press End turn.",
    dmgTitle: "Got hit?",
    dmgNote: "Type the number the DM says.",
    dmgLabel: "Points the DM says",
    dmgKind: "Kind",
    dmgDamage: "Damage",
    dmgHeal: "Healing",
    dmgApply: "Apply",
    dmgResist: "Resistances: none. You are not concentrating, so no saving throw.",
    feedTitle: "Play-by-play",
    feedNote: "It becomes the session report.",
    now: "now",
    close: "Close",
    more: "More",
    less: "Less",
    yourNumber: "Your number",
    range: "Range",
    duration: "Duration",
    dice: "Dice to roll",
    cmdHint: "Search an action, a spell or a rule",
    abilities: "Abilities",
    saves: "Saving throws",
    skills: "Skills",
    passives: "Passives",
    profMark: "proficient",
    diaryTitle: "Tonight's report",
    diaryNote: "Everything you mark in Live lands here, in order.",
    rosterTitle: "Your characters",
    newChar: "New character",
    liveNow: "In a fight now",
    resume: "Back to the fight",
    open: "Open",
    noCampaign: "No campaign",
    hpShort: "HP",
  },
};

// Explain-on-request entries for the score strip and resources: term name, glossary key,
// and Lyra's own breakdown (from ENGINE.dump and BRIEF.md only).
window.TERMS = {
  armorClass: {
    name: { it: "Classe Armatura", en: "Armor Class" },
    big: "13",
    mine: {
      it: "CA 13 = armatura di cuoio 11 + Destrezza 2.",
      en: "AC 13 = leather armor 11 + Dex 2.",
    },
  },
  hitPoints: {
    name: { it: "Punti Ferita", en: "Hit Points" },
    big: "15/24",
    mine: {
      it: "Hai 15 PF su 24 massimi, nessun PF temporaneo.",
      en: "You have 15 of 24 HP, no temporary HP.",
    },
  },
  initiative: {
    name: { it: "Iniziativa", en: "Initiative" },
    big: "+2",
    mine: {
      it: "+2 = Destrezza +2. Stasera hai tirato 12: totale 14.",
      en: "+2 = Dex +2. Tonight you rolled 12: total 14.",
    },
  },
  speed: {
    name: { it: "Velocità", en: "Speed" },
    big: "9 m",
    mine: { it: "9 m (30 piedi) a piedi per turno.", en: "30 ft walking per turn." },
  },
  spellSaveDc: {
    name: { it: "CD dei tiri salvezza", en: "Spell save DC" },
    big: "13",
    mine: {
      it: "CD 13 = 8 + competenza 2 + Carisma 3.",
      en: "DC 13 = 8 + proficiency 2 + Cha 3.",
    },
  },
  spellAttack: {
    name: { it: "Attacco con incantesimo", en: "Spell attack" },
    big: "+5",
    mine: { it: "+5 = competenza 2 + Carisma 3.", en: "+5 = proficiency 2 + Cha 3." },
  },
  spellSlot: {
    name: { it: "Slot incantesimo", en: "Spell slots" },
    big: "3/4 · 2/2",
    mine: {
      it: "1° livello: 3 rimasti su 4. 2° livello: 2 su 2.",
      en: "1st level: 3 of 4 left. 2nd level: 2 of 2.",
    },
  },
  bardicInspiration: {
    name: { it: "Ispirazione Bardica", en: "Bardic Inspiration" },
    big: "2/3",
    gloss: "feature:bard-bardic-inspiration",
    mine: {
      it: "Ti restano 2 usi su 3; il dado è un d6. Usi pari al Carisma (+3).",
      en: "2 of 3 uses left; the die is a d6. Uses equal your Cha (+3).",
    },
  },
  concentration: {
    name: { it: "Concentrazione", en: "Concentration" },
    big: "—",
    mine: {
      it: "Ora non ti stai concentrando su nessun incantesimo.",
      en: "You are not concentrating on any spell now.",
    },
  },
  conditions: {
    name: { it: "Condizioni", en: "Conditions" },
    big: "—",
    text: {
      it: "Le condizioni cambiano cosa puoi fare: Prono, Affascinato, Spaventato e altre. Il DM ti dice quando ne hai una.",
      en: "Conditions change what you can do: Prone, Charmed, Frightened and others. The DM tells you when you have one.",
    },
    mine: { it: "Nessuna condizione su di te.", en: "No conditions on you." },
  },
  action: {
    name: { it: "Azione", en: "Action" },
    big: "1",
    text: {
      it: "Nel tuo turno hai una sola Azione: attaccare, lanciare un incantesimo, Scattare, Schivare, Disimpegnarti, Nasconderti e altre.",
      en: "On your turn you get one Action: attack, cast a spell, Dash, Dodge, Disengage, Hide and more.",
    },
    mine: {
      it: "Pugnale, 7 incantesimi e le azioni comuni la usano.",
      en: "Dagger, 7 spells and the common actions use it.",
    },
  },
  bonusAction: {
    name: { it: "Azione bonus", en: "Bonus Action" },
    big: "1",
    mine: {
      it: "Le tue: Parola Guaritrice (slot di 1°) e Ispirazione Bardica (2 usi rimasti).",
      en: "Yours: Healing Word (1st-level slot) and Bardic Inspiration (2 uses left).",
    },
  },
  reaction: {
    name: { it: "Reazione", en: "Reaction" },
    big: "1",
    mine: {
      it: "Le tue: Parole Taglienti (spende Ispirazione) e Attacco di Opportunità.",
      en: "Yours: Cutting Words (spends Inspiration) and Opportunity Attack.",
    },
  },
  speedMove: {
    name: { it: "Movimento", en: "Movement" },
    big: "9 m",
    gloss: "speed",
    mine: {
      it: "9 m in questo turno; puoi dividerli prima e dopo l'Azione.",
      en: "30 ft this turn; you can split it before and after your Action.",
    },
  },
};

// Every option Lyra has (BRIEF.md). res: which turn resource it spends. src: where the
// explanation comes from. say: what the player tells the DM. d20: attack bonus if it is an attack roll.
const A = "/public/assets/art/";
window.OPTIONS = [
  {
    id: "dagger",
    res: "action",
    art: A + "equipment/dagger.webp",
    gloss: "attackRoll",
    name: { it: "Pugnale", en: "Dagger" },
    tag: { it: "Arma · ne hai due", en: "Weapon · you carry two" },
    d20: 4,
    say: {
      it: "Tira 1d20 + 4 per colpire. Se colpisci: 1d4 + 2 danni perforanti.",
      en: "Roll 1d20 + 4 to hit. On a hit: 1d4 + 2 piercing damage.",
    },
    dice: "1d20 + 4 · 1d4 + 2",
  },
  {
    id: "vicious-mockery",
    res: "action",
    spell: true,
    cantrip: true,
    tag: { it: "Trucchetto", en: "Cantrip" },
    say: {
      it: "Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce: 1d6 danni psichici.",
      en: "The target makes a Wisdom save, DC 13. On a fail: 1d6 psychic damage.",
    },
    en: "Wisdom save or 1d6 Psychic damage and Disadvantage on its next attack roll",
    dice: "1d6",
  },
  {
    id: "dissonant-whispers",
    res: "action",
    spell: true,
    slot: 1,
    tag: { it: "Slot di 1°", en: "1st-level slot" },
    say: {
      it: "Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce: 3d6 danni psichici.",
      en: "The target makes a Wisdom save, DC 13. On a fail: 3d6 psychic damage.",
    },
    en: "Wisdom save or 3d6 Psychic damage, and the target flees using its reaction",
    dice: "3d6",
  },
  {
    id: "thunderwave",
    res: "action",
    spell: true,
    slot: 1,
    tag: { it: "Slot di 1°", en: "1st-level slot" },
    say: {
      it: "Chi è nel cubo tira un TS su Costituzione, CD 13. Se fallisce: 2d8 danni da tuono e spinta di 3 m.",
      en: "Each creature in the cube makes a Constitution save, DC 13. On a fail: 2d8 thunder damage and a 10 ft push.",
    },
    en: "15-foot cube: Constitution save or 2d8 Thunder damage and a 10-foot push",
    dice: "2d8",
  },
  {
    id: "charm-person",
    res: "action",
    spell: true,
    slot: 1,
    tag: { it: "Slot di 1°", en: "1st-level slot" },
    say: {
      it: "Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce è Affascinato.",
      en: "The target makes a Wisdom save, DC 13. On a fail it is Charmed.",
    },
    en: "A humanoid that fails a Wisdom save is Charmed and friendly toward you",
    dice: "—",
  },
  {
    id: "faerie-fire",
    res: "action",
    spell: true,
    slot: 1,
    conc: true,
    tag: { it: "Slot di 1° · concentrazione", en: "1st-level slot · concentration" },
    say: {
      it: "Chi è nel cubo tira un TS su Destrezza, CD 13. Se fallisce è evidenziato.",
      en: "Each creature in the cube makes a Dexterity save, DC 13. On a fail it is outlined.",
    },
    en: "20-foot cube: Dexterity save or outlined, and attacks against them have Advantage",
    dice: "—",
  },
  {
    id: "shatter",
    res: "action",
    spell: true,
    slot: 2,
    tag: { it: "Slot di 2°", en: "2nd-level slot" },
    say: {
      it: "Chi è nella sfera tira un TS su Costituzione, CD 13: 3d8 danni da tuono, metà se riesce.",
      en: "Each creature in the sphere makes a Constitution save, DC 13: 3d8 thunder damage, half on a success.",
    },
    en: "10-foot sphere: Constitution save or 3d8 Thunder damage, half on a success",
    dice: "3d8",
  },
  {
    id: "minor-illusion",
    res: "action",
    spell: true,
    cantrip: true,
    tag: { it: "Trucchetto", en: "Cantrip" },
    say: {
      it: "Descrivi al DM il suono o l'oggetto che crei.",
      en: "Describe to the DM the sound or object you create.",
    },
    en: "You create a sound or the image of an object within range",
    dice: "—",
  },
  {
    id: "dodge",
    res: "action",
    art: A + "action/dodge.webp",
    gloss: "base-dodge",
    name: { it: "Schivata", en: "Dodge" },
    tag: { it: "Azione comune", en: "Common action" },
    say: {
      it: "Dico che Schivo: chi mi attacca ha Svantaggio.",
      en: "I Dodge: attacks against me have Disadvantage.",
    },
  },
  {
    id: "dash",
    res: "action",
    art: A + "action/dash.webp",
    gloss: "base-dash",
    name: { it: "Scatto", en: "Dash" },
    tag: { it: "Azione comune", en: "Common action" },
    say: {
      it: "Scatto: altri 9 m di movimento.",
      en: "I Dash: another 30 ft of movement.",
    },
  },
  {
    id: "disengage",
    res: "action",
    art: A + "action/disengage.webp",
    gloss: "base-disengage",
    name: { it: "Disimpegno", en: "Disengage" },
    tag: { it: "Azione comune", en: "Common action" },
    say: {
      it: "Mi disimpegno: allontanarmi non provoca attacchi.",
      en: "I Disengage: moving away provokes no attacks.",
    },
  },
  {
    id: "hide",
    res: "action",
    art: A + "action/hide.webp",
    gloss: "base-hide",
    name: { it: "Nascondersi", en: "Hide" },
    tag: { it: "Azione comune", en: "Common action" },
    say: {
      it: "Prova di Destrezza (Furtività), CD 15: tira 1d20 + 4.",
      en: "Dexterity (Stealth) check, DC 15: roll 1d20 + 4.",
    },
  },
  {
    id: "healing-word",
    res: "bonus",
    spell: true,
    slot: 1,
    tag: { it: "Slot di 1°", en: "1st-level slot" },
    say: {
      it: "Il bersaglio recupera 2d4 + 3 Punti Ferita.",
      en: "The target regains 2d4 + 3 Hit Points.",
    },
    en: "A creature you can see regains Hit Points equal to 2d4 + your spellcasting modifier",
    dice: "2d4 + 3",
  },
  {
    id: "bard-bardic-inspiration",
    res: "bonus",
    feature: true,
    tag: { it: "2 usi rimasti · d6", en: "2 uses left · d6" },
    art: A + "feature/bard-bardic-inspiration.webp",
    say: {
      it: "Do a un alleato un d6 di Ispirazione Bardica.",
      en: "I give an ally a d6 Bardic Inspiration die.",
    },
    dice: "d6",
  },
  {
    id: "bard-lore-cutting-words",
    res: "reaction",
    feature: true,
    tag: { it: "Spende Ispirazione", en: "Spends Inspiration" },
    art: A + "feature/bard-lore-cutting-words.webp",
    say: {
      it: "Tiro il mio d6 e lo sottraggo al tiro del nemico.",
      en: "I roll my d6 and subtract it from the enemy's roll.",
    },
    dice: "d6",
  },
  {
    id: "opportunity-attack",
    res: "reaction",
    art: A + "action/opportunity-attack.webp",
    gloss: "base-opportunity-attack",
    name: { it: "Attacco di Opportunità", en: "Opportunity Attack" },
    tag: { it: "Con il pugnale", en: "With the dagger" },
    d20: 4,
    say: {
      it: "Tira 1d20 + 4 per colpire. Se colpisci: 1d4 + 2 danni perforanti.",
      en: "Roll 1d20 + 4 to hit. On a hit: 1d4 + 2 piercing damage.",
    },
    dice: "1d20 + 4 · 1d4 + 2",
  },
];

// Engine playbook step → option it plays (the playbook text itself stays the engine's).
window.STEP_OPTION = {
  "movement:position": "move",
  "action:area-when-grouped": "thunderwave",
  "action:control-tough-foe": "charm-person",
  "action:default-attack": "dagger",
  "bonus:heal-ally-down": "healing-word",
  "reaction:opportunity-attack": "opportunity-attack",
};

// Play-by-play fixture. It agrees with the state: the slot, the Inspiration use and the 9 HP
// were spent before this turn.
window.FEED = [
  {
    t: "20:41",
    kind: "session",
    it: "Inizia la sessione alla Torre Spezzata.",
    en: "The session starts at the Broken Tower.",
  },
  {
    t: "21:05",
    kind: "bonus",
    it: "Lyra dà Ispirazione Bardica a Sorella Beatrice. Ne restano 2 su 3.",
    en: "Lyra gives Bardic Inspiration to Sister Beatrice. 2 of 3 left.",
  },
  {
    t: "21:18",
    kind: "spell",
    it: "Lyra lancia Parola Guaritrice su un alleato. Slot di 1°: 3 su 4.",
    en: "Lyra casts Healing Word on an ally. 1st-level slots: 3 of 4.",
  },
  {
    t: "21:32",
    kind: "fight",
    it: "Combattimento! Iniziativa 14 (d20 12 + 2).",
    en: "Combat! Initiative 14 (d20 12 + 2).",
  },
  {
    t: "21:33",
    kind: "hit",
    it: "Round 1 · Un nemico colpisce Lyra: −9 PF. Ora 15 su 24.",
    en: "Round 1 · An enemy hits Lyra: −9 HP. Now 15 of 24.",
  },
  {
    t: "21:34",
    kind: "turn",
    live: true,
    it: "Round 1 · Turno di Lyra.",
    en: "Round 1 · Lyra's turn.",
  },
];

// Task 1 ("my number") and task 10 ("what do I roll?") strings.
Object.assign(window.STR.it, {
  rolls: "Tiri",
  rollsTitle: "I tuoi tiri",
  rollsNote: "Il DM chiede un tiro? Qui trovi il tuo numero.",
  savesShort: "Tiri salvezza",
  skillsAll: (n) => `Abilità (${n})`,
  passivePerc: "Percezione passiva",
  rollSay: (b) =>
    `Tira 1d20\u00a0${b.startsWith("−") ? "−\u00a0" + b.slice(1) : "+\u00a0" + b.replace("+", "")}`,
  saveOf: (a) => `TS su ${a}`,
  askTitle: "Cosa tiro?",
  askNote:
    "Nessun combattimento. Scrivi cosa vuoi fare: ti diciamo quale prova chiedere e cosa tirare.",
  askLabel: "Cosa vuoi fare?",
  askPlaceholder: "Es. arrampicarmi sul muro…",
  askTry: "Prova anche",
  askOr: "oppure, come chiede il DM",
  askNone:
    "Nessuna prova trovata. Prova con parole come «nascondermi», «convincere» o «ricordare».",
  built: "Come nasce",
  helps: "Ti aiuta",
  prof: "competenza",
  expertise: "maestria",
  jack: "Factotum",
  jackText:
    "Factotum: sommi metà del tuo bonus di competenza (arrotondato per difetto) alle prove di abilità in cui non hai competenza.",
  explore: "Esplorazione",
  noFight: "Nessuno è di turno",
  checkOf: (skill, ab) => `${skill} (${ab})`,
});
Object.assign(window.STR.en, {
  rolls: "Rolls",
  rollsTitle: "Your rolls",
  rollsNote: "The DM asks for a roll? Your number is here.",
  savesShort: "Saving throws",
  skillsAll: (n) => `Skills (${n})`,
  passivePerc: "Passive Perception",
  rollSay: (b) =>
    `Roll 1d20\u00a0${b.startsWith("−") ? "−\u00a0" + b.slice(1) : "+\u00a0" + b.replace("+", "")}`,
  saveOf: (a) => `${a} save`,
  askTitle: "What do I roll?",
  askNote:
    "No fight going on. Type what you want to do: we tell you which check to ask for and what to roll.",
  askLabel: "What do you want to do?",
  askPlaceholder: "E.g. climb the wall…",
  askTry: "Also try",
  askOr: "or, as the DM asks",
  askNone: "No check found. Try words like “hide”, “persuade” or “recall”.",
  built: "How it is built",
  helps: "Helps you",
  prof: "proficiency",
  expertise: "expertise",
  jack: "Jack of All Trades",
  jackText:
    "Jack of All Trades: add half your proficiency bonus (rounded down) to ability checks you are not proficient in.",
  explore: "Exploring",
  noFight: "Nobody's turn",
  checkOf: (skill, ab) => `${skill} (${ab})`,
});

// Skill → ability (2024 rules).
window.SKILL_ABILITY = {
  acrobatics: "DEX",
  "animal-handling": "WIS",
  arcana: "INT",
  athletics: "STR",
  deception: "CHA",
  history: "INT",
  insight: "WIS",
  intimidation: "CHA",
  investigation: "INT",
  medicine: "WIS",
  nature: "INT",
  perception: "WIS",
  performance: "CHA",
  persuasion: "CHA",
  religion: "INT",
  "sleight-of-hand": "DEX",
  stealth: "DEX",
  survival: "WIS",
};

// "What do I roll?" intent index. PROTOTYPE ONLY: these three intents are hard-coded. The real
// feature is new engine work: a fixed intent index built from the 2024 rules' skill examples.
window.INTENTS = [
  {
    words: ["arramp", "scal", "muro", "climb", "wall"],
    q: { it: "arrampicarmi sul muro", en: "climb the wall" },
    skills: ["athletics"],
  },
  {
    words: ["ment", "bugia", "lie", "lying"],
    q: { it: "mentire", en: "lie" },
    skills: ["deception"],
  },
  {
    words: ["trappol", "trap"],
    q: { it: "cercare trappole", en: "search for traps" },
    skills: ["investigation", "perception"],
  },
];

// Playbook addendum (TASKS.md, "Playbook and player-first surfaces").
Object.assign(window.STR.it, {
  sitLabel: "Cosa succede adesso?",
  sitNote: "Tocca quello che vale ora. Si azzera a ogni round.",
  topMoves: "Mosse consigliate",
  otherMoves: (n) => `Altre mosse (${n})`,
  tipsSwitch: "Suggerimenti",
  doneLine: (n) => `${n}: fatto`,
  dmKnow: "Il DM deve sapere",
  dmResist: "Resistenze: nessuna",
  dmFey: "Ascendenza Fatata: Vantaggio ai TS contro Affascinato",
  dmReaction: "Reazione pronta",
  dmReactionUsed: "Reazione usata",
  dmConc: "Non concentrata",
  skillsHint: "tira 1d20 e somma",
  toExplore: "Cosa tiro?",
  backToFight: "Torna al turno",
});
Object.assign(window.STR.en, {
  sitLabel: "What is happening now?",
  sitNote: "Tap what is true now. It resets every round.",
  topMoves: "Suggested moves",
  otherMoves: (n) => `Other moves (${n})`,
  tipsSwitch: "Tips",
  doneLine: (n) => `${n}: done`,
  dmKnow: "The DM should know",
  dmResist: "Resistances: none",
  dmFey: "Fey Ancestry: Advantage on saves against Charmed",
  dmReaction: "Reaction ready",
  dmReactionUsed: "Reaction used",
  dmConc: "Not concentrating",
  skillsHint: "roll 1d20 and add",
  toExplore: "What do I roll?",
  backToFight: "Back to the turn",
});

// One-tap situations the app cannot see. "needs" steps only rise when their situation is declared;
// "drops" steps sink when it is. Prototype mapping over the engine's own playbook steps.
window.SITUATIONS = [
  {
    id: "adjacent",
    it: "Nemico adiacente",
    en: "Enemy next to me",
    raises: ["action:default-attack", "reaction:opportunity-attack"],
    drops: ["movement:position"],
  },
  {
    id: "ally-down",
    it: "Alleato a terra",
    en: "Ally is down",
    raises: ["bonus:heal-ally-down"],
  },
  { id: "far", it: "Sono lontana", en: "I am far away", raises: ["movement:position"] },
  {
    id: "grouped",
    it: "Nemici in gruppo",
    en: "Enemies grouped",
    raises: ["action:area-when-grouped"],
  },
];
window.CONDITIONAL_STEPS = [
  "movement:position",
  "action:area-when-grouped",
  "bonus:heal-ally-down",
  "reaction:opportunity-attack",
];

// Second reason for each move: what it costs and what it does (from BRIEF.md numbers; no hit chance).
window.STEP_COST = {
  "movement:position": {
    it: "Costa solo movimento: l'Azione resta libera.",
    en: "Costs only movement: your Action stays free.",
  },
  "action:area-when-grouped": {
    it: "Costa l'Azione e uno slot di 1°. TS su Costituzione CD 13, 2d8 tuono.",
    en: "Costs your Action and a 1st-level slot. Constitution save DC 13, 2d8 thunder.",
  },
  "action:control-tough-foe": {
    it: "Costa l'Azione e uno slot di 1°. TS su Saggezza CD 13.",
    en: "Costs your Action and a 1st-level slot. Wisdom save DC 13.",
  },
  "action:default-attack": {
    it: "Costa l'Azione, nessuno slot. 1d4 + 2 danni perforanti.",
    en: "Costs your Action, no slot. 1d4 + 2 piercing damage.",
  },
  "bonus:heal-ally-down": {
    it: "Costa l'Azione bonus e uno slot di 1°. Cura 2d4 + 3 PF.",
    en: "Costs your Bonus Action and a 1st-level slot. Heals 2d4 + 3 HP.",
  },
  "reaction:opportunity-attack": {
    it: "Costa la Reazione, fuori dal tuo turno. 1d4 + 2 perforanti.",
    en: "Costs your Reaction, off your turn. 1d4 + 2 piercing.",
  },
};
window.TERMS.feyAncestry = {
  name: { it: "Ascendenza Fatata", en: "Fey Ancestry" },
  big: "",
  text: {
    it: "Tratto degli elfi: hai Vantaggio ai tiri salvezza per evitare o terminare la condizione Affascinato.",
    en: "Elf trait: you have Advantage on saving throws you make to avoid or end the Charmed condition.",
  },
  mine: {
    it: "Se il DM ti chiede un TS contro Affascinato, tira due d20 e tieni il più alto.",
    en: "If the DM asks for a save against Charmed, roll two d20s and keep the higher.",
  },
};
window.TERMS.resistances = {
  name: { it: "Resistenze", en: "Resistances" },
  big: "",
  text: {
    it: "Con una resistenza a un tipo di danno, quel danno si dimezza. Il DM deve saperlo quando ti colpisce.",
    en: "With resistance to a damage type, that damage is halved. The DM needs to know when they hit you.",
  },
  mine: { it: "Ora non hai resistenze.", en: "You have no resistances now." },
};
Object.assign(window.TERMS, {
  savingThrow: {
    name: { it: "Tiro salvezza", en: "Saving throw" },
    big: "",
    mine: {
      it: "Hai competenza nei TS su Destrezza (+4) e Carisma (+5).",
      en: "You are proficient in Dexterity (+4) and Charisma (+5) saves.",
    },
  },
  skillCheck: {
    name: { it: "Prova di abilità", en: "Skill check" },
    big: "",
    mine: {
      it: "Competenza in 7 abilità, maestria in Intrattenere e Persuasione, Factotum (+1) sulle altre.",
      en: "Proficient in 7 skills, expertise in Performance and Persuasion, Jack of All Trades (+1) on the rest.",
    },
  },
  passiveScore: {
    name: { it: "Valore passivo", en: "Passive score" },
    big: "13",
    mine: {
      it: "Percezione passiva 13 = 10 + Percezione +3.",
      en: "Passive Perception 13 = 10 + Perception +3.",
    },
  },
  abilityScores: {
    name: { it: "Caratteristiche", en: "Ability scores" },
    big: "",
    mine: {
      it: "La tua più alta è Carisma 17 (+3): la usi per i tuoi incantesimi.",
      en: "Your highest is Charisma 17 (+3): your spells use it.",
    },
  },
});

Object.assign(window.STR.it, {
  moreFor: (n) => `Altro per ${n}`,
  pin: "Fissa in cima",
  unpin: "Togli da in cima",
  hide: "Nascondi questo consiglio",
  unhide: "Mostra di nuovo",
  pinned: "Fissato",
});
Object.assign(window.STR.en, {
  moreFor: (n) => `More for ${n}`,
  pin: "Pin to top",
  unpin: "Unpin",
  hide: "Hide this tip",
  unhide: "Show again",
  pinned: "Pinned",
});
