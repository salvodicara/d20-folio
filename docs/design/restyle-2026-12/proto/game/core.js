/* Shared behaviour for the two game-client prototypes of «Il mio turno» (2026-12-10 round).
 * Not product code. Each variation renders its own markup and calls into this file for the
 * moments every turn needs: explaining a number in a popover, rolling dice, taking damage or
 * healing, spending the action economy, and ending the turn. All numbers are Lyra's from
 * ../engine.js (engine output); all strings ship in Italian and English (?lang=en). */
(() => {
  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") === "en" ? "en" : "it";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const diceQueue = (params.get("dice") || "").split(",").filter(Boolean).map(Number);
  const ART = "/public/assets/art";

  const S = {
    it: {
      round: "Round 1",
      yourTurn: "Il tuo turno",
      turnOver: "Turno finito",
      nextRound: "Round 2",
      hp: "Punti Ferita",
      ac: "CA",
      acLong: "Classe Armatura",
      init: "Iniziativa",
      speed: "Velocità",
      dc: "CD incantesimi",
      dcShort: "CD",
      atkShort: "Attacco",
      spellAtk: "Attacco incantesimi",
      pb: "Competenza",
      action: "Azione",
      bonus: "Azione bonus",
      reaction: "Reazione",
      move: "Movimento",
      slots: "Slot",
      slot: "Slot",
      lvl: "liv.",
      insp: "Ispirazione",
      inspShort: "Ispir.",
      left: "rimasti",
      endTurn: "Fine turno",
      undo: "Annulla",
      use: "Usa",
      used: "Usata",
      close: "Chiudi",
      rollHit: "Tira per colpire",
      rollDmg: "Tira i danni",
      rollThis: "Tira qui",
      rollYourself: "Tira il d20 e somma",
      tellDm: "Di' al DM",
      damage: "Danno",
      heal: "Cura",
      apply: "Applica",
      type: "Tipo",
      ofDamage: "danni",
      fire: "Fuoco",
      cold: "Freddo",
      slashing: "Taglienti",
      piercing: "Perforanti",
      psychic: "Psichici",
      thunder: "Tuono",
      bludgeoning: "Contundenti",
      poison: "Veleno",
      advice: "Consigli",
      suggested: "Consigliato",
      tabAll: "Tutto",
      tabActions: "Azioni",
      tabSpells: "Incantesimi",
      tabBonus: "Bonus",
      tabReact: "Reazioni",
      cantrip: "Trucchetto",
      free: "a volontà",
      noSlots: "Nessuno slot",
      crit: "Critico!",
      fumble: "1 naturale",
      total: "Totale",
      save: "TS",
      toHit: "colpire",
      healed: "curati",
      class: "Barda · livello 3",
      hpNow: "PF",
      m: "m",
      targetSave: "Il bersaglio tira",
      wis: "Saggezza",
      con: "Costituzione",
      dex: "Destrezza",
      leather: "Armatura di cuoio",
      dexMod: "Destrezza",
      alert: "Allerta (talento)",
      elf: "Elfa",
      base: "base",
      lvl1hd: "Livello 1: d8 pieno",
      lvl23hd: "Livelli 2–3: 5 + 5",
      conHp: "Costituzione +2 × 3",
      chaMod: "Carisma",
      profMod: "Competenza",
      eight: "Base",
    },
    en: {
      round: "Round 1",
      yourTurn: "Your turn",
      turnOver: "Turn over",
      nextRound: "Round 2",
      hp: "Hit Points",
      ac: "AC",
      acLong: "Armor Class",
      init: "Initiative",
      speed: "Speed",
      dc: "Spell save DC",
      dcShort: "DC",
      atkShort: "Attack",
      spellAtk: "Spell attack",
      pb: "Proficiency",
      action: "Action",
      bonus: "Bonus action",
      reaction: "Reaction",
      move: "Movement",
      slots: "Slots",
      slot: "Slot",
      lvl: "lvl",
      insp: "Inspiration",
      inspShort: "Insp.",
      left: "left",
      endTurn: "End turn",
      undo: "Undo",
      use: "Use",
      used: "Used",
      close: "Close",
      rollHit: "Roll to hit",
      rollDmg: "Roll damage",
      rollThis: "Roll here",
      rollYourself: "Roll the d20 and add",
      tellDm: "Tell the DM",
      damage: "Damage",
      heal: "Heal",
      apply: "Apply",
      type: "Type",
      ofDamage: "damage",
      fire: "Fire",
      cold: "Cold",
      slashing: "Slashing",
      piercing: "Piercing",
      psychic: "Psychic",
      thunder: "Thunder",
      bludgeoning: "Bludgeoning",
      poison: "Poison",
      advice: "Tips",
      suggested: "Suggested",
      tabAll: "All",
      tabActions: "Actions",
      tabSpells: "Spells",
      tabBonus: "Bonus",
      tabReact: "Reactions",
      cantrip: "Cantrip",
      free: "at will",
      noSlots: "No slots",
      crit: "Critical!",
      fumble: "Natural 1",
      total: "Total",
      save: "save",
      toHit: "to hit",
      healed: "healed",
      class: "Bard · level 3",
      hpNow: "HP",
      m: "ft",
      targetSave: "Target rolls",
      wis: "Wisdom",
      con: "Constitution",
      dex: "Dexterity",
      leather: "Leather armor",
      dexMod: "Dexterity",
      alert: "Alert (feat)",
      elf: "Elf",
      base: "base",
      lvl1hd: "Level 1: full d8",
      lvl23hd: "Levels 2–3: 5 + 5",
      conHp: "Constitution +2 × 3",
      chaMod: "Charisma",
      profMod: "Proficiency",
      eight: "Base",
    },
  }[lang];

  const G = window.ENGINE.glossary;
  const gl = (k) => (G[k] ? G[k][lang] : "");
  const speedLabel = lang === "it" ? "9 m" : "30 ft";

  /* Every tappable number: what it is (glossary, newcomers only) and how Lyra's number is built. */
  const EXPLAIN = {
    ac: {
      title: S.acLong,
      value: "13",
      gloss: gl("armorClass"),
      parts: [
        [S.leather, "11"],
        [S.dexMod, "+2"],
      ],
    },
    hp: {
      title: S.hp,
      value: "24",
      gloss: gl("hitPoints"),
      parts: [
        [S.lvl1hd, "8"],
        [S.lvl23hd, "10"],
        [S.conHp, "+6"],
      ],
    },
    init: {
      title: S.init,
      value: "+4",
      gloss: gl("initiative"),
      parts: [
        [S.dexMod, "+2"],
        [S.alert, "+2"],
      ],
      roll: { mod: 4, label: S.init },
    },
    speed: {
      title: S.speed,
      value: speedLabel,
      gloss: gl("speed"),
      parts: [[S.elf, speedLabel]],
    },
    dc: {
      title: S.dc,
      value: "13",
      gloss: gl("spellSaveDc"),
      parts: [
        [S.eight, "8"],
        [S.profMod, "+2"],
        [S.chaMod, "+3"],
      ],
    },
    spellAtk: {
      title: S.spellAtk,
      value: "+5",
      gloss: gl("spellAttack"),
      parts: [
        [S.profMod, "+2"],
        [S.chaMod, "+3"],
      ],
      roll: { mod: 5, label: S.spellAtk },
    },
    action: { title: S.action, value: "1", gloss: "", parts: [] },
    bonus: { title: S.bonus, value: "1", gloss: gl("bonusAction"), parts: [] },
    reaction: { title: S.reaction, value: "1", gloss: gl("reaction"), parts: [] },
    slots: { title: S.slots, value: "", gloss: gl("spellSlot"), parts: [] },
    insp: { title: S.insp, value: "d6", gloss: gl("bardicInspirationDie"), parts: [] },
  };

  const t2 = (it, en) => (lang === "it" ? it : en);
  /* Lyra's options this turn (BRIEF.md). cost: 0 = free / cantrip, 1–2 = slot level, "insp" = Bardic Inspiration. */
  const CARDS = [
    {
      id: "dagger",
      kind: "action",
      cost: 0,
      art: `${ART}/equipment/dagger.webp`,
      name: t2("Pugnale", "Dagger"),
      line: t2("Mischia o lancio a 6 m", "Melee, or thrown 20 ft"),
      stat: "+4",
      statKind: "hit",
      hit: 4,
      dmg: "1d4+2",
      dmgType: "piercing",
      suggest: true,
    },
    {
      id: "vicious-mockery",
      kind: "action",
      cost: 0,
      art: `${ART}/spell/vicious-mockery.webp`,
      name: t2("Beffa Crudele", "Vicious Mockery"),
      line: t2("Svantaggio al suo prossimo attacco", "Disadvantage on its next attack"),
      stat: "13",
      statKind: "dc",
      save: "wis",
      dmg: "1d6",
      dmgType: "psychic",
    },
    {
      id: "thunderwave",
      kind: "action",
      cost: 1,
      art: `${ART}/spell/thunderwave.webp`,
      name: t2("Onda Tonante", "Thunderwave"),
      line: t2("Cubo di 4,5 m, spinge di 3 m", "15-ft cube, pushes 10 ft"),
      stat: "13",
      statKind: "dc",
      save: "con",
      dmg: "2d8",
      dmgType: "thunder",
    },
    {
      id: "dissonant-whispers",
      kind: "action",
      cost: 1,
      art: `${ART}/spell/dissonant-whispers.webp`,
      name: t2("Sussurri Dissonanti", "Dissonant Whispers"),
      line: t2("Il bersaglio fugge con la reazione", "Target flees with its reaction"),
      stat: "13",
      statKind: "dc",
      save: "wis",
      dmg: "3d6",
      dmgType: "psychic",
    },
    {
      id: "charm-person",
      kind: "action",
      cost: 1,
      art: `${ART}/spell/charm-person.webp`,
      name: t2("Charme su Persone", "Charm Person"),
      line: t2("Un umanoide diventa amichevole", "A humanoid turns friendly"),
      stat: "13",
      statKind: "dc",
      save: "wis",
    },
    {
      id: "faerie-fire",
      kind: "action",
      cost: 1,
      art: `${ART}/spell/faerie-fire.webp`,
      name: t2("Luminescenza", "Faerie Fire"),
      line: t2("Vantaggio a chi attacca i bersagli", "Advantage against the targets"),
      stat: "13",
      statKind: "dc",
      save: "dex",
    },
    {
      id: "shatter",
      kind: "action",
      cost: 2,
      art: `${ART}/spell/shatter.webp`,
      name: t2("Frantumare", "Shatter"),
      line: t2("Sfera di 3 m a 18 m", "10-ft sphere, 60 ft away"),
      stat: "13",
      statKind: "dc",
      save: "con",
      dmg: "3d8",
      dmgType: "thunder",
    },
    {
      id: "healing-word",
      kind: "bonus",
      cost: 1,
      art: `${ART}/spell/healing-word.webp`,
      name: t2("Parola Guaritrice", "Healing Word"),
      line: t2("Rialza un alleato a terra", "Gets a downed ally back up"),
      stat: "2d4+3",
      statKind: "heal",
      dmg: "2d4+3",
      dmgType: "heal",
    },
    {
      id: "bardic-inspiration",
      kind: "bonus",
      cost: "insp",
      art: `${ART}/feature/bard-bardic-inspiration.webp`,
      name: t2("Ispirazione Bardica", "Bardic Inspiration"),
      line: t2("Un alleato tiene un d6", "An ally holds a d6"),
      stat: "d6",
      statKind: "die",
    },
    {
      id: "cutting-words",
      kind: "reaction",
      cost: "insp",
      art: `${ART}/feature/bard-lore-cutting-words.webp`,
      name: t2("Parole Taglienti", "Cutting Words"),
      line: t2("Togli un d6 al tiro di un nemico", "Take a d6 off an enemy's roll"),
      stat: "−d6",
      statKind: "die",
    },
    {
      id: "opportunity",
      kind: "reaction",
      cost: 0,
      art: `${ART}/action/opportunity-attack.webp`,
      name: t2("Attacco di Opportunità", "Opportunity Attack"),
      line: t2("Quando un nemico esce dalla portata", "When an enemy leaves your reach"),
      stat: "+4",
      statKind: "hit",
      hit: 4,
      dmg: "1d4+2",
      dmgType: "piercing",
    },
    {
      id: "dodge",
      kind: "action",
      cost: 0,
      art: `${ART}/action/dodge.webp`,
      name: t2("Schivata", "Dodge"),
      line: t2(
        "Attacchi contro di te con Svantaggio",
        "Attacks against you at Disadvantage"
      ),
      stat: "",
      statKind: "",
    },
    {
      id: "dash",
      kind: "action",
      cost: 0,
      art: `${ART}/action/dash.webp`,
      name: t2("Scatto", "Dash"),
      line: t2("Altri 9 m di movimento", "Another 30 ft of movement"),
      stat: "",
      statKind: "",
    },
    {
      id: "disengage",
      kind: "action",
      cost: 0,
      art: `${ART}/action/disengage.webp`,
      name: t2("Disimpegno", "Disengage"),
      line: t2(
        "Ti allontani senza attacchi di opportunità",
        "Move away without opportunity attacks"
      ),
      stat: "",
      statKind: "",
    },
  ];

  const state = {
    hp: 15,
    hpMax: 24,
    econ: { action: true, bonus: true, reaction: true },
    slots: { 1: { left: 3, total: 4 }, 2: { left: 2, total: 2 } },
    insp: { left: 2, total: 3 },
    advice: params.get("advice") !== "off",
    round: 1,
  };

  const listeners = new Set();
  const emit = (what, detail) => listeners.forEach((fn) => fn(what, detail));

  /* ---------- small DOM helpers ---------- */
  const h = (html) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = html.trim();
    return tpl.content.firstElementChild;
  };
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );

  /* ---------- popover anchored on a tapped number ---------- */
  let openPop = null;
  function closePopover() {
    if (!openPop) return;
    const el = openPop;
    openPop = null;
    el.classList.add("is-leaving");
    el.addEventListener("animationend", () => el.remove(), { once: true });
    if (reduced) el.remove();
  }
  function placeNear(el, anchor) {
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth,
      hgt = el.offsetHeight,
      pad = 12;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(pad, Math.min(left, innerWidth - w - pad));
    let top = r.bottom + 10;
    let below = true;
    if (top + hgt > innerHeight - pad) {
      top = r.top - hgt - 10;
      below = false;
    }
    el.style.left = `${left}px`;
    el.style.top = `${Math.max(pad, top)}px`;
    el.style.setProperty("--arrow-x", `${r.left + r.width / 2 - left}px`);
    el.dataset.side = below ? "below" : "above";
  }
  function popover(anchor, html) {
    if (openPop && openPop._anchor === anchor) {
      closePopover();
      return null;
    }
    closePopover();
    const el = h(`<div class="gx-pop" role="dialog">${html}</div>`);
    el._anchor = anchor;
    document.body.append(el);
    placeNear(el, anchor);
    openPop = el;
    anchor.classList.add("gx-pressed");
    setTimeout(() => anchor.classList.remove("gx-pressed"), 220);
    return el;
  }
  document.addEventListener("pointerdown", (e) => {
    if (openPop && !openPop.contains(e.target) && !openPop._anchor.contains(e.target))
      closePopover();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePopover();
      closeDice();
    }
  });

  function explain(anchor, key) {
    const x = EXPLAIN[key];
    if (!x) return;
    const parts = x.parts.length
      ? `<div class="gx-parts">${x.parts.map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("")}<div class="gx-sum"><span>${S.total}</span><b>${esc(x.value)}</b></div></div>`
      : "";
    const gloss =
      state.advice && x.gloss ? `<p class="gx-gloss">${esc(x.gloss)}</p>` : "";
    const roll = x.roll
      ? `<button class="gx-btn gx-roll" data-mod="${x.roll.mod}" data-label="${esc(x.roll.label)}">${diceIcon()}<span>${S.rollThis}</span><b>d20 ${fmtMod(x.roll.mod)}</b></button>`
      : "";
    const el = popover(
      anchor,
      `<header><h3>${esc(x.title)}</h3><span class="gx-pop-val">${esc(x.value)}</span></header>${gloss}${parts}${roll}`
    );
    el?.querySelector(".gx-roll")?.addEventListener("click", (e) => {
      const b = e.currentTarget;
      closePopover();
      rollD20(+b.dataset.mod, b.dataset.label);
    });
  }

  /* ---------- dice ---------- */
  const fmtMod = (m) => (m >= 0 ? `+${m}` : `−${Math.abs(m)}`);
  const nextDie = (sides) => {
    const q = diceQueue.shift();
    return q && q <= sides ? q : 1 + Math.floor(Math.random() * sides);
  };
  function diceIcon() {
    return `<svg class="gx-d20i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 7v10l-9 5-9-5V7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 2 7.5 14h9zM3 7l4.5 7M21 7l-4.5 7M7.5 14 12 22l4.5-8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" opacity=".7"/></svg>`;
  }
  let diceEl = null;
  function closeDice() {
    if (!diceEl) return;
    const el = diceEl;
    diceEl = null;
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), reduced ? 0 : 260);
  }
  /** expr like "1d4+2" or "2d4+3" → {n, sides, bonus} */
  const parse = (expr) => {
    const m = /^(\d*)d(\d+)([+−-]\d+)?$/.exec(expr.replace(/\s/g, ""));
    return { n: +(m[1] || 1), sides: +m[2], bonus: m[3] ? +m[3].replace("−", "-") : 0 };
  };
  function showDice({ sides, results, bonus, label, kind }) {
    closePopover();
    closeDice();
    const raw = results.reduce((a, b) => a + b, 0);
    const total = raw + bonus;
    const nat = sides === 20 ? results[0] : null;
    const tone =
      nat === 20 ? "crit" : nat === 1 ? "fumble" : kind === "heal" ? "heal" : "";
    const dice = results
      .map(
        (_, i) =>
          `<div class="gx-die" data-sides="${sides}" style="--i:${i}"><svg viewBox="0 0 100 100" aria-hidden="true">${dieShape(sides)}</svg><span class="gx-die-n">?</span></div>`
      )
      .join("");
    const el = h(`<div class="gx-dice ${tone}" role="status" aria-live="polite">
      <div class="gx-dice-card">
        <p class="gx-dice-label">${esc(label)}</p>
        <div class="gx-dice-row">${dice}</div>
        <p class="gx-dice-math"><span class="gx-dice-raw">${results.join(" + ")}</span>${bonus ? ` <span>${fmtMod(bonus)}</span>` : ""} <span class="gx-eq">=</span> <b class="gx-dice-total">${total}</b></p>
        <p class="gx-dice-tag">${nat === 20 ? S.crit : nat === 1 ? S.fumble : ""}</p>
      </div></div>`);
    document.body.append(el);
    diceEl = el;
    el.addEventListener("click", closeDice);
    const nums = [...el.querySelectorAll(".gx-die-n")];
    const spin = reduced ? 0 : 720;
    const start = performance.now();
    (function scramble(now) {
      if (!el.isConnected) return;
      if (now - start < spin) {
        nums.forEach((n) => (n.textContent = 1 + Math.floor(Math.random() * sides)));
        setTimeout(() => requestAnimationFrame(scramble), 55);
        return;
      }
      nums.forEach((n, i) => (n.textContent = results[i]));
      el.classList.add("is-landed");
      countUp(el.querySelector(".gx-dice-total"), total, 380);
    })(start);
    return total;
  }
  function dieShape(sides) {
    if (sides === 20)
      return `<path class="f" d="M50 4 92 28v44L50 96 8 72V28z"/><path class="l" d="M50 4 26 62h48zM8 28l18 34M92 28 74 62M26 62 50 96l24-34M8 72l18-10M92 72 74 62"/>`;
    if (sides === 4)
      return `<path class="f" d="M50 8 94 88H6z"/><path class="l" d="M50 8v52M6 88l44-28 44 28"/>`;
    if (sides === 6)
      return `<rect class="f" x="12" y="12" width="76" height="76" rx="14"/>`;
    return `<path class="f" d="M50 4 94 40 78 92H22L6 40z"/><path class="l" d="M50 4v40M6 40l44 4 44-4M22 92l28-48 28 48"/>`;
  }
  function rollD20(mod, label) {
    return showDice({
      sides: 20,
      results: [nextDie(20)],
      bonus: mod,
      label: `${label} · d20 ${fmtMod(mod)}`,
      kind: "d20",
    });
  }
  function rollExpr(expr, label, kind) {
    const { n, sides, bonus } = parse(expr);
    const results = Array.from({ length: n }, () => nextDie(sides));
    return showDice({ sides, results, bonus, label: `${label} · ${expr}`, kind });
  }

  /* ---------- numbers that tick ---------- */
  function countUp(el, to, ms) {
    if (!el) return;
    const from = Number(el.dataset.from ?? 0);
    if (reduced) {
      el.textContent = to;
      return;
    }
    const t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- HP: damage / heal entry ---------- */
  const DMG_TYPES = [
    "fire",
    "slashing",
    "piercing",
    "bludgeoning",
    "psychic",
    "thunder",
    "cold",
    "poison",
  ];
  function hpSheet(anchor) {
    let mode = "damage",
      amount = "",
      type = null;
    const el = popover(
      anchor,
      `<div class="gx-hp-entry">
      <div class="gx-seg" role="tablist">
        <button role="tab" class="is-on" data-mode="damage">${S.damage}</button>
        <button role="tab" data-mode="heal">${S.heal}</button>
      </div>
      <div class="gx-amount" aria-live="polite"><span class="gx-amount-n">0</span></div>
      <div class="gx-types">${DMG_TYPES.map((d) => `<button data-type="${d}">${S[d]}</button>`).join("")}</div>
      <div class="gx-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0].map((k) => `<button data-k="${k}">${k}</button>`).join("")}<button class="gx-apply" data-k="ok">${S.apply}</button></div>
    </div>`
    );
    if (!el) return;
    el.classList.add("gx-pop-hp");
    placeNear(el, anchor);
    const nEl = el.querySelector(".gx-amount-n");
    const types = el.querySelector(".gx-types");
    const render = () => {
      nEl.textContent = amount || "0";
      el.dataset.mode = mode;
      types.hidden = mode !== "damage";
      el.querySelector(".gx-apply").disabled = !amount;
      el.querySelectorAll("[data-type]").forEach((b) =>
        b.classList.toggle("is-on", b.dataset.type === type)
      );
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mode) {
        mode = b.dataset.mode;
        el.querySelectorAll("[data-mode]").forEach((x) =>
          x.classList.toggle("is-on", x === b)
        );
      } else if (b.dataset.type) {
        type = type === b.dataset.type ? null : b.dataset.type;
      } else if (b.dataset.k === "⌫") {
        amount = amount.slice(0, -1);
      } else if (b.dataset.k === "ok") {
        const n = +amount;
        closePopover();
        changeHp(mode === "damage" ? -n : n, type);
        return;
      } else if (b.dataset.k !== undefined && amount.length < 3) {
        amount = (amount + b.dataset.k).replace(/^0+/, "");
      }
      render();
    });
    render();
  }
  function changeHp(delta, type) {
    const from = state.hp;
    state.hp = Math.max(0, Math.min(state.hpMax, state.hp + delta));
    emit("hp", { from, to: state.hp, delta, type });
    const label =
      delta < 0
        ? `−${-delta} ${type ? S[type].toLowerCase() : S.ofDamage} · ${state.hp}/${state.hpMax}`
        : `+${delta} ${S.healed} · ${state.hp}/${state.hpMax}`;
    toast(label, () => {
      const back = state.hp;
      state.hp = from;
      emit("hp", { from: back, to: from, delta: from - back, type: null, undo: true });
    });
  }

  /* ---------- action economy ---------- */
  function canUse(card) {
    if (!state.econ[card.kind]) return false;
    if (card.cost === "insp") return state.insp.left > 0;
    if (card.cost === 1) return state.slots[1].left > 0 || state.slots[2].left > 0;
    if (card.cost === 2) return state.slots[2].left > 0;
    return true;
  }
  function useCard(card) {
    if (!canUse(card)) return false;
    const before = JSON.parse(JSON.stringify(state));
    state.econ[card.kind] = false;
    let paid = "";
    if (card.cost === "insp") {
      state.insp.left--;
      paid = ` · ${S.insp} ${state.insp.left}/${state.insp.total}`;
    } else if (card.cost === 1 || card.cost === 2) {
      const lv = card.cost === 1 && state.slots[1].left === 0 ? 2 : card.cost;
      state.slots[lv].left--;
      paid = ` · ${S.slots} ${S.lvl} ${lv}: ${state.slots[lv].left}/${state.slots[lv].total}`;
    }
    emit("econ", { card });
    toast(`${card.name}${paid}`, () => {
      Object.assign(state, before);
      emit("econ", { undo: true });
    });
    return true;
  }
  function endTurn() {
    closePopover();
    emit("turn-end", {});
    setTimeout(
      () => {
        state.round++;
        state.econ = { action: true, bonus: true, reaction: true };
        emit("econ", { reset: true });
        emit("turn-start", { round: state.round });
      },
      reduced ? 0 : 1400
    );
  }

  /* ---------- toast with undo ---------- */
  let toastEl = null,
    toastTimer = 0;
  function toast(text, undo) {
    toastEl?.remove();
    clearTimeout(toastTimer);
    const el = h(
      `<div class="gx-toast" role="status"><span>${esc(text)}</span>${undo ? `<button>${S.undo}</button>` : ""}</div>`
    );
    document.body.append(el);
    toastEl = el;
    el.querySelector("button")?.addEventListener("click", () => {
      undo();
      el.remove();
    });
    toastTimer = setTimeout(() => {
      el.classList.add("is-leaving");
      setTimeout(() => el.remove(), 300);
    }, 4200);
  }

  function setAdvice(on) {
    state.advice = on;
    emit("advice", { on });
  }

  window.GX = {
    lang,
    S,
    CARDS,
    state,
    reduced,
    speedLabel,
    on: (fn) => listeners.add(fn),
    explain,
    popover,
    closePopover,
    hpSheet,
    changeHp,
    rollD20,
    rollExpr,
    fmtMod,
    diceIcon,
    canUse,
    useCard,
    endTurn,
    toast,
    setAdvice,
    countUp,
    esc,
    h,
  };
  document.documentElement.lang = lang;
})();
