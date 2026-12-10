/* Detail-sheet data for the prototypes: public SRD 5.2.1 text (CC BY 4.0) from src/i18n/<locale>/srd and
 * spell metadata from src/data/spells, generated for the 2026-12 restyle. No private-pack text: in the
 * app the lore section comes from the private pack; here it stays a collapsed, empty stand-in.
 * `links` lists names that link onward inside any text (spell -> condition -> rule). */
window.DETAILS = {
  spell: {
    "vicious-mockery": {
      level: 0,
      school: "enchantment",
      castingTime: "action",
      concentration: false,
      save: "WIS",
      components: "V",
      it: {
        name: "Beffa Crudele",
        description:
          "L'incantatore pronuncia una sequenza di insulti mescolati a impercettibili ammaliamenti contro una creatura entro gittata che egli è in grado di vedere o di sentire. Il bersaglio deve superare un tiro salvezza su Saggezza, altrimenti subisce 1d6 danni psichici e svantaggio al tiro per colpire successivo che effettua prima della fine del suo turno successivo.",
        higherLevels:
          "I danni aumentano di 1d6 quando l'incantatore raggiunge il 5° livello (2d6), l'11° livello (3d6) e il 17° livello (4d6).",
        range: "18 metri",
        duration: "Istantanea",
        gist: "TS su Saggezza o 1d6 danni Psichici e Svantaggio al suo prossimo tiro per colpire",
      },
      en: {
        name: "Vicious Mockery",
        description:
          "You unleash a string of insults laced with subtle enchantments at one creature you can see or hear within range. The target must succeed on a Wisdom saving throw or take 1d6 Psychic damage and have Disadvantage on the next attack roll it makes before the end of its next turn.",
        higherLevels:
          "The damage increases by 1d6 when you reach levels 5 (2d6), 11 (3d6), and 17 (4d6).",
        range: "60 feet",
        duration: "Instantaneous",
        gist: null,
      },
    },
    "minor-illusion": {
      level: 0,
      school: "illusion",
      castingTime: "action",
      concentration: false,
      save: null,
      components: "VS",
      it: {
        name: "Illusione Minore",
        description:
          "L'incantatore crea un suono o un'immagine di un oggetto entro gittata che permane per la durata dell'incantesimo. Di seguito sono descritti gli effetti di ciascuno di essi. L'illusione termina se l'incantatore lancia nuovamente l'incantesimo.\n\nSe una creatura effettua l'azione di Studio per esaminare il suono o l'immagine, può determinare che si tratta di un'illusione superando una prova di Intelligenza (Indagare) contro la CD del tiro salvezza sull'incantesimo. Se una creatura riconosce l'illusione per ciò che è, l'illusione risulta attenuata per quella creatura.\n\nSuono. Se l'incantatore crea un suono, la sua intensità può variare da quella di un sussurro a quella di un urlo. Può trattarsi della voce dell'incantatore o di altri, del ruggito di un leone, di un rullo di tamburi o di un qualsiasi altro suono a sua scelta. Il suono può echeggiare ininterrottamente per tutta la durata dell'incantesimo, oppure l'incantatore può emettere dei suoni separati in momenti diversi prima che l'incantesimo termini.\n\nImmagine. Se l'incantatore crea l'immagine di un oggetto (come per esempio una sedia, una serie di impronte nel fango o uno scrigno), quell'oggetto non deve essere più grande di un cubo con spigolo di 1,5 metri. L'illusione non può emettere suoni, luci, odori o qualsiasi altro effetto sensoriale L'illusione può essere rivelata da un'interazione fisica, poiché gli oggetti possono attraversarla.",
        higherLevels: null,
        range: "9 metri",
        duration: "1 minuto",
        gist: "Crei un suono o l'immagine di un oggetto entro gittata",
      },
      en: {
        name: "Minor Illusion",
        description:
          "You create a sound or an image of an object within range that lasts for the duration. See the descriptions below for the effects of each. The illusion ends if you cast this spell again.\n\nIf a creature takes a Study action to examine the sound or image, the creature can determine that it is an illusion with a successful Intelligence (Investigation) check against your spell save DC. If a creature discerns the illusion for what it is, the illusion becomes faint to the creature.\n\nSound. If you create a sound, its volume can range from a whisper to a scream. It can be your voice, someone else's voice, a lion's roar, a beating of drums, or any other sound you choose. The sound continues unabated throughout the duration, or you can make discrete sounds at different times before the spell ends.\n\nImage. If you create an image of an object—such as a chair, muddy footprints, or a small chest—it must be no larger than a 5-foot Cube. The image can't create sound, light, smell, or any other sensory effect. Physical interaction with the image reveals it to be an illusion, since things can pass through it.",
        higherLevels: null,
        range: "30 feet",
        duration: "1 minute",
        gist: null,
      },
    },
    "healing-word": {
      level: 1,
      school: "abjuration",
      castingTime: "bonus action",
      concentration: false,
      save: "DEX",
      components: "V",
      it: {
        name: "Parola Guaritrice",
        description:
          "Una creatura scelta dall'incantatore entro gittata e che egli è in grado di vedere recupera un ammontare di punti ferita pari a 2d4 più il modificatore di caratteristica da incantatore dell'incantatore.",
        higherLevels:
          "La guarigione aumenta di 2d4 per ogni slot di livello superiore al 1°.",
        range: "18 metri",
        duration: "Istantanea",
        gist: "Una creatura che vedi recupera 2d4 + il tuo modificatore da incantatore Punti Ferita",
      },
      en: {
        name: "Healing Word",
        description:
          "A creature of your choice that you can see within range regains Hit Points equal to 2d4 plus your spellcasting ability modifier.",
        higherLevels: "The healing increases by 2d4 for each spell slot level above 1.",
        range: "60 feet",
        duration: "Instantaneous",
        gist: null,
      },
    },
    "dissonant-whispers": {
      level: 1,
      school: "enchantment",
      castingTime: "action",
      concentration: false,
      save: "WIS",
      components: "V",
      it: {
        name: "Sussurri Dissonanti",
        description:
          "Una creatura a scelta dell'incantatore, situata entro gittata e che egli è in grado di vedere, sente una melodia dissonante nella sua mente. Il bersaglio effettua un tiro salvezza su Saggezza. Se lo fallisce, subisce 3d6 danni psichici e, se disponibile, deve usare immediatamente la sua reazione per muoversi fin dove la sua velocità glielo consente, percorrendo la via più sicura. In caso di successo, subisce soltanto la metà di quei danni.",
        higherLevels:
          "I danni aumentano di 1d6 per ogni slot di livello superiore al 1°.",
        range: "18 metri",
        duration: "Istantanea",
        gist: "Tiro salvezza su Saggezza o 3d6 danni Psichici e il bersaglio fugge con la sua reazione",
      },
      en: {
        name: "Dissonant Whispers",
        description:
          "One creature of your choice that you can see within range hears a discordant melody in its mind. The target makes a Wisdom saving throw. On a failed save, it takes 3d6 Psychic damage and must immediately use its Reaction, if available, to move as far away from you as it can, using the safest route. On a successful save, the target takes half as much damage only.",
        higherLevels: "The damage increases by 1d6 for each spell slot level above 1.",
        range: "60 feet",
        duration: "Instantaneous",
        gist: null,
      },
    },
    "faerie-fire": {
      level: 1,
      school: "evocation",
      castingTime: "action",
      concentration: true,
      save: "DEX",
      components: "V",
      it: {
        name: "Luminescenza",
        description:
          "Gli oggetti contenuti in un cubo con spigolo di 6 metri entro gittata vengono evidenziati da un alone di luce blu, verde o viola (a scelta dell'incantatore). Ogni creatura presente nel cubo viene a sua volta evidenziata se fallisce un tiro salvezza su Destrezza. Per la durata dell'incantesimo, gli oggetti e le creature influenzate proiettano luce fioca entro un raggio di 3 metri e non possono beneficiare della condizione di invisibilità.\n\nI tiri per colpire contro una creatura influenzata o un oggetto influenzato dispongono di vantaggio se l'attaccante è in grado di vederli.",
        higherLevels: null,
        range: "18 metri",
        duration: "Concentrazione, fino a 1 minuto",
        gist: "Cubo di 6 m: TS su Destrezza o evidenziati, e gli attacchi contro di loro hanno Vantaggio",
      },
      en: {
        name: "Faerie Fire",
        description:
          "Objects in a 20-foot Cube within range are outlined in blue, green, or violet light (your choice). Each creature in the Cube is also outlined if it fails a Dexterity saving throw. For the duration, objects and affected creatures shed Dim Light in a 10-foot radius and can't benefit from the Invisible condition.\n\nAttack rolls against an affected creature or object have Advantage if the attacker can see it.",
        higherLevels: null,
        range: "60 feet",
        duration: "Concentration, up to 1 minute",
        gist: null,
      },
    },
    "charm-person": {
      level: 1,
      school: "enchantment",
      castingTime: "action",
      concentration: false,
      save: "WIS",
      components: "VS",
      it: {
        name: "Charme su Persone",
        description:
          "Un umanoide entro gittata che l'incantatore è in grado di vedere effettua un tiro salvezza su Saggezza, disponendo di vantaggio se l'incantatore o i suoi alleati stanno combattendo contro di essa. In caso di fallimento, il bersaglio è affascinato fino al termine dell'incantesimo o finché non gli vengono inflitti danni dall'incantatore o i suoi alleati. La creatura affascinata è amichevole nei confronti dell'incantatore. Al termine dell'incantesimo, il bersaglio capirà di essere stato affascinato dall'incantatore.",
        higherLevels:
          "L'incantatore può bersagliare una creatura aggiuntiva per ogni slot di livello superiore al 1°.",
        range: "9 metri",
        duration: "1 ora",
        gist: "Un umanoide che fallisce un TS su Saggezza è Affascinato e amichevole verso di te",
      },
      en: {
        name: "Charm Person",
        description:
          "One Humanoid you can see within range makes a Wisdom saving throw. It does so with Advantage if you or your allies are fighting it. On a failed save, the target has the Charmed condition until the spell ends or until you or your allies damage it. The Charmed creature is Friendly to you. When the spell ends, the target knows it was Charmed by you.",
        higherLevels:
          "You can target one additional creature for each spell slot level above 1.",
        range: "30 feet",
        duration: "1 hour",
        gist: null,
      },
    },
    shatter: {
      level: 2,
      school: "evocation",
      castingTime: "action",
      concentration: false,
      save: "CON",
      components: "VS",
      it: {
        name: "Frantumare",
        description:
          "Un rumore assordante esplode da un punto a scelta dell'incantatore entro gittata. Ogni creatura all'interno di una sfera di 3 metri di raggio centrata su quel punto effettua un tiro salvezza su Costituzione. In caso di fallimento, subisce 3d8 danni da tuono o la metà dei danni in caso di successo. Un costrutto subisce svantaggio al tiro salvezza.\n\nAnche un oggetto non magico che non sia indossato o trasportato subisce i danni se si trova entro l'area dell'incantesimo.",
        higherLevels:
          "I danni aumentano di 1d8 per ogni slot di livello superiore al 2°.",
        range: "18 metri",
        duration: "Istantanea",
        gist: "Sfera di 3 metri: tiro salvezza su Costituzione o 3d8 danni da Tuono, metà se riesce",
      },
      en: {
        name: "Shatter",
        description:
          "A loud noise erupts from a point of your choice within range. Each creature in a 10-foot-radius Sphere centered there makes a Constitution saving throw, taking 3d8 Thunder damage on a failed save or half as much damage on a successful one. A Construct has Disadvantage on the save.\n\nA nonmagical object that isn't being worn or carried also takes the damage if it's in the spell's area.",
        higherLevels: "The damage increases by 1d8 for each spell slot level above 2.",
        range: "60 feet",
        duration: "Instantaneous",
        gist: null,
      },
    },
    thunderwave: {
      level: 1,
      school: "evocation",
      castingTime: "action",
      concentration: false,
      save: "CON",
      components: "VS",
      it: {
        name: "Onda Tonante",
        description:
          "L'incantatore sprigiona un'ondata di energia tonante. Ogni creatura entro un cubo con spigolo di 4,5 metri originato dall'incantatore effettua un tiro salvezza su Costituzione. Se lo fallisce, subisce 2d8 danni da tuono e viene spinta a una distanza di 3 metri dall'incantatore. In caso di successo, subisce soltanto la metà di quei danni.\n\nInoltre, gli oggetti non fissati e situati interamente nel cubo vengono spinti a 3 metri dall'incantatore, con un boato tonante entro 90 metri.",
        higherLevels:
          "I danni aumentano di 1d8 per ogni slot di livello superiore al 1°.",
        range: "Se stessi (cubo di 4,5 metri)",
        duration: "Istantanea",
        gist: "Cubo di 4,5 metri: tiro salvezza su Costituzione o 2d8 danni da Tuono e spinta di 3 metri",
      },
      en: {
        name: "Thunderwave",
        description:
          "You unleash a wave of thunderous energy. Each creature in a 15-foot Cube originating from you makes a Constitution saving throw. On a failed save, a creature takes 2d8 Thunder damage and is pushed 10 feet away from you. On a successful save, a creature takes half as much damage only.\n\nIn addition, unsecured objects that are entirely within the Cube are pushed 10 feet away from you, and a thunderous boom is audible within 300 feet.",
        higherLevels: "The damage increases by 1d8 for each spell slot level above 1.",
        range: "Self (15-foot cube)",
        duration: "Instantaneous",
        gist: null,
      },
    },
  },
  condition: {
    blinded: {
      it: {
        description:
          "Una creatura accecata non può vedere e fallisce automaticamente qualsiasi prova di caratteristica che richieda la vista. I tiri per colpire contro la creatura hanno Vantaggio, e i tiri per colpire della creatura hanno Svantaggio.",
        effects: [
          "Non può vedere.",
          "Fallisce automaticamente le prove di caratteristica che richiedono la vista.",
          "I tiri per colpire contro di te hanno Vantaggio.",
          "I tuoi tiri per colpire hanno Svantaggio.",
        ],
        name: "Accecato",
      },
      en: {
        description:
          "A blinded creature can't see and automatically fails any ability check that requires sight. Attack rolls against the creature have Advantage, and the creature's attack rolls have Disadvantage.",
        effects: [
          "Can't see.",
          "Automatically fails ability checks requiring sight.",
          "Attack rolls against you have Advantage.",
          "Your attack rolls have Disadvantage.",
        ],
        name: "Blinded",
      },
    },
    charmed: {
      it: {
        description:
          "Una creatura affascinata non può attaccare l'incantatore né prendere di mira l'incantatore con capacità dannose o effetti magici. L'incantatore ha Vantaggio su qualsiasi prova di caratteristica per interagire socialmente con la creatura.",
        effects: [
          "Non può attaccare l'incantatore né prendere di mira l'incantatore con capacità dannose o effetti magici.",
          "L'incantatore ha Vantaggio sulle prove di caratteristica per interagire socialmente con te.",
        ],
        name: "Affascinato",
      },
      en: {
        description:
          "A charmed creature can't attack the charmer or target the charmer with harmful abilities or magical effects. The charmer has Advantage on any ability check to interact socially with the creature.",
        effects: [
          "Can't attack the charmer or target the charmer with harmful abilities or magical effects.",
          "The charmer has Advantage on ability checks to interact socially with you.",
        ],
        name: "Charmed",
      },
    },
    deafened: {
      it: {
        description:
          "Una creatura assordata non può sentire e fallisce automaticamente qualsiasi prova di caratteristica che richieda l'udito.",
        effects: [
          "Non può sentire.",
          "Fallisce automaticamente le prove di caratteristica che richiedono l'udito.",
        ],
        name: "Assordato",
      },
      en: {
        description:
          "A deafened creature can't hear and automatically fails any ability check that requires hearing.",
        effects: ["Can't hear.", "Automatically fails ability checks requiring hearing."],
        name: "Deafened",
      },
    },
    exhaustion: {
      it: {
        description:
          "Mentre hai la condizione Indebolimento, subisci i seguenti effetti. Livelli di Indebolimento: Ogni volta che ricevi la condizione Indebolimento, guadagni 1 livello di Indebolimento. Muori se il tuo livello di Indebolimento è 6. Terminare la Condizione: Completare un Riposo Lungo rimuove 1 dei tuoi livelli di Indebolimento. Quando il tuo livello di Indebolimento raggiunge 0, la condizione termina.",
        effects: [
          "Test con d20 penalizzati: sottrai 2 × il tuo livello di Indebolimento da ogni Test con d20 (prove di caratteristica, tiri per colpire, tiri salvezza).",
          "Velocità ridotta: sottrai 5 × il livello di Indebolimento dalla tua Velocità.",
          "Al livello di Indebolimento 6, muori.",
          "Completare un Riposo Lungo rimuove 1 livello di Indebolimento.",
        ],
        name: "Indebolimento",
      },
      en: {
        description:
          "While you have the Exhaustion condition, you experience the following effects. Exhaustion Levels: Each time you receive the Exhaustion condition, you gain 1 Exhaustion level. You die if your Exhaustion level is 6. Ending the Condition: Finishing a Long Rest removes 1 of your Exhaustion levels. When your Exhaustion level reaches 0, the condition ends.",
        effects: [
          "D20 Tests affected: subtract 2 × your Exhaustion level from every D20 Test (ability checks, attack rolls, saving throws).",
          "Speed reduced: subtract 5 × Exhaustion level from your Speed.",
          "At Exhaustion level 6, you die.",
          "Finishing a Long Rest removes 1 Exhaustion level.",
        ],
        name: "Exhaustion",
      },
    },
    frightened: {
      it: {
        description:
          "Una creatura spaventata ha Svantaggio sulle prove di caratteristica e sui tiri per colpire mentre la fonte della sua paura è entro la linea di vista. La creatura non può avvicinarsi volontariamente alla fonte della sua paura.",
        effects: [
          "Svantaggio sulle prove di caratteristica e sui tiri per colpire mentre la fonte della paura è entro la linea di vista.",
          "Non può avvicinarsi volontariamente alla fonte della paura.",
        ],
        name: "Spaventato",
      },
      en: {
        description:
          "A frightened creature has Disadvantage on ability checks and attack rolls while the source of its fear is within line of sight. The creature can't willingly move closer to the source of its fear.",
        effects: [
          "Disadvantage on ability checks and attack rolls while the source of fear is within line of sight.",
          "Can't willingly move closer to the source of fear.",
        ],
        name: "Frightened",
      },
    },
    grappled: {
      it: {
        description:
          "La Velocità di una creatura afferrata si riduce a 0 e non può essere aumentata. Ha Svantaggio sui tiri per colpire contro qualsiasi bersaglio diverso da chi la afferra. Chi afferra può trascinarla o trasportarla mentre si muove, a un costo di movimento extra per chi afferra. La condizione termina se chi afferra è Incapacitato o se la creatura afferrata viene spostata al di fuori della portata della presa da un effetto.",
        effects: [
          "La Velocità si riduce a 0 e non può essere aumentata.",
          "Svantaggio sui tiri per colpire contro qualsiasi bersaglio diverso da chi ti afferra.",
          "Chi ti afferra può trascinarti o trasportarti, a un costo di movimento extra per lui.",
          "La condizione termina se chi afferra è Incapacitato.",
          "La condizione termina se vieni spostato al di fuori della portata della presa da un effetto.",
        ],
        name: "Afferrato",
      },
      en: {
        description:
          "A grappled creature's Speed is reduced to 0 and can't be increased. It has Disadvantage on attack rolls against any target other than the grappler. The grappler can drag or carry it when it moves, at an extra movement cost to the grappler. The condition ends if the grappler is Incapacitated or if the grappled creature is moved outside the grapple's reach by an effect.",
        effects: [
          "Speed is reduced to 0 and can't be increased.",
          "Disadvantage on attack rolls against any target other than the grappler.",
          "The grappler can drag or carry you, at extra movement cost to it.",
          "Condition ends if the grappler is Incapacitated.",
          "Condition ends if you are moved outside the grapple's reach by an effect.",
        ],
        name: "Grappled",
      },
    },
    incapacitated: {
      it: {
        description:
          "Una creatura incapacitata non può compiere Azioni, Azioni Bonus o Reazioni, la sua Concentrazione si interrompe e non può parlare. Se tira Iniziativa mentre è incapacitata, ha Svantaggio al tiro.",
        effects: [
          "Non può compiere Azioni.",
          "Non può compiere Azioni Bonus.",
          "Non può compiere Reazioni.",
          "La Concentrazione si interrompe.",
          "Non può parlare.",
          "Svantaggio ai tiri di Iniziativa effettuati mentre sei Incapacitato.",
        ],
        name: "Incapacitato",
      },
      en: {
        description:
          "An incapacitated creature can't take Actions, Bonus Actions, or Reactions, its Concentration breaks, and it can't speak. If it rolls Initiative while incapacitated, it has Disadvantage on the roll.",
        effects: [
          "Can't take Actions.",
          "Can't take Bonus Actions.",
          "Can't take Reactions.",
          "Concentration breaks.",
          "Can't speak.",
          "Disadvantage on Initiative rolls made while Incapacitated.",
        ],
        name: "Incapacitated",
      },
    },
    invisible: {
      it: {
        description:
          "Una creatura invisibile ha Vantaggio al tiro di Iniziativa se era invisibile quando lo ha effettuato. Non è interessata da alcun effetto che richieda che il suo bersaglio sia visto, a meno che chi crea l'effetto non riesca in qualche modo a vederla (anche l'equipaggiamento che indossa o trasporta è occultato). I tiri per colpire contro la creatura hanno Svantaggio, e i tiri per colpire della creatura hanno Vantaggio — a meno che una creatura non riesca in qualche modo a vederla, nel qual caso questo beneficio non si applica contro di essa.",
        effects: [
          "Vantaggio al tiro di Iniziativa se eri invisibile quando lo hai effettuato.",
          "Occultato — non sei interessato da effetti che richiedono di essere visto (anche l'equipaggiamento), a meno che la fonte non riesca in qualche modo a vederti.",
          "I tiri per colpire contro di te hanno Svantaggio, e i tuoi tiri per colpire hanno Vantaggio (a meno che una creatura non riesca in qualche modo a vederti).",
        ],
        name: "Invisibile",
      },
      en: {
        description:
          "An invisible creature has Advantage on its Initiative roll if it was invisible when it rolled. It is unaffected by any effect that requires its target to be seen, unless the effect's creator can somehow see it (equipment it wears or carries is concealed too). Attack rolls against the creature have Disadvantage, and the creature's attack rolls have Advantage — unless a creature can somehow see it, which negates this benefit against that creature.",
        effects: [
          "Advantage on your Initiative roll if you were invisible when you rolled.",
          "Concealed — unaffected by effects that require you to be seen (equipment too), unless the source can somehow see you.",
          "Attack rolls against you have Disadvantage, and your attack rolls have Advantage (unless a creature can somehow see you).",
        ],
        name: "Invisible",
      },
    },
    paralyzed: {
      it: {
        description:
          "Una creatura paralizzata è Incapacitata e non può muoversi o parlare. La creatura fallisce automaticamente i tiri salvezza su Forza e Destrezza. I tiri per colpire contro la creatura hanno Vantaggio. Qualsiasi attacco che colpisce la creatura è un Colpo Critico se l'attaccante è entro 1,5 metri dalla creatura.",
        effects: [
          "Incapacitato (non può compiere Azioni, Azioni Bonus o Reazioni).",
          "Non può muoversi o parlare.",
          "Fallisce automaticamente i tiri salvezza su Forza e Destrezza.",
          "I tiri per colpire contro di te hanno Vantaggio.",
          "Qualsiasi colpo entro 1,5 metri è un Colpo Critico.",
        ],
        name: "Paralizzato",
      },
      en: {
        description:
          "A paralyzed creature is Incapacitated and can't move or speak. The creature automatically fails Strength and Dexterity saving throws. Attack rolls against the creature have Advantage. Any attack that hits the creature is a Critical Hit if the attacker is within 5 feet of the creature.",
        effects: [
          "Incapacitated (can't take Actions, Bonus Actions, or Reactions).",
          "Can't move or speak.",
          "Automatically fails Strength and Dexterity saving throws.",
          "Attack rolls against you have Advantage.",
          "Any hit from within 5 feet is a Critical Hit.",
        ],
        name: "Paralyzed",
      },
    },
    petrified: {
      it: {
        description:
          "Una creatura pietrificata viene trasformata, insieme a tutti gli oggetti non magici che indossa o trasporta, in una sostanza solida inanimata (di solito pietra). Il suo peso aumenta di dieci volte e smette di invecchiare. La creatura è Incapacitata, non può muoversi o parlare ed è inconsapevole di ciò che la circonda. I tiri per colpire contro la creatura hanno Vantaggio. La creatura fallisce automaticamente i tiri salvezza su Forza e Destrezza. La creatura ha Resistenza a tutti i danni. La creatura è immune al Veleno e alle Malattie, sebbene un veleno o una malattia già nel suo sistema sia sospeso, non neutralizzato.",
        effects: [
          "Trasformato in sostanza solida (di solito pietra); peso × 10.",
          "Incapacitato (non può compiere Azioni, Azioni Bonus o Reazioni).",
          "Non può muoversi o parlare, inconsapevole dell'ambiente circostante.",
          "I tiri per colpire contro di te hanno Vantaggio.",
          "Fallisce automaticamente i tiri salvezza su Forza e Destrezza.",
          "Resistenza a tutti i danni.",
          "Immune al Veleno e alle Malattie (quelle esistenti sono sospese).",
          "Smette di invecchiare.",
        ],
        name: "Pietrificato",
      },
      en: {
        description:
          "A petrified creature is transformed, along with any nonmagical objects it is wearing or carrying, into a solid inanimate substance (usually stone). Its weight increases by a factor of ten, and it ceases aging. The creature is Incapacitated, can't move or speak, and is unaware of its surroundings. Attack rolls against the creature have Advantage. The creature automatically fails Strength and Dexterity saving throws. The creature has Resistance to all damage. The creature is immune to Poison and Disease, although a poison or disease already in its system is suspended, not neutralized.",
        effects: [
          "Transformed into solid substance (usually stone); weight × 10.",
          "Incapacitated (can't take Actions, Bonus Actions, or Reactions).",
          "Can't move or speak, unaware of surroundings.",
          "Attack rolls against you have Advantage.",
          "Automatically fails Strength and Dexterity saving throws.",
          "Resistance to all damage.",
          "Immune to Poison and Disease (existing ones suspended).",
          "Ceases aging.",
        ],
        name: "Petrified",
      },
    },
    poisoned: {
      it: {
        description:
          "Una creatura avvelenata ha Svantaggio sui tiri per colpire e sulle prove di caratteristica.",
        effects: [
          "Svantaggio sui tiri per colpire.",
          "Svantaggio sulle prove di caratteristica.",
        ],
        name: "Avvelenato",
      },
      en: {
        description:
          "A poisoned creature has Disadvantage on attack rolls and ability checks.",
        effects: ["Disadvantage on attack rolls.", "Disadvantage on ability checks."],
        name: "Poisoned",
      },
    },
    prone: {
      it: {
        description:
          "L'unica opzione di movimento di una creatura prona è strisciare (ogni 30 cm di movimento costa 30 cm extra), a meno che non si rialzi terminando così la condizione. La creatura ha Svantaggio sui tiri per colpire. Un tiro per colpire contro la creatura ha Vantaggio se l'attaccante è entro 1,5 metri dalla creatura. Altrimenti, il tiro per colpire ha Svantaggio.",
        effects: [
          "L'unica opzione di movimento è strisciare (costa 30 cm extra per ogni 30 cm).",
          "Può rialzarsi (costa metà della Velocità) per terminare la condizione.",
          "Svantaggio sui tiri per colpire.",
          "I tiri per colpire contro di te hanno Vantaggio se l'attaccante è entro 1,5 metri.",
          "I tiri per colpire contro di te hanno Svantaggio se l'attaccante è oltre 1,5 metri.",
        ],
        name: "Prono",
      },
      en: {
        description:
          "A prone creature's only movement option is to crawl (every foot of movement costs 1 extra foot), unless it stands up and thereby ends the condition. The creature has Disadvantage on attack rolls. An attack roll against the creature has Advantage if the attacker is within 5 feet of the creature. Otherwise, the attack roll has Disadvantage.",
        effects: [
          "Only movement option is to crawl (costs 1 extra foot per foot).",
          "Can stand up (costs half your Speed) to end the condition.",
          "Disadvantage on attack rolls.",
          "Attack rolls against you have Advantage if attacker is within 5 feet.",
          "Attack rolls against you have Disadvantage if attacker is farther than 5 feet.",
        ],
        name: "Prone",
      },
    },
    restrained: {
      it: {
        description:
          "La Velocità di una creatura trattenuta diventa 0 e non può beneficiare di alcun bonus alla sua Velocità. I tiri per colpire contro la creatura hanno Vantaggio, e i tiri per colpire della creatura hanno Svantaggio. La creatura ha Svantaggio sui tiri salvezza su Destrezza.",
        effects: [
          "La Velocità diventa 0, non può beneficiare di bonus alla Velocità.",
          "I tiri per colpire contro di te hanno Vantaggio.",
          "I tuoi tiri per colpire hanno Svantaggio.",
          "Svantaggio sui tiri salvezza su Destrezza.",
        ],
        name: "Trattenuto",
      },
      en: {
        description:
          "A restrained creature's Speed becomes 0, and it can't benefit from any bonus to its Speed. Attack rolls against the creature have Advantage, and the creature's attack rolls have Disadvantage. The creature has Disadvantage on Dexterity saving throws.",
        effects: [
          "Speed becomes 0, can't benefit from bonuses to Speed.",
          "Attack rolls against you have Advantage.",
          "Your attack rolls have Disadvantage.",
          "Disadvantage on Dexterity saving throws.",
        ],
        name: "Restrained",
      },
    },
    stunned: {
      it: {
        description:
          "Una creatura stordita ha la condizione Incapacitato (non può compiere Azioni, Azioni Bonus o Reazioni; la Concentrazione si interrompe; non può parlare). Fallisce automaticamente i tiri salvezza su Forza e Destrezza, e i tiri per colpire contro di essa hanno Vantaggio. A differenza di Paralizzato, Stordito non riduce la Velocità a 0.",
        effects: [
          "Incapacitato (non può compiere Azioni, Azioni Bonus o Reazioni; la Concentrazione si interrompe; non può parlare).",
          "Fallisce automaticamente i tiri salvezza su Forza e Destrezza.",
          "I tiri per colpire contro di te hanno Vantaggio.",
        ],
        name: "Stordito",
      },
      en: {
        description:
          "A stunned creature has the Incapacitated condition (can't take Actions, Bonus Actions, or Reactions; Concentration breaks; can't speak). It automatically fails Strength and Dexterity saving throws, and attack rolls against it have Advantage. Unlike Paralyzed, Stunned doesn't reduce Speed to 0.",
        effects: [
          "Incapacitated (can't take Actions, Bonus Actions, or Reactions; Concentration breaks; can't speak).",
          "Automatically fails Strength and Dexterity saving throws.",
          "Attack rolls against you have Advantage.",
        ],
        name: "Stunned",
      },
    },
    unconscious: {
      it: {
        description:
          "Una creatura priva di sensi è Incapacitata, non può muoversi o parlare ed è inconsapevole di ciò che la circonda. La creatura lascia cadere tutto ciò che tiene in mano e cade Prona. La creatura fallisce automaticamente i tiri salvezza su Forza e Destrezza. I tiri per colpire contro la creatura hanno Vantaggio. Qualsiasi attacco che colpisce la creatura è un Colpo Critico se l'attaccante è entro 1,5 metri dalla creatura.",
        effects: [
          "Incapacitato (non può compiere Azioni, Azioni Bonus o Reazioni).",
          "Non può muoversi o parlare, inconsapevole dell'ambiente circostante.",
          "Lascia cadere gli oggetti tenuti in mano e cade Prono.",
          "Fallisce automaticamente i tiri salvezza su Forza e Destrezza.",
          "I tiri per colpire contro di te hanno Vantaggio.",
          "Qualsiasi colpo entro 1,5 metri è un Colpo Critico.",
        ],
        name: "Privo di Sensi",
      },
      en: {
        description:
          "An unconscious creature is Incapacitated, can't move or speak, and is unaware of its surroundings. The creature drops whatever it's holding and falls Prone. The creature automatically fails Strength and Dexterity saving throws. Attack rolls against the creature have Advantage. Any attack that hits the creature is a Critical Hit if the attacker is within 5 feet of the creature.",
        effects: [
          "Incapacitated (can't take Actions, Bonus Actions, or Reactions).",
          "Can't move or speak, unaware of surroundings.",
          "Drops held items and falls Prone.",
          "Automatically fails Strength and Dexterity saving throws.",
          "Attack rolls against you have Advantage.",
          "Any hit from within 5 feet is a Critical Hit.",
        ],
        name: "Unconscious",
      },
    },
  },
  rule: {
    "action.dash": {
      it: {
        name: "Scatto",
        effect: "Raddoppia il movimento",
      },
      en: {
        name: "Dash",
        effect: "Double movement speed",
      },
    },
    "action.dodge": {
      it: {
        name: "Schivata",
        effect: "Attacchi su di te in svantaggio",
      },
      en: {
        name: "Dodge",
        effect: "Attacks vs you have Disadvantage",
      },
    },
    "action.disengage": {
      it: {
        name: "Disimpegno",
        effect: "Mov. non provoca AA",
      },
      en: {
        name: "Disengage",
        effect: "Movement doesn't provoke OA",
      },
    },
    "action.help": {
      it: {
        name: "Aiuto",
        effect: "Alleato ottiene Vantaggio",
      },
      en: {
        name: "Help",
        effect: "Ally gains Advantage on next attack or check",
      },
    },
    "action.hide": {
      it: {
        name: "Nascondersi",
        effect: "Prova Furtività CD 15 → Invisibile",
      },
      en: {
        name: "Hide",
        effect: "DC 15 Stealth check → Invisible",
      },
    },
    "action.magic": {
      it: {
        name: "Magia",
        effect: "Lancia un incantesimo o usa oggetto/capacità magica",
      },
      en: {
        name: "Magic",
        effect: "Cast a spell or use a magic item or feature",
      },
    },
    "action.ready": {
      it: {
        name: "Prepararsi",
        effect: "Imposta innesco → reazione",
      },
      en: {
        name: "Ready",
        effect: "Set trigger → reaction",
      },
    },
    "action.opportunity-attack": {
      it: {
        name: "Attacco di Opportunità",
        effect: "Nemico lascia portata senza Disimpegnarsi",
        trigger: "nemico lascia portata",
      },
      en: {
        name: "Opportunity Attack",
        effect: "Enemy leaves melee reach without Disengaging",
        trigger: "enemy leaves reach",
      },
    },
    "cover.half": {
      it: {
        name: "Mezza Copertura",
        summary: "+2 alla CA e +2 ai tiri salvezza su Destrezza.",
      },
      en: {
        name: "Half Cover",
        summary: "+2 AC and +2 Dexterity saving throws.",
      },
    },
    "cover.three-quarters": {
      it: {
        name: "Tre Quarti di Copertura",
        summary: "+5 alla CA e +5 ai tiri salvezza su Destrezza.",
      },
      en: {
        name: "Three-Quarters Cover",
        summary: "+5 AC and +5 Dexterity saving throws.",
      },
    },
    "cover.total": {
      it: {
        name: "Copertura Totale",
        summary: "Non può essere bersaglio diretto di un attacco o incantesimo mirato.",
      },
      en: {
        name: "Total Cover",
        summary: "Can't be targeted directly by an attack or targeted spell.",
      },
    },
    "vision.dim-light": {
      it: {
        name: "Luce Fioca",
        summary:
          "La Luce Fioca è Leggermente Oscurata: Svantaggio alle prove di Saggezza (Percezione) per vedere al suo interno, e Percezione passiva −5.",
      },
      en: {
        name: "Dim Light",
        summary:
          "Dim Light is Lightly Obscured: Disadvantage on Wisdom (Perception) checks to see in it, and passive Perception −5.",
      },
    },
    "vision.darkness": {
      it: {
        name: "Oscurità",
        summary:
          "L'Oscurità è Pesantemente Oscurata: hai la condizione Accecato quando cerchi di vedere al suo interno; fallisci le prove che richiedono la vista e i tuoi tiri per colpire hanno Svantaggio.",
      },
      en: {
        name: "Darkness",
        summary:
          "Darkness is Heavily Obscured: you have the Blinded condition when trying to see in it; you fail checks that need sight and your attack rolls have Disadvantage.",
      },
    },
  },
  links: {
    it: [
      {
        term: "Sussurri Dissonanti",
        kind: "spell",
        id: "dissonant-whispers",
      },
      {
        term: "Parola Guaritrice",
        kind: "spell",
        id: "healing-word",
      },
      {
        term: "Charme su Persone",
        kind: "spell",
        id: "charm-person",
      },
      {
        term: "Illusione Minore",
        kind: "spell",
        id: "minor-illusion",
      },
      {
        term: "Privo di Sensi",
        kind: "condition",
        id: "unconscious",
      },
      {
        term: "Indebolimento",
        kind: "condition",
        id: "exhaustion",
      },
      {
        term: "Beffa Crudele",
        kind: "spell",
        id: "vicious-mockery",
      },
      {
        term: "Incapacitato",
        kind: "condition",
        id: "incapacitated",
      },
      {
        term: "Pietrificato",
        kind: "condition",
        id: "petrified",
      },
      {
        term: "Luminescenza",
        kind: "spell",
        id: "faerie-fire",
      },
      {
        term: "Onda Tonante",
        kind: "spell",
        id: "thunderwave",
      },
      {
        term: "Affascinato",
        kind: "condition",
        id: "charmed",
      },
      {
        term: "Paralizzato",
        kind: "condition",
        id: "paralyzed",
      },
      {
        term: "Spaventato",
        kind: "condition",
        id: "frightened",
      },
      {
        term: "Invisibile",
        kind: "condition",
        id: "invisible",
      },
      {
        term: "Avvelenato",
        kind: "condition",
        id: "poisoned",
      },
      {
        term: "Trattenuto",
        kind: "condition",
        id: "restrained",
      },
      {
        term: "Frantumare",
        kind: "spell",
        id: "shatter",
      },
      {
        term: "Assordato",
        kind: "condition",
        id: "deafened",
      },
      {
        term: "Afferrato",
        kind: "condition",
        id: "grappled",
      },
      {
        term: "Accecato",
        kind: "condition",
        id: "blinded",
      },
      {
        term: "Stordito",
        kind: "condition",
        id: "stunned",
      },
      {
        term: "Prono",
        kind: "condition",
        id: "prone",
      },
    ],
    en: [
      {
        term: "Dissonant Whispers",
        kind: "spell",
        id: "dissonant-whispers",
      },
      {
        term: "Vicious Mockery",
        kind: "spell",
        id: "vicious-mockery",
      },
      {
        term: "Minor Illusion",
        kind: "spell",
        id: "minor-illusion",
      },
      {
        term: "Incapacitated",
        kind: "condition",
        id: "incapacitated",
      },
      {
        term: "Healing Word",
        kind: "spell",
        id: "healing-word",
      },
      {
        term: "Charm Person",
        kind: "spell",
        id: "charm-person",
      },
      {
        term: "Unconscious",
        kind: "condition",
        id: "unconscious",
      },
      {
        term: "Faerie Fire",
        kind: "spell",
        id: "faerie-fire",
      },
      {
        term: "Thunderwave",
        kind: "spell",
        id: "thunderwave",
      },
      {
        term: "Exhaustion",
        kind: "condition",
        id: "exhaustion",
      },
      {
        term: "Frightened",
        kind: "condition",
        id: "frightened",
      },
      {
        term: "Restrained",
        kind: "condition",
        id: "restrained",
      },
      {
        term: "Invisible",
        kind: "condition",
        id: "invisible",
      },
      {
        term: "Paralyzed",
        kind: "condition",
        id: "paralyzed",
      },
      {
        term: "Petrified",
        kind: "condition",
        id: "petrified",
      },
      {
        term: "Deafened",
        kind: "condition",
        id: "deafened",
      },
      {
        term: "Grappled",
        kind: "condition",
        id: "grappled",
      },
      {
        term: "Poisoned",
        kind: "condition",
        id: "poisoned",
      },
      {
        term: "Blinded",
        kind: "condition",
        id: "blinded",
      },
      {
        term: "Charmed",
        kind: "condition",
        id: "charmed",
      },
      {
        term: "Stunned",
        kind: "condition",
        id: "stunned",
      },
      {
        term: "Shatter",
        kind: "spell",
        id: "shatter",
      },
      {
        term: "Prone",
        kind: "condition",
        id: "prone",
      },
    ],
  },
};
