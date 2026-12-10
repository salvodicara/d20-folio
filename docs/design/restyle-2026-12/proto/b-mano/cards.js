// Lyra’s hand: one card per option she has on her turn (BRIEF.md "Her options").
// Numbers come from ENGINE.dump and BRIEF.md; plain explanations come from ENGINE.glossary,
// ENGINE.spells and ENGINE.features. The engine has no English spell gists yet, so `gistEn`
// is a faithful translation of the Italian engine gist, not new rules text.
(function () {
  const E = window.ENGINE;
  const ART = "/public/assets/art";
  const spell = (id) => ({
    name: { it: E.spells[id].it.name, en: E.spells[id].en.name },
    range: { it: E.spells[id].it.range, en: E.spells[id].en.range },
    duration: { it: E.spells[id].it.duration, en: E.spells[id].en.duration },
    art: `${ART}/spell/${id}.webp`,
  });
  const saveDc = {
    it: "CD 13 = 8 + Carisma +3 + Competenza +2.",
    en: "DC 13 = 8 + Charisma +3 + Proficiency +2.",
  };
  const daggerMath = {
    it: "+4 = Destrezza +2 + Competenza +2. Danni: 1d4 del pugnale + Destrezza +2.",
    en: "+4 = Dexterity +2 + Proficiency +2. Damage: the dagger’s 1d4 + Dexterity +2.",
  };

  window.CARDS = [
    {
      id: "thunderwave",
      kind: "action",
      cost: "slot1",
      gloss: "spellSaveDc",
      plan: "action:area-when-grouped",
      ...spell("thunderwave"),
      key: { n: "CD 13", l: { it: "TS Cos · 2d8", en: "CON save · 2d8" } },
      gistEn: "15-foot cube: Constitution save or 2d8 Thunder damage and a 10-foot push",
      say: {
        it: "«Lancio Onda Tonante.» Chi è nel cubo tira un TS su Costituzione, CD 13. Chi fallisce: 2d8 danni da tuono e spinto di 3 m.",
        en: "“I cast Thunderwave.” Everyone in the cube makes a Constitution save, DC 13. On a fail: 2d8 thunder damage and pushed 10 ft.",
      },
      math: saveDc,
    },
    {
      id: "charm-person",
      kind: "action",
      cost: "slot1",
      gloss: "spellSaveDc",
      plan: "action:control-tough-foe",
      ...spell("charm-person"),
      key: { n: "CD 13", l: { it: "TS Sag", en: "WIS save" } },
      gistEn: "A humanoid that fails a Wisdom save is Charmed and friendly toward you",
      say: {
        it: "«Lancio Charme su Persone.» Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce: è Affascinato.",
        en: "“I cast Charm Person.” The target makes a Wisdom save, DC 13. If it fails: it is Charmed.",
      },
      math: saveDc,
    },
    {
      id: "dagger",
      kind: "action",
      cost: "weapon",
      gloss: "attackRoll",
      plan: "action:default-attack",
      name: { it: "Pugnale", en: "Dagger" },
      art: `${ART}/equipment/dagger.webp`,
      range: { it: "Mischia, o lanciato", en: "Melee, or thrown" },
      key: { n: "+4", l: { it: "per colpire", en: "to hit" } },
      gist: {
        it: "Un attacco con il pugnale: colpisci se il totale raggiunge la CA del bersaglio. Ne porti due.",
        en: "One attack with your dagger: you hit if the total meets the target’s AC. You carry two.",
      },
      say: {
        it: "Tira 1d20 + 4 per colpire. Se colpisci: 1d4 + 2 danni perforanti.",
        en: "Roll 1d20 + 4 to hit. If you hit: 1d4 + 2 piercing damage.",
      },
      roll: { mod: 4, what: "toHit" },
      math: daggerMath,
    },
    {
      id: "healing-word",
      kind: "bonus",
      cost: "slot1",
      gloss: "spellSlot",
      plan: "bonus:heal-ally-down",
      ...spell("healing-word"),
      key: { n: "2d4+3", l: { it: "cura", en: "healing" } },
      gistEn:
        "A creature you can see regains 2d4 + your spellcasting modifier Hit Points",
      say: {
        it: "«Lancio Parola Guaritrice.» Tira 2d4 + 3: è quanti Punti Ferita recupera l’alleato.",
        en: "“I cast Healing Word.” Roll 2d4 + 3: that is how many Hit Points your ally gets back.",
      },
      math: {
        it: "2d4 + 3: il 3 è il tuo Carisma, la caratteristica con cui lanci.",
        en: "2d4 + 3: the 3 is your Charisma, the ability you cast with.",
      },
    },
    {
      id: "bardic-inspiration",
      kind: "bonus",
      cost: "feature",
      gloss: "bardicInspirationDie",
      name: {
        it: E.features["bard-bardic-inspiration"].it.name,
        en: E.features["bard-bardic-inspiration"].en.name,
      },
      art: `${ART}/feature/bard-bardic-inspiration.webp`,
      range: { it: "18 metri", en: "60 feet" },
      key: { n: "d6", l: { it: "2 di 3 rimasti", en: "2 of 3 left" } },
      gist: {
        it: E.features["bard-bardic-inspiration"].it.gist,
        en: "Bonus Action: give a creature within 60 feet a die to add to a failed D20 Test",
      },
      say: {
        it: "«Ti ispiro.» Dai a un alleato entro 18 m un dado d6 da sommare a un tiro fallito.",
        en: "“I inspire you.” Give an ally within 60 ft a d6 to add to a failed roll.",
      },
      math: {
        it: "Hai 3 usi (Carisma +3); ne restano 2. Tornano con un riposo lungo.",
        en: "You have 3 uses (Charisma +3); 2 are left. They come back on a long rest.",
      },
    },
    {
      id: "cutting-words",
      kind: "reaction",
      cost: "feature",
      gloss: "reaction",
      name: {
        it: E.features["bard-lore-cutting-words"].it.name,
        en: E.features["bard-lore-cutting-words"].en.name,
      },
      art: `${ART}/feature/bard-lore-cutting-words.webp`,
      range: { it: "18 metri", en: "60 feet" },
      key: { n: "−d6", l: { it: "al tiro nemico", en: "off a foe’s roll" } },
      gist: {
        it: E.features["bard-lore-cutting-words"].it.gist,
        en: "Reaction: spend a Bardic Inspiration die and subtract it from a roll within 60 feet",
      },
      say: {
        it: "«Parole Taglienti!» Tira 1d6: il DM lo toglie dal tiro del nemico.",
        en: "“Cutting Words!” Roll 1d6: the DM takes it off the enemy’s roll.",
      },
      math: {
        it: "Spende 1 dei tuoi 2 dadi di Ispirazione Bardica (d6).",
        en: "It spends 1 of your 2 Bardic Inspiration dice (d6).",
      },
    },
    {
      id: "opportunity-attack",
      kind: "reaction",
      cost: "basic",
      gloss: "base-opportunity-attack",
      plan: "reaction:opportunity-attack",
      name: { it: "Attacco di Opportunità", en: "Opportunity Attack" },
      art: `${ART}/action/opportunity-attack.webp`,
      range: { it: "Mischia", en: "Melee" },
      key: { n: "+4", l: { it: "per colpire", en: "to hit" } },
      say: {
        it: "Tira 1d20 + 4 per colpire. Se colpisci: 1d4 + 2 danni perforanti.",
        en: "Roll 1d20 + 4 to hit. If you hit: 1d4 + 2 piercing damage.",
      },
      roll: { mod: 4, what: "toHit" },
      math: daggerMath,
    },
    {
      id: "vicious-mockery",
      kind: "action",
      cost: "cantrip",
      gloss: "spellSaveDc",
      ...spell("vicious-mockery"),
      key: { n: "CD 13", l: { it: "TS Sag · 1d6", en: "WIS save · 1d6" } },
      gistEn:
        "Wisdom save or 1d6 Psychic damage and Disadvantage on its next attack roll",
      say: {
        it: "«Lancio Beffa Crudele.» Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce: 1d6 danni psichici.",
        en: "“I cast Vicious Mockery.” The target makes a Wisdom save, DC 13. If it fails: 1d6 psychic damage.",
      },
      math: saveDc,
    },
    {
      id: "dissonant-whispers",
      kind: "action",
      cost: "slot1",
      gloss: "spellSaveDc",
      ...spell("dissonant-whispers"),
      key: { n: "CD 13", l: { it: "TS Sag · 3d6", en: "WIS save · 3d6" } },
      gistEn:
        "Wisdom save or 3d6 Psychic damage, and the target flees using its reaction",
      say: {
        it: "«Lancio Sussurri Dissonanti.» Il bersaglio tira un TS su Saggezza, CD 13. Se fallisce: 3d6 danni psichici e fugge.",
        en: "“I cast Dissonant Whispers.” The target makes a Wisdom save, DC 13. If it fails: 3d6 psychic damage and it flees.",
      },
      math: saveDc,
    },
    {
      id: "faerie-fire",
      kind: "action",
      cost: "slot1",
      gloss: "concentration",
      ...spell("faerie-fire"),
      key: { n: "CD 13", l: { it: "TS Des", en: "DEX save" } },
      gistEn:
        "20-foot cube: Dexterity save or outlined, and attacks against them have Advantage",
      say: {
        it: "«Lancio Luminescenza.» Chi è nel cubo tira un TS su Destrezza, CD 13. Chi fallisce resta evidenziato.",
        en: "“I cast Faerie Fire.” Everyone in the cube makes a Dexterity save, DC 13. Whoever fails is outlined.",
      },
      math: saveDc,
    },
    {
      id: "shatter",
      kind: "action",
      cost: "slot2",
      gloss: "spellSaveDc",
      ...spell("shatter"),
      key: { n: "CD 13", l: { it: "TS Cos · 3d8", en: "CON save · 3d8" } },
      gistEn:
        "10-foot sphere: Constitution save or 3d8 Thunder damage, half on a success",
      say: {
        it: "«Lancio Frantumare.» Chi è nella sfera tira un TS su Costituzione, CD 13: 3d8 danni da tuono, metà se riesce.",
        en: "“I cast Shatter.” Everyone in the sphere makes a Constitution save, DC 13: 3d8 thunder damage, half on a success.",
      },
      math: saveDc,
    },
    {
      id: "minor-illusion",
      kind: "action",
      cost: "cantrip",
      gloss: "cantrip",
      ...spell("minor-illusion"),
      key: { n: "9 m", l: { it: "gittata", en: "range" }, nEn: "30 ft" },
      gistEn: "You create a sound or the image of an object within range",
      say: {
        it: "«Lancio Illusione Minore»: descrivi il suono o l’oggetto che crei entro 9 m.",
        en: "“I cast Minor Illusion”: describe the sound or object you create within 30 ft.",
      },
      math: { it: "Trucchetto: non spende slot.", en: "A cantrip: it spends no slot." },
    },
    {
      id: "dodge",
      kind: "action",
      cost: "basic",
      gloss: "base-dodge",
      name: { it: "Schivata", en: "Dodge" },
      art: `${ART}/action/dodge.webp`,
      range: { it: "Te stessa", en: "Self" },
      key: { n: null, l: { it: "Ti difendi", en: "Defend" } },
      say: {
        it: "«Schivo.» Fino al tuo prossimo turno gli attacchi contro di te hanno Svantaggio.",
        en: "“I Dodge.” Until your next turn, attacks against you have Disadvantage.",
      },
    },
    {
      id: "dash",
      kind: "action",
      cost: "basic",
      gloss: "base-dash",
      name: { it: "Scatto", en: "Dash" },
      art: `${ART}/action/dash.webp`,
      range: { it: "Te stessa", en: "Self" },
      key: { n: "+9 m", nEn: "+30 ft", l: { it: "movimento", en: "movement" } },
      say: {
        it: "«Scatto.» Questo turno puoi muoverti di altri 9 m.",
        en: "“I Dash.” This turn you can move another 30 ft.",
      },
      math: { it: "+9 m = la tua Velocità.", en: "+30 ft = your Speed." },
    },
    {
      id: "disengage",
      kind: "action",
      cost: "basic",
      gloss: "base-disengage",
      name: { it: "Disimpegno", en: "Disengage" },
      art: `${ART}/action/disengage.webp`,
      range: { it: "Te stessa", en: "Self" },
      key: { n: null, l: { it: "Ti ritiri sicura", en: "Retreat safely" } },
      say: {
        it: "«Mi disimpegno.» Per questo turno allontanarti non provoca Attacchi di Opportunità.",
        en: "“I Disengage.” This turn, moving away provokes no Opportunity Attacks.",
      },
    },
    {
      id: "hide",
      kind: "action",
      cost: "basic",
      gloss: "base-hide",
      name: { it: "Nascondersi", en: "Hide" },
      art: `${ART}/action/hide.webp`,
      range: { it: "Te stessa", en: "Self" },
      key: { n: "CD 15", nEn: "DC 15", l: { it: "Furtività +4", en: "Stealth +4" } },
      say: {
        it: "Tira 1d20 + 4 di Furtività. Con 15 o più sei nascosta.",
        en: "Roll 1d20 + 4 for Stealth. On 15 or more you are hidden.",
      },
      roll: { mod: 4, what: "forStealth" },
      math: {
        it: "CD 15 è fissa. Furtività +4 = Destrezza +2 + Competenza +2.",
        en: "DC 15 is fixed. Stealth +4 = Dexterity +2 + Proficiency +2.",
      },
    },
  ];

  // Localise once: every card gets flat strings for the current language.
  const L = window.LANG;
  for (const c of window.CARDS) {
    c.title = c.name[L];
    c.keyN = L === "en" ? c.key.nEn || (c.key.n || "").replace("CD", "DC") : c.key.n;
    c.keyL = c.key.l[L];
    c.rangeT = c.range ? c.range[L] : null;
    c.durationT = c.duration ? c.duration[L] : null;
    c.gistT = c.gist ? c.gist[L] : L === "en" ? c.gistEn : null;
    if (!c.gistT && c.id in E.spells) c.gistT = E.spells[c.id].it.gist;
    if (!c.gistT && E.glossary[c.gloss]) c.gistT = E.glossary[c.gloss][L];
    c.sayT = c.say[L];
    c.mathT = c.math ? c.math[L] : null;
    c.glossT = E.glossary[c.gloss] ? E.glossary[c.gloss][L] : null;
    const step = c.plan ? E.playbook[L].find((s) => s.stepId === c.plan) : null;
    c.planStep = step || null;
  }
})();
