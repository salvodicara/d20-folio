// The explanation table: for every explainable value, its total, named parts, rule source,
// short rule and «Quando si usa» line (screen-map.md E1). Text may hold **bold** keywords and
// [[label|id]] deeper terms, which open in the same surface.

import { ABILITIES, SKILLS, TERMS, sign } from "./data.js";

const ab = (id) => ABILITIES.find((a) => a.id === id);

function ability(id) {
  const a = ab(id);
  const origin = {
    int: "[[serie standard|t-standard-array]] 15 + [[Sapiente|t-sapiente]] 2 + [[Aumento dei Punteggi|t-asi]] 1",
    cos: "[[serie standard|t-standard-array]] 14 + [[Sapiente|t-sapiente]] 1 + [[Aumento dei Punteggi|t-asi]] 1",
  }[id] || "[[serie standard|t-standard-array]]";
  return {
    title: `${a.name} ${sign(a.mod)}`,
    label: a.name,
    total: sign(a.mod),
    parts: [
      { l: `Punteggio ${a.score}`, v: "", sub: origin },
      { l: `(${a.score} − 10) ÷ 2, per difetto`, v: sign(a.mod) },
    ],
    src: "SRD 5.2.1 · Giocare · Punteggi e modificatori",
    rule: "Il modificatore è il punteggio meno 10, diviso 2, arrotondato per difetto.",
    when: `Si somma alle prove, ai tiri salvezza e agli attacchi che usano ${a.name.toLowerCase().startsWith("i") ? "l'" : "la "}${a.name}.`,
  };
}

function save(id) {
  const a = ab(id);
  const parts = [{ l: a.name, v: sign(a.mod), term: `ab-${id}` }];
  if (a.saveProf) parts.push({ l: "competenza (Mago)", v: "+3", term: "prof" });
  return {
    title: `Tiro salvezza su ${a.name} ${sign(a.save)}`,
    label: `TS ${a.name}`,
    total: sign(a.save),
    parts,
    note: a.saveProf ? "" : "Il Mago non ha competenza in questo tiro salvezza.",
    src: "SRD 5.2.1 · Giocare · Tiri salvezza",
    rule: "Tira **1d20** e aggiungi il modificatore; la competenza solo se la classe te la dà.",
    when: `Quando il DM chiede un tiro salvezza su ${a.name}: tira 1d20${sign(a.save)}.`,
  };
}

function skill(id) {
  const s = SKILLS.find((k) => k.id === id);
  const parts = [{ l: s.abName, v: sign(s.abMod), term: `ab-${s.ab}` }];
  if (s.prof === "c") parts.push({ l: `competenza (${s.why})`, v: "+3", term: s.id === "percezione" ? "skillful" : "prof" });
  if (s.prof === "m") parts.push({ l: `Maestria (${s.why})`, v: "+6", term: "t-expertise" });
  return {
    title: `${s.name} ${sign(s.value)}`,
    label: s.name,
    total: sign(s.value),
    parts,
    src: "SRD 5.2.1 · Giocare · Abilità",
    rule: "Una prova di abilità è 1d20 + modificatore della caratteristica, + competenza se ce l'hai.",
    when: `Quando il DM chiede una prova di ${s.name}: tira 1d20${sign(s.value)}.`,
  };
}

const STATIC = {
  pp: {
    title: "Percezione passiva 14",
    label: "Percezione passiva",
    total: "14",
    parts: [
      { l: "base", v: "10" },
      { l: "Percezione", v: "+4", term: "sk-percezione" },
    ],
    src: "SRD 5.2.1 · Glossario delle regole · Percezione passiva",
    rule: "10 + il modificatore della prova; **+5 con vantaggio**, **−5 con svantaggio**.",
    when: "Il DM la usa per sapere se noti qualcosa senza farti tirare.",
  },
  pi: {
    title: "Intuizione passiva 14",
    label: "Intuizione passiva",
    total: "14",
    parts: [{ l: "base", v: "10" }, { l: "Intuizione", v: "+4", term: "sk-intuizione" }],
    src: "Regola del tavolo · calcolata come la Percezione passiva",
    rule: "Il regolamento definisce solo la Percezione passiva; questa segue lo stesso calcolo.",
    when: "Se il DM la usa, per capire se intuisci un inganno senza tirare.",
    tableRule: true,
  },
  pinv: {
    title: "Indagine passiva 17",
    label: "Indagine passiva",
    total: "17",
    parts: [{ l: "base", v: "10" }, { l: "Indagare", v: "+7", term: "sk-indagare" }],
    src: "Regola del tavolo · calcolata come la Percezione passiva",
    rule: "Il regolamento definisce solo la Percezione passiva; questa segue lo stesso calcolo.",
    when: "Se il DM la usa, per capire se trovi un indizio senza tirare.",
    tableRule: true,
  },
  init: {
    title: "Iniziativa +4",
    label: "Iniziativa",
    total: "+4",
    parts: [
      { l: "Destrezza", v: "+1", term: "ab-des" },
      { l: "competenza (Allerta)", v: "+3", term: "alert" },
    ],
    src: "SRD 5.2.1 · Talenti · Allerta",
    rule: "L'iniziativa è una prova di Destrezza; [[Allerta|alert]] aggiunge il bonus di competenza.",
    when: "Quando il DM dice «tirate l'iniziativa»: tira 1d20+4.",
  },
  speed: {
    title: "Velocità 9 m",
    label: "Velocità",
    total: "9 m",
    parts: [{ l: "Umano, taglia Media", v: "9 m" }],
    src: "SRD 5.2.1 · Origini · Umano",
    rule: "Nel tuo turno puoi muoverti fino alla tua velocità, anche in più tratti.",
    when: "A ogni tuo turno: quanti metri puoi percorrere.",
  },
  prof: {
    title: "Bonus di competenza +3",
    label: "Competenza",
    total: "+3",
    parts: [{ l: "livello del personaggio 5", v: "+3" }],
    src: "SRD 5.2.1 · Giocare · Bonus di competenza",
    rule: "Da +2 al 1° livello a +6 al 17°; al 5° livello è **+3**.",
    when: "Si aggiunge a ciò in cui sei competente: attacchi, abilità, tiri salvezza, CD.",
  },
  "spell-dc": {
    title: "CD degli incantesimi 15",
    label: "CD incantesimi",
    total: "15",
    parts: [
      { l: "base", v: "8" },
      { l: "Intelligenza", v: "+4", term: "ab-int" },
      { l: "competenza", v: "+3", term: "prof" },
    ],
    src: "SRD 5.2.1 · Classi · Mago · Incantesimi",
    rule: "CD = 8 + modificatore di Intelligenza + bonus di competenza.",
    when: "Quando un tuo incantesimo richiede un tiro salvezza, il bersaglio deve ottenere almeno 15 per riuscirlo.",
  },
  "spell-atk": {
    title: "Attacco con incantesimo +7",
    label: "Attacco incantesimi",
    total: "+7",
    parts: [
      { l: "Intelligenza", v: "+4", term: "ab-int" },
      { l: "competenza", v: "+3", term: "prof" },
    ],
    src: "SRD 5.2.1 · Classi · Mago · Incantesimi",
    rule: "Tiro per colpire con incantesimo = modificatore di Intelligenza + bonus di competenza.",
    when: "Per i trucchetti come Dardo di Fuoco: tira 1d20+7 contro la CA del bersaglio.",
  },
  "att-dardo": {
    title: "Dardo di Fuoco +7",
    label: "Dardo di Fuoco",
    total: "+7",
    parts: [
      { l: "Intelligenza", v: "+4", term: "ab-int" },
      { l: "competenza", v: "+3", term: "prof" },
      { l: "danni: 2d10 fuoco (due dadi al 5° livello)", v: "" },
    ],
    src: "SRD 5.2.1 · Incantesimi · Dardo di Fuoco",
    rule: "Se manchi, [[Trucchetto Potente|potent-cantrip]] infligge comunque metà dei danni.",
    when: "Tira 1d20+7 contro la CA; se colpisci, tira 2d10.",
  },
  "att-pugnale": {
    title: "Pugnale +4",
    label: "Pugnale",
    total: "+4",
    parts: [
      { l: "Destrezza (Accurata: meglio di Forza −1)", v: "+1", term: "ab-des" },
      { l: "competenza (armi semplici)", v: "+3", term: "prof" },
      { l: "danni: 1d4 + Destrezza 1, perforanti", v: "" },
    ],
    src: "SRD 5.2.1 · Equipaggiamento · Armi",
    rule: "Con un'arma **Accurata** usi Forza o Destrezza, la migliore.",
    when: "Tira 1d20+4 contro la CA; se colpisci, tira 1d4+1.",
  },
  "att-bastone": {
    title: "Bastone Ferrato +2",
    label: "Bastone Ferrato",
    total: "+2",
    parts: [
      { l: "Forza", v: "−1", term: "ab-for" },
      { l: "competenza (armi semplici)", v: "+3", term: "prof" },
      { l: "danni: 1d6 − 1, 1d8 − 1 a due mani", v: "" },
    ],
    src: "SRD 5.2.1 · Equipaggiamento · Armi",
    rule: "Arma **Versatile**: a due mani usa il dado più grande.",
    when: "Tira 1d20+2 contro la CA; se colpisci, tira 1d6−1.",
  },
  carry: {
    title: "Peso trasportato 10 kg su 60 kg",
    label: "Peso trasportato",
    total: "10 kg",
    parts: [
      { l: "oggetti nell'inventario", v: "10 kg" },
      { l: "capacità: Forza 8 × 7,5 kg", v: "60 kg" },
    ],
    src: "SRD 5.2.1 · Glossario delle regole · Capacità di carico",
    rule: "Puoi trasportare fino a Forza × 15 libbre (7,5 kg).",
    when: "Se superi la capacità, la tua velocità cala.",
  },
  hd: {
    title: "Dadi Vita",
    label: "Dadi Vita",
    total: "",
    parts: [{ l: "un d6 per livello da mago", v: "5d6" }],
    src: "SRD 5.2.1 · Glossario delle regole · Dadi Vita",
    rule: "Si spendono in un [[riposo breve|t-short-rest]]; tornano metà al riposo lungo.",
    when: "Per recuperare PF senza magia.",
  },
  "conc-dc": {
    title: "CD 10",
    label: "CD concentrazione",
    total: "10",
    parts: [
      { l: "minimo", v: "10" },
      { l: "metà dei danni: 18 ÷ 2", v: "9" },
    ],
    note: "Il più alto tra 10 e metà dei danni.",
    src: "SRD 5.2.1 · Glossario delle regole · Concentrazione",
    rule: "Se subisci danni mentre ti [[concentri|t-concentration]], fai un TS Costituzione.",
    when: "Adesso: se fallisci, Invisibilità finisce.",
  },
  "dmg-split": {
    title: "18 danni",
    label: "Danni",
    total: "18",
    parts: [
      { l: "PF temporanei (Vita Falsata)", v: "−9", term: "t-temp" },
      { l: "PF", v: "−9" },
    ],
    note: "I PF temporanei assorbono per primi.",
    src: "SRD 5.2.1 · Glossario delle regole · Punti ferita temporanei",
    rule: "I danni tolgono prima i PF temporanei, poi i PF.",
    when: "Ogni volta che subisci danni.",
  },
  "hd-heal": {
    title: "+6 PF",
    label: "Dado Vita",
    total: "+6",
    parts: [
      { l: "dado", v: "6" },
      { l: "Costituzione", v: "+3", term: "ab-cos" },
      { l: "fermato al massimo 37", v: "−3" },
    ],
    note: "6 + Costituzione 3 = 9, fermato al massimo 37.",
    src: "SRD 5.2.1 · Glossario delle regole · Riposo breve",
    rule: "Ogni Dado Vita: tira il dado e aggiungi la Costituzione. Non si supera il massimo.",
    when: "Durante un riposo breve.",
  },
  "init-result": {
    title: "Iniziativa 17",
    label: "Iniziativa",
    total: "17",
    parts: [{ l: "il tuo d20", v: "13" }, { l: "Iniziativa", v: "+4", term: "init" }],
    src: "SRD 5.2.1 · Glossario delle regole · Iniziativa",
    rule: "Si agisce in ordine di iniziativa, dal più alto.",
    when: "Per tutto lo scontro.",
  },
};

/** The explanation for a value id, given the current state. */
export function explain(id, s) {
  if (TERMS[id]) return { ...TERMS[id], label: TERMS[id].title, term: true };
  if (id.startsWith("ab-")) return ability(id.slice(3));
  if (id.startsWith("ts-")) return save(id.slice(3));
  if (id.startsWith("sk-")) return skill(id.slice(3));
  if (id.startsWith("slot-")) {
    const n = Number(id.slice(5));
    const sl = s.slots[n];
    return {
      title: `Slot di ${n}° livello: ${sl.left} su ${sl.max}`,
      label: `Slot di ${n}°`,
      total: `${sl.left}/${sl.max}`,
      parts: [{ l: `Mago ${s.level}°: slot di ${n}° livello`, v: String(sl.max) }, { l: "spesi", v: String(sl.max - sl.left) }],
      src: "SRD 5.2.1 · Classi · Mago · Incantesimi",
      rule: "Ogni incantesimo di livello 1° o più spende uno slot del suo livello o superiore. Tornano col riposo lungo.",
      when: "Quando lanci un incantesimo.",
    };
  }
  if (id === "ac") return acExplain(s);
  if (id === "hp") return {
    title: `Punti ferita ${s.hp}/${s.hpMax}`,
    label: "Punti ferita",
    total: `${s.hp}`,
    parts: [
      { l: "1° livello: d6 pieno 6 + Costituzione 3", v: "9" },
      { l: `livelli 2–${s.level}: ${s.level - 1} × (4 + 3)`, v: String((s.level - 1) * 7) },
      { l: "massimo", v: String(s.hpMax) },
    ],
    note: s.hp <= s.hpMax / 2 ? "Sei [[Sanguinante|t-bloodied]]: metà o meno dei PF massimi." : "",
    src: "SRD 5.2.1 · Classi · Mago · Punti ferita",
    rule: "A ogni livello dopo il primo: 4 fissi (o 1d6) + Costituzione.",
    when: "A 0 PF cadi privo di sensi e fai i tiri contro la morte.",
  };
  if (id === "temp") return { ...TERMS["t-temp"], title: `PF temporanei ${s.temp}`, label: "PF temporanei", total: String(s.temp), parts: [{ l: "Vita Falsata: 2d4 (5) + 4", v: "9" }] };
  if (id === "conc") return { ...TERMS["t-concentration"], title: `Concentrazione: ${s.conc || "nessuna"}`, label: "Concentrazione" };
  if (id === "insp") return { ...TERMS["t-inspiration"], label: "Ispirazione Eroica" };
  return STATIC[id] || { title: id, rule: "", src: "" };
}

function acExplain(s) {
  const base = {
    label: "Classe armatura",
    parts: [
      { l: "Armatura Magica", v: "13", term: "t-mage-armor" },
      { l: "Destrezza", v: "+1", term: "ab-des" },
    ],
    note: "Vale un solo calcolo della CA base: senza armatura sarebbe 11.",
    src: "SRD 5.2.1 · Incantesimi · Armatura Magica",
    rule: "La CA base viene da un solo calcolo: si usa il più alto.",
    when: "Chi ti attacca deve ottenere almeno 14 per colpirti.",
    overridable: true,
  };
  const cov = s.cover === 9 ? 0 : s.cover || 0;
  const covLabel = { 2: "copertura mezza", 5: "copertura tre quarti" }[cov];
  if (covLabel) base.parts = [...base.parts, { l: covLabel, v: `+${cov}` }];
  if (s.cover === 9) base.parts = [...base.parts, { l: "copertura totale", v: "non bersagliabile" }];
  const baseVal = s.acOverride ? s.acOverride.value : 14;
  const total = baseVal + cov;
  return {
    ...base,
    title: `Classe armatura ${total}`,
    total: String(total),
    manual: s.acOverride || undefined,
    when: `Chi ti attacca deve ottenere almeno ${total} per colpirti.`,
  };
}
