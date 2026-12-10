// Direction C · Guida — Lyra's turn on one calm board.
// Every number comes from window.ENGINE (dump, glossary, spells, features, playbook);
// strings.js holds labels and the "tell the DM" lines. A number carries only its short name:
// a tap opens a small popover in place with its meaning and how it is built (principle 4).
// A spell, weapon, feature, condition or rule name opens the detail sheet (detail.js).
// Advice is one quiet line on the turn; a tap opens the plan, one tap turns it off for good.
(function () {
  const { lang, S, params, esc, icon, paintIcons, sidebar, tabbar } = window.SHELL;
  const E = window.ENGINE;
  const D = E.dump;
  const G = (k) => E.glossary[k][lang];
  const B = window.BUILD[lang];
  const DT = window.DETAILS;
  const DETAIL = window.DETAIL;
  const lyra = window.ROSTER.find((c) => c.id === "lyra");
  const phone = window.matchMedia("(max-width: 1023px)");

  // Advice is on by default. The player's choice is remembered; URL params only preview a state
  // and never write the setting: ?advice=off (expert mode, aliases ?planoff=1 and ?expert=1) or
  // ?advice=on (aliases ?planoff=0). An explicit ?advice wins over the aliases.
  const ADVICE_KEY = "folio.c.advice";
  const storedAdviceOff = () => {
    try {
      return localStorage.getItem(ADVICE_KEY) === "off";
    } catch {
      return false;
    }
  };
  const adviceParam = params.get("advice");
  const previewOff = adviceParam
    ? adviceParam === "off"
    : params.get("planoff") === "1" || params.get("expert") === "1";
  const previewOn = adviceParam ? adviceParam === "on" : params.get("planoff") === "0";

  const state = {
    fight: params.get("mode") !== "explore",
    hp: lyra.hp[0],
    hpMax: lyra.hp[1],
    spent: {},
    done: {},
    decl: new Set((params.get("decl") ?? "adjacent").split(",").filter(Boolean)),
    pinned: new Set(),
    hidden: new Set(),
    adviceOff: previewOn ? false : previewOff || storedAdviceOff(),
    planExpanded: params.get("plan") === "open",
  };
  function setAdvice(on) {
    state.adviceOff = !on;
    try {
      localStorage.setItem(ADVICE_KEY, on ? "on" : "off");
    } catch {
      /* private mode: the choice lasts for this visit */
    }
  }

  const RES = {
    action: { label: S.action, mark: "mark-action" },
    bonus: { label: S.bonus, mark: "mark-bonus" },
    reaction: { label: S.reaction, mark: "mark-reaction" },
    movement: { label: S.movement, mark: "mark-movement" },
  };
  const mark = (res) => `<span class="mark ${RES[res].mark}" aria-hidden="true"></span>`;
  const SKILL_AB = {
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
  const PROF_DOT = { proficient: "on", halfProficiency: "half", expertise: "exp" };
  const speedLabel = lang === "en" ? "30 ft" : "9 m";
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // "+4" / "−1" (typographic minus) to a number
  const signed = (b) => parseInt(String(b).replace("−", "-"), 10);

  // ---------- actions: names and where their detail lives ----------
  const actById = (id) => window.ACTIONS.find((x) => x.id === id);
  function actName(a) {
    if (a[lang].name) return a[lang].name;
    if (a.feature) return E.features[a.id][lang].name;
    return E.spells[a.id][lang].name;
  }
  // a spell opens its SRD entry, a basic action its rule, a weapon or feature the page's own view
  function actRef(a) {
    if (DT.spell[a.id]) return `spell:${a.id}`;
    if (a.gl) {
      const rule = `action.${a.gl.replace("base-", "")}`;
      if (DT.rule[rule]) return `rule:${rule}`;
    }
    return `act:${a.id}`;
  }
  function actForRef(ref) {
    const [kind, id] = [ref.slice(0, ref.indexOf(":")), ref.slice(ref.indexOf(":") + 1)];
    if (kind === "spell" || kind === "act") return actById(id);
    if (kind === "rule")
      return window.ACTIONS.find((a) => a.gl === `base-${id.replace("action.", "")}`);
    return null;
  }

  // ---------- board ----------
  function vital(key, value, short, extra = "", cls = "") {
    return `
      <div class="vital vital-${key} ${cls}">
        <button class="explain" type="button" data-note="${key}" aria-expanded="false">
          <span class="term-label">${esc(short)}</span>
          <span class="big num">${value}</span>
        </button>${extra}
      </div>`;
  }

  // ---------- Danno / Cura: the typed amount is the only required input ----------
  // The damage type is optional; choosing it states whether Lyra resists it (she resists nothing).
  const DMG_TYPES = Object.keys(S.dmgTypes).sort((a, b) =>
    S.dmgTypes[a][0].localeCompare(S.dmgTypes[b][0], lang)
  );
  const RESISTS = new Set();
  // where = "hero" (the sheet) or "pop" (the PF popover of the phone header); ids stay unique
  function hpControls(where) {
    const id = `hp-amount-${where}`;
    const types = DMG_TYPES.map(
      (k) => `<option value="${k}">${esc(S.dmgTypes[k][0])}</option>`
    ).join("");
    return `
      <div class="hp-actions">
        <button class="btn" type="button" data-hp="damage">${icon("minus")}${esc(S.damage)}</button>
        <button class="btn" type="button" data-hp="heal">${icon("plus")}${esc(S.heal)}</button>
      </div>
      <form class="hp-entry" data-mode="damage">
        <label class="hp-entry-label" for="${id}">${esc(S.damagePrompt)}</label>
        <div class="hp-entry-row">
          <input class="field" id="${id}" name="hp-amount" type="number" inputmode="numeric" min="0" autocomplete="off" placeholder="${esc(lang === "en" ? "e.g. 7…" : "es. 7…")}">
          <select class="field dmg-type" name="dmg-type" aria-label="${esc(S.dmgTypeLabel)}"><option value="">${esc(S.dmgTypeLabel)}</option>${types}</select>
        </div>
        <p class="hp-preview" aria-live="polite"></p>
        <p class="hp-resist"></p>
        <div class="hp-entry-btns">
          <button class="btn btn-primary" type="submit">${esc(S.apply)}</button>
          <button class="btn btn-quiet" type="button" data-hp="cancel">${esc(S.cancel)}</button>
        </div>
      </form>`;
  }
  function hpResult(form) {
    const n = parseInt(form.elements["hp-amount"].value, 10);
    if (!(n > 0)) return null;
    return form.dataset.mode === "damage"
      ? Math.max(0, state.hp - n)
      : Math.min(state.hpMax, state.hp + n);
  }
  function updateHpEntry(form) {
    const to = hpResult(form);
    form.querySelector(".hp-preview").textContent =
      to === null ? "" : S.hpAfter(state.hp, to);
    const type = form.dataset.mode === "damage" ? form.elements["dmg-type"].value : "";
    form.querySelector(".hp-resist").textContent =
      type && !RESISTS.has(type) ? S.noResistTo(S.dmgTypes[type][1]) : "";
  }
  function openHpEntry(form, mode) {
    form.dataset.mode = mode;
    form.querySelector(".hp-entry-label").textContent =
      mode === "damage" ? S.damagePrompt : S.healPrompt;
    form.classList.add("is-open");
    form.parentElement
      .querySelectorAll(".hp-actions [data-hp]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.hp === mode)));
    updateHpEntry(form);
    if (form.closest("#pop")) placePop();
  }

  function identity() {
    const pct = Math.round((state.hp / state.hpMax) * 100);
    const hpExtra = `
      <div class="hp-bar" role="img" aria-label="${state.hp} / ${state.hpMax}"><i style="width:${pct}%"></i></div>
      ${hpControls("hero")}`;
    const sc = D.spellcasting;
    return `
    <section class="identity hero" aria-labelledby="who-name" style="--hue: ${lyra.hue}">
      <div class="portrait"><img src="/docs/design/restyle-2026-12/proto/art/lyra.webp" alt="" width="240" height="360" fetchpriority="high"></div>
      <div class="who">
        <h1 id="who-name" translate="no">Lyra Voss</h1>
        <p class="class-line">${esc(S.classLine)}</p>
        <p class="status"><span class="live desk-only" aria-hidden="true"></span><span class="desk-only">${esc(state.fight ? S.fightNow : S.exploreNow)}</span><span class="sep desk-only" aria-hidden="true">/</span>${esc(S.campaign)}</p>
      </div>
      <div class="vitals">
        ${vital("hp", `${state.hp}<small> / ${state.hpMax}</small>`, S.hpShort, hpExtra)}
        ${vital("ac", D.vitals.acEffective, S.acShort)}
        ${vital("init", `+${D.vitals.initiative}`, S.initShort)}
        ${vital("speed", speedLabel, S.speedShort)}
        ${vital("dc", sc.saveDC, S.dcShort, "", "fight-only")}
        ${vital("spellAtk", `+${sc.attackBonus}`, S.spellAtkShort, "", "fight-only")}
        ${vital("prof", `+${D.proficiencyBonus}`, S.profShort, "", "fight-only")}
      </div>
    </section>`;
  }

  function turn() {
    const res = ["action", "bonus", "reaction", "movement"]
      .map((k) => {
        const spent = state.spent[k];
        const st = k === "movement" ? speedLabel : spent ? S.used : S.available;
        return `<div class="res ${spent ? "is-spent" : ""}" data-res="${k}">
        <button class="explain" type="button" data-note="res:${k}" aria-expanded="false">${mark(k)}
          <span class="res-text"><span class="res-name">${esc(RES[k].label)}</span><span class="res-state">${esc(st)}</span></span>
        </button></div>`;
      })
      .join("");
    return `
    <section class="section turn-section" id="turn-section" aria-labelledby="turn-title">
      <div class="section-head">
        <h2 id="turn-title">${esc(S.turnTitle)}</h2>
        <span class="head-end"><button class="btn btn-quiet" type="button" id="reset-turn">${icon("rotate-ccw")}${esc(S.resetTurn)}</button></span>
      </div>
      <div class="turn-strip" role="group" aria-label="${esc(S.turnTitle)}">${res}</div>
      ${dmKnow()}
      ${plan()}
      ${actions()}
    </section>`;
  }

  function dmKnow() {
    const item = (key, label, extra = "") =>
      `<li><button class="term" type="button" data-note="${key}" aria-expanded="false">${esc(label)}</button>${extra}</li>`;
    return `<div class="dm-know" role="group" aria-labelledby="dm-know-title">
      <h3 id="dm-know-title">${icon("megaphone")}${esc(S.dmKnowTitle)}</h3>
      <ul>
        ${item("dm:resist", S.dmResist)}
        ${item("dm:fey", S.dmFey, `<span class="dm-sub">${DETAIL.linkify(S.dmFeyShort, "", false)}</span>`)}
        ${item("res:reaction", state.spent.reaction ? `${S.reaction}: ${S.used}` : S.dmReaction)}
        ${item("dm:conc", S.dmConc)}
      </ul>
    </div>`;
  }

  // Declarations the app cannot see (TASKS addendum): each one selects engine playbook steps.
  const DECL_STEPS = {
    adjacent: ["action:default-attack", "reaction:opportunity-attack"],
    allyDown: ["bonus:heal-ally-down"],
    far: ["movement:position"],
    grouped: ["action:area-when-grouped"],
  };
  const GENERAL_STEPS = ["action:control-tough-foe"];
  const STEP_ACT = {
    "movement:position": "dash",
    "action:area-when-grouped": "thunderwave",
    "action:control-tough-foe": "charm-person",
    "action:default-attack": "dagger",
    "bonus:heal-ally-down": "healing-word",
    "reaction:opportunity-attack": "opportunity-attack",
  };
  function planMoves() {
    const ready = E.playbook[lang].filter((p) => p.status === "ready");
    const byId = Object.fromEntries(ready.map((p) => [p.stepId, p]));
    const picked = [];
    Object.keys(DECL_STEPS).forEach((d) => {
      if (state.decl.has(d))
        DECL_STEPS[d].forEach(
          (id) => byId[id] && picked.push({ step: byId[id], decl: d })
        );
    });
    GENERAL_STEPS.forEach(
      (id) => byId[id] && picked.push({ step: byId[id], decl: null })
    );
    const visible = picked.filter((m) => !state.hidden.has(m.step.stepId));
    visible.sort(
      (a, b) => state.pinned.has(b.step.stepId) - state.pinned.has(a.step.stepId)
    );
    return { moves: visible.slice(0, 3), hiddenCount: picked.length - visible.length };
  }

  function stepTarget(step) {
    return step.stepId === "movement:position"
      ? { note: "res:movement" }
      : { detail: actRef(actById(STEP_ACT[step.stepId])) };
  }
  function move({ step, decl }) {
    const a = actById(STEP_ACT[step.stepId]);
    const effect = step.stepId === "movement:position" ? S.movementClause : a[lang].ctx;
    const pinned = state.pinned.has(step.stepId);
    const say =
      step.stepId !== "movement:position" && a[lang].say
        ? `<p class="move-say">${icon("message-square-quote")}<span><b>${esc(S.sayToDm)}:</b> ${esc(a[lang].say)}</span></p>`
        : "";
    const tg = stepTarget(step);
    const attr = tg.note
      ? `data-note="${tg.note}" aria-expanded="false"`
      : `data-detail="${tg.detail}"`;
    return `<li class="move ${pinned ? "is-pinned" : ""}">
      <span class="thumb thumb-lg"><img src="${a.art}" alt="" width="48" height="48" loading="lazy"></span>
      <div class="move-body">
        <h4>${mark(step.shape)}${esc(decl ? S.decl[decl] : S.alwaysUseful)}</h4>
        <p class="plan-do">${esc(step.before)}<button class="term" type="button" ${attr}>${esc(step.strong)}</button>${esc(step.after)}</p>
        <ul class="reasons">${step.why ? `<li>${esc(step.why)}</li>` : ""}<li>${esc(effect)}</li></ul>
        ${say}
      </div>
      <div class="move-tools">
        <button class="icon-btn" type="button" data-pin="${step.stepId}" aria-pressed="${pinned}" aria-label="${esc(pinned ? S.unpin : S.pin)}" title="${esc(pinned ? S.unpin : S.pin)}">${icon(pinned ? "pin-off" : "pin")}</button>
        <button class="icon-btn" type="button" data-hide="${step.stepId}" aria-label="${esc(S.hideTip)}" title="${esc(S.hideTip)}">${icon("eye-off")}</button>
      </div>
    </li>`;
  }

  // One quiet line; the plan opens under it. With advice off nothing of it is rendered.
  function plan() {
    if (state.adviceOff) return "";
    const { moves, hiddenCount } = planMoves();
    const first = moves[0] && moves[0].step;
    const line = first
      ? `${first.before}${first.strong}${first.after}`.replace(/\.$/, "")
      : S.planOpen;
    const open = state.planExpanded;
    const chips = Object.keys(DECL_STEPS)
      .map(
        (d) =>
          `<button class="decl" type="button" data-decl="${d}" aria-pressed="${state.decl.has(d)}">${icon(state.decl.has(d) ? "check" : "plus")}${esc(S.decl[d])}</button>`
      )
      .join("");
    const body = open
      ? `<div class="plan-body" id="plan-body">
          <div class="decl-block" role="group" aria-labelledby="decl-title">
            <p class="decl-title" id="decl-title">${esc(S.declTitle)}</p>
            <div class="decl-row">${chips}</div>
          </div>
          <ol class="moves" aria-label="${esc(S.tip)}">${moves.map(move).join("")}</ol>
          <p class="plan-foot">${hiddenCount ? `<span>${esc(S.hiddenTips(hiddenCount))} · <button class="link-btn" type="button" id="show-hidden">${esc(S.showHidden)}</button></span>` : ""}<button class="btn btn-quiet" type="button" data-advice-off>${icon("power")}${esc(S.adviceOff)}</button></p>
        </div>`
      : "";
    return `
      <div class="plan ${open ? "is-open" : ""}" id="plan">
        <div class="tip-line">
          <button class="tip-open" type="button" id="plan-toggle" aria-expanded="${open}" aria-controls="plan-body" aria-label="${esc(open ? S.planClose : S.planOpen)}: ${esc(line)}">
            ${icon("compass", "tip-icon")}<span class="tip-text"><b>${esc(S.tip)}:</b> ${esc(line)}</span>${icon("chevron-down", "tip-chev")}
          </button>
          <button class="icon-btn tip-off" type="button" data-advice-off aria-label="${esc(S.adviceOff)}" title="${esc(S.adviceOff)}">${icon("x")}</button>
        </div>
        ${body}
      </div>`;
  }

  function row(a) {
    const done = state.done[a.id];
    return `<li class="row ${done ? "is-done" : ""}" data-act="${a.id}">
      <button class="explain" type="button" data-detail="${actRef(a)}">
        <span class="thumb"><img src="${a.art}" alt="" width="40" height="40" loading="lazy"></span>
        <span class="row-text"><span class="row-name">${esc(actName(a))}</span><span class="row-ctx">${esc(a[lang].ctx)}</span></span>
      </button>
      <button class="check" type="button" data-check="${a.id}" aria-pressed="${!!done}" aria-label="${esc(S.markUsed)}: ${esc(actName(a))}"><span class="ring">${icon("check")}</span></button>
    </li>`;
  }

  function actions() {
    const A = window.ACTIONS;
    const by = (res, group) =>
      A.filter((a) => a.res === res && (!group || a.group === group));
    const head = (res, title, n) =>
      `<div class="group-head">${mark(res)}<h3>${esc(title)}</h3><span class="count">${n}</span></div>`;
    return `
      <div class="group" id="group-action">
        ${head("action", S.groupAction, by("action").length)}
        <p class="subgroup">${esc(S.groupAttacks)}</p>
        <ul class="rows rows-act">${by("action", "attacks").map(row).join("")}</ul>
        <p class="subgroup">${esc(S.groupSpells)}</p>
        <ul class="rows rows-act">${by("action", "spells").map(row).join("")}</ul>
        <p class="subgroup">${esc(S.groupBasics)}</p>
        <ul class="rows rows-basic">${by("action", "basics").map(row).join("")}</ul>
      </div>
      <div class="group">
        ${head("bonus", S.groupBonus, by("bonus").length)}
        <ul class="rows rows-act">${by("bonus").map(row).join("")}</ul>
      </div>
      <div class="group">
        ${head("reaction", S.groupReaction, by("reaction").length)}
        <ul class="rows rows-act">${by("reaction").map(row).join("")}</ul>
      </div>`;
  }

  function abilities() {
    const cells = Object.entries(D.abilities)
      .map(([k, v]) => {
        const sv = D.saves[k];
        return `<div class="ability">
        <button class="explain" type="button" data-note="ab:${k}" aria-expanded="false">
          <span class="ab-name term-label">${esc(S.abil[k][0])}</span>
          <span class="ab-mod num">${v.mod}</span>
          <span class="ab-save"><span class="pdot ${sv.proficient ? "on" : ""}" aria-hidden="true"></span>${esc(S.save)} <b class="num">${sv.bonus}</b>${sv.proficient ? `<span class="visually-hidden">, ${esc(S.proficient)}</span>` : ""}</span>
        </button>
      </div>`;
      })
      .join("");
    return `
    <section class="section" aria-labelledby="ab-title">
      <div class="section-head"><h2 id="ab-title">${esc(S.abilitiesTitle)}</h2></div>
      <div class="abilities">${cells}</div>
    </section>`;
  }

  function skills() {
    const list = Object.entries(D.skills)
      .map(([k, v]) => ({ k, v, name: S.skills[k][0], ab: S.skills[k][1] }))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
    const items = list
      .map(
        ({ k, v, name, ab }) => `
      <button class="skill explain" type="button" data-note="sk:${k}" aria-expanded="false">
        <span class="pdot ${PROF_DOT[v.proficiency] || ""}" aria-hidden="true"></span>
        <span class="skill-name">${esc(name)}</span><span class="skill-ab">${esc(ab)}</span><span class="skill-bonus num">${v.bonus}</span>
      </button>`
      )
      .join("");
    const pas = Object.entries(D.passives)
      .map(
        ([k, n]) =>
          `<span><button class="term" type="button" data-note="passive" aria-expanded="false">${esc(S.passives[k])}</button><b class="num">${n}</b></span>`
      )
      .join("");
    return `
    <section class="section" aria-labelledby="sk-title">
      <div class="section-head"><h2 id="sk-title">${esc(S.skillsTitle)}</h2></div>
      <div class="skills">${items}</div>
      <p class="legend"><span><span class="pdot on"></span>${esc(S.legendProf)}</span><span><span class="pdot half"></span>${esc(S.legendHalf)}</span><span><span class="pdot exp"></span>${esc(S.legendExp)}</span></p>
      <p class="passives">${pas}</p>
    </section>`;
  }

  function magic() {
    const pips = (n, max, cls = "") =>
      `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<span class="pip ${cls} ${i < n ? "" : "spent"}"></span>`).join("")}</span>`;
    const tracker = (key, name, n, max, cls) => `
      <div class="tracker"><button class="explain" type="button" data-note="${key}" aria-expanded="false">
        <span class="tracker-text"><span class="tracker-name term-label">${esc(name)}</span><span class="tracker-state">${esc(S.ofLeft(n, max))}</span></span>
        ${pips(n, max, cls)}
      </button></div>`;
    const slots = D.spellcasting.slots;
    const bi = D.trackers.find((t) => t.id === "bard-bardic-inspiration");
    const sc = D.spellcasting;
    return `
    <section class="section" aria-labelledby="mg-title">
      <div class="section-head"><h2 id="mg-title">${esc(S.magicTitle)}</h2></div>
      <div class="magic-numbers section-magic-numbers">
        ${vital("dc", sc.saveDC, S.dcShort)}
        ${vital("spellAtk", `+${sc.attackBonus}`, S.spellAtkShort)}
        ${vital("prof", `+${D.proficiencyBonus}`, S.profShort)}
      </div>
      <div class="trackers">
        ${tracker("slots1", S.slots1, 3, slots[0].total)}
        ${tracker("slots2", S.slots2, 2, slots[1].total)}
        ${tracker("bardic", S.bardic, 2, bi.max, "pip-diamond")}
        ${tracker("detect", S.detectMagic, 1, 1)}
      </div>
    </section>`;
  }

  function adviceSwitch(id) {
    return `<label class="switch"><input type="checkbox" id="${id}" data-advice-switch ${state.adviceOff ? "" : "checked"}><span class="switch-track" aria-hidden="true"></span>${esc(S.advice)}</label>`;
  }

  function phoneHead() {
    const pct = Math.round((state.hp / state.hpMax) * 100);
    const chips = Object.entries(D.saves)
      .map(
        ([k, v]) => `
      <button class="sv-chip ${v.proficient ? "is-prof" : ""}" type="button" data-note="sv:${k}" aria-expanded="false" aria-label="${esc(S.savingThrowOn(S.abil[k][0]))} ${v.bonus}">
        <span class="sv-ab">${esc(S.abil[k][1])}</span><b class="num">${v.bonus}</b>
      </button>`
      )
      .join("");
    return `<header class="phone-head" id="phone-head">
      <div class="ph-row">
        <a class="back" href="${window.SHELL.withLang("roster.html")}" aria-label="${esc(S.back)}">${icon("chevron-left")}</a>
        <div class="ph-top">
          <span class="ph-id"><span class="ph-status">${state.fight ? '<span class="live" aria-hidden="true"></span>' : ""}${esc(state.fight ? S.fightShort : S.exploreShort)}</span><span class="ph-sub">${esc(S.campaign)}</span></span>
        </div>
        <div class="ph-cond" aria-hidden="true">
          <span class="mini"><img src="/docs/design/restyle-2026-12/proto/art/lyra.webp" alt="" width="32" height="40"></span>
          <span class="ph-id"><span class="ph-name" translate="no">Lyra Voss</span><span class="ph-sub">${esc(state.fight ? `${S.turnSub.split(" · ")[0]} · ${S.turnTitle.toLowerCase()}` : S.exploreShort)}</span></span>
          <span class="ph-stats">
            <button class="explain ph-stat" type="button" data-note="hp" aria-expanded="false" tabindex="-1">${esc(S.hpShort)}<b class="num">${state.hp}/${state.hpMax}</b><span class="ph-hpbar"><i style="width:${pct}%"></i></span></button>
            <button class="explain ph-stat" type="button" data-note="ac" aria-expanded="false" tabindex="-1">${esc(S.acShort)}<b class="num">${D.vitals.acEffective}</b></button>
          </span>
        </div>
      </div>
      <div class="sv-rail" role="group" aria-label="${esc(S.savesTitle)}"><span class="sv-label">${esc(S.save)}</span>${chips}</div>
    </header>`;
  }

  // ---------- desktop right column: the rolls the DM asks for most, at a glance ----------
  const FREQUENT = [
    "perception",
    "stealth",
    "insight",
    "persuasion",
    "investigation",
    "athletics",
  ];
  function glance() {
    const saves = Object.entries(D.saves)
      .map(
        ([k, v]) => `
      <button class="mn-save ${v.proficient ? "is-prof" : ""}" type="button" data-note="sv:${k}" aria-expanded="false">
        <span class="mn-ab">${esc(S.abil[k][0])}</span><b class="num">${v.bonus}</b>
      </button>`
      )
      .join("");
    const skills = FREQUENT.map(
      (k) => `
      <button class="mn-skill" type="button" data-note="sk:${k}" aria-expanded="false">
        <span class="pdot ${PROF_DOT[D.skills[k].proficiency] || ""}" aria-hidden="true"></span>
        <span class="mn-skill-name">${esc(S.skills[k][0])}</span><span class="skill-ab">${esc(S.skills[k][1])}</span><b class="num">${D.skills[k].bonus}</b>
      </button>`
    ).join("");
    return `
    <section class="mynum" aria-labelledby="mn-title">
      <div class="mn-head"><h2 id="mn-title">${esc(S.myNumberTitle)}</h2></div>
      <div class="mn-block"><h3>${esc(S.savesTitle)}</h3><div class="mn-saves">${saves}</div></div>
      <div class="mn-block"><h3>${esc(S.frequentTitle)}</h3><div class="mn-skills">${skills}</div>
        <p class="mn-foot"><span>${esc(S.passives.perception)} <b class="num">${D.passives.perception}</b></span><a href="#sk-title">${esc(S.allSkills)}</a></p></div>
    </section>`;
  }

  function render() {
    // in a fight the hero folds into a compact header so the turn sits on the first screen
    document.body.classList.toggle("in-fight", state.fight);
    document.getElementById("app").innerHTML = `
      <a class="skip" href="#board">${esc(lang === "en" ? "Skip to the sheet" : "Vai alla scheda")}</a>
      ${sidebar("play")}
      <div class="main">
        <header class="topbar">
          <nav class="crumbs" aria-label="breadcrumb"><a href="${window.SHELL.withLang("roster.html")}">${esc(S.navCharacters)}</a>${icon("chevron-right")}<strong>Lyra Voss</strong></nav>
          <div class="topbar-end">${adviceSwitch("advice")}</div>
        </header>
        <div class="page">
          <main class="board" id="board" tabindex="-1">
            ${phoneHead()}
            ${identity()}
            ${state.fight ? turn() : ""}
            ${abilities()}
            ${skills()}
            ${magic()}
            <div class="phone-settings">${adviceSwitch("advice-phone")}</div>
          </main>
          <aside class="notes" aria-labelledby="mn-title">${glance()}</aside>
        </div>
      </div>
      ${tabbar()}
      <div class="pop" id="pop" role="dialog" aria-modal="false" aria-labelledby="pop-title" hidden></div>`;
    paintIcons();
    watchHeader();
  }

  // phone: the header shows the portrait and HP only once the identity has scrolled away
  let headerObserver;
  function watchHeader() {
    if (headerObserver) headerObserver.disconnect();
    const head = document.getElementById("phone-head"),
      who = document.getElementById("who-name");
    if (!head || !who) return;
    const setCond = (cond) => {
      head.classList.toggle("is-condensed", cond);
      head.querySelector(".ph-cond").setAttribute("aria-hidden", String(!cond));
      head
        .querySelectorAll(".ph-cond button")
        .forEach((b) => (b.tabIndex = cond ? 0 : -1));
    };
    if (state.fight && phone.matches) return setCond(true);
    headerObserver = new IntersectionObserver(
      ([e]) => setCond(!e.isIntersecting && e.boundingClientRect.top < 120),
      { rootMargin: "-112px 0px 0px 0px" }
    );
    headerObserver.observe(who);
  }

  // ---------- popover content: the meaning, then how Lyra's number is built ----------
  function buildTable(b, title = S.howBuilt) {
    if (!b) return "";
    return `<div class="build"><h3>${esc(title)}</h3>
      ${b.rows.map(([l, v]) => `<div class="build-row"><span>${esc(l)}</span><span>${esc(v)}</span></div>`).join("")}
      <div class="build-row build-total"><span>${esc(b.total[0])}</span><span>${esc(b.total[1])}</span></div></div>`;
  }
  function say(line) {
    return `<div class="say"><p class="say-label">${icon("message-square-quote")}${esc(S.sayToDm)}</p><p class="say-line">${esc(line)}</p></div>`;
  }
  // the d20 the player rolled at the table: the sum is what they tell the DM
  // (an attack says "to hit"; a save or check says only the total)
  function rolled(hit, kind = "attack") {
    const pre = params.get("roll") || "";
    const result = kind === "attack" ? S.rolledResult : S.rolledTotal;
    const out = pre ? result(Number(pre) + hit) : "";
    return `<div class="rolled"><label for="roll-in">${esc(S.rolledLabel)}</label>
      <div class="rolled-row"><input class="field" id="roll-in" name="d20-roll" type="number" inputmode="numeric" min="1" max="20" placeholder="${esc(S.rolledPlaceholder)}" value="${esc(pre)}" data-hit="${hit}" data-kind="${kind}" autocomplete="off"><span class="rolled-out" id="roll-out">${esc(out)}</span></div></div>`;
  }

  function noteFor(key) {
    const sc = D.spellcasting;
    const simple = {
      hp: [S.hpTerm, `${state.hp} / ${state.hpMax}`, G("hitPoints"), B.hp],
      ac: [S.acTerm, D.vitals.acEffective, G("armorClass"), B.ac],
      init: [S.initTerm, `+${D.vitals.initiative}`, G("initiative"), B.init],
      speed: [S.speedTerm, speedLabel, G("speed"), B.speed],
      dc: [S.dcTerm, sc.saveDC, G("spellSaveDc"), B.dc],
      spellAtk: [S.spellAtkTerm, `+${sc.attackBonus}`, G("spellAttack"), B.spellAtk],
      prof: [S.profTerm, `+${D.proficiencyBonus}`, G("proficiencyBonus"), B.prof],
    };
    if (simple[key]) {
      const [t, v, body, b] = simple[key];
      const extra =
        key === "ac" ? say(lang === "en" ? "My AC is 13." : "La mia CA è 13.") : "";
      // phone: in a fight the sheet's Danno / Cura are off screen, so the PF popover holds them
      const lead =
        key === "hp" && phone.matches && state.fight
          ? `<div class="pop-hp">${hpControls("pop")}</div>`
          : "";
      return { title: t, value: v, body, lead, html: buildTable(b) + extra };
    }
    if (key === "dm:resist")
      return {
        title: S.dmResist,
        value: "",
        body: S.dmResistBody,
        html: say(lang === "en" ? "I have no resistances." : "Non ho resistenze."),
      };
    if (key === "dm:fey")
      return {
        title: S.dmFey,
        value: "",
        body: S.dmFeyBody,
        html: say(
          lang === "en"
            ? "I have Advantage on saves against being Charmed."
            : "Ho Vantaggio ai TS contro l'essere Affascinata."
        ),
      };
    if (key === "dm:conc")
      return { title: S.dmConc, value: "", body: G("concentration"), html: "" };
    if (key.startsWith("res:")) {
      const k = key.slice(4);
      const body = {
        action:
          lang === "en"
            ? "Your main move this turn: attack, cast a spell, or a basic action such as Dodge. One per turn."
            : "La tua mossa principale del turno: attaccare, lanciare un incantesimo o un'azione di base come Schivata. Una per turno.",
        bonus: G("bonusAction"),
        reaction: G("reaction"),
        movement: G("speed"),
      }[k];
      return {
        title: RES[k].label,
        value: k === "movement" ? speedLabel : "",
        kind: k,
        body,
        html: `<p class="note-meta"><span><b>${esc(state.spent[k] ? S.used : S.available)}</b></span></p>`,
      };
    }
    if (key.startsWith("ab:")) {
      const k = key.slice(3);
      const v = D.abilities[k],
        sv = D.saves[k];
      const rows = [
        [lang === "en" ? "Score" : "Punteggio", String(v.score)],
        [lang === "en" ? "Modifier, added to rolls" : "Modificatore, da sommare", v.mod],
      ];
      rows.push(
        sv.proficient
          ? [
              `${S.saveTerm}: ${v.mod} + ${lang === "en" ? "proficiency" : "competenza"} +2`,
              sv.bonus,
            ]
          : [S.saveTerm, sv.bonus]
      );
      return {
        title: S.abil[k][0],
        value: v.mod,
        body: `${cap(S.abil[k][2])}. ${G("abilityScores")}`,
        html: buildTable({ rows: rows.slice(0, -1), total: rows[rows.length - 1] }),
      };
    }
    if (key.startsWith("sv:")) {
      const k = key.slice(3),
        v = D.abilities[k],
        sv = D.saves[k];
      const rows = [[S.abil[k][0], v.mod]];
      if (sv.proficient)
        rows.push([
          lang === "en"
            ? "Proficiency (bard saves: DEX, CHA)"
            : "Competenza (TS del bardo: DES, CAR)",
          `+${D.proficiencyBonus}`,
        ]);
      return {
        title: S.savingThrowOn(S.abil[k][0]),
        value: sv.bonus,
        body: G("savingThrow"),
        html:
          say(S.rollLine(sv.bonus)) +
          rolled(signed(sv.bonus), "check") +
          buildTable({ rows, total: [S.save, sv.bonus] }),
      };
    }
    if (key.startsWith("sk:")) {
      const k = key.slice(3),
        v = D.skills[k],
        ab = SKILL_AB[k];
      const mod = D.abilities[ab].mod;
      const diff =
        parseInt(v.bonus.replace("−", "-"), 10) - parseInt(mod.replace("−", "-"), 10);
      const pl = {
        proficient: lang === "en" ? "Proficiency" : "Competenza",
        halfProficiency:
          lang === "en"
            ? "Jack of All Trades: half proficiency, rounded down"
            : "Factotum: metà competenza, per difetto",
        expertise:
          lang === "en"
            ? "Expertise, proficiency doubled"
            : "Maestria, competenza doppia",
      }[v.proficiency];
      const rows = [[S.abil[ab][0], mod]];
      if (diff) rows.push([pl, `+${diff}`]);
      return {
        title: S.skills[k][0],
        value: v.bonus,
        body: G("skillCheck"),
        html:
          say(S.rollLine(v.bonus)) +
          rolled(signed(v.bonus), "check") +
          buildTable({ rows, total: [S.skills[k][0], v.bonus] }),
      };
    }
    if (key === "passive")
      return {
        title: S.passivesTitle,
        value: "",
        body: G("passiveScore"),
        html: buildTable({
          rows: [
            ["10", ""],
            [S.skills.perception[0], "+3"],
          ],
          total: [S.passives.perception, String(D.passives.perception)],
        }),
      };
    if (key === "slots1" || key === "slots2") {
      const lv = key === "slots1" ? 0 : 1,
        n = lv ? 2 : 3;
      return {
        title: lv ? S.slots2 : S.slots1,
        value: `${n}/${D.spellcasting.slots[lv].total}`,
        body: `${G("spellSlot")} ${G("cantrip")}`,
        html: "",
      };
    }
    if (key === "bardic")
      return {
        title: S.bardic,
        value: "2/3",
        kind: "bonus",
        body:
          lang === "it"
            ? E.features["bard-bardic-inspiration"].it.gist
            : actById("bard-bardic-inspiration").en.gist,
        html: "",
      };
    if (key === "detect")
      return {
        title: S.detectMagic,
        value: "1/1",
        body:
          lang === "en"
            ? "Once per long rest you can cast Detect Magic without a spell slot, thanks to your elven lineage."
            : "Una volta per riposo lungo puoi lanciare Individuazione del Magico senza slot, grazie alla tua stirpe elfica.",
        html: "",
      };
    return null;
  }

  // ---------- the popover: small, anchored to the number, closed by a tap outside ----------
  let popKey = null,
    popTrigger = null;
  function popHtml(n) {
    const kind = n.kind
      ? `<p class="note-kind">${mark(n.kind)}${esc(RES[n.kind].label)}</p>`
      : "";
    return `
      <div class="note-head">
        <h2 class="note-title" id="pop-title">${esc(n.title)}</h2>
        ${n.value !== "" ? `<span class="note-value num">${n.value}</span>` : ""}
        <button class="note-close" type="button" data-pop-close aria-label="${esc(S.close)}">${icon("x")}</button>
      </div>
      ${kind}
      ${n.lead || ""}
      ${n.body ? `<p class="note-body">${DETAIL.linkify(n.body, "", false)}</p>` : ""}
      ${n.html || ""}`;
  }
  function openPop(key, trigger) {
    const n = noteFor(key);
    if (!n) return;
    closePop(false);
    popKey = key;
    // the first trigger that is actually rendered (the phone header holds hidden twins on desktop)
    popTrigger =
      trigger ||
      [...document.querySelectorAll(`[data-note="${CSS.escape(key)}"]`)].find(
        (el) => el.getClientRects().length
      );
    if (!popTrigger) return;
    popTrigger.setAttribute("aria-expanded", "true");
    const pop = document.getElementById("pop");
    pop.innerHTML = popHtml(n);
    pop.hidden = false;
    paintIcons();
    placePop();
    requestAnimationFrame(() => pop.classList.add("is-open"));
  }
  function placePop() {
    const pop = document.getElementById("pop");
    const t = popTrigger.getBoundingClientRect();
    const vw = document.documentElement.clientWidth,
      vh = window.innerHeight;
    const w = pop.offsetWidth,
      h = pop.offsetHeight;
    const left = Math.min(Math.max(12, t.left + t.width / 2 - w / 2), vw - w - 12);
    const below = t.bottom + 10 + h < vh - (phone.matches ? 72 : 12) || t.top < h + 20;
    const top = below ? t.bottom + 10 : t.top - h - 10;
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${top + window.scrollY}px`;
    pop.style.setProperty(
      "--caret-x",
      `${Math.min(Math.max(16, t.left + t.width / 2 - left), w - 16)}px`
    );
    pop.classList.toggle("is-above", !below);
  }
  function closePop(restoreFocus = true) {
    const pop = document.getElementById("pop");
    if (!pop || pop.hidden) return;
    if (popTrigger) popTrigger.setAttribute("aria-expanded", "false");
    pop.classList.remove("is-open");
    pop.hidden = true;
    if (restoreFocus && popTrigger) popTrigger.focus({ preventScroll: true });
    popKey = null;
    popTrigger = null;
  }

  // ---------- detail-sheet hooks: weapons, features, skills, and Lyra's own numbers ----------
  // «Prova anche» phrases are suggestions: shown only with advice on.
  Object.defineProperty(DETAIL.hooks, "rollMode", { get: () => !state.adviceOff });
  DETAIL.hooks.ruleText = (id) => {
    const k = `base-${id.replace("action.", "")}`;
    return E.glossary[k] ? G(k) : "";
  };
  DETAIL.hooks.extra = (ref) => {
    const a = actForRef(ref);
    if (!a || (!a[lang].say && !a.hit)) return "";
    return `<section class="dt-sec dt-mine">${a[lang].say ? say(a[lang].say) : ""}${a.hit ? rolled(a.hit) : ""}</section>`;
  };
  DETAIL.hooks.build.act = (id) => {
    const a = actById(id);
    if (!a) return null;
    const L = S.detail;
    const ref = `act:${id}`;
    const feature = a.feature && E.features[id][lang];
    // EN feature text is the full rule: its first sentence is the short form
    const gist = actGist(a);
    const short = feature && lang === "en" ? gist.split(/(?<=\.)\s/)[0] : gist;
    const full =
      feature && lang === "en" && short !== gist
        ? `<p>${DETAIL.linkify(gist, ref)}</p>`
        : "";
    const built = a[lang].build
      ? buildTable({ rows: a[lang].build, total: a[lang].total })
      : "";
    const mine = DETAIL.hooks.extra(ref).replace(/<\/section>$/, `${built}</section>`);
    return {
      ref,
      kind: a.feature ? L.kinds.feature : L.kinds.weapon,
      title: actName(a),
      chips: [RES[a.res].label, ...a[lang].ctx.split(" · ").slice(a.feature ? 0 : 1)],
      brief: `<p>${DETAIL.linkify(short, ref)}</p>`,
      mine: mine || (built ? `<section class="dt-sec dt-mine">${built}</section>` : ""),
      full,
      lore: true,
    };
  };
  function actGist(a) {
    if (a.gl) return G(a.gl);
    if (a[lang].gist) return a[lang].gist;
    if (a.feature) return E.features[a.id][lang].gist;
    return E.spells[a.id][lang].gist;
  }
  DETAIL.hooks.build.sk = (k) => {
    if (!D.skills[k]) return null;
    const n = noteFor(`sk:${k}`);
    return {
      ref: `sk:${k}`,
      kind: S.detail.kinds.check,
      title: n.title,
      chips: [S.abil[SKILL_AB[k]][0], n.value],
      brief: `<p>${esc(n.body)}</p>`,
      mine: `<section class="dt-sec dt-mine">${n.html}</section>`,
      full: "",
      lore: false,
    };
  };
  DETAIL.hooks.searchItems = () =>
    window.ACTIONS.filter((a) => !DT.spell[a.id] && actRef(a).startsWith("act:")).map(
      (a) => ({
        ref: actRef(a),
        name: actName(a),
        kind: a.feature ? S.detail.kinds.feature : S.detail.kinds.weapon,
      })
    );
  const fold = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  DETAIL.hooks.intents = (query) => {
    const q = fold(query.trim());
    if (!q) return [];
    const hit = window.INTENTS.find((i) => i.words.some((w) => q.includes(w)));
    const keys = new Set(hit ? hit.skills : []);
    Object.keys(D.skills).forEach((k) => fold(S.skills[k][0]).includes(q) && keys.add(k));
    return [...keys].map((k) => ({
      ref: `sk:${k}`,
      name: S.skills[k][0],
      kind: S.abil[SKILL_AB[k]][1],
      value: D.skills[k].bonus,
      say: S.rollLine(D.skills[k].bonus),
    }));
  };

  // ---------- logging with one-tap undo ----------
  let toastTimer, undoFn;
  function toast(text, undo) {
    const el = document.getElementById("toast");
    document.getElementById("toast-text").textContent = text;
    document.getElementById("toast-undo").textContent = S.undo;
    undoFn = undo;
    el.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-open"), 6000);
  }
  function toggleDone(id) {
    const a = actById(id);
    const was = !!state.done[id];
    const prevSpent = state.spent[a.res];
    state.done[id] = !was;
    if (!was) state.spent[a.res] = true;
    rerender();
    if (!was)
      toast(`${S.loggedPrefix} ${actName(a)} · ${RES[a.res].label}`, () => {
        state.done[id] = false;
        state.spent[a.res] = prevSpent;
        rerender();
      });
  }
  function rerender() {
    const y = window.scrollY;
    closePop(false);
    render();
    window.scrollTo(0, y);
  }
  function adviceOff() {
    setAdvice(false);
    rerender();
    toast(S.adviceOffDone, () => {
      setAdvice(true);
      rerender();
    });
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest(
      "[data-note],[data-pop-close],[data-check],[data-hp],#plan-toggle,#show-hidden,[data-decl],[data-pin],[data-hide],[data-advice-off],#reset-turn,#toast-undo,[data-detail],[data-detail-push]"
    );
    // a tap outside the popover closes it; a name inside it opens the detail sheet
    if (popKey && (!e.target.closest("#pop") || (t && t.matches("[data-detail]")))) {
      if (!(t && t.matches("[data-note]"))) closePop(false);
    }
    if (!t || t.matches("[data-detail],[data-detail-push]")) return;
    if (t.matches("[data-pop-close]")) return closePop();
    if (t.matches("[data-note]")) {
      const k = t.dataset.note;
      if (popKey === k) return closePop();
      return openPop(k, t);
    }
    if (t.matches("[data-decl]")) {
      const d = t.dataset.decl;
      state.decl.has(d) ? state.decl.delete(d) : state.decl.add(d);
      return rerender();
    }
    if (t.matches("[data-pin]")) {
      const id = t.dataset.pin;
      state.pinned.has(id) ? state.pinned.delete(id) : state.pinned.add(id);
      return rerender();
    }
    if (t.matches("[data-hide]")) {
      state.hidden.add(t.dataset.hide);
      return rerender();
    }
    if (t.id === "show-hidden") {
      state.hidden.clear();
      return rerender();
    }
    if (t.matches("[data-advice-off]")) return adviceOff();
    if (t.id === "plan-toggle") {
      state.planExpanded = !state.planExpanded;
      rerender();
      return document.getElementById("plan-toggle").focus({ preventScroll: true });
    }
    if (t.matches("[data-check]")) return toggleDone(t.dataset.check);
    if (t.id === "reset-turn") {
      state.spent = {};
      state.done = {};
      state.decl.clear();
      return rerender();
    }
    if (t.id === "toast-undo") {
      if (undoFn) undoFn();
      document.getElementById("toast").classList.remove("is-open");
      return;
    }
    if (t.matches("[data-hp]")) {
      if (t.dataset.hp === "cancel") {
        const f = t.closest(".hp-entry");
        f.classList.remove("is-open");
        f.parentElement
          .querySelectorAll(".hp-actions [data-hp]")
          .forEach((b) => b.removeAttribute("aria-pressed"));
        return f.closest("#pop") && placePop();
      }
      const f = t.closest(".vital-hp, .pop-hp").querySelector(".hp-entry");
      openHpEntry(f, t.dataset.hp);
      f.elements["hp-amount"].focus();
    }
  });
  document.addEventListener("input", (e) => {
    const hpForm = e.target.closest(".hp-entry");
    if (hpForm) return updateHpEntry(hpForm);
    if (e.target.id !== "roll-in") return;
    const v = parseInt(e.target.value, 10);
    const result = e.target.dataset.kind === "check" ? S.rolledTotal : S.rolledResult;
    e.target.closest(".rolled").querySelector(".rolled-out").textContent =
      v >= 1 && v <= 20 ? result(v + Number(e.target.dataset.hit)) : "";
  });
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!f.classList.contains("hp-entry")) return;
    e.preventDefault();
    const to = hpResult(f);
    if (to === null) return;
    const n = f.elements["hp-amount"].value;
    const type = f.dataset.mode === "damage" ? f.elements["dmg-type"].value : "";
    const what = `${f.dataset.mode === "damage" ? S.damage : S.heal} ${n}${type ? ` ${S.dmgTypes[type][0].toLowerCase()}` : ""}`;
    const prev = state.hp;
    state.hp = to;
    rerender();
    toast(`${what} · ${S.hpShort} ${state.hp}/${state.hpMax}`, () => {
      state.hp = prev;
      rerender();
    });
  });
  document.addEventListener("change", (e) => {
    if (!e.target.matches("[data-advice-switch]")) return;
    setAdvice(e.target.checked);
    rerender();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && popKey) closePop();
  });
  window.addEventListener("resize", () => popKey && placePop());

  render();
  // screenshots: ?pop=<key> (also ?note= and ?focus=) opens a number's popover; an action key
  // (act:dagger) opens its detail sheet instead. ?ask=save:DEX or ?ask=skill:athletics is "the DM
  // asks for this roll" (sv:DEX and sk:athletics work too).
  const askKey = (k) => {
    if (!k) return k;
    const [kind, id] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
    if (kind === "save" || kind === "sv") return `sv:${id.toUpperCase()}`;
    if (kind === "skill") return `sk:${id}`;
    return k;
  };
  const initial = askKey(
    params.get("pop") || params.get("note") || params.get("focus") || params.get("ask")
  );
  // ?damage=8:fire opens Danno with the amount typed and the type chosen (phone: the PF popover)
  const dmg = params.get("damage");
  if (dmg && !initial) {
    const [amount, type] = dmg.split(":");
    document.fonts.ready.then(() =>
      requestAnimationFrame(() => {
        const inPop = phone.matches && state.fight;
        if (inPop) openPop("hp");
        const f = document.querySelector(
          inPop ? ".pop-hp .hp-entry" : ".vital-hp .hp-entry"
        );
        if (!f) return;
        f.elements["hp-amount"].value = amount;
        if (S.dmgTypes[type]) f.elements["dmg-type"].value = type;
        openHpEntry(f, "damage");
      })
    );
  }
  if (initial) {
    const go = () => {
      if (initial.startsWith("act:")) {
        const a = actById(initial.slice(4));
        if (a) DETAIL.open(actRef(a));
        return;
      }
      const t = [
        ...document.querySelectorAll(`[data-note="${CSS.escape(initial)}"]`),
      ].find((el) => el.getClientRects().length);
      if (t) t.scrollIntoView({ block: "center" });
      openPop(initial, t);
    };
    document.fonts.ready.then(() => requestAnimationFrame(go));
  }
})();
