// Generated 2026-12-10 from the engine (dumpSheet + playbookView over a buildScenario spec) and the app i18n. Fixture only.
window.ENGINE = {
  glossary: {
    armorClass: {
      it: "La Classe Armatura (CA) è quanto è difficile colpirti. Chi ti attacca tira un d20 e somma i suoi bonus: ti colpisce solo se il totale raggiunge o supera questo numero. Armature, scudi e Destrezza la aumentano.",
      en: "Armor Class (AC) is how hard you are to hit. An attacker rolls a d20 and adds its bonuses; it hits only if the total meets or beats this number. Armor, shields, and Dexterity raise it.",
    },
    hitPoints: {
      it: "I Punti Ferita (PF) sono la tua resistenza e la volontà di continuare a combattere. I danni li riducono; riposo e cure li ripristinano. A 0 cadi privo di sensi e inizi a effettuare tiri salvezza contro la morte.",
      en: "Hit Points (HP) are your stamina and will to keep fighting. Damage lowers them; rest and healing restore them. At 0 you fall unconscious and start making death saving throws.",
    },
    initiative: {
      it: "L'Iniziativa stabilisce l'ordine dei turni. Quando inizia un combattimento, ognuno tira un d20 e somma questo bonus; il più alto agisce per primo.",
      en: "Initiative sets the turn order. When combat starts, everyone rolls a d20 and adds this bonus; the highest acts first.",
    },
    speed: {
      it: "La Velocità è di quanto puoi muoverti nel tuo turno, oltre alla tua azione. Il terreno difficile costa il doppio.",
      en: "Speed is how far you can move on your turn, alongside your action. Difficult terrain costs double.",
    },
    proficiencyBonus: {
      it: "Il bonus del tuo addestramento. Lo sommi a ogni tiro in cui hai competenza: abilità, tiri salvezza, attacchi con le armi e i tuoi incantesimi. Cresce con il livello, da +2 al livello 1 fino a +6 al livello 20.",
      en: "Your training bonus. Add it to every roll you are proficient in: trained skills, saving throws, weapon attacks, and your spells. It grows with level, from +2 at level 1 to +6 at level 20.",
    },
    spellSaveDc: {
      it: "Quanto è difficile resistere ai tuoi incantesimi. Quando un incantesimo impone un tiro salvezza, il bersaglio tira un d20 più i suoi bonus e deve raggiungere o superare questo numero.",
      en: "How hard your spells are to resist. When a spell forces a saving throw, the target rolls a d20 plus its bonuses and must meet or beat this number.",
    },
    spellAttack: {
      it: "Il bonus che sommi a un d20 quando un incantesimo richiede un tiro per colpire contro la Classe Armatura di un bersaglio, come una fiamma scagliata.",
      en: "The bonus you add to a d20 when a spell asks for an attack roll against a target's Armor Class, like a hurled flame.",
    },
    bonusAction: {
      it: "L'Azione Bonus è un'azione extra e veloce che puoi fare nel tuo turno, ma solo se un privilegio, un incantesimo o un'altra capacità dice che la usa. Ne hai al massimo una per turno e scegli tu quando farla.",
      en: "A Bonus Action is a quick extra action you can take on your turn, but only when a feature, spell, or other ability says it uses one. You get at most one per turn, and you choose when to take it.",
    },
    reaction: {
      it: "La Reazione è un'azione speciale che fai in risposta a un evento, anche durante il turno di qualcun altro, come un Attacco di Opportunità. Ne hai una per round; torna disponibile all'inizio del tuo turno.",
      en: "A Reaction is a special action you take in response to a trigger, even on someone else's turn, like an Opportunity Attack. You get one per round; it comes back at the start of your turn.",
    },
    concentration: {
      it: "Alcuni incantesimi durano solo finché ti concentri. Puoi concentrarti su un solo incantesimo alla volta, e subire danni impone un tiro salvezza su Costituzione per mantenerlo attivo.",
      en: "Some spells last only while you concentrate. You can concentrate on one spell at a time, and taking damage forces a Constitution saving throw to keep it going.",
    },
    attackRoll: {
      it: "Tira un d20 e somma questo bonus: colpisci se il totale raggiunge o supera la Classe Armatura del bersaglio. Il bonus è il tuo modificatore di caratteristica più il Bonus Competenza; il danno aggiunge solo il modificatore. Con un Colpo Critico tiri due volte tutti i dadi di danno dell'attacco (compresi i dadi extra come l'Attacco Furtivo) e li sommi; il modificatore si aggiunge comunque una sola volta.",
      en: "Roll a d20 and add this bonus; you hit if the total meets or beats the target's Armor Class. The bonus is your ability modifier plus your Proficiency Bonus; damage adds only the ability modifier. On a Critical Hit you roll all the attack's damage dice twice (including extra dice like Sneak Attack) and total them; your modifier is still added only once.",
    },
    spellSlot: {
      it: "Il carburante per lanciare incantesimi. Ogni incantesimo di livello 1 o superiore consuma uno slot di quel livello o superiore; i trucchetti sono gratuiti. Gli slot si recuperano riposando.",
      en: "The fuel for casting. Each spell of level 1 or higher spends one slot of that level or higher; cantrips are free. Slots return when you rest.",
    },
    cantrip: {
      it: "Un incantesimo minore che puoi lanciare a volontà, senza spendere slot incantesimo. Non va mai preparato: è sempre pronto.",
      en: "A minor spell you can cast at will, without spending a spell slot. It never needs preparing; it is always ready.",
    },
    savingThrow: {
      it: "Un tiro di d20 per resistere a un pericolo: schivare una palla di fuoco, scrollarsi di dosso un ammaliamento, sopportare un veleno. La minaccia decide quale caratteristica usi; con la competenza sommi il Bonus Competenza.",
      en: "A d20 roll to resist a danger: dodging a fireball, shaking off a charm, enduring poison. The threat decides which ability you use; proficiency adds your Proficiency Bonus.",
    },
    "base-dodge": {
      it: "Schivata: fino all'inizio del tuo prossimo turno i tiri per colpire contro di te hanno Svantaggio e tu hai Vantaggio ai tiri salvezza su Destrezza. La perdi se diventi Incapacitato o la tua Velocità scende a 0.",
      en: "Dodge: until the start of your next turn, attack rolls against you have Disadvantage and you have Advantage on Dexterity saving throws. You lose this if you become Incapacitated or your Speed drops to 0.",
    },
    "base-dash": {
      it: "Lo Scatto ti dà, per questo turno, movimento extra pari alla tua Velocità: di solito ti muovi il doppio.",
      en: "Dash gives you extra movement this turn equal to your Speed, so you can usually move twice as far.",
    },
    "base-disengage": {
      it: "Disimpegno: per il resto del turno, allontanarti dai nemici non provoca alcun Attacco di Opportunità.",
      en: "Disengage: for the rest of this turn, moving away from enemies doesn't provoke any Opportunity Attack.",
    },
    "base-hide": {
      it: "Nascondersi funziona quando i nemici non ti vedono, dietro una copertura solida o nel buio fitto o nella nebbia: fai una prova di Destrezza (Furtività) CD 15. Se riesci hai la condizione Invisibile finché resti nascosto.",
      en: "Hide when enemies can't see you, behind solid cover or in thick darkness or fog: make a DC 15 Dexterity (Stealth) check. On a success you have the Invisible condition while you stay hidden.",
    },
    "base-opportunity-attack": {
      it: "Attacco di Opportunità: quando un nemico che puoi vedere esce dalla tua portata, puoi usare la tua Reazione per fare un attacco in mischia contro di lui. Una creatura che usa l'azione Disimpegno lo evita.",
      en: "Opportunity Attack: when an enemy you can see moves out of your reach, you can use your Reaction to make one melee attack against it. A creature that takes the Disengage action avoids it.",
    },
    bardicInspirationDie: {
      it: "Un dado che un Bardo alleato ti concede (da d6 a d12); puoi tenerne solo uno alla volta. Entro l'ora successiva, quando fallisci un Test del d20, puoi tirarlo e sommare il risultato, trasformando magari il fallimento in un successo: il dado è speso quando viene tirato. Tocca la taglia che ricevi; tocca di nuovo quando lo tiri.",
      en: "A die an ally Bard gives you (d6–d12); you can hold only one at a time. Within the next hour, when you fail a D20 Test, you can roll it and add the result, possibly turning the failure into a success; the die is expended when rolled. Tap the size you receive; tap again when you roll it.",
    },
    passiveScore: {
      it: "Ciò che noti senza tirare: 10 più il bonus dell'abilità. Il DM lo consulta in silenzio, per esempio per capire se scorgi una creatura nascosta.",
      en: "What you notice without rolling: 10 plus the skill's bonus. The DM checks it quietly, for example to see whether you spot a hidden creature.",
    },
    abilityScores: {
      it: "I sei punteggi che definiscono il tuo eroe, da 3 (gracile) a 20 (leggendario). Ciò che conta di più è il modificatore davanti: lo sommi a quasi ogni tiro che effettui.",
      en: "The six scores that define your hero, from 3 (feeble) to 20 (legendary). What matters most is the modifier in front: you add it to nearly every roll you make.",
    },
    skillCheck: {
      it: "Quando l'esito è incerto, il DM richiede una prova: tira un d20 e somma il bonus dell'abilità. Il punto indica le abilità in cui hai competenza.",
      en: "When the outcome is uncertain, the DM calls for a check: roll a d20 and add the skill's bonus. The dot marks skills you are proficient in.",
    },
  },
  glossaryNames: {
    armorClass: {
      it: null,
      en: null,
    },
    hitPoints: {
      it: null,
      en: null,
    },
    initiative: {
      it: null,
      en: null,
    },
    speed: {
      it: null,
      en: null,
    },
    proficiencyBonus: {
      it: null,
      en: null,
    },
    spellSaveDc: {
      it: null,
      en: null,
    },
    spellAttack: {
      it: null,
      en: null,
    },
    bonusAction: {
      it: null,
      en: null,
    },
    reaction: {
      it: null,
      en: null,
    },
    concentration: {
      it: null,
      en: null,
    },
    attackRoll: {
      it: null,
      en: null,
    },
    spellSlot: {
      it: null,
      en: null,
    },
    cantrip: {
      it: null,
      en: null,
    },
    savingThrow: {
      it: null,
      en: null,
    },
    "base-dodge": {
      it: null,
      en: null,
    },
    "base-dash": {
      it: null,
      en: null,
    },
    "base-disengage": {
      it: null,
      en: null,
    },
    "base-hide": {
      it: null,
      en: null,
    },
    "base-opportunity-attack": {
      it: null,
      en: null,
    },
    bardicInspirationDie: {
      it: null,
      en: null,
    },
    passiveScore: {
      it: null,
      en: null,
    },
    abilityScores: {
      it: null,
      en: null,
    },
    skillCheck: {
      it: null,
      en: null,
    },
  },
  spells: {
    "vicious-mockery": {
      it: {
        name: "Beffa Crudele",
        gist: "TS su Saggezza o 1d6 danni Psichici e Svantaggio al suo prossimo tiro per colpire",
        range: "18 metri",
        duration: "Istantanea",
      },
      en: {
        name: "Vicious Mockery",
        gist: null,
        range: "60 feet",
        duration: "Instantaneous",
      },
    },
    "minor-illusion": {
      it: {
        name: "Illusione Minore",
        gist: "Crei un suono o l'immagine di un oggetto entro gittata",
        range: "9 metri",
        duration: "1 minuto",
      },
      en: {
        name: "Minor Illusion",
        gist: null,
        range: "30 feet",
        duration: "1 minute",
      },
    },
    "healing-word": {
      it: {
        name: "Parola Guaritrice",
        gist: "Una creatura che vedi recupera 2d4 + il tuo modificatore da incantatore Punti Ferita",
        range: "18 metri",
        duration: "Istantanea",
      },
      en: {
        name: "Healing Word",
        gist: null,
        range: "60 feet",
        duration: "Instantaneous",
      },
    },
    "dissonant-whispers": {
      it: {
        name: "Sussurri Dissonanti",
        gist: "Tiro salvezza su Saggezza o 3d6 danni Psichici e il bersaglio fugge con la sua reazione",
        range: "18 metri",
        duration: "Istantanea",
      },
      en: {
        name: "Dissonant Whispers",
        gist: null,
        range: "60 feet",
        duration: "Instantaneous",
      },
    },
    "faerie-fire": {
      it: {
        name: "Luminescenza",
        gist: "Cubo di 6 m: TS su Destrezza o evidenziati, e gli attacchi contro di loro hanno Vantaggio",
        range: "18 metri",
        duration: "Concentrazione, fino a 1 minuto",
      },
      en: {
        name: "Faerie Fire",
        gist: null,
        range: "60 feet",
        duration: "Concentration, up to 1 minute",
      },
    },
    "charm-person": {
      it: {
        name: "Charme su Persone",
        gist: "Un umanoide che fallisce un TS su Saggezza è Affascinato e amichevole verso di te",
        range: "9 metri",
        duration: "1 ora",
      },
      en: {
        name: "Charm Person",
        gist: null,
        range: "30 feet",
        duration: "1 hour",
      },
    },
    shatter: {
      it: {
        name: "Frantumare",
        gist: "Sfera di 3 metri: tiro salvezza su Costituzione o 3d8 danni da Tuono, metà se riesce",
        range: "18 metri",
        duration: "Istantanea",
      },
      en: {
        name: "Shatter",
        gist: null,
        range: "60 feet",
        duration: "Instantaneous",
      },
    },
    thunderwave: {
      it: {
        name: "Onda Tonante",
        gist: "Cubo di 4,5 metri: tiro salvezza su Costituzione o 2d8 danni da Tuono e spinta di 3 metri",
        range: "Se stessi (cubo di 4,5 metri)",
        duration: "Istantanea",
      },
      en: {
        name: "Thunderwave",
        gist: null,
        range: "Self (15-foot cube)",
        duration: "Instantaneous",
      },
    },
  },
  features: {
    "bard-bardic-inspiration": {
      it: {
        name: "Ispirazione Bardica",
        gist: "Azione Bonus: dai a una creatura entro 18 m un dado da sommare a un Test del d20 fallito",
      },
      en: {
        name: "Bardic Inspiration",
        gist: "As a Bonus Action, you inspire another creature within 60 feet that can see or hear you. It holds one Bardic Inspiration die for up to 1 hour. After it fails a D20 Test, it can roll the die and add it to the d20, potentially turning the failure into a success. A creature can hold only one die at a time. You can use this feature a number of times equal to your Charisma modifier (minimum 1).",
      },
    },
    "bard-lore-cutting-words": {
      it: {
        name: "Parole Taglienti",
        gist: "Reazione: spendi un dado di Ispirazione Bardica e sottrailo a un tiro entro 18 m",
      },
      en: {
        name: "Cutting Words",
        gist: "When a creature you can see within 60 feet makes an attack roll, ability check, or damage roll, you can use your reaction to expend one Bardic Inspiration die and subtract the number rolled from the creature's roll. You can do so after the roll but before effects are applied.",
      },
    },
  },
  playbook: {
    it: [
      {
        stepId: "movement:position",
        shape: "movement",
        status: "ready",
        before: "",
        strong: "Muoviti",
        after: " fino a 9 m, se ti serve avvicinarti.",
        why: null,
      },
      {
        stepId: "action:area-when-grouped",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Onda Tonante",
        after: " quando almeno 3 nemici sono vicini tra loro.",
        why: "Colpisce più nemici insieme; spendi uno slot di 1° livello.",
      },
      {
        stepId: "action:control-tough-foe",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Charme su Persone",
        after: " sul nemico più pericoloso.",
        why: "Può mettere fuori gioco quel nemico; spendi uno slot di 1° livello.",
      },
      {
        stepId: "action:default-attack",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Pugnale",
        after: " sul nemico più vicino.",
        why: "In media 4,5 danni (Beffa Crudele: 3,5).",
      },
      {
        stepId: "bonus:heal-ally-down",
        shape: "bonus",
        status: "ready",
        before: "",
        strong: "Parola Guaritrice",
        after: " su un alleato a terra.",
        why: "L'alleato a 0 Punti Ferita si rialza e ti lascia libera l'azione.",
      },
      {
        stepId: "reaction:opportunity-attack",
        shape: "reaction",
        status: "ready",
        before: "",
        strong: "Attacco di Opportunità",
        after: " quando un nemico esce dalla tua portata.",
        why: "Lo colpisci mentre se ne va.",
      },
    ],
    en: [
      {
        stepId: "movement:position",
        shape: "movement",
        status: "ready",
        before: "",
        strong: "Move",
        after: " up to 30 ft, if you need to get closer.",
        why: null,
      },
      {
        stepId: "action:area-when-grouped",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Thunderwave",
        after: " when 3 or more enemies are close together.",
        why: "It hits several enemies at once; you spend a level 1 spell slot.",
      },
      {
        stepId: "action:control-tough-foe",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Charm Person",
        after: " on the most dangerous enemy.",
        why: "It can take that enemy out of the fight; you spend a level 1 spell slot.",
      },
      {
        stepId: "action:default-attack",
        shape: "action",
        status: "ready",
        before: "",
        strong: "Dagger",
        after: " on the nearest enemy.",
        why: "On average 4.5 damage (Vicious Mockery: 3.5).",
      },
      {
        stepId: "bonus:heal-ally-down",
        shape: "bonus",
        status: "ready",
        before: "",
        strong: "Healing Word",
        after: " on an ally who is down.",
        why: "The ally at 0 Hit Points gets back up and it leaves your action free.",
      },
      {
        stepId: "reaction:opportunity-attack",
        shape: "reaction",
        status: "ready",
        before: "",
        strong: "Opportunity Attack",
        after: " when an enemy leaves your reach.",
        why: "You hit it as it leaves.",
      },
    ],
  },
  dump: {
    abilities: {
      STR: {
        score: 8,
        mod: "−1",
      },
      DEX: {
        score: 14,
        mod: "+2",
      },
      CON: {
        score: 14,
        mod: "+2",
      },
      INT: {
        score: 10,
        mod: "+0",
      },
      WIS: {
        score: 12,
        mod: "+1",
      },
      CHA: {
        score: 17,
        mod: "+3",
      },
    },
    saves: {
      STR: {
        proficient: false,
        bonus: "−1",
      },
      DEX: {
        proficient: true,
        bonus: "+4",
      },
      CON: {
        proficient: false,
        bonus: "+2",
      },
      INT: {
        proficient: false,
        bonus: "+0",
      },
      WIS: {
        proficient: false,
        bonus: "+1",
      },
      CHA: {
        proficient: true,
        bonus: "+5",
      },
    },
    skills: {
      acrobatics: {
        proficiency: "proficient",
        bonus: "+4",
      },
      "animal-handling": {
        proficiency: "halfProficiency",
        bonus: "+2",
      },
      arcana: {
        proficiency: "halfProficiency",
        bonus: "+1",
      },
      athletics: {
        proficiency: "halfProficiency",
        bonus: "+0",
      },
      deception: {
        proficiency: "proficient",
        bonus: "+5",
      },
      history: {
        proficiency: "proficient",
        bonus: "+2",
      },
      insight: {
        proficiency: "proficient",
        bonus: "+3",
      },
      intimidation: {
        proficiency: "halfProficiency",
        bonus: "+4",
      },
      investigation: {
        proficiency: "halfProficiency",
        bonus: "+1",
      },
      medicine: {
        proficiency: "halfProficiency",
        bonus: "+2",
      },
      nature: {
        proficiency: "halfProficiency",
        bonus: "+1",
      },
      perception: {
        proficiency: "proficient",
        bonus: "+3",
      },
      performance: {
        proficiency: "expertise",
        bonus: "+7",
      },
      persuasion: {
        proficiency: "expertise",
        bonus: "+7",
      },
      religion: {
        proficiency: "halfProficiency",
        bonus: "+1",
      },
      "sleight-of-hand": {
        proficiency: "proficient",
        bonus: "+4",
      },
      stealth: {
        proficiency: "proficient",
        bonus: "+4",
      },
      survival: {
        proficiency: "halfProficiency",
        bonus: "+2",
      },
    },
    passives: {
      perception: 13,
      insight: 13,
      investigation: 11,
    },
    vitals: {
      acEffective: 13,
      hpMaxStored: 24,
      hpMaxComputed: 24,
      initiative: 4,
      attacksPerAction: 1,
      walkingSpeedFt: 30,
      carryingCapacityLb: 120,
    },
    spellcasting: {
      ability: "CHA",
      saveDC: 13,
      attackBonus: 5,
      preparedMax: 6,
      slots: [
        {
          level: 1,
          total: 4,
        },
        {
          level: 2,
          total: 2,
        },
      ],
    },
    trackers: [
      {
        id: "bard-bardic-inspiration",
        label: "Bardic Inspiration",
        max: 3,
      },
      {
        id: "race:elf:elven-lineage:detect-magic",
        label: "Detect Magic",
        max: 1,
      },
    ],
    proficiencyBonus: 2,
  },
};
