// Demo mode (?demo=phone, ?demo=desktop): a deterministic autoplay of the storyboard moments.
// It drives the real controls with a visible pointer, so the video shows a clickable prototype,
// not a separate animation. Captions and the DM's lines live in a layer outside the app.
// Each moment pushes a timestamp into window.__marks for the recording script.

import { ui, state, dmOpenEncounter, dmApplyOgreDamage, dmCloseEncounter, RM } from "./app.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pointer = document.getElementById("pointer");
const capMoment = document.querySelector("#cap-moment span");
const capSay = document.getElementById("cap-say");
const capLine = document.getElementById("cap-line");
let px = innerWidth / 2;
let py = innerHeight - 80;
window.__marks = [];

function mark(name) { window.__marks.push({ name, t: performance.now(), ledger: ledger() }); }
function ledger() {
  const s = state;
  return {
    hp: `${s.hp}/${s.hpMax}`, temp: s.temp, slots: [1, 2, 3].map((n) => `${s.slots[n].left}/${s.slots[n].max}`).join(" · "),
    conc: s.conc, turn: s.combat ? Object.entries(s.combat.turn).map(([k, v]) => `${k}:${v ? "free" : "spent"}`).join(",") : "-",
    ac: s.acOverride ? s.acOverride.value : 14, hd: s.hitDice,
  };
}

function fadeSwap(el, html) {
  el.style.opacity = "0";
  setTimeout(() => { el.innerHTML = html; el.style.opacity = "1"; }, 180);
}

function caption(moment, line) {
  capMoment.parentElement.classList.add("fade");
  capLine.classList.add("fade");
  fadeSwap(capMoment, moment);
  fadeSwap(capLine, line);
  say("");
}

function say(text, who = "DM") {
  capSay.classList.add("fade");
  fadeSwap(capSay, text ? `<em>${who}</em>«${text}»` : "");
}

async function waitFor(sel, timeout = 4000) {
  const t0 = performance.now();
  for (;;) {
    const el = typeof sel === "function" ? sel() : document.querySelector(sel);
    if (el && el.offsetParent !== null) return el;
    if (performance.now() - t0 > timeout) throw new Error(`demo: missing ${sel}`);
    await sleep(50);
  }
}

async function moveTo(x, y, ms) {
  const d = Math.hypot(x - px, y - py);
  const dur = ms ?? Math.min(650, 260 + d * 0.6);
  const a = pointer.animate(
    [{ transform: `translate(${px}px, ${py}px)` }, { transform: `translate(${x}px, ${y}px)` }],
    { duration: dur, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" }
  );
  px = x;
  py = y;
  await a.finished;
}

async function reveal(el) {
  const r = el.getBoundingClientRect();
  const scroller = el.closest(".scroll, .d-col, .surf-body");
  if (!scroller) return;
  const sr = scroller.getBoundingClientRect();
  const bottom = Math.min(sr.bottom - 8, document.body.classList.contains("view-desktop") ? innerHeight - 120 : Infinity);
  if (r.top < sr.top + 8 || r.bottom > bottom) {
    const dy = r.bottom > bottom ? r.bottom - bottom + 140 : r.top - sr.top - 120;
    scroller.scrollBy({ top: dy, behavior: RM ? "auto" : "smooth" });
    await sleep(520);
  }
}

function ripple(x, y) {
  const r = document.createElement("span");
  r.className = "ripple";
  r.style.left = `${x}px`;
  r.style.top = `${y}px`;
  document.body.appendChild(r);
  r.animate([{ transform: "scale(0.4)", opacity: 0.9 }, { transform: "scale(1.3)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(0.16,1,0.3,1)" }).onfinish = () => r.remove();
}

async function tap(sel, wait = 650) {
  wait = Math.round(wait * 0.86);
  const el = await waitFor(sel);
  await reveal(el);
  const r = el.getBoundingClientRect();
  await moveTo(r.left + r.width / 2, r.top + r.height / 2);
  pointer.animate([{ scale: 1 }, { scale: 0.8 }, { scale: 1 }], { duration: 220 });
  ripple(px, py);
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  el.click();
  await sleep(wait);
}

async function type(sel, text, { submit = true, clear = false, per = 160 } = {}) {
  const el = await waitFor(sel);
  const r = el.getBoundingClientRect();
  await moveTo(r.left + Math.min(60, r.width / 2), r.top + r.height / 2);
  el.focus();
  if (clear) { el.value = ""; el.dispatchEvent(new Event("input", { bubbles: true })); }
  for (const ch of text) {
    el.value += ch;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(per);
  }
  await sleep(260);
  if (submit) el.form?.requestSubmit();
  await sleep(500);
}

async function key(k, opts = {}) {
  showKey(k === " " ? "Spazio" : k === "Escape" ? "Esc" : k === "ArrowDown" ? "↓" : k);
  const target = document.activeElement || document.body;
  target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...opts }));
  if (k === "Enter" && target.matches?.("button")) target.click();
  if (k === "Enter" && target.matches?.("input")) target.form?.requestSubmit();
  await sleep(700);
}

let keyEl;
function showKey(label) {
  if (!keyEl) {
    keyEl = document.createElement("div");
    keyEl.style.cssText = "position:fixed;left:40px;bottom:84px;z-index:70;font:700 20px Archivo,sans-serif;color:#fff;background:#2f2c29;border:1px solid rgba(255,255,255,.25);border-bottom-width:3px;border-radius:10px;padding:8px 16px;min-width:48px;text-align:center";
    document.body.appendChild(keyEl);
  }
  keyEl.textContent = label;
  keyEl.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1100, fill: "forwards" });
}

async function scrollContent(dy, ms = 1400) {
  const c = document.querySelector("#content");
  const start = c.scrollTop;
  const t0 = performance.now();
  for (;;) {
    const k = Math.min(1, (performance.now() - t0) / ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    c.scrollTop = start + dy * e;
    if (k >= 1) break;
    await sleep(16);
  }
}

async function typeStr(sel, text, opts) { return type(sel, text, { per: 45, ...opts }); }

/* ------------------------------------------------------------------ phone storyboard */

async function phone() {
  ui.screen = "home";
  const { render } = await import("./app.js");
  render();
  pointer.style.transform = `translate(${px}px, ${py}px)`;
  await sleep(700);

  mark("M1");
  caption("1 · Prima occhiata", "Tutto l'essenziale in una schermata: PF, CA, slot e concentrazione.");
  await sleep(900);
  await tap('[data-k="pc-mirel"]', 1300);
  await scrollContent(480, 1200);
  await scrollContent(-480, 700);
  await tap('[data-k="slots"]', 1700);
  await tap('[data-k="close-btn"]', 350);
  await tap('[data-k="x-ac"]', 2300);
  await tap('[data-k="close-btn"]', 300);

  mark("M2");
  caption("2 · Il DM chiede un valore", "Il DM chiede la Percezione passiva: è lì, e un tocco spiega perché.");
  say("Che Percezione passiva hai?");
  const pp = await waitFor('[data-k="x-pp"]');
  const r = pp.getBoundingClientRect();
  await moveTo(r.left + r.width / 2, r.top + r.height / 2, 600);
  pp.classList.add("flash");
  await sleep(1300);
  pp.classList.remove("flash");
  await tap('[data-k="x-pp"]', 2000);
  await tap('[data-k="t-sk-percezione"]', 2000);
  await tap('[data-k="back-btn"]', 600);
  await tap('[data-k="close-btn"]', 300);

  mark("M3");
  caption("3 · Il tuo turno", "Il tuo turno: l'app dice cosa tirare e tiene il conto di slot e Azione.");
  say("Tirate l'iniziativa.");
  dmOpenEncounter();
  await sleep(700);
  await tap('[data-k="x-init"]', 700);
  await type("#f-init", "13");
  await sleep(1000);
  await tap('[data-k="tab-incantesimi"]', 500);
  await tap('[data-k="row-fireball@sp"]', 1300);
  await tap('[data-k="cast-fireball"]', 900);
  await type("#f-fbd", "29");
  await tap('[data-k="x-spell-dc@cast"]', 1300);
  await tap('[data-k="back-btn"]', 400);
  await tap('[data-k="close-btn"]', 300);
  dmApplyOgreDamage(29);
  await sleep(1300);

  mark("M4");
  caption("4 · Un secondo slot nello stesso turno", "Le regole avvisano, non bloccano: il tavolo decide con «Lancia comunque».");
  await tap('[data-k="row-misty-step@sp"]', 900);
  await tap('[data-k="cast-misty-step"]', 1900);
  say("Va bene, per stavolta.");
  await sleep(600);
  await tap('[data-k="cast-anyway"]', 1000);
  await tap('[data-k="pay-2"]', 1500);
  await tap('[data-k="end-turn"]', 1200);

  mark("M5");
  caption("5 · Colpito", "Colpito: i PF temporanei assorbono, la concentrazione chiede il suo tiro.");
  say("L'ogre ti colpisce: totale 20, 18 contundenti.");
  await sleep(600);
  await tap('[data-k="hp-open"]', 600);
  await tap('[data-k="hp-attack"]', 500);
  await type("#f-atk", "20");
  await sleep(1700);
  await tap('[data-k="hp-continue"]', 500);
  await type("#f-amt", "18");
  await sleep(1300);
  await tap('[data-k="x-conc-dc"]', 1700);
  await tap('[data-k="back-btn"]', 500);
  await type("#f-conc", "4");
  await sleep(1100);
  await tap('[data-k="conc-accept"]', 1800);

  mark("M6");
  caption("6 · Annullare", "Errore del DM? Annulla: il diario scrive «Danni annullati» e PF e concentrazione tornano al loro posto.");
  say("Scusa, ho letto il dado sbagliato: il totale era 12. Ti ha mancato.");
  await sleep(900);
  await tap('[data-k="menu"]', 600);
  await tap('[data-k="m-diary"]', 900);
  await tap('[data-rk="hit"]', 700);
  await tap(() => document.querySelector('[data-rk="hit"]')?.nextElementSibling?.querySelector('[data-act="undo-row"]'), 2400);
  await tap('[data-k="close-btn"]', 1800);
  say("L'ogre scappa nel bosco. Fine dello scontro.");
  dmCloseEncounter();
  await sleep(1600);

  mark("M6b");
  caption("7 · Il resoconto", "La sessione si scrive da sola: un tocco su «Copia» e la cronaca è pronta.");
  await tap('[data-k="menu"]', 500);
  await tap('[data-k="m-diary"]', 600);
  await tap('[data-k="recap"]', 1700);
  await tap('[data-k="copy"]', 1300);
  await tap('[data-k="close-btn"]', 400);

  mark("M7");
  caption("8 · Riposo breve", "Riposo breve: un Dado Vita alla volta, e gli slot tornano con Recupero arcano.");
  await tap('[data-k="menu"]', 500);
  await tap('[data-k="m-rest"]', 700);
  await tap('[data-k="rest-short"]', 700);
  await type("#f-hd", "4");
  await tap('[data-k="hd-more"]', 400);
  await type("#f-hd", "6");
  await tap('[data-k="x-hd-heal@hd1"]', 1800);
  await tap('[data-k="back-btn"]', 500);
  await tap('[data-k="ar-quick"]', 1000);
  await tap('[data-k="ar-go"]', 700);
  await tap('[data-k="rest-end"]', 2300);
  await tap('[data-k="rest-done"]', 500);

  mark("M8");
  caption("9 · Il tavolo ha l'ultima parola", "Il DM decide: la CA si corregge a mano, e la correzione resta in vista.");
  say("Il tuo amuleto di famiglia ti protegge: da oggi hai +1 alla CA.");
  await sleep(800);
  await tap('[data-k="x-ac"]', 700);
  await tap('[data-k="ov-edit"]', 500);
  await type("#f-ov", "15", { submit: false, clear: true });
  await typeStr("#f-why", "Amuleto di famiglia, regola del DM", { submit: false });
  await tap('[data-k="ov-save"]', 900);
  await tap('[data-k="close-btn"]', 1200);
  await tap('[data-k="x-ac"]', 2200);
  await tap('[data-k="close-btn"]', 300);

  mark("M9");
  caption("10 · Sali di livello", "Si sale di livello scegliendo solo ciò che serve.");
  await tap('[data-k="menu"]', 500);
  await tap('[data-k="m-level"]', 700);
  await tap('[data-k="lvl-fixed"]', 2600);
  mark("end");
}

/* ------------------------------------------------------------------ desktop storyboard */

async function desktop() {
  pointer.style.transform = `translate(${px}px, ${py}px)`;
  await sleep(700);
  mark("D1");
  caption("Desktop", "Su desktop tutta la scheda in tre colonne: valori, azioni e tavolo insieme.");
  await moveTo(180, 400, 900);
  await sleep(500);
  await moveTo(700, 420, 800);
  await sleep(500);
  await moveTo(1240, 420, 800);
  await sleep(900);

  mark("D2");
  caption("Solo tastiera", "Solo tastiera: «/» cerca, Invio apre la spiegazione, Esc torna dove eri.");
  say("Che Percezione passiva hai?");
  document.body.classList.remove("demo-pointer");
  await moveTo(1300, 860, 500);
  await key("/");
  await typeStr("#f-search", "perc", { submit: false, per: 160 });
  await sleep(600);
  await key("ArrowDown");
  await key("Enter");
  await sleep(700);
  await key("Enter");
  await sleep(2200);
  await key("Escape");
  await sleep(1000);

  document.body.classList.add("demo-pointer");
  mark("D3");
  caption("Spiegazioni sul posto", "Ogni numero si apre sul posto, con la regola e la fonte.");
  await tap('[data-k="x-ac"]', 1700);
  await tap('[data-k="t-t-mage-armor"]', 1800);
  await tap('[data-k="back-btn"]', 900);
  await key("Escape");

  mark("D4");
  caption("Il tavolo a destra", "A destra il tavolo: turno, ordine di iniziativa, danni e diario dal vivo.");
  say("Tirate l'iniziativa.");
  dmOpenEncounter();
  await sleep(500);
  await tap('[data-k="x-init"]', 600);
  await type("#f-init", "13");
  await sleep(1100);
  await tap('[data-k="end-turn@rail"], [data-act="end-turn"]', 900);
  caption("Danni e Annulla", "Danni nella colonna del tavolo; dal diario, Annulla rimette tutto com'era e lo scrive.");
  say("L'ogre ti colpisce: 18 contundenti.");
  await tap('[data-k="hp-open@rail"]', 500);
  await type("#f-amt", "18");
  await sleep(900);
  await type("#f-conc", "4");
  await tap('[data-k="conc-accept"]', 1500);
  await tap('[data-rk="hit"]', 700);
  await tap(() => document.querySelector('[data-rk="hit"]')?.nextElementSibling?.querySelector('[data-act="undo-row"]'), 3000);
  mark("end");
}

export async function runDemo(view) {
  document.body.classList.add("demo-pointer");
  try {
    if (view === "desktop") await desktop();
    else await phone();
  } catch (e) {
    console.error(e);
    window.__demoError = String(e);
  }
  window.__demoDone = true;
}
