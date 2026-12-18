// Sample character and rule text for the prototype.
// Mirel Vesk, Umano, Mago 5 (Invocatore), background Sapiente: every number follows
// screen-map.md §2.1 (SRD 5.2.1 only). Rule lines are short Italian paraphrases of SRD 5.2.1.

export const ART = "../../../public/assets/art";

export const CHAR = {
  name: "Mirel Vesk",
  cls: "Mago",
  sub: "Invocatore",
  species: "Umano",
  background: "Sapiente",
  emblem: `${ART}/class/wizard.webp`,
  light: "#6FA8E8",
  prof: 3,
  speed: 9,
};

export const ABILITIES = [
  { id: "for", name: "Forza", short: "FOR", score: 8, mod: -1, save: -1, saveProf: false },
  { id: "des", name: "Destrezza", short: "DES", score: 13, mod: 1, save: 1, saveProf: false },
  { id: "cos", name: "Costituzione", short: "COS", score: 16, mod: 3, save: 3, saveProf: false },
  { id: "int", name: "Intelligenza", short: "INT", score: 18, mod: 4, save: 7, saveProf: true },
  { id: "sag", name: "Saggezza", short: "SAG", score: 12, mod: 1, save: 4, saveProf: true },
  { id: "car", name: "Carisma", short: "CAR", score: 10, mod: 0, save: 0, saveProf: false },
];

const SCORE_ORIGIN = {
  for: "serie standard 8",
  des: "serie standard 13",
  cos: "serie standard 14 + Sapiente 1 + Aumento dei Punteggi 1",
  int: "serie standard 15 + Sapiente 2 + Aumento dei Punteggi 1",
  sag: "serie standard 12",
  car: "serie standard 10",
};

// prof: "" none, "c" proficient, "m" expertise (Maestria).
export const SKILLS = [
  ["acrobazia", "Acrobazia", "des", ""],
  ["addestrare", "Addestrare Animali", "sag", ""],
  ["arcano", "Arcano", "int", "m", "Studioso (Mago 2°)"],
  ["atletica", "Atletica", "for", ""],
  ["furtivita", "Furtività", "des", ""],
  ["indagare", "Indagare", "int", "c", "scelta del Mago"],
  ["inganno", "Inganno", "car", ""],
  ["intimidire", "Intimidire", "car", ""],
  ["intrattenere", "Intrattenere", "car", ""],
  ["intuizione", "Intuizione", "sag", "c", "scelta del Mago"],
  ["medicina", "Medicina", "sag", ""],
  ["natura", "Natura", "int", ""],
  ["percezione", "Percezione", "sag", "c", "Pluriabilità, Umano"],
  ["persuasione", "Persuasione", "car", ""],
  ["rapidita", "Rapidità di Mano", "des", ""],
  ["religione", "Religione", "int", ""],
  ["sopravvivenza", "Sopravvivenza", "sag", ""],
  ["storia", "Storia", "int", "c", "Sapiente"],
].map(([id, name, ab, prof, why]) => {
  const a = ABILITIES.find((x) => x.id === ab);
  const add = prof === "m" ? 6 : prof === "c" ? 3 : 0;
  return { id, name, ab, prof, why, value: a.mod + add, abMod: a.mod, abName: a.name };
});

export const sign = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export const CANTRIPS = [
  { id: "fire-bolt", name: "Dardo di Fuoco", cost: "action", line: "**Attacco** con incantesimo, 2d10 fuoco", value: "+7", range: "36 m" },
  { id: "ray-of-frost", name: "Raggio di Gelo", cost: "action", line: "**Attacco** con incantesimo, 2d8 freddo", value: "+7", range: "18 m" },
  { id: "prestidigitation", name: "Prestidigitazione", cost: "action", line: "Piccoli **trucchi** magici", value: "", range: "3 m" },
  { id: "minor-illusion", name: "Illusione Minore", cost: "action", line: "Un **suono** o un'immagine", value: "CD 15", range: "9 m" },
  { id: "light", name: "Luce", cost: "action", line: "Un oggetto **emana luce** per 1 ora", value: "", range: "Contatto" },
  { id: "mage-hand", name: "Mano Magica", cost: "action", line: "Una **mano spettrale** sposta oggetti", value: "", range: "9 m" },
];

export const SPELLS = [
  { id: "mage-armor", lvl: 1, name: "Armatura Magica", cost: "action", line: "CA base **13 + Destrezza**", value: "", always: true, range: "Contatto" },
  { id: "magic-missile", lvl: 1, name: "Dardo Incantato", cost: "action", line: "Tre dardi, **1d4+1 forza** ciascuno", value: "", range: "36 m" },
  { id: "shield", lvl: 1, name: "Scudo", cost: "reaction", line: "**+5 alla CA** fino al tuo turno", value: "", range: "Sé" },
  { id: "burning-hands", lvl: 1, name: "Mani Brucianti", cost: "action", line: "Cono di 4,5 m, **TS Destrezza**, 3d6 fuoco", value: "CD 15", range: "Sé" },
  { id: "false-life", lvl: 1, name: "Vita Falsata", cost: "action", line: "**2d4+4 PF temporanei**", value: "", range: "Sé" },
  { id: "misty-step", lvl: 2, name: "Passo Velato", cost: "bonus", line: "Ti **teletrasporti** fino a 9 m", value: "", range: "Sé" },
  { id: "invisibility", lvl: 2, name: "Invisibilità", cost: "action", line: "Una creatura diventa **Invisibile**", value: "", conc: true, range: "Contatto" },
  { id: "shatter", lvl: 2, name: "Frantumare", cost: "action", line: "Sfera di 3 m, **TS Costituzione**, 3d8 tuono", value: "CD 15", range: "18 m" },
  { id: "fireball", lvl: 3, name: "Palla di Fuoco", cost: "action", line: "Sfera di 6 m, **TS Destrezza**, 8d6 fuoco", value: "CD 15", range: "45 m" },
  { id: "counterspell", lvl: 3, name: "Controincantesimo", cost: "reaction", line: "Chi lancia fa un **TS Costituzione**", value: "CD 15", range: "18 m" },
];

// E2 detail text for each spell (short form, SRD 5.2.1 paraphrase).
export const SPELL_DETAIL = {
  "fire-bolt": { meta: "Trucchetto · Azione · 36 m", text: "Fai un **attacco a distanza con incantesimo**: se colpisci, 2d10 danni da fuoco. Trucchetto Potente: se manchi, metà dei danni.", src: "SRD 5.2.1 · Incantesimi · Dardo di Fuoco" },
  "ray-of-frost": { meta: "Trucchetto · Azione · 18 m", text: "**Attacco a distanza con incantesimo**: 2d8 danni da freddo e la velocità del bersaglio cala di 3 m.", src: "SRD 5.2.1 · Incantesimi · Raggio di Gelo" },
  prestidigitation: { meta: "Trucchetto · Azione · 3 m", text: "Piccoli effetti magici: scintille, una candela accesa, un oggetto pulito.", src: "SRD 5.2.1 · Incantesimi · Prestidigitazione" },
  "minor-illusion": { meta: "Trucchetto · Azione · 9 m", text: "Crei un suono o l'immagine di un oggetto. Chi indaga fa una prova di Intelligenza (Indagare) **CD 15**.", src: "SRD 5.2.1 · Incantesimi · Illusione Minore" },
  light: { meta: "Trucchetto · Azione · Contatto", text: "Un oggetto emana luce intensa in un raggio di 6 m per 1 ora.", src: "SRD 5.2.1 · Incantesimi · Luce" },
  "mage-hand": { meta: "Trucchetto · Azione · 9 m", text: "Una mano spettrale sposta oggetti fino a 5 kg.", src: "SRD 5.2.1 · Incantesimi · Mano Magica" },
  "mage-armor": { meta: "1° livello · Azione · 8 ore", text: "Una creatura senza armatura ha **CA base 13 + Destrezza**. Iniziato alla Magia: un lancio gratis per riposo lungo.", src: "SRD 5.2.1 · Incantesimi · Armatura Magica" },
  "magic-missile": { meta: "1° livello · Azione · 36 m", text: "Tre dardi colpiscono sempre: **1d4+1 danni da forza** ciascuno.", src: "SRD 5.2.1 · Incantesimi · Dardo Incantato" },
  shield: { meta: "1° livello · Reazione · Sé", text: "Quando vieni colpito: **+5 alla CA** fino all'inizio del tuo prossimo turno, anche contro l'attacco che lo attiva.", src: "SRD 5.2.1 · Incantesimi · Scudo" },
  "burning-hands": { meta: "1° livello · Azione · cono di 4,5 m", text: "Chi è nel cono fa un **TS Destrezza CD 15**: 3d6 danni da fuoco, metà se riesce.", src: "SRD 5.2.1 · Incantesimi · Mani Brucianti" },
  "false-life": { meta: "1° livello · Azione · Sé", text: "Ottieni **2d4+4 PF temporanei**.", src: "SRD 5.2.1 · Incantesimi · Vita Falsata" },
  "misty-step": { meta: "2° livello · Azione bonus · Sé", text: "Ti **teletrasporti** fino a 9 m in uno spazio libero che vedi.", src: "SRD 5.2.1 · Incantesimi · Passo Velato" },
  invisibility: { meta: "2° livello · Azione · Concentrazione, fino a 1 ora", text: "Una creatura toccata è **Invisibile** finché non attacca, infligge danni o lancia incantesimi.", src: "SRD 5.2.1 · Incantesimi · Invisibilità" },
  shatter: { meta: "2° livello · Azione · 18 m", text: "Sfera di 3 m: **TS Costituzione CD 15**, 3d8 danni da tuono, metà se riesce.", src: "SRD 5.2.1 · Incantesimi · Frantumare" },
  fireball: { meta: "3° livello · Azione · 45 m · sfera di 6 m", text: "**TS Destrezza CD 15** · 8d6 fuoco, metà se riesce.", src: "SRD 5.2.1 · Incantesimi · Palla di Fuoco" },
  counterspell: { meta: "3° livello · Reazione · 18 m", text: "Chi sta lanciando fa un **TS Costituzione CD 15**: se fallisce, l'incantesimo non ha effetto.", src: "SRD 5.2.1 · Incantesimi · Controincantesimo" },
};

export const ACTIONS = [
  { group: "Azioni", items: [
    { id: "fire-bolt", kind: "spell", name: "Dardo di Fuoco", cost: "action", line: "**Attacco** con incantesimo · 36 m · 2d10 fuoco", value: "+7", xv: "att-dardo" },
    { id: "dagger", kind: "weapon", art: "equipment/dagger", name: "Pugnale", cost: "action", line: "**Accurata**, lancio 6/18 m · 1d4+1 perforanti", value: "+4", xv: "att-pugnale" },
    { id: "quarterstaff", kind: "weapon", art: "equipment/quarterstaff", name: "Bastone Ferrato", cost: "action", line: "**Versatile** · 1d6−1 contundenti", value: "+2", xv: "att-bastone" },
    { id: "fireball", kind: "spell", name: "Palla di Fuoco", cost: "action", line: "Sfera di 6 m, **TS Destrezza** · 8d6 fuoco", value: "CD 15", xv: "spell-dc" },
  ] },
  { group: "Azioni bonus", items: [
    { id: "misty-step", kind: "spell", name: "Passo Velato", cost: "bonus", line: "Ti **teletrasporti** fino a 9 m", value: "" },
  ] },
  { group: "Reazioni", items: [
    { id: "shield", kind: "spell", name: "Scudo", cost: "reaction", line: "**+5 alla CA** fino al tuo turno", value: "" },
    { id: "opportunity", kind: "basic", art: "action/opportunity-attack", name: "Attacco di opportunità", cost: "reaction", line: "Quando un nemico **esce dalla tua portata**", value: "+4" },
  ] },
  { group: "Azioni base", items: [
    { id: "dodge", kind: "basic", art: "action/dodge", name: "Schivata", cost: "action", line: "Gli attacchi contro di te hanno **svantaggio**", value: "" },
    { id: "disengage", kind: "basic", art: "action/disengage", name: "Disimpegno", cost: "action", line: "Niente **attacchi di opportunità** per il turno", value: "" },
    { id: "help", kind: "basic", art: "action/help", name: "Aiuto", cost: "action", line: "Un alleato ha **vantaggio**", value: "" },
  ] },
];

export const INVENTORY = [
  { id: "quarterstaff", name: "Bastone Ferrato", art: "equipment/quarterstaff", line: "Impugnato · anche **focus arcano**", w: "2 kg" },
  { id: "dagger", name: "Pugnale ×2", art: "equipment/dagger", line: "**Accurata**, da lancio", w: "1 kg" },
  { id: "spellbook", name: "Libro degli Incantesimi", art: "equipment/spellbook", line: "**17 incantesimi** scritti", w: "1,5 kg" },
  { id: "robe", name: "Tunica", art: "equipment/robe", line: "Indossata · **nessuna armatura**", w: "2 kg" },
  { id: "backpack", name: "Zaino", art: "equipment/backpack", line: "Razioni, corda, acciarino", w: "2,5 kg" },
  { id: "component-pouch", name: "Borsa dei Componenti", art: "equipment/component-pouch", line: "Componenti **materiali** senza costo", w: "1 kg" },
];

export const FEATURES = [
  { group: "Mago", items: [
    { id: "arcane-recovery", name: "Recupero arcano", line: "Dopo un **riposo breve**: slot fino a 3 livelli in tutto", uses: true },
    { id: "ritual-adept", name: "Adepto dei Rituali", line: "Lanci come **rituale** gli incantesimi del libro" },
    { id: "scholar", name: "Studioso", line: "**Maestria** in Arcano" },
    { id: "memorize", name: "Memorizzare Incantesimi", line: "Dopo un riposo breve cambi **un** incantesimo preparato" },
  ] },
  { group: "Invocatore", items: [
    { id: "evoc-savant", name: "Invocatore Sapiente", line: "Due incantesimi di **Invocazione** gratis nel libro" },
    { id: "potent-cantrip", name: "Trucchetto Potente", line: "Se il trucchetto manca: **metà dei danni**" },
  ] },
  { group: "Umano e talenti", items: [
    { id: "skillful", name: "Pluriabilità", line: "Competenza in **Percezione**" },
    { id: "alert", name: "Allerta", line: "**Competenza** all'iniziativa" },
    { id: "magic-initiate", name: "Iniziato alla Magia (Mago)", line: "Armatura Magica **gratis** una volta per riposo lungo", usesMI: true },
    { id: "resourceful", name: "Intraprendente", line: "**Ispirazione Eroica** a ogni riposo lungo" },
  ] },
];

// Short text for features, conditions and other terms, opened as deeper explanations.
export const TERMS = {
  "arcane-recovery": { title: "Recupero arcano", rule: "Una volta per riposo lungo, alla fine di un riposo breve, recuperi slot spesi per un totale di livelli pari a metà del tuo livello da mago, per eccesso (qui **3**). Nessuno slot oltre il 5°.", src: "SRD 5.2.1 · Classi · Mago · Recupero arcano", when: "Alla fine di un riposo breve, se hai slot spesi." },
  "ritual-adept": { title: "Adepto dei Rituali", rule: "Puoi lanciare come rituale ogni incantesimo con l'etichetta Rituale scritto nel tuo libro, anche se non è preparato.", src: "SRD 5.2.1 · Classi · Mago" },
  scholar: { title: "Studioso", rule: "Scegli un'abilità del Mago in cui hai competenza: ottieni **Maestria**, cioè il doppio del bonus di competenza.", src: "SRD 5.2.1 · Classi · Mago · Studioso" },
  memorize: { title: "Memorizzare Incantesimi", rule: "Alla fine di un riposo breve puoi sostituire un incantesimo preparato con un altro del libro.", src: "SRD 5.2.1 · Classi · Mago" },
  "evoc-savant": { title: "Invocatore Sapiente", rule: "Aggiungi gratis al libro due incantesimi di Invocazione, e uno ogni volta che ottieni slot di un nuovo livello.", src: "SRD 5.2.1 · Classi · Invocatore" },
  "potent-cantrip": { title: "Trucchetto Potente", rule: "Quando un tuo trucchetto di danno manca, o il bersaglio riesce il tiro salvezza, infligge comunque **metà dei danni**.", src: "SRD 5.2.1 · Classi · Invocatore" },
  skillful: { title: "Pluriabilità", rule: "Ottieni competenza in un'abilità a tua scelta: Mirel ha scelto **Percezione**.", src: "SRD 5.2.1 · Origini · Umano" },
  alert: { title: "Allerta", rule: "Aggiungi il tuo **bonus di competenza** all'iniziativa. Puoi scambiare l'iniziativa con un alleato consenziente.", src: "SRD 5.2.1 · Talenti · Allerta" },
  "magic-initiate": { title: "Iniziato alla Magia (Mago)", rule: "Due trucchetti (Luce, Mano Magica) e un incantesimo di 1° (Armatura Magica), sempre preparato, lanciabile **una volta gratis** per riposo lungo.", src: "SRD 5.2.1 · Talenti · Iniziato alla Magia" },
  resourceful: { title: "Intraprendente", rule: "Ottieni **Ispirazione Eroica** alla fine di ogni riposo lungo.", src: "SRD 5.2.1 · Origini · Umano" },
  "t-mage-armor": { title: "Armatura Magica", rule: "Finché non indossi armatura, la tua **CA base è 13 + Destrezza**. Dura 8 ore.", src: "SRD 5.2.1 · Incantesimi · Armatura Magica", when: "L'hai lanciata stamattina, gratis con Iniziato alla Magia." },
  "t-expertise": { title: "Maestria", rule: "Con la Maestria in un'abilità aggiungi **il doppio** del bonus di competenza (qui +6).", src: "SRD 5.2.1 · Glossario delle regole · Maestria" },
  "t-temp": { title: "PF temporanei", rule: "Assorbono i danni **per primi**. Non si sommano: se ne ricevi altri scegli quali tenere. Durano fino al riposo lungo, salvo diversa indicazione.", src: "SRD 5.2.1 · Glossario delle regole · Punti ferita temporanei" },
  "t-bloodied": { title: "Sanguinante", rule: "Una creatura è Sanguinante quando ha **metà o meno** dei suoi PF massimi.", src: "SRD 5.2.1 · Glossario delle regole · Sanguinante", when: "Alcuni effetti cambiano quando sei Sanguinante; il DM lo vede." },
  "t-concentration": { title: "Concentrazione", rule: "Puoi mantenere un solo incantesimo di concentrazione. Se subisci danni fai un **TS Costituzione**, CD pari al più alto tra 10 e metà dei danni (massimo 30).", src: "SRD 5.2.1 · Glossario delle regole · Concentrazione", when: "Ogni volta che subisci danni mentre ti concentri." },
  "t-inspiration": { title: "Ispirazione Eroica", rule: "Spendila per **ritirare un dado** appena tirato; tieni il nuovo risultato. Ne hai al massimo una.", src: "SRD 5.2.1 · Glossario delle regole · Ispirazione Eroica", when: "Dopo un tiro che non ti piace: anche un tiro salvezza." },
  "t-prone": { title: "Prono", rule: "Ti muovi solo strisciando, finché non ti rialzi con metà del movimento. Hai **svantaggio** ai tiri per colpire. Chi ti attacca entro 1,5 m ha **vantaggio**, da più lontano **svantaggio**.", src: "SRD 5.2.1 · Glossario delle regole · Prono" },
  "t-poisoned": { title: "Avvelenato", rule: "Hai **svantaggio** ai tiri per colpire e alle prove di caratteristica.", src: "SRD 5.2.1 · Glossario delle regole · Avvelenato" },
  "t-invisible": { title: "Invisibile", rule: "Gli attacchi contro di te hanno **svantaggio**, i tuoi **vantaggio**. Finisce se attacchi, infliggi danni o lanci un incantesimo.", src: "SRD 5.2.1 · Glossario delle regole · Invisibile" },
  "t-reaction": { title: "Reazione", rule: "Un'azione istantanea in risposta a qualcosa. Una per round: **torna all'inizio del tuo turno**.", src: "SRD 5.2.1 · Giocare · Reazioni" },
  "t-bonus": { title: "Azione bonus", rule: "Solo se un privilegio o un incantesimo te la concede. Una per turno.", src: "SRD 5.2.1 · Giocare · Azioni bonus" },
  "t-action": { title: "Azione", rule: "Nel tuo turno hai **una** Azione: attaccare, lanciare un incantesimo, Scattare, Schivare e così via.", src: "SRD 5.2.1 · Giocare · Azioni" },
  "t-one-slot": { title: "Uno slot per turno", rule: "In un turno puoi spendere **un solo slot** per lanciare un incantesimo.", src: "SRD 5.2.1 · Incantesimi · Lanciare incantesimi" },
  "t-short-rest": { title: "Riposo breve", rule: "Un'ora di pausa. Puoi spendere Dadi Vita: per ognuno tira il dado e aggiungi la Costituzione, e recuperi quei PF, **fino al massimo**.", src: "SRD 5.2.1 · Glossario delle regole · Riposo breve" },
  "t-standard-array": { title: "Serie standard", rule: "15, 14, 13, 12, 10, 8, assegnati alle sei caratteristiche alla creazione.", src: "SRD 5.2.1 · Creazione del personaggio" },
  "t-asi": { title: "Aumento dei Punteggi di Caratteristica", rule: "Al 4° livello: +2 a una caratteristica o +1 a due (massimo 20).", src: "SRD 5.2.1 · Talenti · Aumento dei Punteggi di Caratteristica" },
  "t-sapiente": { title: "Sapiente", rule: "Background: competenza in Arcano e Storia, talento Iniziato alla Magia (Mago), **+2 Intelligenza e +1 Costituzione**.", src: "SRD 5.2.1 · Origini · Sapiente" },
};

export const PASSIVES = [
  { id: "pp", name: "Percezione passiva", v: 14 },
  { id: "pi", name: "Intuizione passiva", v: 14 },
  { id: "pinv", name: "Indagine passiva", v: 17 },
];
