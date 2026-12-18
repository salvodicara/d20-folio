// «Lanterna» throwaway prototype: one state store seeded from ledger S0 (screen-map.md §2.3),
// a diary where every change is a row with its own undo patch, and one renderer that composes
// the same components for the phone (bands + bottom tabs) and the desktop (three columns).
// Design evidence only: nothing here is product code.

import { lu, gi, shape, d20, d6, sigil, ornament } from "./icons.js";
import { CHAR, ABILITIES, SKILLS, CANTRIPS, SPELLS, SPELL_DETAIL, ACTIONS, INVENTORY, FEATURES, TERMS, PASSIVES, ART, sign } from "./data.js";
import { explain } from "./explain.js";

const params = new URLSearchParams(location.search);
export const RM = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("rm");

/* ------------------------------------------------------------------ state */

function initialState() {
  return {
    level: 5,
    hp: 24,
    hpMax: 37,
    temp: 9,
    slots: { 1: { left: 3, max: 4 }, 2: { left: 2, max: 3 }, 3: { left: 2, max: 2 } },
    conc: "Invisibilità",
    insp: true,
    conditions: [],
    exhaustion: 0,
    hitDice: 5,
    arcaneRecovery: 1,
    acOverride: null,
    cover: 0,
    dying: null,
    combat: null,
    brennaInvisible: true,
    cast: [
      { name: "Armatura Magica", how: "gratis, Iniziato alla Magia" },
      { name: "Vita Falsata", how: "slot di 1°" },
      { name: "Invisibilità", how: "slot di 2°, su Brenna" },
    ],
  };
}

export let state = initialState();
export const ui = {
  layout: "phone",
  screen: params.get("screen") || "sheet",
  tab: "principale",
  dtab: "azioni",
  stack: [],
  toast: null,
  hp: null,
  rest: null,
  lvl: null,
  diaryOpen: null,
  banner: null,
  encounterPending: false,
  encounterClosed: false,
  prevHp: null,
  prevTurn: null,
  wipe: false,
  castFlow: null,
  useFlow: null,
};
export let diary = [];
let seq = 0;
let minute = 4;

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function clock() { const m = minute++; return `21:${String(m).padStart(2, "0")}`; }

function seedDiary() {
  diary = [
    { id: ++seq, time: "20:41", text: "Invisibilità su Brenna (2°)", detail: "Concentrazione · durata fino a 1 ora", patch: [], children: [], undone: false },
    { id: ++seq, time: "20:40", text: "Vita Falsata (1°)", detail: "2d4 = 5, + 4 → 9 PF temporanei", patch: [], children: [], undone: false },
    { id: ++seq, time: "20:38", text: "Armatura Magica", detail: "Gratis con Iniziato alla Magia · CA 14", patch: [], children: [], undone: false },
  ];
}
seedDiary();

/** Apply a change as one diary row with its undo patch. */
export function commit({ text, detail = "", tag = null, toast = null, parent = null, inCombat = !!state.combat, kind = "" }, mutate) {
  const before = clone(state);
  mutate(state);
  const after = clone(state);
  // Leaf-level patch, so undoing an older row leaves later, unrelated changes in place.
  const patch = diffPaths(before, after);
  const row = { id: ++seq, time: clock(), text, detail, tag, patch, children: [], undone: false, inCombat, kind };
  if (parent) parent.children.push(row.id);
  diary.unshift(row);
  if (toast) showToast(toast, row.id);
  render();
  return row;
}

function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
function diffPaths(a, b, prefix = "", out = []) {
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffPaths(a[k], b[k], prefix ? `${prefix}.${k}` : k, out);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push([prefix, a, b]);
  return out;
}
function setPath(obj, path, val) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) { if (!isObj(o[k])) return; o = o[k]; }
  o[keys.at(-1)] = val === undefined ? undefined : clone(val);
}

function findRow(id) { return diary.find((r) => r.id === id); }

/**
 * Undo a diary row and the rows born from it. The undo is itself a new diary event
 * («Danni annullati») with the restored values listed under it; the original rows stay,
 * marked «annullata», so the history reads forward instead of being struck through.
 */
export function undoRow(id, { fromToast = false } = {}) {
  const row = findRow(id);
  if (!row || row.undone) return;
  if (row.inCombat && ui.encounterClosed && !fromToast) {
    ui.banner = { title: "Lo scontro è chiuso", lines: ["Questa riga si corregge con «Correggi»."] };
    render();
    return;
  }
  const changes = [];
  const undoOne = (r) => {
    for (const childId of r.children) undoOne(findRow(childId));
    for (const [k, b, a] of r.patch) {
      changes.push([k, a, b]);
      setPath(state, k, b);
    }
    r.undone = true;
  };
  undoOne(row);
  diary.unshift({ id: ++seq, time: clock(), text: undoTitle(row), lines: describeChanges(changes), patch: changes, children: [], undone: false, inCombat: row.inCombat, kind: "undo" });
  ui.banner = null;
  ui.toast = null;
  ui.diaryOpen = null;
  // A visible confirmation of what came back, e.g. «Danni annullati · PF 24 · 9 temporanei · Concentrazione attiva».
  const restored = Object.fromEntries(changes.map(([k, , b]) => [k, b]));
  const back = [];
  if ("hp" in restored) back.push(`PF ${restored.hp}`);
  if (restored.temp) back.push(`${restored.temp} temporanei`);
  if (restored.conc) back.push("Concentrazione attiva");
  showToast([undoTitle(row), ...back].join(" · "), null, { restored: true });
  render();
}

function undoTitle(row) {
  if (row.kind === "undo") return `Ripristinato: ${row.text.replace(/ annullat[aio]$/, "")}`;
  if (row.kind === "hit") return "Danni annullati";
  if (row.kind === "fireball") return "Palla di Fuoco annullata";
  if (row.kind === "misty") return "Passo Velato annullato";
  return `Annullato: ${row.text}`;
}

function describeChanges(changes) {
  const out = [];
  const firstLast = {};
  for (const [k, a, b] of changes) {
    if (!(k in firstLast)) firstLast[k] = [a, b];
    else firstLast[k][1] = b;
  }
  if (firstLast.hp) out.push(`PF ${firstLast.hp[0]} → ${firstLast.hp[1]}`);
  if (firstLast.temp) out.push(`PF temporanei ${firstLast.temp[0]} → ${firstLast.temp[1]}`);
  if (firstLast.conc && firstLast.conc[1]) out.push(`Concentrazione su ${firstLast.conc[1]} di nuovo attiva`);
  if (firstLast.conc && !firstLast.conc[1]) out.push(`Concentrazione su ${firstLast.conc[0]} terminata`);
  for (const [k, [a, b]] of Object.entries(firstLast)) {
    const m = k.match(/^slots\.(\d)\.left$/);
    if (m) out.push(`Slot di ${m[1]}°: ${a} → ${b}`);
  }
  if ("acOverride" in firstLast) out.push(firstLast.acOverride[1] ? "CA scritta a mano di nuovo" : "CA di nuovo calcolata");
  return out.length ? out : ["Nessun valore della scheda cambiato."];
}

/* ------------------------------------------------------------------ helpers */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Rule text: **bold** keywords and [[label|id]] deeper terms. */
function rich(text, terms = true) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[\[(.+?)\|(.+?)\]\]/g, (_, l, id) => (terms ? `<button class="term" data-act="push" data-x="${id}" data-k="t-${id}">${l}</button>` : l));
}

const COVER = { 0: "Nessuna", 2: "Mezza +2", 5: "Tre quarti +5", 9: "Totale" };
const COVER_TOAST = { 0: "Copertura: nessuna", 2: "Copertura mezza: CA +2", 5: "Copertura tre quarti: CA +5", 9: "Copertura totale: non bersagliabile direttamente" };
const acBase = () => (state.acOverride ? state.acOverride.value : 14);
const acValue = () => acBase() + (state.cover === 9 ? 0 : state.cover);

/** An explainable value: a button with the dotted underline and an accessible name. */
function xv(id, inner, aria, { cls = "", ctx = "" } = {}) {
  const k = ctx ? `x-${id}@${ctx}` : `x-${id}`;
  return `<button class="xv press ${cls}" data-act="explain" data-x="${id}" data-k="${k}" aria-label="${esc(aria)}, spiegazione disponibile">${inner}</button>`;
}

/** A painted icon set in a socket: dark ground, inner border, and a halo blurred from the art itself.
    The halo URL is absolute because a url() inside a custom property resolves against the stylesheet. */
function art(path, { gray = false, size = "" } = {}) {
  const src = `${ART}/${path}.webp`;
  return `<span class="socket${gray ? " gray" : ""}${size ? ` ${size}` : ""}" style="--art:url('${new URL(src, document.baseURI).href}')"><img class="art" src="${src}" alt="" width="40" height="40" loading="lazy" decoding="async"></span>`;
}

function spellArt(id, gray) { return art(`spell/${id}`, { gray }); }

const COST_NAME = { action: "Azione", bonus: "Azione bonus", reaction: "Reazione" };

function slotsLine({ withShape = true } = {}) {
  const txt = [1, 2, 3]
    .filter((n) => state.slots[n])
    .map((n) => `<span class="lvgrp" data-lv="${n}"><span class="lv">${n}°:</span>&nbsp;<span class="num">${state.slots[n].left}/${state.slots[n].max}</span></span>`)
    .join('<span class="sep"> · </span>');
  return (withShape ? shape("slot", { size: 18 }) : "") + `<span class="slots-txt">${txt}</span>`;
}

function slotsAria() {
  return [1, 2, 3].map((n) => `${n}° livello ${state.slots[n].left} su ${state.slots[n].max}`).join(", ");
}

function canPay(lvl) {
  if (lvl === 0) return true;
  return Object.entries(state.slots).some(([n, s]) => Number(n) >= lvl && s.left > 0);
}

/* ------------------------------------------------------------------ shell pieces */

function emblem() {
  return `<span class="emblem" data-k="emblem"><img src="${CHAR.emblem}" alt="" width="64" height="64"><span class="lvl">${state.level}</span></span>`;
}

/** The scene behind the identity: concentrated class light and the large class sigil, cropped. */
function scene() {
  return `<span class="scene-light" aria-hidden="true"></span><span class="scene-sigil" aria-hidden="true">${sigil()}</span>`;
}

function hpBlock({ ctx = "" } = {}) {
  if (state.dying) {
    const d = state.dying;
    const label = d.dead ? "Morto" : d.s >= 3 ? "Stabile" : "Morente";
    return `<div class="hp">
      <div class="hp-top">${xv("hp", `<span class="lbl">PF</span><span class="u num">0</span><small>/${state.hpMax}</small>`, `Punti ferita 0, ${label}`, { cls: "hp-num", ctx })}
</div>
      <button class="dying-btn press" data-act="open" data-kind="death" data-k="death${ctx}" aria-label="${label}: ${d.s} successi, ${d.f} fallimenti">${label}<span class="mini-pips" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${i < d.s ? "ok" : ""}"></i>`).join("")}<b></b>${[0, 1, 2].map((i) => `<i class="${i < d.f ? "ko" : ""}"></i>`).join("")}</span></button></div>`;
  }
  const low = state.hp <= state.hpMax * 0.25;
  const fill = Math.max(0, state.hp / state.hpMax);
  return `<div class="hp">
    <div class="hp-top">
      ${xv("hp", `<span class="lbl">PF</span><span class="u num hp-val">${state.hp}</span><small>/${state.hpMax}</small>`, `Punti ferita ${state.hp} su ${state.hpMax}`, { cls: "hp-num", ctx })}
    </div>
    <div class="hpbar" aria-hidden="true">
      <span class="track" style="flex:${state.hpMax}"><span class="ghost" style="transform:scaleX(${fill})"></span><span class="fill${low ? " low" : ""}" style="transform:scaleX(${fill})"></span></span>
      ${state.temp ? `<span class="tseg" style="flex:${state.temp}"></span>` : ""}
    </div>
    ${state.temp ? xv("temp", `<span class="tdot" aria-hidden="true"></span><span class="u">${state.temp} temporanei</span>`, `PF temporanei ${state.temp}`, { cls: "temp-btn", ctx }) : ""}
  </div>`;
}

function acVital({ ctx = "", wide = false } = {}) {
  const hand = state.acOverride;
  const lbl = hand ? `CA · <span class="hand">${wide ? "scritta a mano" : "a mano"}</span>` : "CA";
  return xv("ac", `<span class="val"><span class="u num">${acValue()}</span>${hand ? lu("pen", 14) : ""}</span><span class="t-label" style="white-space:nowrap">${lbl}</span>`, `Classe armatura ${acValue()}${hand ? ", scritta a mano" : ""}`, { cls: "vital", ctx });
}

function vitalsInner({ wide = false } = {}) {
  return `${hpBlock()}
    ${acVital({ wide })}
    ${xv("init", `<span class="val"><span class="u num">+4</span></span><span class="t-label">${wide ? "Iniziativa" : "Iniz."}</span>`, "Iniziativa +4", { cls: "vital" })}
    ${xv("speed", `<span class="val"><span class="u num">9 m</span></span><span class="t-label">Velocità</span>`, "Velocità 9 metri", { cls: "vital" })}
    ${wide ? xv("prof", `<span class="val"><span class="u num">+3</span></span><span class="t-label">Competenza</span>`, "Bonus di competenza +3", { cls: "vital" }) : ""}`;
}

function controlsInner() {
  return `<button class="ctrl press" data-act="hp-open" data-k="hp-open">${gi("g-hp-damage", 20)}Danni/Cure</button>
    <button class="ctrl press slots-btn" data-act="open" data-kind="slots" data-k="slots" aria-label="Slot: ${slotsAria()}. Apri slot e incantesimi lanciati">${slotsLine()}</button>`;
}

function statusChips() {
  const chips = [];
  if (state.hp <= state.hpMax / 2 && state.hp > 0) chips.push(`<button class="chip press bloodied" data-act="explain" data-x="t-bloodied" data-k="chip-bloodied">${lu("droplet", 16)}Sanguinante</button>`);
  const conds = state.conditions;
  const shown = conds.slice(0, 2);
  for (const c of shown) chips.push(`<button class="chip press cond" data-act="explain" data-x="${COND[c].term}" data-k="chip-${c}">${gi("g-condition", 18)}${COND[c].name}</button>`);
  if (conds.length > 2) chips.push(`<button class="chip press" data-act="open" data-kind="conditions" data-k="chip-more">+${conds.length - 2}</button>`);
  if (state.conc) chips.push(`<button class="chip press conc" data-act="explain" data-x="conc" data-k="chip-conc">${gi("g-concentration", 18)}Concentrazione: ${state.conc}</button>`);
  if (state.insp) chips.push(`<button class="chip press insp" data-act="explain" data-x="insp" data-k="chip-insp" aria-label="Ispirazione Eroica, spiegazione disponibile">${gi("g-inspiration", 18)}${ui.layout === "phone" ? "Ispirazione" : "Ispirazione Eroica"}</button>`);
  if (ui.layout === "desktop") chips.push(`<button class="chip chip-add press" data-act="open" data-kind="conditions" data-k="chip-add" aria-label="Condizioni e Indebolimento">${lu("plus", 18)}</button>`);
  return chips.join("");
}

export const COND = {
  prono: { name: "Prono", term: "t-prone" },
  avvelenato: { name: "Avvelenato", term: "t-poisoned" },
  invisibile: { name: "Invisibile", term: "t-invisible" },
};

function stripInner() {
  const c = state.combat;
  if (!c) {
    if (ui.encounterPending) {
      return `<span class="ord">Scontro con l'Ogre</span><button class="ord press" data-act="explain" data-x="init" data-k="x-init@strip">${d20(16)} Tira 1d20+4</button>`;
    }
    return "";
  }
  return c.order
    .map((o) => {
      const now = c.current === o.n ? (o.n === "Mirel" ? " now mine" : " now") : "";
      const extra = o.n === "Ogre" ? `<span class="hpmini">${c.ogre.hp}/${c.ogre.max}</span>` : o.n === "Brenna" && state.brennaInvisible ? `<span class="hpmini">Invisibile</span>` : "";
      return `<span class="ord${now}" data-k="ord-${o.n}"><span class="num">${o.i}</span><span class="on">${o.n}</span>${extra}</span>`;
    })
    .join("");
}

function turnBand() {
  const c = state.combat;
  if (!c) return "";
  const mine = c.current === "Mirel";
  const tok = (kind, label) => {
    const spent = !c.turn[kind];
    // «Bonus» is read as a masculine noun on its own, so its state agrees with it.
    const usedWord = kind === "bonus" ? "usato" : "usata";
    return `<button class="token press tk-${kind}${spent ? " used" : ""}" data-act="explain" data-x="t-${kind}" data-k="tok-${kind}" aria-label="${COST_NAME[kind]} ${spent ? "usata" : "disponibile"}">${stateMark(spent)}<span class="tl">${label}</span><span class="sp">${spent ? usedWord : "disponibile"}</span></button>`;
  };
  return `<section class="turn frame${mine ? "" : " not-mine"}" aria-label="${mine ? "Il tuo turno" : `Turno di ${c.current}`} · Round ${c.round}" data-k="turnband">
    ${mine ? '<span class="turn-edge" aria-hidden="true"></span>' : ""}<div class="turn-head">${mine ? `<img class="turn-emblem" src="${CHAR.emblem}" alt="" width="30" height="30">` : ""}<span class="turn-title"><span class="tt">${mine ? "Il tuo turno" : `Turno di ${c.current}`}</span><span class="tr">Round ${c.round}</span></span>
    ${mine ? `<button class="end-turn press" data-act="end-turn" data-k="end-turn">${lu("hourglass", 18)}Fine turno</button>` : ""}</div>
    <div class="tokens${mine ? "" : " three"}">${tok("action", "Azione")}${tok("bonus", "Bonus")}${tok("reaction", "Reazione")}
      ${mine ? `<span class="token move" aria-label="Il tuo movimento rimasto: ${c.move} metri">${lu("footprints", 22)}<span class="tl num">${c.move} m</span><span class="sp">movimento</span></span>` : ""}</div>
  </section>`;
}

/**
 * The compact turn strip (phone): a sticky 48 px line that appears once the full band has
 * scrolled away. It takes no layout space (negative margin), so showing it never moves the list.
 */
/** Turn-resource state at phone scale: a filled disc when available, a dimmed check when used. */
function stateMark(used, size = 20) {
  return used
    ? `<span class="smark used" aria-hidden="true">${lu("check", size - 4)}</span>`
    : `<span class="smark" aria-hidden="true" style="width:${size}px;height:${size}px"></span>`;
}

function turnStrip() {
  const c = state.combat;
  if (!c) return "";
  const mine = c.current === "Mirel";
  // On your turn the strip spends its width on the three resources, each a mark plus its word;
  // the amber edge and «Fine turno» already say whose turn it is.
  const words = { action: "Azione", bonus: "Bonus", reaction: "Reazione" };
  const mini = ["action", "bonus", "reaction"].map((k) => `<span class="mi tk-${k}${c.turn[k] ? "" : " used"}">${stateMark(!c.turn[k], 14)}<span>${words[k]}</span></span>`).join("");
  return mine
    ? `<div class="turn-strip" data-k="turnstrip" role="group" aria-label="Il tuo turno"><span class="turn-mini">${mini}</span><button class="end-turn press" data-act="end-turn" data-k="end-turn@strip">Fine turno</button></div>`
    : `<div class="turn-strip not-mine" data-k="turnstrip"><span class="tt">Turno di ${c.current}</span></div>`;
}

/* ------------------------------------------------------------------ tab content */

function principale({ desk = false } = {}) {
  const abil = ABILITIES.map(
    (a) => `<div class="ab">
      ${xv(`ab-${a.id}`, `<span class="t-label">${a.name}</span><span class="num u">${sign(a.mod)}</span>`, `${a.name} ${sign(a.mod)}, punteggio ${a.score}`, { cls: "mod" })}
      ${xv(`ts-${a.id}`, `<span class="dot${a.saveProf ? "" : " off"}"></span><span>${a.score} · TS <span class="u">${sign(a.save)}</span></span>`, `Tiro salvezza su ${a.name} ${sign(a.save)}`, { cls: "save" })}
    </div>`
  ).join("");
  const passives = PASSIVES.map((p) => xv(p.id, `<span class="nm">${p.name}</span><span class="num u">${p.v}</span>`, `${p.name} ${p.v}`, { cls: "vrow" })).join("");
  const skills = SKILLS.map(
    (s) => xv(`sk-${s.id}`, `<span class="nm"><span class="pmark ${s.prof || "n"}" aria-hidden="true"></span>${s.name}<span class="tag">${s.ab.toUpperCase().replace("COS", "COS")}</span></span><span class="num u">${sign(s.value)}</span>`, `${s.name} ${sign(s.value)}${s.prof === "m" ? ", Maestria" : s.prof ? ", competente" : ""}`, { cls: "vrow" })
  ).join("");
  return `<h2 class="sec-h">Caratteristiche e tiri salvezza</h2><div class="abil">${abil}</div>
    <h2 class="sec-h">Valori passivi</h2><div class="rows">${passives}</div>
    <h2 class="sec-h">Abilità</h2><div class="rows">${skills}</div>
    <h2 class="sec-h">Altro</h2><div class="rows">
      ${xv("prof", `<span class="nm">Bonus di competenza</span><span class="num u">+3</span>`, "Bonus di competenza +3", { cls: "vrow", ctx: "p" })}
      ${xv("hd", `<span class="nm">Dadi Vita</span><span class="num u">${state.hitDice}/5 (d6)</span>`, `Dadi Vita ${state.hitDice} su 5`, { cls: "vrow" })}
      <div class="vrow"><span class="nm">Sensi</span><span class="hint-ink">nessuno speciale</span></div>
      <div class="vrow"><span class="nm">Lingue</span><span class="hint-ink">Comune, Draconico, Elfico</span></div>
    </div>`;
}

const COST_SHORT = { action: "Azione", bonus: "Bonus", reaction: "Reazione" };
function costShape(kind) { return `<span class="cost cost-${kind}">${shape(kind, { size: 14 })}<span class="cw">${COST_SHORT[kind]}</span></span>`; }

function adviceLine() {
  const c = state.combat;
  if (!c || c.current !== "Mirel" || !c.turn.action || !ui.advice) return "";
  return `<p class="advice">${lu("bulb", 18)}Consiglio: Palla di Fuoco se i nemici sono vicini tra loro</p>`;
}

function actionRow(it, ctx) {
  const tile = it.kind === "spell" ? spellArt(it.id) : art(it.art);
  const val = it.value ? (it.xv ? xv(it.xv, `<span class="u">${it.value}</span>`, `${it.name} ${it.value}`, { ctx }) : `<span class="num">${it.value}</span>`) : "";
  return `<div class="arow"><button class="main press" data-act="detail" data-id="${it.id}" data-k="row-${it.id}@${ctx}">${tile}<span class="txt"><span class="nm">${it.name}</span><br><span class="ln">${rich(it.line, false)}</span></span></button>
    <span class="side">${val}${costShape(it.cost)}</span></div>`;
}

function azioni() {
  return adviceLine() + ACTIONS.map((g) => `<h2 class="sec-h">${g.group}</h2>${g.items.map((it) => actionRow(it, "az")).join("")}`).join("");
}

function spellRow(sp, lvl) {
  const pay = canPay(lvl);
  const val = sp.value === "+7" ? xv("spell-atk", `<span class="u">+7</span>`, `${sp.name} attacco +7`, { ctx: `sp-${sp.id}` }) : sp.value === "CD 15" ? xv("spell-dc", `<span class="u">CD 15</span>`, `${sp.name} CD 15`, { ctx: `sp-${sp.id}` }) : "";
  const line = pay ? rich(sp.line, false) : `Nessuno slot · ${rich(sp.line, false)}`;
  return `<div class="arow"><button class="main press" data-act="detail" data-id="${sp.id}" data-k="row-${sp.id}@sp">${spellArt(sp.id, !pay)}<span class="txt"><span class="nm">${sp.name}${sp.always ? ' <span class="always">sempre preparato</span>' : ""}</span><br><span class="ln">${line}</span></span></button>
    <span class="side">${val}${costShape(sp.cost)}</span></div>`;
}

function incantesimi() {
  const head = `<div class="spell-head">
    ${xv("spell-dc", `<span class="t-label">CD</span> <span class="u">15</span>`, "CD degli incantesimi 15", { ctx: "head" })}
    ${xv("spell-atk", `<span class="t-label">Attacco</span> <span class="u">+7</span>`, "Attacco con incantesimo +7", { ctx: "head" })}
    <span class="t-label" style="font-size:14px">Preparati <b class="num">9/9</b></span></div>`;
  const levelHead = (n) => {
    const s = state.slots[n];
    const gems = Array.from({ length: s.max }, (_, i) => shape("slot", { spent: i >= s.left, size: 16 })).join("");
    return `<h2 class="sec-h"><span>${n}° livello</span>${xv(`slot-${n}`, `<span class="slot-line" data-lv="${n}">${gems}</span><span class="u num">${s.left}/${s.max}</span>`, `Slot di ${n}° livello: ${s.left} su ${s.max}`, { ctx: "sp" })}</h2>`;
  };
  let html = adviceLine() + head + `<h2 class="sec-h">Trucchetti</h2>` + CANTRIPS.map((c) => spellRow(c, 0)).join("");
  for (const n of [1, 2, 3]) html += levelHead(n) + SPELLS.filter((s) => s.lvl === n).map((s) => spellRow(s, n)).join("");
  return html;
}

function inventario() {
  return `<div class="rows" style="margin-top:6px">${xv("carry", `<span class="nm">Peso trasportato</span><span class="num"><span class="u">10 kg</span> <span class="hint-ink">su 60 kg</span></span>`, "Peso trasportato 10 chili su 60", { cls: "vrow" })}
    <div class="vrow"><span class="nm">Monete</span><span class="num">14 mo · 6 ma</span></div></div>
    <h2 class="sec-h">Equipaggiato e nello zaino</h2>
    ${INVENTORY.map((it) => `<div class="arow"><button class="main press" data-act="detail" data-id="item-${it.id}" data-k="row-item-${it.id}">${art(it.art)}<span class="txt"><span class="nm">${it.name}</span><br><span class="ln">${rich(it.line, false)}</span></span></button><span class="side"><span class="hint-ink">${it.w}</span></span></div>`).join("")}`;
}

function privilegi() {
  return FEATURES.map(
    (g) => `<h2 class="sec-h">${g.group}</h2>` + g.items.map((f) => {
      const uses = f.uses ? `<span class="num">${state.arcaneRecovery}/1</span>` : f.usesMI ? `<span class="num">0/1</span>` : "";
      const usesLbl = f.uses || f.usesMI ? `<span class="always" style="display:block;text-align:right">riposo lungo</span>` : "";
      return `<div class="arow"><button class="main press" data-act="explain" data-x="${f.id}" data-k="x-${f.id}" aria-label="${f.name}, spiegazione disponibile"><span class="glyph-tile">${gi("g-class-wizard", 24)}</span><span class="txt"><span class="nm">${f.name}</span><br><span class="ln">${rich(f.line, false)}</span></span></button><span class="side" style="flex-direction:column;align-items:flex-end;gap:0">${uses}${usesLbl}</span></div>`;
    }).join("")
  ).join("");
}

const TABS = [
  ["principale", "Principale", "g-class-wizard"],
  ["azioni", "Azioni", "g-combat"],
  ["incantesimi", "Incantesimi", "g-gem"],
  ["inventario", "Inventario", "g-item"],
  ["privilegi", "Privilegi", "g-journal"],
];
const TAB_RENDER = { principale, azioni, incantesimi, inventario, privilegi };

/* ------------------------------------------------------------------ diary */

function diaryHTML() {
  const banner = ui.banner ? `<div class="banner" role="status"><b>${ui.banner.title}</b>${ui.banner.lines.join(" · ")}</div>` : "";
  const rows = diary.map((r) => {
    const open = ui.diaryOpen === r.id;
    const actions = open && !r.undone && r.patch.length
      ? `<div class="ex-actions"><button class="btn press" data-act="undo-row" data-id="${r.id}" data-k="undo-${r.id}">${lu("undo", 18)}Annulla</button></div>`
      : "";
    const lines = r.lines ? `<ul class="restored">${r.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "";
    return `<button class="drow press${r.undone ? " undone" : ""}${r.kind === "undo" ? " undo-ev" : ""}${open ? " open" : ""}" data-act="diary-row" data-id="${r.id}" data-k="drow-${r.id}" data-rk="${r.kind || ""}" aria-expanded="${open}">
      <span class="when-t">${r.time}${r.undone ? ' · <span class="was">annullata</span>' : ""}</span><div class="dt">${r.kind === "undo" ? lu("undo", 16) : ""}${esc(r.text)}</div>${r.detail ? `<div class="dd">${esc(r.detail)}</div>` : ""}${lines}${r.tag ? `<span class="tagx">${r.tag}</span>` : ""}</button>${actions}`;
  });
  return `${banner}<div class="list" data-k="diary-list">${rows.join("")}</div>
    <p class="t-label" style="margin:16px 0 0">Sessioni precedenti: 11/12, 4/12</p>`;
}

/* ------------------------------------------------------------------ hp flow (P9 + P10) */

function hpFlowHTML() {
  const f = ui.hp;
  if (!f) return "";
  if (f.step === "attack") {
    return `<form data-form="attack-total"><div class="field"><label for="f-atk">Totale del tiro per colpire</label><input id="f-atk" data-k="f-atk" inputmode="numeric" autocomplete="off" value="${esc(f.attackTotal ?? "")}"></div>
      <button class="btn btn-primary btn-wide press" type="submit" data-k="atk-next">Avanti</button></form>`;
  }
  if (f.step === "reaction") {
    const ac = acValue();
    const hit = f.attackTotal >= ac + 5;
    return `<div class="card-inline" data-k="reaction-card"><h4>${spellArtInline("shield")}Scudo · Reazione · slot di 1°</h4>
      <p>CA ${ac} → ${ac + 5}. Totale ${f.attackTotal} contro CA ${ac + 5}: ${hit ? "il colpo resta a segno." : "il colpo va a vuoto."}</p></div>
      <div class="btn-row"><button class="btn press" data-act="use-shield" data-k="use-shield">Usa Scudo</button><button class="btn press" data-act="hp-continue" data-k="hp-continue">Continua</button></div>`;
  }
  if (f.step === "entry") {
    const m = f.mode;
    const label = m === "dmg" ? "Danni" : m === "heal" ? "Cura" : "PF temporanei";
    return `${f.attackTotal ? `<p class="s-meta">Colpito da un attacco · totale ${f.attackTotal}</p>` : ""}
      <div class="seg" role="group" aria-label="Tipo di cambio">
        <button type="button" aria-pressed="${m === "dmg"}" data-act="hp-mode" data-mode="dmg" data-k="mode-dmg">Danno</button>
        <button type="button" aria-pressed="${m === "heal"}" data-act="hp-mode" data-mode="heal" data-k="mode-heal">Cura</button>
        <button type="button" aria-pressed="${m === "temp"}" data-act="hp-mode" data-mode="temp" data-k="mode-temp">PF temporanei</button></div>
      <form data-form="hp-amount"><div class="field"><label for="f-amt">${label}</label><input id="f-amt" data-k="f-amt" inputmode="numeric" autocomplete="off" value="${esc(f.amount)}"></div>
      ${m === "dmg" ? `<div class="typechips" role="group" aria-label="Tipo di danno">${["contundenti", "perforanti", "taglienti", "fuoco", "freddo", "veleno"].map((t) => `<button type="button" aria-pressed="${f.type === t}" data-act="hp-type" data-type="${t}" data-k="type-${t}">${t}</button>`).join("")}</div>` : ""}
      <button class="btn btn-primary btn-wide press" type="submit" data-k="hp-apply">Applica</button></form>
      ${m === "dmg" && !f.attackTotal ? `<button class="optrow press" style="margin-top:10px" data-act="hp-attack" data-k="hp-attack">Colpito da un attacco</button>` : ""}`;
  }
  if (f.step === "result") {
    const req = f.conc;
    let reqHTML = "";
    if (req) {
      reqHTML = `<section class="ev-block" data-k="conc-card"><h3 class="sub-h">${gi("g-concentration", 18)}Concentrazione su ${req.spell}</h3>
        <p class="ev-line">Tiro salvezza su Costituzione, ${xv("conc-dc", `<span class="u">CD ${req.dc}</span>`, `CD ${req.dc}`)}</p>`;
      if (req.total == null) {
        reqHTML += `<form data-form="conc-d20" class="d20row"><span class="roll-pill">${d20()} Tira 1d20+3</span><div class="field"><label for="f-conc">Il tuo d20</label><input id="f-conc" data-k="f-conc" inputmode="numeric" autocomplete="off" maxlength="2"></div></form>`;
      } else {
        const ok = req.total >= req.dc;
        reqHTML += `<div class="outcome big"><span class="num">${req.total}</span><span class="${ok ? "ok" : "ko"}">${ok ? "Riuscito" : "Fallito"}</span></div>`;
        if (!ok && !req.decided) {
          reqHTML += state.insp
            ? `<div class="btn-col"><button class="btn press" data-act="conc-reroll" data-k="conc-reroll">${gi("g-inspiration", 18)}Ispirazione Eroica: ritira il d20</button><button class="btn press" data-act="conc-accept" data-k="conc-accept">Non usare</button></div>`
            : `<button class="btn btn-wide press" data-act="conc-accept" data-k="conc-accept">Va bene</button>`;
        }
      }
      reqHTML += "</section>";
    }
    const r = f.result;
    const breakdown = r
      ? `<dl class="breakdown">
          <div><dt>Dai PF temporanei</dt><dd class="num">${r.fromTemp}</dd></div>
          <div><dt>Dai PF</dt><dd class="num">${r.fromHp}</dd></div>
          <div><dt>PF ora</dt><dd class="num">${r.after}/${state.hpMax}${r.bloodied ? ` <span class="bl">${lu("droplet", 14)}Sanguinante</span>` : ""}</dd></div>
        </dl>
        <p class="ev-why">${xv("dmg-split", `<span class="u">Perché si divide così</span>`, "Perché i danni si dividono così")}</p>`
      : `<p class="result-line">${esc(f.resultText)}</p>`;
    return `${breakdown}${reqHTML}
      ${!req || req.decided ? `<button class="btn btn-wide press" data-act="hp-close" data-k="hp-close" style="margin-top:8px">Fatto</button>` : ""}`;
  }
  return "";
}

function spellArtInline(id) { return art(`spell/${id}`, { size: "s-28" }); }

/* ------------------------------------------------------------------ shell render */

let device;
let appRoot;
let ovlRoot;
let toastRoot;

export function mount(el, layout) {
  device = el;
  ui.layout = layout;
  device.className = `device ${layout}`;
  device.innerHTML = `<div class="app" id="app"></div><div class="ovl" id="ovl"></div><div class="toasts" id="toasts" aria-live="polite"></div>`;
  appRoot = $("#app", device);
  ovlRoot = $("#ovl", device);
  toastRoot = $("#toasts", device);
  device.addEventListener("click", onClick);
  device.addEventListener("submit", onSubmit);
  device.addEventListener("input", onInput);
  device.addEventListener("scroll", (e) => { if (e.target.classList?.contains("content")) syncTurnStrip(); }, true);
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onOutside, true);
  render();
}

export function render() {
  const scrolls = {};
  appRoot.querySelectorAll("[data-scroll]").forEach((e) => (scrolls[e.dataset.scroll] = e.scrollTop));
  const focusKey = document.activeElement?.closest?.("#app") ? document.activeElement.dataset.k : null;
  appRoot.innerHTML = ui.screen === "home" ? homeHTML() : ui.layout === "phone" ? phoneHTML() : desktopHTML();
  appRoot.querySelectorAll("[data-scroll]").forEach((e) => { if (scrolls[e.dataset.scroll] != null) e.scrollTop = scrolls[e.dataset.scroll]; });
  if (focusKey) appRoot.querySelector(`[data-k="${focusKey}"]`)?.focus({ preventScroll: true });
  afterRender();
  renderOverlay();
  renderToast();
}

function homeHTML() {
  return `<div class="light-pool"></div>${ui.layout === "phone" ? statusBar() : ""}
    <div class="home"><h1 class="t-name">I miei personaggi</h1>
    <button class="pc press" data-act="open-sheet" data-k="pc-mirel"><img src="${CHAR.emblem}" alt="" width="40" height="40"><span><span class="t-name">Mirel Vesk</span><br><span class="sub">Mago 5 · La Torre Spezzata</span></span><span class="hpm num">24/37<small>PF</small></span></button>
    <button class="pc press" data-act="noop" data-k="pc-new" style="grid-template-columns:56px 1fr"><span class="glyph-tile" style="width:56px;height:56px;border-radius:50%">${lu("plus", 22)}</span><span class="t-name" style="font-size:16px">Nuovo personaggio</span></button></div>`;
}

function statusBar() {
  return `<div class="sbar" aria-hidden="true"><span>21:04</span><span class="dots"><span></span></span></div>`;
}

function phoneHTML() {
  const c = state.combat;
  const tabs = TABS.map(([id, label, g]) => `<button class="tab press" role="tab" aria-selected="${ui.tab === id}" data-act="tab" data-tab="${id}" data-k="tab-${id}"><span class="tab-ico">${gi(g, 22)}</span>${label}</button>`).join("");
  const strip = stripInner();
  return `<div class="light-pool"></div>${statusBar()}
    <header class="top idb scene">${scene()}<button class="icon-btn back press" data-act="home" data-k="back" aria-label="Indietro">${lu("back")}</button>${emblem()}
      <div class="name-block"><div class="t-name">${CHAR.name}</div><div class="sub">${CHAR.cls} ${state.level} · ${CHAR.sub}</div></div>
      <div class="top-tools"><button class="icon-btn press" data-act="open" data-kind="search" data-k="search" aria-label="Cerca">${lu("search")}</button>
      <button class="icon-btn press" data-act="open" data-kind="menu" data-k="menu" aria-label="Menu">${lu("menu")}</button></div></header>
    <section class="vitals" aria-label="Valori principali">${vitalsInner()}</section>
    <section class="controls">${controlsInner()}</section>
    <section class="statusband" aria-label="Stato">${statusChips()}</section>
    ${strip ? `<section class="strip" aria-label="Ordine di iniziativa">${strip}</section>` : ""}
    <main class="content scroll" data-scroll="content" id="content">${c ? turnStrip() + turnBand() : ""}<div class="content-inner" role="tabpanel">${TAB_RENDER[ui.tab]()}</div></main>
    <nav class="tabs" role="tablist" aria-label="Sezioni della scheda">${tabs}</nav>`;
}

function desktopHTML() {
  const dtabs = TABS.slice(1).map(([id, label]) => `<button class="d-tab press" role="tab" aria-selected="${ui.dtab === id}" data-act="dtab" data-tab="${id}" data-k="dtab-${id}" tabindex="${ui.dtab === id ? 0 : -1}">${label}</button>`).join("");
  const strip = stripInner();
  const c = state.combat;
  return `<div class="light-pool"></div>
    <header class="d-top">
      <div class="d-plate scene">${scene()}${emblem()}<div class="d-id"><div class="t-name">${CHAR.name}</div><div class="sub">${CHAR.cls} ${state.level} (${CHAR.sub}) · ${CHAR.species} · ${CHAR.background}</div></div></div>
      <div class="d-side">
        <div class="d-row1"><div class="d-vitals">${vitalsInner({ wide: true })}</div>
          <button class="d-search press" data-act="open" data-kind="search" data-k="search">${lu("search", 18)}Cerca<kbd>/</kbd></button>
          <button class="icon-btn press" data-act="open" data-kind="menu" data-k="menu" aria-label="Menu">${lu("menu")}</button></div>
        <div class="d-row2">${controlsInner()}${statusChips()}</div>
      </div>
    </header>
    <div class="d-cols">
      <aside class="d-col d-left" data-scroll="left" aria-label="Principale">${principale({ desk: true })}</aside>
      <main class="d-col d-mid" data-scroll="mid"><div class="d-tabs" role="tablist" aria-label="Sezioni">${dtabs}</div><div class="content-inner" role="tabpanel">${TAB_RENDER[ui.dtab]()}</div></main>
      <aside class="d-col d-right" data-scroll="right" aria-label="Tavolo">
        ${c ? `<div class="rail-sec">${turnBand()}</div>` : ""}
        ${strip ? `<div class="rail-sec"><h2 class="sec-h">Scontro condiviso</h2><div class="strip">${strip}</div></div>` : ""}
        <div class="rail-sec"><h2 class="sec-h">Danni e cure</h2><div class="rail-panel" data-k="hp-panel">${ui.hp ? hpFlowHTML() : `<button class="btn btn-wide press" data-act="hp-open" data-k="hp-open@rail">${gi("g-hp-damage", 18)}Danni/Cure</button>`}</div></div>
        <div class="rail-sec"><h2 class="sec-h"><span>Diario</span><button class="btn btn-quiet press" data-act="open" data-kind="recap" data-k="recap@rail" style="min-height:36px">Resoconto</button></h2>${diaryHTML()}</div>
      </aside>
    </div>`;
}

function syncTurnStrip() {
  const sc = appRoot?.querySelector(".content");
  const band = sc?.querySelector(".turn");
  const strip = sc?.querySelector(".turn-strip");
  if (band && strip) strip.classList.toggle("show", sc.scrollTop > band.offsetTop + band.offsetHeight - 40);
}

function afterRender() {
  syncTurnStrip();
  appRoot.querySelectorAll(".arow").forEach((r) => {
    const art = r.querySelector(".socket")?.style.getPropertyValue("--art");
    if (art) r.style.setProperty("--art", art);
  });
  appRoot.querySelectorAll(".statusband, .strip").forEach((b) => b.classList.toggle("overflow", b.scrollWidth > b.clientWidth + 2));
  playFx();
  if (ui.wipe) {
    ui.wipe = false;
    appRoot.querySelectorAll(".turn").forEach((t) => {
      if (RM) t.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 120 });
      else {
        t.animate([{ clipPath: "inset(0 100% 0 0)", opacity: 0.6 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }], { duration: 280, easing: "cubic-bezier(0.16,1,0.3,1)" });
        t.querySelector(".turn-edge")?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], { duration: 280 });
      }
    });
  }
}

CSS.registerProperty?.({ name: "--wipe", syntax: "<number>", inherits: false, initialValue: "1" });

/* ------------------------------------------------------------------ motion that says what happened
   Each change animates the element that changed, and an undo plays the same element back:
   HP bar and number, the slot gem, the concentration chip, the turn tokens. On phone a sheet
   covers the header, so the effects wait and play when the sheet closes. */

function fxSnapshot() {
  return { hp: state.hp, temp: state.temp, conc: state.conc, slots: [1, 2, 3].map((n) => state.slots[n]?.left), turn: state.combat ? JSON.stringify(state.combat.turn) : null };
}

function playFx() {
  const prev = ui.fx;
  const cur = fxSnapshot();
  if (!prev) { ui.fx = cur; return; }
  if (ui.layout === "phone" && ui.stack.length) return;
  ui.fx = cur;
  const ease = "cubic-bezier(0.16,1,0.3,1)";
  if (prev.hp !== cur.hp) {
    const from = prev.hp / state.hpMax, to = cur.hp / state.hpMax;
    appRoot.querySelectorAll(".hpbar").forEach((bar) => {
      if (RM) return;
      if (cur.hp < prev.hp) bar.querySelector(".ghost")?.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${from})`, offset: 0.3 }, { transform: `scaleX(${to})` }], { duration: 700, easing: ease });
      else bar.querySelector(".fill")?.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${to})` }], { duration: 600, easing: ease });
    });
    // The number swaps in place (no count-up: the brief drops count-ups); the colour says which way.
    appRoot.querySelectorAll(".hp-val").forEach((el) => !RM && el.animate([{ opacity: 0, transform: `translateY(${cur.hp < prev.hp ? -8 : 8}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: ease }));
    appRoot.querySelectorAll(".hp-num").forEach((el) => el.animate([{ color: cur.hp < prev.hp ? "var(--dmg)" : "var(--heal)" }, { color: "var(--ink)" }], { duration: RM ? 120 : 900, easing: ease }));
  }
  if (prev.temp !== cur.temp && !RM) {
    appRoot.querySelectorAll(".hpbar .tseg, .temp-btn").forEach((el) => el.animate([{ filter: cur.temp > prev.temp ? "brightness(1.8)" : "brightness(0.6)" }, { filter: "none" }], { duration: 900, easing: ease }));
  }
  cur.slots.forEach((left, i) => {
    const was = prev.slots[i];
    if (was == null || was === left) return;
    const n = i + 1;
    const spent = left < was;
    appRoot.querySelectorAll(`.lvgrp[data-lv="${n}"]`).forEach((el) => el.animate(spent ? [{ color: "var(--arcane)", opacity: 1 }, { opacity: 0.35, offset: 0.4 }, { color: "var(--ink)", opacity: 1 }] : [{ opacity: 0.35 }, { color: "var(--arcane)", opacity: 1, offset: 0.5 }, { color: "var(--ink)" }], { duration: RM ? 120 : 900, easing: ease }));
    appRoot.querySelectorAll(`.slot-line[data-lv="${n}"] .shape`).forEach((g, gi) => {
      if (gi !== (spent ? left : left - 1)) return;
      g.animate(spent ? [{ opacity: 1, transform: "scale(1.25)", fill: "currentColor" }, { opacity: 1 }] : [{ opacity: 0.2, transform: "scale(0.7)" }, { opacity: 1, transform: "none" }], { duration: RM ? 120 : 700, easing: ease });
    });
  });
  if (prev.conc && !cur.conc) extinguishConc(prev.conc);
  if (!prev.conc && cur.conc) {
    // Restored: the chip appears at full colour at once and glows, so it never reads as inactive.
    appRoot.querySelectorAll('[data-k="chip-conc"]').forEach((el) => el.animate([{ boxShadow: "0 0 0 2px rgba(121,184,255,0.9), 0 0 18px rgba(121,184,255,0.7)" }, { boxShadow: "0 0 0 1px rgba(121,184,255,0.55), 0 0 0 rgba(121,184,255,0)" }], { duration: RM ? 120 : 1400, easing: ease }));
  }
  if (prev.turn && cur.turn && prev.turn !== cur.turn) {
    const p = JSON.parse(prev.turn);
    for (const k of ["action", "bonus", "reaction"]) {
      if (p[k] !== state.combat.turn[k]) appRoot.querySelectorAll(`[data-k="tok-${k}"] .shape`).forEach((sh) => sh.animate([{ opacity: 0.2, transform: "scale(0.8)" }, { opacity: 1, transform: "none" }], { duration: RM ? 120 : 320, easing: ease }));
    }
  }
}

/** The concentration chip stays for a moment, loses its colour and goes out. */
function extinguishConc(name) {
  appRoot.querySelectorAll(".statusband, .d-row2").forEach((band) => {
    const ghost = document.createElement("span");
    ghost.className = "chip conc out";
    ghost.setAttribute("aria-hidden", "true");
    ghost.innerHTML = `${gi("g-concentration", 18)}Concentrazione: ${esc(name)}`;
    const anchor = band.querySelector('[data-k="chip-insp"], .chip-add');
    band.insertBefore(ghost, anchor || null);
    const a = ghost.animate([{ opacity: 1, filter: "none" }, { opacity: 1, filter: "grayscale(1) brightness(0.7)", offset: 0.45 }, { opacity: 0, filter: "grayscale(1) brightness(0.4)" }], { duration: RM ? 120 : 1100, easing: "ease-out" });
    a.onfinish = () => ghost.remove();
  });
}

/* ------------------------------------------------------------------ toast */

let toastTimer;
export function showToast(text, rowId = null, { restored = false } = {}) {
  ui.toast = { text, rowId, restored, id: Date.now() };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; renderToast(); }, params.has("demo") ? 3600 : 6000);
}

let lastToastId = null;
function renderToast() {
  if (!toastRoot) return;
  const t = ui.toast;
  if (!t) { if (lastToastId) { const el = toastRoot.firstElementChild; if (el) fadeOut(el, () => (toastRoot.innerHTML = "")); lastToastId = null; } return; }
  if (t.id === lastToastId) return;
  lastToastId = t.id;
  toastRoot.classList.toggle("top", ui.layout === "phone" && ui.stack.length > 0);
  toastRoot.innerHTML = `<div class="toast${t.restored ? " restored-toast" : ""}" role="status">${t.restored ? lu("undo", 18) : ""}<span>${esc(t.text)}</span>${t.rowId ? `<button class="btn press" data-act="toast-undo" data-id="${t.rowId}" data-k="toast-undo">Annulla</button>` : ""}</div>`;
  enter(toastRoot.firstElementChild, { y: 12, dur: 220 });
}

/* ------------------------------------------------------------------ motion helpers */

export function enter(el, { y = 16, x = 0, dur = 220 } = {}) {
  if (!el) return;
  if (RM) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
  return el.animate([{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: "none" }], { duration: dur, easing: "cubic-bezier(0.16,1,0.3,1)" });
}
function fadeOut(el, done, dur = 160) {
  const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: RM ? 120 : dur, easing: "cubic-bezier(0.3,0,0.8,0.15)" });
  a.onfinish = done;
}

/* ------------------------------------------------------------------ overlays */

const FRAMES = {};

export function openFrame(kind, p = {}, opener = null) {
  ui.stack = [{ kind, p, opener, fresh: true }];
  renderOverlay({ dir: "open" });
}
export function pushFrame(kind, p = {}, from = null) {
  const top = ui.stack.at(-1);
  if (top) top.returnKey = from;
  ui.stack.push({ kind, p, fresh: true });
  renderOverlay({ dir: "push" });
}
export function popFrame() {
  if (ui.stack.length <= 1) return closeAll();
  ui.stack.pop();
  ui.stack.at(-1).fresh = "back";
  renderOverlay({ dir: "pop" });
}
export function closeAll() {
  if (!ui.stack.length) return;
  const opener = ui.stack[0].opener;
  ui.stack = [];
  if (ui.castFlow) ui.castFlow = null;
  if (ui.layout === "phone" && ui.hp) ui.hp = null;
  renderOverlay({ dir: "close" });
  markSelected(null);
  setTimeout(playFx, 120);
  if (opener) setTimeout(() => device.querySelector(`[data-k="${opener}"]`)?.focus({ preventScroll: true }), 0);
}

/** The row whose card is open lights its name and socket (cleared when the sheet closes). */
function markSelected(btn) {
  appRoot?.querySelectorAll(".arow.sel").forEach((r) => r.classList.remove("sel"));
  btn?.closest(".arow")?.classList.add("sel");
}

function surfaceKind() {
  const root = ui.stack[0]?.kind;
  if (ui.layout === "phone") return "sheet";
  if (root === "search") return "palette";
  if (["explain", "detail", "menu"].includes(root)) return "pop";
  return "dialog";
}

const TALL = new Set(["diary", "search"]);
const isTall = () => TALL.has(ui.stack[0]?.kind) || (ui.stack[0]?.kind === "rest" && ui.rest?.step === "short");

let surfEl = null;
export function renderOverlay({ dir = "" } = {}) {
  if (!ovlRoot) return;
  if (!ui.stack.length) {
    toastRoot.classList.remove("top");
    if (surfEl) {
      const s = surfEl;
      surfEl = null;
      ovlRoot.classList.remove("on");
      const scrim = ovlRoot.querySelector(".scrim");
      if (scrim) fadeOut(scrim, () => scrim.remove());
      fadeOut(s, () => { s.remove(); });
    }
    return;
  }
  const top = ui.stack.at(-1);
  const prev = ui.stack.at(-2);
  const f = FRAMES[top.kind](top.p, top);
  const kind = surfaceKind();
  const modal = kind !== "pop";
  if (!surfEl || !surfEl.isConnected || !surfEl.classList.contains(kind)) {
    ovlRoot.innerHTML = modal ? `<div class="scrim" data-act="close"></div>` : "";
    surfEl = document.createElement("div");
    surfEl.className = `${kind} frame`;
    surfEl.setAttribute("role", "dialog");
    if (modal) surfEl.setAttribute("aria-modal", "true");
    ovlRoot.appendChild(surfEl);
    ovlRoot.classList.add("on");
    if (modal) enter(ovlRoot.querySelector(".scrim"), { y: 0, dur: 160 });
    enter(surfEl, { y: kind === "pop" ? 6 : 16, dur: kind === "pop" ? 140 : 220 });
  }
  ovlRoot.classList.toggle("on", true);
  toastRoot.classList.toggle("top", ui.layout === "phone");
  surfEl.classList.toggle("tall", ui.layout === "phone" && isTall());
  const back = prev ? `<button class="backbtn press" data-act="back" data-k="back-btn">${lu("back", 20)}${esc(FRAMES[prev.kind](prev.p, prev).label || "Indietro")}</button>` : "<span></span>";
  surfEl.setAttribute("aria-labelledby", "surf-title");
  surfEl.innerHTML = `${ui.layout === "phone" ? '<div class="grab" aria-hidden="true"></div>' : ""}
    <div class="surf-head">${back}<button class="icon-btn press" data-act="close" data-k="close-btn" aria-label="Chiudi">${lu("close", 20)}</button></div>
    <div class="surf-body scroll" data-k="surf-body">${titleHTML(f, top)}${f.body}</div>`;
  if (kind === "pop") positionPop();
  const body = surfEl.querySelector(".surf-body");
  if (dir === "push") enter(body, { x: 16, y: 0, dur: 220 });
  if (dir === "pop") enter(body, { x: -16, y: 0, dur: 220 });
  // Focus: new frames focus their title (or first field); going back focuses the term that opened it.
  if (top.fresh === "back" && top.returnKey) {
    surfEl.querySelector(`[data-k="${top.returnKey}"]`)?.focus({ preventScroll: true });
  } else if (top.fresh) {
    const target = f.focus ? surfEl.querySelector(f.focus) : surfEl.querySelector(".s-title");
    target?.focus({ preventScroll: true });
  }
  top.fresh = false;
  f.after?.(surfEl);
}

function positionPop() {
  const opener = ui.stack[0].opener;
  const a = opener && device.querySelector(`[data-k="${opener}"]`);
  const d = device.getBoundingClientRect();
  const scale = d.width / device.offsetWidth || 1;
  const w = 380;
  let x = 24;
  let y = 120;
  if (a) {
    const r = a.getBoundingClientRect();
    const ax = (r.left - d.left) / scale;
    const ay = (r.top - d.top) / scale;
    const ah = r.height / scale;
    const aw = r.width / scale;
    x = ax + aw + 12;
    if (x + w > device.offsetWidth - 16) x = Math.max(16, ax + aw - w);
    y = ay - 8;
    if (x < ax + aw && x + w > ax) y = ay + ah + 8;
  }
  const h = Math.min(surfEl.offsetHeight, 640);
  y = Math.max(16, Math.min(y, device.offsetHeight - h - 16));
  surfEl.style.left = `${x}px`;
  surfEl.style.top = `${y}px`;
}

/* ---- E1 explanation */
/** Sheet title: a game-card head (socketed art, title, meta) when the frame has art, then the ornament. */
function titleHTML(f, top) {
  if (f.title == null) return "";
  const h = `<h2 class="s-title${top.kind === "explain" ? " ex-h" : ""}${f.titleClass ? ` ${f.titleClass}` : ""}" id="surf-title" tabindex="-1">${f.title}</h2>`;
  if (f.card) {
    return `<header class="card-head">${f.card.art}<div class="card-id">${h}${f.card.meta ? `<p class="card-meta">${f.card.meta}</p>` : ""}</div></header>${ornament()}`;
  }
  return `${h}${ornament()}`;
}

FRAMES.explain = (p) => {
  const e = explain(p.id, state);
  const parts = (e.parts || [])
    .map((pt) => {
      const neg = pt.v && pt.v.startsWith("−");
      const neutral = pt.v && !/^[+−]/.test(pt.v);
      const label = pt.term ? `<button class="term" data-act="push" data-x="${pt.term}" data-k="t-${pt.term}">${esc(pt.l)}</button>` : `<span>${esc(pt.l)}</span>`;
      return `<li>${label}<span class="pv${neg ? " neg" : ""}${neutral ? " neutral" : ""}">${esc(pt.v || "")}</span>${pt.sub ? `<span class="sub">${rich(pt.sub)}</span>` : ""}</li>`;
    })
    .join("");
  let manual = "";
  if (e.manual) {
    manual = `<div class="manual">${lu("pen", 16)}<div><b>Scritta a mano da ${e.manual.by} il ${e.manual.date}</b><br>${esc(e.manual.reason)} · Valore calcolato: 14 (Armatura Magica 13 + Destrezza +1)</div></div>`;
  }
  let edit = "";
  if (p.edit) {
    edit = `<form data-form="override" class="card-inline"><div class="field"><label for="f-ov">Nuovo valore</label><input id="f-ov" data-k="f-ov" inputmode="numeric" autocomplete="off" value="${acValue()}"></div>
      <div class="field"><label for="f-why">Perché</label><input id="f-why" class="text" data-k="f-why" autocomplete="off"></div>
      <div class="btn-row"><button type="button" class="btn press" data-act="ov-cancel" data-k="ov-cancel">Annulla</button><button class="btn btn-primary press" type="submit" data-k="ov-save">Salva</button></div></form>`;
  }
  const cover = p.id === "ac"
    ? `<h3 class="sec-h">Copertura</h3><div class="seg seg4" role="group" aria-label="Copertura">${Object.entries(COVER).map(([v, l]) => `<button type="button" aria-pressed="${state.cover === Number(v)}" data-act="cover" data-v="${v}" data-k="cover-${v}">${v === "9" ? `${l}<small>nessun bonus</small>` : l}</button>`).join("")}</div>${state.cover === 9 ? `<p class="cover-total">${lu("info", 18)}<span><b>Non bersagliabile direttamente</b> da chi è dall'altro lato dell'ostacolo. La CA non cambia: semplicemente non possono sceglierti come bersaglio.</span></p>` : state.cover ? `<p class="rule" style="margin-top:8px">Vale solo contro chi attacca dall'altro lato dell'ostacolo.</p>` : ""}`
    : "";
  const actions = [];
  if (e.overridable && !p.edit) {
    actions.push(e.manual ? `<button class="btn press" data-act="ov-reset" data-k="ov-reset">Torna al calcolato</button>` : `<button class="btn press" data-act="ov-edit" data-k="ov-edit">${lu("pen", 16)}Correggi a mano</button>`);
  }
  if (p.id === "init" && ui.encounterPending && !state.combat) {
    actions.length = 0;
  }
  const initForm = p.id === "init" && ui.encounterPending && !state.combat
    ? `<form data-form="init-d20" class="card-inline d20row"><span class="roll-pill">${d20()} Tira 1d20+4</span><div class="field"><label for="f-init">Il tuo d20</label><input id="f-init" data-k="f-init" inputmode="numeric" autocomplete="off" maxlength="2"></div></form>`
    : "";
  const hasTotal = e.total && !e.term;
  return {
    title: hasTotal ? `<span>${esc(e.label || e.title)}</span><span class="num ex-big" aria-label=" ${esc(e.total)}">${esc(e.total)}</span>` : esc(e.title),
    label: e.label || e.title,
    focus: p.edit ? "#f-ov" : initForm ? "#f-init" : null,
    body: `${initForm}${parts ? `<ul class="parts">${parts}</ul>` : ""}${e.note ? `<p class="ex-note">${rich(e.note)}</p>` : ""}${manual}${edit}${cover}
      <p class="src${e.tableRule ? " table" : ""}">${gi("g-journal", 16)}${esc(e.src || "")}</p>
      ${e.rule ? `<p class="rule">${rich(e.rule)}</p>` : ""}
      ${e.when ? `<p class="when"><b>Quando si usa:</b> ${rich(e.when)}</p>` : ""}
      ${actions.length ? `<div class="ex-actions">${actions.join("")}</div>` : ""}`,
  };
};

/* ---- E2 detail of a spell, action or item */
function findSpell(id) { return SPELLS.find((s) => s.id === id) || CANTRIPS.find((s) => s.id === id); }
function findAction(id) { for (const g of ACTIONS) for (const it of g.items) if (it.id === id) return it; return null; }

FRAMES.detail = (p) => {
  if (p.id.startsWith("item-")) {
    const it = INVENTORY.find((i) => `item-${i.id}` === p.id);
    return { title: esc(it.name), label: it.name, card: { art: art(it.art, { size: "s-56" }), meta: `${rich(it.line, false)} · ${it.w}` }, body: `<p class="src">${gi("g-journal", 16)}SRD 5.2.1 · Equipaggiamento</p>` };
  }
  const sp = findSpell(p.id);
  const act = findAction(p.id);
  if (sp) {
    const d = SPELL_DETAIL[sp.id];
    const lvl = sp.lvl || 0;
    const pay = canPay(lvl);
    const flow = ui.castFlow && ui.castFlow.id === sp.id ? ui.castFlow : null;
    let tail = "";
    if (flow && flow.done && sp.id === "fireball") {
      tail = `<section class="at-table" data-k="cast-card"><h3 class="sub-h">Al tavolo</h3><p>I bersagli tirano <b>TS Destrezza</b>, ${xv("spell-dc", `<span class="u">CD 15</span>`, "CD 15", { ctx: "cast" })}. Tu tira <b>8d6</b> fuoco.</p>
        <form data-form="fb-dmg" class="d20row"><span class="roll-pill">${d20()} Tira 8d6</span><div class="field" style="width:140px"><label for="f-fbd">Danni (facoltativo)</label><input id="f-fbd" data-k="f-fbd" inputmode="numeric" autocomplete="off" value="${esc(flow.dmg ?? "")}"></div></form>
        ${flow.dmgDone ? `<p class="result-line" style="margin-top:8px">${flow.dmg} danni da fuoco annotati</p>` : ""}</section>`;
    } else if (flow && flow.done && sp.value === "+7") {
      const ac = state.combat ? 11 : null;
      tail = `<section class="at-table" data-k="cast-card"><h3 class="sub-h">Al tavolo</h3><form data-form="cast-d20" class="d20row"><span class="roll-pill">${d20()} Tira 1d20+7${ac ? `<span class="vs"> · contro CA ${ac}</span>` : ""}</span><div class="field"><label for="f-cast">d20 (facoltativo)</label><input id="f-cast" data-k="f-cast" inputmode="numeric" maxlength="2" autocomplete="off"></div></form>
        ${flow.out ? `<div class="outcome"><span class="num">${flow.out.total}</span><span class="${flow.out.hit ? "ok" : "ko"}">${flow.out.hit ? "Colpito · tira 2d10 fuoco" : "Mancato · metà danni (Trucchetto Potente)"}</span></div>` : ""}</section>`;
    } else if (flow && flow.done) {
      tail = `<p class="result-line">${sp.name} lanciato.</p>`;
    } else {
      const label = lvl === 0 ? "Lancia" : "Lancia";
      const table = sp.value === "CD 15" ? `I bersagli tirano un tiro salvezza contro CD 15.` : sp.value === "+7" ? `Tiri 1d20+7 per colpire.` : `Nessun tiro: l'effetto avviene e basta.`;
      tail = `<section class="at-table"><h3 class="sub-h">Al tavolo</h3><p>${table}</p></section><button class="btn btn-primary btn-wide press" data-act="cast" data-id="${sp.id}" data-k="cast-${sp.id}" style="margin-top:14px">${label}</button>`;
      if (!pay) tail = `<p class="s-meta">Nessuno slot di ${lvl}° livello o superiore.</p>` + tail;
    }
    return {
      title: esc(sp.name),
      label: sp.name,
      card: { art: art(`spell/${sp.id}`, { gray: !pay, size: "s-56" }), meta: esc(d.meta) },
      body: `<p class="rule effect">${rich(d.text, false)}</p>
        <p class="src">${gi("g-journal", 16)}${esc(d.src)}</p>${tail}`,
    };
  }
  if (act) {
    const flow = ui.useFlow && ui.useFlow.id === act.id ? ui.useFlow : null;
    const ac = state.combat ? 11 : null;
    let tail = `<button class="btn btn-primary btn-wide press" data-act="use" data-id="${act.id}" data-k="use-${act.id}" style="margin-top:12px">Usa</button>`;
    if (flow) {
      tail = `<section class="at-table"><h3 class="sub-h">Al tavolo</h3><form data-form="use-d20" class="d20row"><span class="roll-pill">${d20()} Tira 1d20${act.value}${ac ? `<span class="vs"> · contro CA ${ac}</span>` : ""}</span><div class="field"><label for="f-use">d20 (facoltativo)</label><input id="f-use" data-k="f-use" inputmode="numeric" maxlength="2" autocomplete="off"></div></form>
        ${flow.out ? `<div class="outcome"><span class="num">${flow.out.total}</span><span class="${flow.out.hit ? "ok" : "ko"}">${flow.out.hit ? "Colpito" : "Mancato"}</span></div>` : ""}</section>`;
    }
    return {
      title: esc(act.name),
      label: act.name,
      card: { art: art(act.art, { size: "s-56" }), meta: `${COST_NAME[act.cost]}${act.value ? ` · ${act.value}` : ""}` },
      body: `<p class="rule effect">${rich(act.line, false)}</p><p class="src">${gi("g-journal", 16)}${act.kind === "weapon" ? "SRD 5.2.1 · Equipaggiamento · Armi" : "SRD 5.2.1 · Giocare · Azioni"}</p>${tail}`,
    };
  }
  return { title: "", body: "" };
};

/* ---- P11 warning «… comunque» */
FRAMES.warning = (p) => ({
  title: "Uno slot per turno",
  label: "Avviso",
  body: `<p class="rule" style="color:var(--ink)">In un turno puoi spendere un solo slot per lanciare un incantesimo. Hai già usato uno slot per ${esc(p.prevName)}.</p>
    <p class="src">${gi("g-journal", 16)}SRD 5.2.1 · Incantesimi · Lanciare incantesimi</p>
    <div class="btn-row" style="margin-top:14px"><button class="btn press" data-act="cast-anyway" data-id="${p.id}" data-k="cast-anyway">Lancia comunque</button><button class="btn press" data-act="close" data-k="cast-no">Non lanciare</button></div>`,
});

/* ---- slot chooser */
FRAMES.slotpick = (p) => {
  const opts = Object.entries(state.slots).filter(([n, s]) => Number(n) >= p.lvl && s.left > 0);
  return {
    title: "Con quale slot?",
    label: "Slot",
    body: opts.map(([n, s]) => `<button class="optrow press" data-act="pay" data-lvl="${n}" data-k="pay-${n}">${shape("slot", { size: 18 })} ${n}° livello<span class="r">${s.left} ${s.left === 1 ? "rimasto" : "rimasti"}</span></button>`).join(""),
  };
};

/* ---- P9 on phone */
FRAMES.hp = () => ({
  title: ui.hp?.step === "reaction" ? "Una reazione prima del colpo?" : ui.hp?.step === "result" && ui.hp.result ? `<span class="ev-title">${gi("g-hp-damage", 26)}${ui.hp.result.n} danni subiti</span>` : "Danni e cure",
  label: "Danni e cure",
  focus: ui.hp?.step === "attack" ? "#f-atk" : ui.hp?.step === "entry" ? "#f-amt" : ui.hp?.conc && ui.hp.conc.total == null ? "#f-conc" : null,
  body: hpFlowHTML(),
});

/* ---- slots and «Lanciati» */
FRAMES.slots = () => ({
  title: "Slot e incantesimi lanciati",
  label: "Slot",
  body: `<div class="rows">${[1, 2, 3].map((n) => { const s = state.slots[n]; return xv(`slot-${n}`, `<span class="nm">${n}° livello <span class="slot-line">${Array.from({ length: s.max }, (_, i) => shape("slot", { spent: i >= s.left, size: 16 })).join("")}</span></span><span class="num u">${s.left}/${s.max}</span>`, `Slot di ${n}° livello: ${s.left} su ${s.max}`, { cls: "vrow", ctx: "sheet" }); }).join("")}</div>
    <h3 class="sec-h">Lanciati dall'ultimo riposo lungo</h3>
    <ol class="list" style="padding-left:20px;margin:0">${state.cast.map((c) => `<li style="padding:6px 0"><b>${esc(c.name)}</b> <span class="hint-ink">· ${esc(c.how)}</span></li>`).join("")}</ol>`,
});

/* ---- menu (P17), with the diary inside it */
FRAMES.menu = () => ({
  title: null,
  label: "Menu",
  body: `<div class="list" style="padding-top:4px">
    <button class="menu-item press" data-act="open" data-kind="diary" data-k="m-diary">${lu("diary")}Diario<span class="r">${diary.filter((r) => !r.undone && r.kind !== "undo").length} righe</span></button>
    <button class="menu-item press" data-act="open" data-kind="rest" data-k="m-rest">${lu("moon")}Riposo</button>
    <button class="menu-item press" data-act="open" data-kind="conditions" data-k="m-cond">${gi("g-condition", 22)}Condizioni<span class="r">${state.conditions.length ? state.conditions.map((c) => COND[c].name).join(", ") : "nessuna"}</span></button>
    <button class="menu-item press" data-act="open" data-kind="levelup" data-k="m-level">${lu("award")}Sali al ${state.level + 1}° livello</button>
    <button class="menu-item press" data-act="open" data-kind="campaign" data-k="m-camp">${lu("users")}Campagna<span class="r">La Torre Spezzata</span></button>
    <button class="menu-item press" data-act="open" data-kind="account" data-k="m-account">${lu("users")}Account<span class="r">Salvato</span></button>
    <button class="menu-item press" data-act="lang" data-k="m-lang">${lu("languages")}Lingua<span class="r">Italiano</span></button>
    <button class="menu-item press" data-act="advice" data-k="m-advice" aria-pressed="${ui.advice}">${lu("bulb")}Consiglio<span class="r">${ui.advice ? "Attivo" : "Spento"}</span></button>
    <button class="menu-item press" data-act="open" data-kind="credits" data-k="m-credits">${lu("info")}Crediti</button>
    <button class="menu-item press" data-act="home" data-k="m-exit">${lu("logout")}Esci</button></div>`,
});

FRAMES.diary = () => ({
  title: `<span>Diario</span><button class="btn btn-small press" data-act="push-recap" data-k="recap">${lu("diary", 18)}Resoconto</button>`,
  titleClass: "row-title",
  label: "Diario",
  body: `<h3 class="sec-h" style="margin-top:0">Sessione di oggi, 18/12</h3>${diaryHTML()}`,
});

function recapText() {
  const ex = diary.find((r) => r.kind === "misty" && !r.undone && r.kind !== "undo");
  const fb = diary.find((r) => r.kind === "fireball" && !r.undone && r.kind !== "undo");
  const parts = ["Scontro con l'Ogre · Round 1:"];
  if (fb) parts.push(`Mirel lancia Palla di Fuoco (3°), l'Ogre fallisce il TS Destrezza e prende ${fb.dmg || 29} danni da fuoco.`);
  if (ex) parts.push("Mirel lancia Passo Velato (eccezione alla regola: secondo slot nel turno).");
  parts.push("L'Ogre fugge.");
  return parts.join(" ");
}

FRAMES.recap = () => ({
  title: "Resoconto",
  label: "Resoconto",
  body: `<p class="s-meta">Sessione di oggi, 18/12</p><div class="card-inline"><p style="color:var(--ink);font-size:16px;line-height:24px;margin:0" data-k="recap-text">${esc(recapText())}</p></div>
    <button class="btn btn-primary btn-wide press" data-act="copy-recap" data-k="copy">${lu("copy", 18)}Copia</button>`,
});

/* ---- P12 rest */
FRAMES.rest = () => {
  const r = ui.rest || (ui.rest = { step: "choose" });
  if (r.step === "choose") {
    return {
      title: "Riposo",
      label: "Riposo",
      body: `<button class="optrow press" data-act="rest-short" data-k="rest-short">${gi("g-rest-short", 22)}Riposo breve<span class="r">1 ora · Dadi Vita</span></button>
        <button class="optrow press" data-act="noop" data-k="rest-long">${gi("g-rest-long", 22)}Riposo lungo<span class="r">8 ore · tutto torna</span></button>`,
    };
  }
  if (r.step === "summary") {
    return {
      title: "Riposo breve concluso",
      label: "Riposo",
      body: `<p class="result-line">${esc(r.summary)}</p>${r.concEnded ? `<p class="rule">Invisibilità finita: durata 1 ora.</p>` : ""}<p class="rule">I PF temporanei restano fino al riposo lungo.</p>
        <button class="btn btn-wide press" data-act="close" data-k="rest-done" style="margin-top:8px">Fatto</button>`,
    };
  }
  const chips = Array.from({ length: 5 }, (_, i) => `<span class="hdchip${i >= state.hitDice ? " used" : ""}" aria-hidden="true">${d6(22)}</span>`).join("");
  const rolls = r.rolls.map((x, i) => `<p class="result-line">${xv(i === 1 ? "hd-heal" : "hd", `<span class="u">+${x.gain} PF</span>`, `+${x.gain} PF`, { ctx: `hd${i}` })}${x.capped ? " (fino al massimo)" : ""} · ${x.after}/${state.hpMax}</p>`).join("");
  const field = r.asking && state.hitDice > 0
    ? `<form data-form="hd-d6" class="d20row"><span class="roll-pill">${d20()} Tira 1d6+3</span><div class="field"><label for="f-hd">Il tuo d6</label><input id="f-hd" data-k="f-hd" inputmode="numeric" maxlength="1" autocomplete="off"></div></form>`
    : state.hitDice > 0 && state.hp < state.hpMax ? `<button class="btn press" data-act="hd-more" data-k="hd-more">Un altro Dado Vita</button>` : "";
  const ar = r.ar;
  let arHTML = "";
  if (state.arcaneRecovery && !ar.done) {
    const missing = [];
    for (const n of [1, 2, 3]) for (let i = 0; i < state.slots[n].max - state.slots[n].left; i++) missing.push(n);
    const sum = ar.picked.reduce((a, i) => a + missing[i], 0);
    const over = sum > 3;
    arHTML = `<div class="card-inline" data-k="ar-card"><h4>${xv("arcane-recovery", `<span class="u">Recupero arcano</span>`, "Recupero arcano", { ctx: "rest" })}</h4>
      <p>Recupera slot per al massimo 3 livelli in tutto (metà del livello da mago, per eccesso).</p>
      <button class="optrow press" data-act="ar-quick" data-k="ar-quick">1 slot di 3°<span class="r">3 livelli</span></button>
      <div class="pick" role="group" aria-label="Slot mancanti">${missing.map((n, i) => `<button aria-pressed="${ar.picked.includes(i)}" data-act="ar-pick" data-i="${i}" data-k="ar-${i}">${shape("slot", { size: 16 })}${n}°</button>`).join("")}</div>
      <p>Livelli scelti: <span class="counter${over ? " over" : ""}" data-k="ar-counter">${sum}/3 livelli</span></p>
      ${over ? `<p class="rule" style="color:var(--ink)">Recupero arcano recupera al massimo 3 livelli di slot (metà del livello da mago, per eccesso).</p><div class="btn-row"><button class="btn press" data-act="ar-go" data-force="1" data-k="ar-force">Recupera comunque</button><button class="btn press" data-act="ar-pop" data-k="ar-pop">Togli l'ultimo</button></div>`
        : `<div class="btn-row"><button class="btn press" data-act="ar-go" data-k="ar-go"${sum ? "" : " disabled"}>Recupera</button><button class="btn press" data-act="ar-skip" data-k="ar-skip">Salta</button></div>`}</div>`;
  } else if (ar.done) {
    arHTML = `<p class="result-line">${ar.skipped ? "Recupero arcano: resta disponibile" : `Recupero arcano: ${ar.text}`}</p>`;
  }
  return {
    title: "Riposo breve",
    label: "Riposo breve",
    focus: r.asking ? "#f-hd" : null,
    body: `<p class="s-meta">${xv("hd", `<span class="u">Dadi Vita ${state.hitDice}/5 (d6)</span>`, `Dadi Vita ${state.hitDice} su 5`, { ctx: "rest" })} · PF ${state.hp}/${state.hpMax}</p>
      <div class="hdchips">${chips}</div>${rolls}${field}${r.rolls.length ? arHTML : ""}
      <button class="btn btn-primary btn-wide press" data-act="rest-end" data-k="rest-end" style="margin-top:14px">Concludi riposo</button>`,
  };
};

/* ---- P16 level-up */
FRAMES.levelup = () => {
  const l = ui.lvl || (ui.lvl = { step: "hp" });
  const news = l.step === "news" ? `<p class="result-line" style="margin-top:12px">${xv("hp", `<span class="u">PF massimi 44</span>`, "PF massimi 44", { ctx: "lvl" })}</p>
      <h3 class="sec-h">Novità</h3><ul class="novita" data-k="novita">
      <li>${lu("award", 20)}Plasmare Incantesimi</li><li>${shape("slot", { size: 20 })}Slot di 3°: 3</li><li>${gi("g-gem", 20)}Incantesimi preparati: 10</li></ul>
      <button class="btn btn-primary btn-wide press" data-act="lvl-confirm" data-k="lvl-confirm">Conferma il 6° livello</button>` : "";
  return {
    title: "Sali al 6° livello",
    label: "Livello",
    body: `<div class="detail-head"><span class="emblem" style="width:72px;height:72px" data-k="lvl-emblem"><img src="${CHAR.emblem}" alt="" width="68" height="68" style="width:68px;height:68px"><span class="lvl" style="min-width:26px;height:26px;font-size:14px;line-height:23px">${l.step === "news" ? 6 : 5}</span></span><p class="s-meta" style="margin:0">Mago ${l.step === "news" ? 6 : 5} · Invocatore</p></div>
      <h3 class="sec-h">Punti ferita</h3>
      <div class="list"><button class="optrow press" data-act="lvl-fixed" data-k="lvl-fixed" aria-pressed="${l.step === "news"}">+7 fissi<span class="r">4 + Costituzione 3</span></button>
      <button class="optrow press" data-act="noop" data-k="lvl-roll">Tira 1d6+3<span class="r"></span></button></div>${news}`,
    after: (el) => {
      if (l.animate) {
        l.animate = false;
        const em = el.querySelector('[data-k="lvl-emblem"]');
        if (!RM && em) {
          const sw = document.createElement("span");
          sw.className = "sweep";
          em.appendChild(sw);
          sw.animate([{ transform: "rotate(0deg)", opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: "rotate(360deg)", opacity: 0 }], { duration: 1200, easing: "cubic-bezier(0.16,1,0.3,1)" }).onfinish = () => sw.remove();
        }
        el.querySelectorAll(".novita li").forEach((li, i) => (RM ? li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 }) : li.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 400 + i * 40, fill: "backwards", easing: "cubic-bezier(0.16,1,0.3,1)" })));
      }
    },
  };
};

/* ---- P14 search */
const SEARCH_INDEX = (() => {
  const v = [];
  for (const a of ABILITIES) {
    v.push({ label: `${a.name} ${sign(a.mod)}`, where: "Principale", key: `x-ab-${a.id}`, tab: "principale" });
    v.push({ label: `Tiro salvezza su ${a.name} ${sign(a.save)}`, where: "Principale", key: `x-ts-${a.id}`, tab: "principale" });
  }
  for (const s of SKILLS) v.push({ label: `${s.name} ${sign(s.value)}`, where: "Principale", key: `x-sk-${s.id}`, tab: "principale" });
  for (const p of PASSIVES) v.push({ label: `${p.name} ${p.v}`, where: "Principale", key: `x-${p.id}`, tab: "principale" });
  v.push({ label: "Classe armatura", where: "In alto", key: "x-ac" }, { label: "Iniziativa +4", where: "In alto", key: "x-init" }, { label: "Velocità 9 m", where: "In alto", key: "x-speed" });
  v.push({ label: "CD degli incantesimi 15", where: "Incantesimi", key: "x-spell-dc@head", tab: "incantesimi" }, { label: "Attacco con incantesimo +7", where: "Incantesimi", key: "x-spell-atk@head", tab: "incantesimi" });
  v.push({ label: "Pugnale +4", where: "Azioni", key: "x-att-pugnale@az", tab: "azioni" }, { label: "Peso trasportato 10 kg", where: "Inventario", key: "x-carry", tab: "inventario" });
  v.push({ label: "Recupero arcano 1/1", where: "Privilegi", key: "x-arcane-recovery", tab: "privilegi" });
  const cat = [
    ...SPELLS.map((s) => ({ label: s.name, where: "Incantesimo", detail: s.id })),
    { label: "Prono", where: "Condizione", term: "t-prone" },
    { label: "Avvelenato", where: "Condizione", term: "t-poisoned" },
    { label: "Concentrazione", where: "Regola", term: "t-concentration" },
    { label: "Riposo breve", where: "Regola", term: "t-short-rest" },
  ];
  return { v, cat };
})();

function searchResults(q) {
  const n = q.trim().toLowerCase();
  if (!n) return { v: [], cat: [] };
  const m = (x) => x.label.toLowerCase().includes(n);
  return { v: SEARCH_INDEX.v.filter(m).slice(0, 6), cat: SEARCH_INDEX.cat.filter(m).slice(0, 4) };
}

FRAMES.search = (p) => {
  const q = p.q || "";
  const r = searchResults(q);
  const all = [...r.v, ...r.cat];
  const idx = Math.min(p.idx || 0, Math.max(0, all.length - 1));
  let i = 0;
  const row = (x) => {
    const k = i++;
    return `<button class="res press${k === idx ? " active" : ""}" data-act="pick-result" data-i="${k}" data-k="res-${k}"><span>${esc(x.label)}</span><span class="where">${x.where}</span></button>`;
  };
  const list = q
    ? all.length
      ? `${r.v.length ? `<div class="res-h">Sulla scheda</div>${r.v.map(row).join("")}` : ""}${r.cat.length ? `<div class="res-h">Regole e catalogo</div>${r.cat.map(row).join("")}` : ""}`
      : `<p class="rule" style="padding:12px 14px">Nessun risultato per «${esc(q)}». Prova un'altra parola, anche in inglese.</p>`
    : "";
  return {
    title: null,
    label: "Ricerca",
    focus: "#f-search",
    body: `<form data-form="search" class="search-in" role="search">${lu("search", 20)}<input id="f-search" data-k="f-search" value="${esc(q)}" placeholder="Cerca un valore, una regola, un incantesimo" autocomplete="off" aria-label="Cerca"></form><div data-k="results" style="padding:4px 0 8px">${list}</div>`,
  };
};

/* ---- P19 conditions */
FRAMES.conditions = () => ({
  title: "Condizioni",
  label: "Condizioni",
  body: `<div class="list">${Object.entries(COND).map(([id, c]) => `<button class="optrow press" data-act="toggle-cond" data-id="${id}" data-k="cond-${id}" aria-pressed="${state.conditions.includes(id)}">${c.name}<span class="r">${state.conditions.includes(id) ? "Attiva · togli" : "Aggiungi"}</span></button>`).join("")}</div>
    <h3 class="sec-h">Indebolimento</h3><div class="optrow" style="background:none;padding:0"><button class="btn press" data-act="exh" data-d="-1" data-k="exh-minus" aria-label="Meno">−</button><span class="num" style="font-size:20px">${state.exhaustion}/6</span><button class="btn press" data-act="exh" data-d="1" data-k="exh-plus" aria-label="Più">+</button></div>`,
});

FRAMES.campaign = () => ({
  title: "La Torre Spezzata",
  label: "Campagna",
  body: `<p class="s-meta">Il DM e 3 giocatori · prossima sessione venerdì</p><div class="list">${["Mirel Vesk · Mago 5 (tu)", "Brenna · Ladra 5", "Orlen · Chierico 5"].map((n) => `<div class="optrow">${n}</div>`).join("")}</div>
    <button class="btn btn-wide press" data-act="noop" data-k="invite" style="margin-top:12px">${lu("users", 18)}Invita al tavolo</button>`,
});

FRAMES.death = () => {
  const d = state.dying || { s: 0, f: 0 };
  const pips = (n, cls) => Array.from({ length: 3 }, (_, i) => `<span class="pip ${i < n ? cls : ""}"></span>`).join("");
  const state3 = d.dead ? "Morto" : d.s >= 3 ? "Stabile" : "Morente";
  return {
    title: `0 PF · ${state3}`,
    label: "Tiri contro la morte",
    focus: d.dead || d.s >= 3 ? null : "#f-death",
    body: `<div class="rows"><div class="vrow"><span class="nm">Successi</span><span class="pips">${pips(d.s, "ok")}</span></div><div class="vrow"><span class="nm">Fallimenti</span><span class="pips">${pips(d.f, "ko")}</span></div></div>
      ${d.dead ? `<button class="btn btn-wide press" data-act="revive" data-k="revive" style="margin-top:12px">Riporta in vita</button>`
        : d.s >= 3 ? `<p class="rule">Stabile: non tiri più. Torni a 1 PF dopo 1d4 ore, o prima se qualcuno ti cura.</p>`
        : `<form data-form="death-d20" class="card-inline d20row"><span class="roll-pill">${d20()} Tira 1d20 · CD 10</span><div class="field"><label for="f-death">Il tuo d20</label><input id="f-death" data-k="f-death" inputmode="numeric" maxlength="2" autocomplete="off"></div></form>
          <button class="btn btn-wide press" data-act="stabilize" data-k="stabilize">Segna stabilizzato</button>`}
      <p class="src">${gi("g-journal", 16)}SRD 5.2.1 · Glossario delle regole · Tiri contro la morte</p>
      <p class="rule">All'inizio del tuo turno tira 1d20: 10 o più è un successo. Un 20 ti riporta a 1 PF, un 1 vale due fallimenti. Tre successi: stabile; tre fallimenti: morto.</p>`,
  };
};

FRAMES.account = () => ({
  title: "Account e dispositivi",
  label: "Account",
  body: `<div class="list"><div class="optrow">Collegato come Mirel<span class="r">giocatore</span></div>
    <div class="optrow">Ultimo salvataggio<span class="r">Salvato · 21:10</span></div>
    <div class="optrow">Questo telefono<span class="r">In linea</span></div>
    <div class="optrow">Contenuti oltre l'SRD<span class="r">Accesso da chiedere al DM</span></div></div>`,
});

FRAMES.credits = () => ({
  title: "Crediti",
  label: "Crediti",
  body: `<p class="rule">Regole: System Reference Document 5.2.1, Wizards of the Coast, CC BY 4.0.</p>
    <p class="rule">Icone di gioco: game-icons.net, autori Lorc e Delapouite, CC BY 3.0. Icone dell'interfaccia: Lucide, ISC; Phosphor, MIT.</p>
    <p class="rule">Carattere: Archivo, Omnibus-Type, SIL Open Font License.</p>
    <p class="rule">Illustrazioni: originali di d20 Folio.</p>`,
});

/* ------------------------------------------------------------------ actions */

ui.advice = true;

function spend(s, kind) { if (s.combat && s.combat.current === "Mirel") s.combat.turn[kind] = false; }

export function cast(id, { force = false, lvl = null } = {}) {
  const sp = findSpell(id);
  const c = state.combat;
  if (!force && sp.lvl > 0 && c && c.current === "Mirel" && c.slotThisTurn) {
    pushFrame("warning", { id, prevName: c.slotThisTurnName }, `cast-${id}`);
    return;
  }
  if (sp.lvl > 0 && lvl == null) {
    const opts = Object.entries(state.slots).filter(([n, s]) => Number(n) >= sp.lvl && s.left > 0);
    if (opts.length > 1) { ui.castFlow = { id, force }; pushFrame("slotpick", { lvl: sp.lvl }, force ? "cast-anyway" : `cast-${id}`); return; }
    lvl = opts.length ? Number(opts[0][0]) : null;
  }
  doCast(sp, lvl, force);
}

function doCast(sp, lvl, exception) {
  const costN = COST_NAME[sp.cost];
  const toast = lvl ? `Slot di ${lvl}° usato · ${costN} usata` : `${costN} usata`;
  const row = commit(
    {
      text: `${sp.name}${lvl ? ` (${lvl}°)` : ""}`,
      detail: sp.id === "fireball" ? "TS Destrezza CD 15" : sp.id === "misty-step" ? "Teletrasporto fino a 9 m" : "",
      tag: exception ? "Eccezione alla regola" : null,
      toast: state.combat && state.combat.current === "Mirel" ? toast : lvl ? `Slot di ${lvl}° usato` : null,
      kind: sp.id === "fireball" ? "fireball" : sp.id === "misty-step" ? "misty" : "",
    },
    (s) => {
      if (lvl) s.slots[lvl].left -= 1;
      spend(s, sp.cost);
      if (s.combat && lvl) { s.combat.slotThisTurn = true; s.combat.slotThisTurnName = sp.name; }
      s.cast.push({ name: sp.name, how: lvl ? `slot di ${lvl}°` : "trucchetto" });
      if (sp.conc) s.conc = sp.name;
    }
  );
  ui.castFlow = { id: sp.id, done: true, row: row.id };
  if (sp.id === "fireball" || sp.value === "+7") {
    ui.stack = [ui.stack[0]];
    ui.stack[0].fresh = false;
    renderOverlay();
    setTimeout(() => surfEl?.querySelector("#f-fbd, #f-cast")?.focus({ preventScroll: true }), 0);
  } else {
    closeAll();
  }
}

function use(id) {
  const a = findAction(id);
  const row = commit({ text: a.name, detail: `Tira 1d20${a.value}`, toast: state.combat && state.combat.current === "Mirel" ? `${COST_NAME[a.cost]} usata` : null }, (s) => spend(s, a.cost));
  ui.useFlow = { id, row: row.id };
  renderOverlay();
  setTimeout(() => surfEl?.querySelector("#f-use")?.focus(), 0);
}

export function dmOpenEncounter() {
  ui.encounterPending = true;
  ui.encounterClosed = false;
  render();
}

function startCombat(d) {
  const total = d + 4;
  ui.encounterPending = false;
  ui.wipe = true;
  commit({ text: `Iniziativa ${total}`, detail: `d20 ${d} + 4`, inCombat: true }, (s) => {
    s.combat = {
      round: 1,
      current: "Mirel",
      turn: { action: true, bonus: true, reaction: true },
      move: 9,
      slotThisTurn: false,
      order: [{ n: "Mirel", i: total }, { n: "Ogre", i: 12 }, { n: "Brenna", i: 9 }],
      ogre: { hp: 68, max: 68 },
    };
  });
  closeAll();
}

export function dmApplyOgreDamage(n) {
  if (!state.combat) return;
  state.combat.ogre.hp = Math.max(0, state.combat.ogre.hp - n);
  const fb = diary.find((r) => r.kind === "fireball");
  if (fb) fb.detail = `TS Destrezza CD 15 · Ogre: 7 − 1 = 6, fallito · ${n} fuoco`;
  render();
  device.querySelectorAll('[data-k="ord-Ogre"]').forEach((el) => el.animate([{ backgroundColor: "#3a3632" }, { backgroundColor: "#1b1a18" }], { duration: 600 }));
}

export function endTurn() {
  commit({ text: "Fine turno", toast: "Turno finito", inCombat: true }, (s) => {
    s.combat.current = "Ogre";
    s.combat.slotThisTurn = false;
  });
}

export function dmCloseEncounter() {
  diary.unshift({ id: ++seq, kind: "close", time: clock(), text: "Scontro chiuso dal DM", detail: `L'Ogre fugge nel bosco (${state.combat?.ogre.hp ?? 39}/68)`, patch: [], children: [], undone: false });
  state.combat = null;
  ui.encounterClosed = true;
  ui.encounterPending = false;
  render();
}

function openHp(from) {
  ui.hp = { step: "entry", mode: "dmg", amount: "", type: "contundenti", attackTotal: null };
  if (ui.layout === "phone") openFrame("hp", {}, from);
  else { render(); setTimeout(() => device.querySelector("#f-amt")?.focus(), 0); }
}

function hpRefresh(focusSel) {
  if (ui.layout === "phone") { if (ui.stack.at(-1)) ui.stack.at(-1).fresh = true; renderOverlay(); }
  else { render(); }
  if (focusSel) setTimeout(() => device.querySelector(focusSel)?.focus({ preventScroll: true }), 0);
}

function applyHp() {
  const f = ui.hp;
  const n = parseInt(f.amount, 10);
  if (!n) return;
  if (f.mode === "dmg") {
    const fromTemp = Math.min(state.temp, n);
    const fromHp = n - fromTemp;
    const after = Math.max(0, state.hp - fromHp);
    const bloodied = after <= state.hpMax / 2;
    const row = commit(
      { text: f.attackTotal ? `Colpito: totale ${f.attackTotal} · ${n} ${f.type}` : `Danni: ${n} ${f.type}`, detail: `${fromTemp} dai PF temporanei, ${fromHp} dai PF`, kind: "hit" },
      (s) => { s.temp -= fromTemp; s.hp = after; if (after === 0) { s.dying = { s: 0, f: 0 }; s.conc = null; s.brennaInvisible = false; } }
    );
    f.row = row.id;
    f.resultText = `${n} danni: ${fromTemp} dai PF temporanei, ${fromHp} dai PF · ${after}/${state.hpMax}${bloodied ? " · Sanguinante" : ""}`;
    f.result = { n, type: f.type, fromTemp, fromHp, after, bloodied };
    f.step = "result";
    if (state.conc && after > 0) f.conc = { spell: state.conc, dc: Math.max(10, Math.floor(n / 2)), total: null };
    hpRefresh(f.conc ? "#f-conc" : null);
  } else if (f.mode === "heal") {
    const after = Math.min(state.hpMax, state.hp + n);
    commit({ text: `Cura: ${n}`, detail: `PF ${state.hp} → ${after}`, toast: `+${after - state.hp} PF` }, (s) => { s.hp = after; s.dying = null; });
    ui.hp = null;
    closeAll();
    render();
  } else {
    commit({ text: `PF temporanei: ${Math.max(n, state.temp)}`, detail: n > state.temp ? `Sostituiscono ${state.temp}` : `Tieni ${state.temp}: i nuovi sono meno`, toast: "PF temporanei aggiornati" }, (s) => { s.temp = Math.max(n, s.temp); });
    ui.hp = null;
    closeAll();
    render();
  }
}

function concAccept() {
  const f = ui.hp;
  const req = f.conc;
  req.decided = true;
  const parent = findRow(f.row);
  if (req.total < req.dc) {
    const r = commit({ text: `TS Costituzione ${req.total}, fallito`, detail: `Concentrazione persa: ${req.spell}`, parent, toast: `Concentrazione persa: ${req.spell}` }, (s) => { s.conc = null; s.brennaInvisible = false; });
    r.short = `TS Costituzione (${req.total}, fallito)`;
  }
  ui.hp = null;
  closeAll();
  render();
}

/* rest */
function restAddHd(d) {
  const r = ui.rest;
  const gain0 = d + 3;
  const after = Math.min(state.hpMax, state.hp + gain0);
  const gain = after - state.hp;
  commit({ text: `Dado Vita: ${d} + 3`, detail: `+${gain} PF · ${after}/${state.hpMax}` }, (s) => { s.hp = after; s.hitDice -= 1; });
  r.rolls.push({ gain, after, capped: gain < gain0 });
  r.asking = false;
  r.healed += gain;
  r.hdUsed += 1;
  ui.stack.at(-1).fresh = false;
  renderOverlay();
}

function arcaneGo(force) {
  const r = ui.rest;
  const missing = [];
  for (const n of [1, 2, 3]) for (let i = 0; i < state.slots[n].max - state.slots[n].left; i++) missing.push(n);
  const lv = r.ar.picked.map((i) => missing[i]);
  const text = lv.length === 1 ? `slot di ${lv[0]}° recuperato` : `slot recuperati: ${lv.map((n) => `${n}°`).join(", ")}`;
  commit({ text: `Recupero arcano: ${text}`, tag: force ? "Eccezione alla regola" : null }, (s) => { for (const n of lv) s.slots[n].left += 1; s.arcaneRecovery = 0; });
  r.ar.done = true;
  r.ar.text = text;
  renderOverlay();
}

function restEnd() {
  const r = ui.rest;
  const concEnded = !!state.conc;
  commit({ text: "Riposo breve concluso", detail: `+${r.healed} PF, ${r.hdUsed} Dadi Vita spesi` }, (s) => { if (concEnded) { s.conc = null; s.brennaInvisible = false; } });
  const parts = [`+${r.healed} PF`, `${r.hdUsed} Dadi Vita spesi (${state.hitDice}/5)`];
  if (r.ar.done && !r.ar.skipped) parts.push(r.ar.text);
  r.summary = `Riposo breve: ${parts.join(", ")}.`;
  r.concEnded = concEnded;
  r.step = "summary";
  ui.stack = [ui.stack.at(-1)];
  ui.stack[0].fresh = true;
  renderOverlay();
}

/* ------------------------------------------------------------------ events */

function onClick(e) {
  const t = e.target.closest("[data-act]");
  if (!t || !device.contains(t)) return;
  const a = t.dataset.act;
  const k = t.dataset.k;
  switch (a) {
    case "explain":
      if (ui.stack.length && ui.stack.at(-1).kind !== "explain" && surfEl?.contains(t)) pushFrame("explain", { id: t.dataset.x }, k);
      else openFrame("explain", { id: t.dataset.x }, k);
      break;
    case "push": pushFrame("explain", { id: t.dataset.x }, k); break;
    case "back": popFrame(); break;
    case "close": closeAll(); break;
    case "tab": ui.tab = t.dataset.tab; render(); fadeTab(); break;
    case "dtab": ui.dtab = t.dataset.tab; render(); fadeTab(); break;
    case "home": closeAll(); ui.screen = "home"; render(); break;
    case "open-sheet": ui.screen = "sheet"; render(); break;
    case "detail":
      ui.castFlow = null; ui.useFlow = null;
      markSelected(t);
      openFrame("detail", { id: t.dataset.id }, k);
      break;
    case "cast": cast(t.dataset.id); break;
    case "cast-anyway": ui.stack.pop(); cast(t.dataset.id, { force: true }); break;
    case "pay": {
      const id = ui.stack.find((f) => f.kind === "detail")?.p.id;
      const force = ui.castFlow?.force || ui.stack.some((f) => f.kind === "warning");
      doCast(findSpell(id), Number(t.dataset.lvl), force);
      break;
    }
    case "use": use(t.dataset.id); break;
    case "end-turn": endTurn(); break;
    case "hp-open": openHp(k); break;
    case "hp-mode": ui.hp.mode = t.dataset.mode; hpRefresh("#f-amt"); break;
    case "hp-type": ui.hp.type = t.dataset.type; hpRefresh(); break;
    case "hp-attack": ui.hp.step = "attack"; hpRefresh("#f-atk"); break;
    case "hp-continue": ui.hp.step = "entry"; hpRefresh("#f-amt"); break;
    case "use-shield": {
      const total = ui.hp.attackTotal;
      commit({ text: "Scudo (1°)", detail: `CA ${acValue()} → ${acValue() + 5}`, toast: "Slot di 1° usato · Reazione usata" }, (s) => { s.slots[1].left -= 1; spend(s, "reaction"); });
      if (total < acValue() + 5) { ui.hp = null; closeAll(); render(); } else { ui.hp.step = "entry"; hpRefresh("#f-amt"); }
      break;
    }
    case "hp-close": ui.hp = null; closeAll(); render(); break;
    case "conc-reroll": state.insp = false; ui.hp.conc.total = null; commit({ text: "Ispirazione Eroica usata", detail: "Ritira il d20" }, () => {}); hpRefresh("#f-conc"); break;
    case "conc-accept": concAccept(); break;
    case "open": {
      const kind = t.dataset.kind;
      if (kind === "rest") ui.rest = { step: "choose" };
      if (kind === "levelup") ui.lvl = { step: "hp" };
      if (kind === "search") return openFrame("search", { q: "", idx: 0 }, k);
      const inSurf = !!surfEl?.contains(t);
      if (inSurf) { ui.stack = []; surfEl.remove(); surfEl = null; ovlRoot.innerHTML = ""; }
      openFrame(kind, {}, inSurf ? "menu" : k);
      break;
    }
    case "push-recap": pushFrame("recap", {}, k); break;
    case "copy-recap": navigator.clipboard?.writeText(recapText()).catch(() => {}); showToast("Resoconto copiato"); renderToast(); break;
    case "diary-row": ui.diaryOpen = ui.diaryOpen === Number(t.dataset.id) ? null : Number(t.dataset.id); refreshDiary(k); break;
    case "undo-row": undoRow(Number(t.dataset.id)); refreshDiary(k); break;
    case "toast-undo": undoRow(Number(t.dataset.id), { fromToast: true }); ui.banner = null; break;
    case "ov-edit": ui.stack.at(-1).p.edit = true; ui.stack.at(-1).fresh = true; renderOverlay(); break;
    case "ov-cancel": ui.stack.at(-1).p.edit = false; renderOverlay(); break;
    case "ov-reset": commit({ text: "CA di nuovo calcolata: 14" }, (s) => { s.acOverride = null; }); break;
    case "rest-short": ui.rest = { step: "short", rolls: [], asking: true, healed: 0, hdUsed: 0, ar: { picked: [] } }; ui.stack.at(-1).fresh = true; renderOverlay(); break;
    case "hd-more": ui.rest.asking = true; ui.stack.at(-1).fresh = true; renderOverlay(); break;
    case "ar-quick": {
      const missing = [];
      for (const n of [1, 2, 3]) for (let i = 0; i < state.slots[n].max - state.slots[n].left; i++) missing.push(n);
      ui.rest.ar.picked = [missing.indexOf(3)];
      renderOverlay();
      break;
    }
    case "ar-pick": {
      const i = Number(t.dataset.i);
      const p = ui.rest.ar.picked;
      ui.rest.ar.picked = p.includes(i) ? p.filter((x) => x !== i) : [...p, i];
      renderOverlay();
      focusIn(k);
      break;
    }
    case "ar-pop": ui.rest.ar.picked.pop(); renderOverlay(); break;
    case "ar-go": arcaneGo(!!t.dataset.force); break;
    case "ar-skip": ui.rest.ar.done = true; ui.rest.ar.skipped = true; renderOverlay(); break;
    case "rest-end": restEnd(); break;
    case "lvl-fixed": ui.lvl.step = "news"; ui.lvl.animate = true; renderOverlay(); break;
    case "lvl-confirm":
      commit({ text: "6° livello", detail: "PF massimi 44 · Plasmare Incantesimi · slot di 3°: 3", toast: "Mago 6" }, (s) => { s.level = 6; s.hpMax = 44; s.hp += 7; s.slots[3].max = 3; s.slots[3].left += 1; s.hitDice += 1; });
      closeAll();
      break;
    case "pick-result": pickResult(Number(t.dataset.i)); break;
    case "toggle-cond": {
      const id = t.dataset.id;
      const on = state.conditions.includes(id);
      commit({ text: `${COND[id].name}: ${on ? "tolta" : "aggiunta"}`, toast: `${COND[id].name} ${on ? "tolta" : "aggiunta"}` }, (s) => { s.conditions = on ? s.conditions.filter((c) => c !== id) : [...s.conditions, id]; });
      renderOverlay();
      break;
    }
    case "exh": { const d = Number(t.dataset.d); commit({ text: `Indebolimento ${Math.max(0, Math.min(6, state.exhaustion + d))}` }, (s) => { s.exhaustion = Math.max(0, Math.min(6, s.exhaustion + d)); }); renderOverlay(); break; }
    case "advice": ui.advice = !ui.advice; render(); break;
    case "stabilize": commit({ text: "Stabilizzato" }, (s) => { s.dying.s = 3; }); renderOverlay(); break;
    case "revive": commit({ text: "Riportato in vita", detail: "1 PF", toast: "Mirel torna a 1 PF" }, (s) => { s.dying = null; s.hp = 1; }); closeAll(); break;
    case "cover": {
      const v = Number(t.dataset.v);
      commit({ text: COVER_TOAST[v], toast: COVER_TOAST[v] }, (s) => { s.cover = v; });
      renderOverlay();
      break;
    }
    default: break;
  }
}

function focusIn(k) { setTimeout(() => device.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }), 0); }

function refreshDiary(k) {
  if (ui.stack.length) renderOverlay(); else render();
  focusIn(k);
}

function fadeTab() {
  const p = appRoot.querySelector('[role="tabpanel"]');
  if (p) p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: RM ? 120 : 100 });
  const c = appRoot.querySelector("[data-scroll=content], [data-scroll=mid]");
  if (c) c.scrollTop = 0;
}

function onInput(e) {
  const t = e.target;
  if (t.id === "f-amt" && ui.hp) ui.hp.amount = t.value;
  if (t.id === "f-atk" && ui.hp) ui.hp.attackTotal = t.value;
  if (t.id === "f-search") {
    const f = ui.stack.at(-1);
    f.p.q = t.value;
    f.p.idx = 0;
    const r = surfEl.querySelector('[data-k="results"]');
    const tmp = FRAMES.search(f.p).body;
    const holder = document.createElement("div");
    holder.innerHTML = tmp;
    r.replaceWith(holder.querySelector('[data-k="results"]'));
  }
}

function onSubmit(e) {
  e.preventDefault();
  const form = e.target.dataset.form;
  const val = (sel) => e.target.querySelector(sel)?.value?.trim() || "";
  switch (form) {
    case "init-d20": { const d = parseInt(val("#f-init"), 10); if (d >= 1 && d <= 20) startCombat(d); break; }
    case "attack-total": {
      const t = parseInt(val("#f-atk"), 10);
      if (!t) return;
      ui.hp.attackTotal = t;
      const canShield = state.slots[1].left > 0 && (!state.combat || state.combat.turn.reaction);
      ui.hp.step = canShield ? "reaction" : "entry";
      hpRefresh(canShield ? '[data-k="hp-continue"]' : "#f-amt");
      break;
    }
    case "hp-amount": ui.hp.amount = val("#f-amt"); applyHp(); break;
    case "conc-d20": {
      const d = parseInt(val("#f-conc"), 10);
      if (!(d >= 1 && d <= 20)) return;
      ui.hp.conc.total = d + 3;
      ui.hp.conc.d20 = d;
      if (ui.hp.conc.total >= ui.hp.conc.dc) {
        const r = commit({ text: `TS Costituzione ${ui.hp.conc.total}, riuscito`, detail: `Concentrazione su ${ui.hp.conc.spell} mantenuta`, parent: findRow(ui.hp.row) }, () => {});
        r.short = `TS Costituzione (${ui.hp.conc.total}, riuscito)`;
        ui.hp.conc.decided = true;
      }
      hpRefresh('[data-k="conc-accept"]');
      break;
    }
    case "fb-dmg": {
      const n = parseInt(val("#f-fbd"), 10);
      if (!n) return;
      ui.castFlow.dmg = n;
      ui.castFlow.dmgDone = true;
      const row = findRow(ui.castFlow.row);
      if (row) { row.detail = `TS Destrezza CD 15 · ${n} fuoco`; row.dmg = n; }
      render();
      break;
    }
    case "cast-d20": {
      const d = parseInt(val("#f-cast"), 10);
      if (!(d >= 1 && d <= 20)) return;
      const total = d + 7;
      ui.castFlow.out = { total, hit: state.combat ? total >= 11 : true };
      renderOverlay();
      break;
    }
    case "use-d20": {
      const d = parseInt(val("#f-use"), 10);
      if (!(d >= 1 && d <= 20)) return;
      const a = findAction(ui.useFlow.id);
      const total = d + parseInt(a.value, 10);
      ui.useFlow.out = { total, hit: state.combat ? total >= 11 : true };
      renderOverlay();
      break;
    }
    case "override": {
      const v = parseInt(val("#f-ov"), 10);
      const why = val("#f-why") || "Regola del DM";
      if (!v) return;
      ui.stack.at(-1).p.edit = false;
      commit({ text: `CA scritta a mano: ${v}`, detail: why, toast: "CA scritta a mano" }, (s) => { s.acOverride = { value: v, reason: why, by: "Mirel", date: "18/12" }; });
      setTimeout(() => surfEl?.querySelector(".s-title")?.focus(), 0);
      break;
    }
    case "death-d20": {
      const d = parseInt(val("#f-death"), 10);
      if (!(d >= 1 && d <= 20)) return;
      commit({ text: `Tiro contro la morte: ${d}`, detail: d === 20 ? "20: torni a 1 PF" : d >= 10 ? "Successo" : d === 1 ? "1: due fallimenti" : "Fallimento" }, (s) => {
        if (d === 20) { s.dying = null; s.hp = 1; return; }
        if (d >= 10) s.dying.s += 1; else s.dying.f += d === 1 ? 2 : 1;
        if (s.dying.f >= 3) s.dying.dead = true;
      });
      if (!state.dying) closeAll(); else { ui.stack.at(-1).fresh = true; renderOverlay(); }
      break;
    }
    case "hd-d6": { const d = parseInt(val("#f-hd"), 10); if (d >= 1 && d <= 6) restAddHd(d); break; }
    case "search": pickResult(ui.stack.at(-1).p.idx || 0); break;
    default: break;
  }
}

function pickResult(i) {
  const f = ui.stack.at(-1);
  const r = searchResults(f.p.q || "");
  const all = [...r.v, ...r.cat];
  const x = all[i];
  if (!x) return;
  if (x.key) {
    ui.stack = [];
    renderOverlay();
    if (x.tab && x.tab !== "principale" && ui.layout === "desktop") ui.dtab = x.tab;
    else if (x.tab && ui.layout === "phone") ui.tab = x.tab;
    render();
    const el = device.querySelector(`[data-k="${x.key}"]`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" });
      el.classList.add("flash");
      el.focus({ preventScroll: true });
      setTimeout(() => el.classList.remove("flash"), 2400);
    }
  } else if (x.detail) {
    ui.stack = [];
    openFrame("detail", { id: x.detail }, "search");
  } else {
    ui.stack = [];
    openFrame("explain", { id: x.term }, "search");
  }
}

function onKey(e) {
  const inField = e.target.matches?.("input, textarea");
  if (e.key === "Escape" && ui.stack.length) { e.preventDefault(); closeAll(); return; }
  if (e.key === "Backspace" && !inField && ui.stack.length > 1) { e.preventDefault(); popFrame(); return; }
  if (!inField && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) && ui.screen === "sheet") {
    e.preventDefault();
    openFrame("search", { q: "", idx: 0 }, "search");
    return;
  }
  const top = ui.stack.at(-1);
  if (top?.kind === "search" && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    const n = [...surfEl.querySelectorAll(".res")].length;
    top.p.idx = Math.max(0, Math.min(n - 1, (top.p.idx || 0) + (e.key === "ArrowDown" ? 1 : -1)));
    surfEl.querySelectorAll(".res").forEach((r, i) => r.classList.toggle("active", i === top.p.idx));
  }
  if (e.target.matches?.(".d-tab") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
    const tabs = [...appRoot.querySelectorAll(".d-tab")];
    const i = tabs.indexOf(e.target) + (e.key === "ArrowRight" ? 1 : -1);
    tabs[(i + tabs.length) % tabs.length].focus();
  }
}

function onOutside(e) {
  if (!ui.stack.length || surfaceKind() !== "pop") return;
  if (surfEl?.contains(e.target)) return;
  if (!device.contains(e.target)) return;
  const opener = e.target.closest("[data-act]");
  if (opener && (opener.dataset.act === "explain" || opener.dataset.act === "detail")) { ui.stack = []; surfEl?.remove(); surfEl = null; return; }
  closeAll();
}

/* ------------------------------------------------------------------ prototype controls */

export function resetAll() {
  state = initialState();
  Object.assign(ui, { stack: [], toast: null, hp: null, rest: null, lvl: null, diaryOpen: null, banner: null, encounterPending: false, encounterClosed: false, prevHp: null, prevTurn: null, castFlow: null, useFlow: null, tab: "principale", dtab: "azioni" });
  seq = 0;
  minute = 4;
  seedDiary();
  render();
}

export function setLayout(l) { ui.layout = l; device.className = `device ${l}`; render(); }
export function getDevice() { return device; }
export function getState() { return state; }
