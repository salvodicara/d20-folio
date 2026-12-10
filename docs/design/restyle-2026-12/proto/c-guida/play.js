// Direction C · Guida — Lyra's turn on one labelled board.
// Every number comes from window.ENGINE (dump, glossary, spells, features, playbook);
// strings.js holds labels and the "tell the DM" lines. A tap on any number or term opens its
// note: a margin note beside the row on desktop, a non-modal half sheet on phone.
(function () {
  const { lang, S, params, esc, icon, paintIcons, sidebar, tabbar } = window.SHELL;
  const E = window.ENGINE;
  const D = E.dump;
  const G = (k) => E.glossary[k][lang];
  const B = window.BUILD[lang];
  const lyra = window.ROSTER.find((c) => c.id === "lyra");
  const phone = window.matchMedia("(max-width: 1023px)");

  const state = {
    fight: params.get("mode") !== "explore",
    hp: lyra.hp[0],
    hpMax: lyra.hp[1],
    spent: {},
    done: {},
    expert: params.get("expert") === "1",
    planOpen: params.get("plan") !== "0",
    planAll: false,
    decl: new Set((params.get("decl") ?? "adjacent").split(",").filter(Boolean)),
    pinned: new Set(),
    hidden: new Set(),
    planOff: params.get("planoff") === "1",
    planExpanded: false,
    ask: params.get("q") || "",
    askKey: params.get("ask") || "",
  };

  const RES = {
    action: { label: S.action, clause: S.actionClause, mark: "mark-action" },
    bonus: { label: S.bonus, clause: S.bonusClause, mark: "mark-bonus" },
    reaction: { label: S.reaction, clause: S.reactionClause, mark: "mark-reaction" },
    movement: { label: S.movement, clause: S.movementClause, mark: "mark-movement" },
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
  const PLAN_TARGET = {
    "movement:position": "res:movement",
    "action:area-when-grouped": "act:thunderwave",
    "action:control-tough-foe": "act:charm-person",
    "action:default-attack": "act:dagger",
    "bonus:heal-ally-down": "act:healing-word",
    "reaction:opportunity-attack": "act:opportunity-attack",
  };
  const speedLabel = lang === "en" ? "30 ft" : "9 m";

  // ---------- helpers for action rows ----------
  function actName(a) {
    if (a[lang].name) return a[lang].name;
    if (a.feature) return E.features[a.id][lang].name;
    return E.spells[a.id][lang].name;
  }
  function actGist(a) {
    if (a.gl) return G(a.gl);
    if (a[lang].gist) return a[lang].gist;
    if (a.feature)
      return E.features[a.id].it.gist && lang === "it"
        ? E.features[a.id].it.gist
        : a[lang].gist;
    return E.spells[a.id][lang].gist;
  }

  // ---------- board ----------
  function vital(key, value, long, short, clause, extra = "") {
    return `
      <div class="vital ${key === "hp" ? "vital-hp" : ""}">
        <button class="explain" type="button" data-note="${key}" aria-expanded="false">
          <span class="big num">${value}</span>
          <span class="term-label"><span class="long-label">${esc(long)}</span><span class="short-label">${esc(short)}</span></span>
          <span class="clause">${esc(clause)}</span>
        </button>${extra}
      </div>`;
  }

  function identity() {
    const pct = Math.round((state.hp / state.hpMax) * 100);
    const hpExtra = `
      <div class="hp-bar" role="img" aria-label="${state.hp} / ${state.hpMax}"><i style="width:${pct}%"></i></div>
      <div class="hp-actions">
        <button class="btn" type="button" data-hp="damage">${icon("minus")}${esc(S.damage)}</button>
        <button class="btn" type="button" data-hp="heal">${icon("plus")}${esc(S.heal)}</button>
      </div>
      <form class="hp-entry" id="hp-entry">
        <label for="hp-amount" id="hp-entry-label">${esc(S.damagePrompt)}</label>
        <input class="field" id="hp-amount" name="hp-amount" type="number" inputmode="numeric" min="0" autocomplete="off" placeholder="${esc(lang === "en" ? "e.g. 7…" : "es. 7…")}">
        <button class="btn btn-primary" type="submit">${esc(S.apply)}</button>
        <button class="btn btn-quiet" type="button" data-hp="cancel">${esc(S.cancel)}</button>
      </form>`;
    return `
    <section class="identity hero" aria-labelledby="who-name" style="--hue: ${lyra.hue}">
      <div class="portrait"><img src="/docs/design/restyle-2026-12/proto/art/lyra.webp" alt="" width="240" height="360" fetchpriority="high"></div>
      <div class="who">
        <h1 id="who-name" translate="no">Lyra Voss</h1>
        <p class="class-line">${esc(S.classLine)}</p>
        <p class="status"><span class="live desk-only" aria-hidden="true"></span><span class="desk-only">${esc(state.fight ? S.fightNow : S.exploreNow)}</span><span class="sep desk-only" aria-hidden="true">/</span>${esc(S.campaign)}</p>
      </div>
    <div class="vitals">
      ${vital("hp", `${state.hp}<small> / ${state.hpMax}</small>`, S.hpTerm, S.hpShort, S.hpClause, hpExtra)}
      ${vital("ac", D.vitals.acEffective, S.acTerm, S.acShort, S.acClause)}
      ${vital("init", `+${D.vitals.initiative}`, S.initTerm, S.initShort, S.initClause)}
      ${vital("speed", speedLabel, S.speedTerm, S.speedShort, S.speedClause)}
      <div class="vital x-only"><button class="explain" type="button" data-note="dc" aria-expanded="false"><span class="big num">${D.spellcasting.saveDC}</span><span class="term-label"><span class="short-label">${esc(lang === "en" ? "Spell DC" : "CD inc.")}</span></span></button></div>
      <div class="vital x-only"><button class="explain" type="button" data-note="spellAtk" aria-expanded="false"><span class="big num">+${D.spellcasting.attackBonus}</span><span class="term-label"><span class="short-label">${esc(lang === "en" ? "Spell atk" : "Att. inc.")}</span></span></button></div>
      <div class="vital x-only"><button class="explain" type="button" data-note="prof" aria-expanded="false"><span class="big num">+${D.proficiencyBonus}</span><span class="term-label"><span class="short-label">${esc(lang === "en" ? "Prof." : "Comp.")}</span></span></button></div>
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
        ${item("dm:fey", S.dmFey, `<span class="dm-sub">${esc(S.dmFeyShort)}</span>`)}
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

  function move({ step, decl }) {
    const a = window.ACTIONS.find((x) => x.id === STEP_ACT[step.stepId]);
    const shape = step.shape;
    const effect = step.stepId === "movement:position" ? S.movementClause : a[lang].ctx;
    const pinned = state.pinned.has(step.stepId);
    const say =
      step.stepId !== "movement:position" && a[lang].say
        ? `<p class="move-say">${icon("message-square-quote")}<span><b>${esc(S.sayToDm)}:</b> ${esc(a[lang].say)}</span></p>`
        : "";
    const target = step.stepId === "movement:position" ? "res:movement" : `act:${a.id}`;
    return `<li class="move ${pinned ? "is-pinned" : ""}">
      <span class="thumb thumb-lg"><img src="${a.art}" alt="" width="48" height="48" loading="lazy"></span>
      <div class="move-body">
        <h4>${mark(shape)}${esc(decl ? `${S.because} «${S.decl[decl]}»` : S.alwaysUseful)}</h4>
        <p class="plan-do">${esc(step.before)}<button class="term" type="button" data-note="${target}" aria-expanded="false">${esc(step.strong)}</button>${esc(step.after)}</p>
        <ul class="reasons">${step.why ? `<li>${esc(step.why)}</li>` : ""}<li>${esc(effect)}</li></ul>
        ${say}
      </div>
      <div class="move-tools">
        <button class="icon-btn" type="button" data-pin="${step.stepId}" aria-pressed="${pinned}" aria-label="${esc(pinned ? S.unpin : S.pin)}" title="${esc(pinned ? S.unpin : S.pin)}">${icon(pinned ? "pin-off" : "pin")}</button>
        <button class="icon-btn" type="button" data-hide="${step.stepId}" aria-label="${esc(S.hideTip)}" title="${esc(S.hideTip)}">${icon("eye-off")}</button>
      </div>
    </li>`;
  }

  function plan() {
    if (state.planOff) {
      return `<div class="plan plan-off" id="plan"><p>${icon("compass")}${esc(S.planOffNote)}</p><button class="btn btn-quiet" type="button" data-plan-off="0">${esc(S.planOn)}</button></div>`;
    }
    const { moves, hiddenCount } = planMoves();
    const chips = Object.keys(DECL_STEPS)
      .map(
        (d) =>
          `<button class="decl" type="button" data-decl="${d}" aria-pressed="${state.decl.has(d)}">${icon(state.decl.has(d) ? "check" : "plus")}${esc(S.decl[d])}</button>`
      )
      .join("");
    // experts see one collapsed tip line by default (BG3-style), and can open the whole playbook
    if (state.expert && !state.planExpanded && moves[0]) {
      const m = moves[0].step;
      return `<div class="plan plan-tip" id="plan"><p>${icon("compass")}<b>${esc(S.tip)}:</b> ${esc(m.before)}${esc(m.strong)}${esc(m.after)}</p><button class="btn btn-quiet" type="button" id="plan-expand">${esc(S.showPlan)}</button></div>`;
    }
    return `
      <div class="plan" id="plan">
        <div class="plan-head">
          <h3 id="plan-title">${icon("compass")}${esc(S.planTitle)}</h3>
          <button class="btn btn-quiet" type="button" data-plan-off="1">${icon("power")}${esc(S.planOff)}</button>
        </div>
        <p class="plan-sub">${esc(S.planSub)}</p>
        <div class="decl-block" role="group" aria-labelledby="decl-title">
          <p class="decl-title" id="decl-title">${esc(S.declTitle)} <span>${esc(S.declSub)}</span></p>
          <div class="decl-row">${chips}</div>
        </div>
        <ol class="moves" aria-labelledby="plan-title">${moves.map(move).join("")}</ol>
        ${hiddenCount ? `<p class="plan-hidden">${esc(S.hiddenTips(hiddenCount))} · <button class="link-btn" type="button" id="show-hidden">${esc(S.showHidden)}</button></p>` : ""}
      </div>`;
  }

  function row(a) {
    const done = state.done[a.id];
    return `<li class="row ${done ? "is-done" : ""}" data-act="${a.id}">
      <button class="explain" type="button" data-note="act:${a.id}" aria-expanded="false">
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
        const [name, , clause] = S.abil[k];
        const sv = D.saves[k];
        return `<div class="ability">
        <button class="explain" type="button" data-note="ab:${k}" aria-expanded="false">
          <span class="ab-name term-label"><span class="long-label">${esc(name)}</span><span class="short-label">${esc(S.abil[k][1])}</span></span>
          <span class="ab-mod num" style="display:block">${v.mod}</span>
          <span class="ab-score" style="display:block">${esc(lang === "en" ? "score" : "punteggio")} ${v.score}</span>
          <span class="ab-clause" style="display:block">${esc(clause)}</span>
          <span class="ab-save"><span class="pdot ${sv.proficient ? "on" : ""}" aria-hidden="true"></span>${esc(S.save)} <b class="num">${sv.bonus}</b>${sv.proficient ? `<span class="visually-hidden">, ${esc(S.proficient)}</span>` : ""}</span>
        </button>
      </div>`;
      })
      .join("");
    return `
    <section class="section" aria-labelledby="ab-title">
      <div class="section-head"><h2 id="ab-title">${esc(S.abilitiesTitle)}</h2><p>${esc(S.abilitiesSub)}</p></div>
      <div class="abilities">${cells}</div>
    </section>`;
  }

  function skills() {
    const dot = { proficient: "on", halfProficiency: "half", expertise: "exp" };
    const list = Object.entries(D.skills)
      .map(([k, v]) => ({ k, v, name: S.skills[k][0], ab: S.skills[k][1] }))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
    const items = list
      .map(
        ({ k, v, name, ab }) => `
      <button class="skill explain" type="button" data-note="sk:${k}" aria-expanded="false">
        <span class="pdot ${dot[v.proficiency] || ""}" aria-hidden="true"></span>
        <span class="skill-name">${esc(name)}</span><span class="skill-ab">${esc(ab)}</span><span class="skill-bonus num">${v.bonus}</span>
      </button>`
      )
      .join("");
    const pas = Object.entries(D.passives)
      .map(
        ([k, n]) =>
          `<button class="term" type="button" data-note="passive" aria-expanded="false">${esc(S.passives[k])}</button><b class="num">${n}</b>`
      )
      .map((s) => `<span>${s}</span>`)
      .join("");
    return `
    <section class="section" aria-labelledby="sk-title">
      <div class="section-head"><h2 id="sk-title">${esc(S.skillsTitle)}</h2><p>${esc(S.skillsSub)}</p></div>
      <div class="skills">${items}</div>
      <p class="legend"><span><span class="pdot on"></span>${esc(S.legendProf)}</span><span><span class="pdot half"></span>${esc(S.legendHalf)}</span><span><span class="pdot exp"></span>${esc(S.legendExp)}</span></p>
      <p class="passives">${pas}</p>
    </section>`;
  }

  function magic() {
    const pips = (n, max, cls = "") =>
      `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<span class="pip ${cls} ${i < n ? "" : "spent"}"></span>`).join("")}</span>`;
    const tracker = (key, name, clause, n, max, cls) => `
      <div class="tracker"><button class="explain" type="button" data-note="${key}" aria-expanded="false">
        <span class="tracker-text"><span class="tracker-name term-label" style="margin:0">${esc(name)}</span><span class="tracker-state">${esc(S.ofLeft(n, max))} · <span class="clause">${esc(clause)}</span></span></span>
        ${pips(n, max, cls)}
      </button></div>`;
    const slots = D.spellcasting.slots;
    const bi = D.trackers.find((t) => t.id === "bard-bardic-inspiration");
    return `
    <section class="section" aria-labelledby="mg-title">
      <div class="section-head"><h2 id="mg-title">${esc(S.magicTitle)}</h2><p>${esc(S.magicSub)}</p></div>
      <div class="magic-numbers section-magic-numbers">
        ${vital("dc", D.spellcasting.saveDC, S.dcTerm, S.dcTerm, S.dcClause)}
        ${vital("spellAtk", `+${D.spellcasting.attackBonus}`, S.spellAtkTerm, S.spellAtkTerm, S.spellAtkClause)}
        ${vital("prof", `+${D.proficiencyBonus}`, S.profTerm, S.profTerm, S.profClause)}
      </div>
      <div class="trackers">
        ${tracker("slots1", S.slots1, S.slotsClause, 3, slots[0].total)}
        ${tracker("slots2", S.slots2, S.slotsClause, 2, slots[1].total)}
        ${tracker("bardic", S.bardic, S.bardicClause, 2, bi.max, "pip-diamond")}
        ${tracker("detect", S.detectMagic, S.detectMagicClause, 1, 1)}
      </div>
    </section>`;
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
          ${expertSwitch("expert-phone")}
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

  // ---------- «Il mio numero»: saves, the most asked checks and «Cosa tiro?» ----------
  const FREQUENT = [
    "perception",
    "stealth",
    "insight",
    "persuasion",
    "investigation",
    "athletics",
  ];
  function myNumber(scope) {
    const saves = Object.entries(D.saves)
      .map(
        ([k, v]) => `
      <button class="mn-save ${v.proficient ? "is-prof" : ""}" type="button" data-ask-key="sv:${k}" aria-pressed="${state.askKey === `sv:${k}`}">
        <span class="mn-ab">${esc(S.abil[k][0])}</span><b class="num">${v.bonus}</b>
      </button>`
      )
      .join("");
    const skills = FREQUENT.map(
      (k) => `
      <button class="mn-skill" type="button" data-ask-key="sk:${k}" aria-pressed="${state.askKey === `sk:${k}`}">
        <span class="pdot ${{ proficient: "on", halfProficiency: "half", expertise: "exp" }[D.skills[k].proficiency] || ""}" aria-hidden="true"></span>
        <span class="mn-skill-name">${esc(S.skills[k][0])}</span><span class="skill-ab">${esc(S.skills[k][1])}</span><b class="num">${D.skills[k].bonus}</b>
      </button>`
    ).join("");
    const chips = S.askChips
      .map(
        (c) =>
          `<button class="chip" type="button" data-ask="${esc(c)}">${esc(c)}</button>`
      )
      .join("");
    return `
    <section class="mynum mynum-${scope}" aria-labelledby="mn-title-${scope}">
      <div class="mn-head"><h2 id="mn-title-${scope}">${esc(S.myNumberTitle)}</h2><p>${esc(S.myNumberSub)}</p></div>
      <form class="ask" role="search" data-scope="${scope}">
        <label class="ask-label" for="ask-${scope}">${icon("search")}${esc(S.askLabel)}</label>
        <div class="ask-field">
          <input class="ask-input" id="ask-${scope}" name="ask" type="search" placeholder="${esc(S.askPlaceholder)}" autocomplete="off" spellcheck="false" value="${esc(state.ask)}">
          ${scope === "margin" ? '<kbd aria-hidden="true">⌘K</kbd>' : ""}
        </div>
        <div class="ask-chips">${chips}</div>
      </form>
      <div class="answer" id="answer-${scope}" aria-live="polite"></div>
      <div class="mn-block mn-saves-block"><h3>${esc(S.savesTitle)}</h3><div class="mn-saves">${saves}</div></div>
      <div class="mn-block mn-skills-block"><h3>${esc(S.frequentTitle)}</h3><div class="mn-skills">${skills}</div>
        <p class="mn-foot"><span>${esc(S.passives.perception)} <b class="num">${D.passives.perception}</b></span><a href="#sk-title">${esc(S.allSkills)}</a></p></div>
      ${scope === "margin" ? `<p class="mn-hint">${icon("panel-right")}${esc(S.marginHint)}</p>` : ""}
    </section>`;
  }

  function checkBlock(k) {
    const ab = SKILL_AB[k],
      v = D.skills[k];
    const n = noteFor(`sk:${k}`);
    return `<div class="ans-item">
      <div class="ans-head"><h3>${esc(S.skills[k][0])} <span>(${esc(S.abil[ab][0])})</span></h3><span class="ans-value num">${v.bonus}</span></div>
      ${n.html}
    </div>`;
  }
  function answerHtml() {
    if (state.askKey) {
      const n = noteFor(state.askKey);
      return `<div class="ans-item"><div class="ans-head"><h3>${esc(n.title)}</h3><span class="ans-value num">${n.value}</span></div>${n.html}</div>`;
    }
    const q = state.ask.trim().toLowerCase();
    if (!q) return "";
    const hit = window.INTENTS.find((i) => i.words.some((w) => q.includes(w)));
    if (!hit) return `<p class="ans-none">${esc(S.askNoMatch)}</p>`;
    return (
      hit.skills.map(checkBlock).join("") +
      (hit.either ? `<p class="ans-either">${esc(S.askEither)}</p>` : "")
    );
  }
  function paintAnswers() {
    document.querySelectorAll(".answer").forEach((el) => {
      const html = answerHtml();
      el.innerHTML = html
        ? `<button class="note-close ans-close" type="button" data-ask-clear aria-label="${esc(S.askClear)}">${icon("x")}</button>${html}`
        : "";
      el.closest(".mynum").classList.toggle("has-answer", !!html);
    });
    document
      .querySelectorAll("[data-ask-key]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.askKey === state.askKey))
      );
    paintIcons();
  }

  function expertSwitch(id) {
    return `<label class="switch" title="${esc(S.expertHint)}"><input type="checkbox" id="${id}" ${state.expert ? "checked" : ""}><span class="switch-track" aria-hidden="true"></span>${esc(S.expert)}</label>`;
  }

  function render() {
    document.body.classList.toggle("expert", state.expert);
    // phone first in play: in a fight the hero folds into the sticky header and the page opens on the turn
    document.body.classList.toggle("in-fight", state.fight);
    document.getElementById("app").innerHTML = `
      <a class="skip" href="#board">${esc(lang === "en" ? "Skip to the sheet" : "Vai alla scheda")}</a>
      ${sidebar("play")}
      <div class="main">
        <header class="topbar">
          <nav class="crumbs" aria-label="breadcrumb"><a href="${window.SHELL.withLang("roster.html")}">${esc(S.navCharacters)}</a>${icon("chevron-right")}<strong>Lyra Voss</strong></nav>
          <div class="topbar-end">${expertSwitch("expert")}</div>
        </header>
        <div class="page">
          <main class="board" id="board" tabindex="-1">
            ${phoneHead()}
            ${identity()}
            ${state.fight ? turn() : ""}
            <div class="mynum-board-wrap" id="ask-section">${myNumber("board")}</div>
            ${abilities()}
            ${skills()}
            ${magic()}
          </main>
          <aside class="notes" id="notes" aria-label="${esc(S.notesEmptyTitle)}">
            <div class="notes-panel">${myNumber("margin")}</div>
            <div class="note" id="note" role="region" aria-live="polite" hidden></div>
          </aside>
        </div>
      </div>
      ${tabbar()}
      <div class="sheet" id="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-title"></div>`;
    paintIcons();
    paintAnswers();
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
      ([e]) => {
        const cond = !e.isIntersecting && e.boundingClientRect.top < 120;
        head.classList.toggle("is-condensed", cond);
        head.querySelector(".ph-cond").setAttribute("aria-hidden", String(!cond));
        head
          .querySelectorAll(".ph-cond button")
          .forEach((b) => (b.tabIndex = cond ? 0 : -1));
      },
      { rootMargin: "-112px 0px 0px 0px" }
    );
    headerObserver.observe(who);
  }

  // ---------- note content ----------
  function buildTable(b, title = S.howBuilt) {
    if (!b) return "";
    return `<div class="build"><h3>${esc(title)}</h3>
      ${b.rows.map(([l, v]) => `<div class="build-row"><span>${esc(l)}</span><span>${esc(v)}</span></div>`).join("")}
      <div class="build-row build-total"><span>${esc(b.total[0])}</span><span>${esc(b.total[1])}</span></div></div>`;
  }
  function say(line) {
    return `<div class="say"><p class="say-label">${icon("message-square-quote")}${esc(S.sayToDm)}</p><p class="say-line">${esc(line)}</p></div>`;
  }
  function rolled(hit) {
    const pre = params.get("roll") || "";
    const out = pre ? S.rolledResult(Number(pre) + hit) : "";
    return `<div class="rolled"><label for="roll-in">${esc(S.rolledLabel)}</label>
      <div class="rolled-row"><input class="field" id="roll-in" name="d20-roll" type="number" inputmode="numeric" min="1" max="20" placeholder="${esc(S.rolledPlaceholder)}" value="${esc(pre)}" data-hit="${hit}" autocomplete="off"><span class="rolled-out" id="roll-out">${esc(out)}</span></div></div>`;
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
      return { title: t, value: v, body, html: buildTable(b) + extra };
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
    if (key.startsWith("act:")) {
      const a = window.ACTIONS.find((x) => x.id === key.slice(4));
      const sp = E.spells[a.id] && E.spells[a.id][lang];
      const cost = a.slot
        ? lang === "en"
          ? `level ${a.slot} spell slot`
          : `slot di ${a.slot}° livello`
        : a.group === "attacks" && sp
          ? lang === "en"
            ? "cantrip, free"
            : "trucchetto, gratis"
          : "";
      const meta = sp
        ? `<p class="note-meta"><span>${esc(S.range)} <b>${esc(sp.range)}</b></span><span>${esc(S.duration)} <b>${esc(sp.duration)}</b></span>${cost ? `<span>${esc(S.cost)} <b>${esc(cost)}</b></span>` : ""}</p>`
        : "";
      const b = a[lang].build
        ? buildTable({ rows: a[lang].build, total: a[lang].total })
        : "";
      return {
        title: actName(a),
        value: "",
        kind: a.res,
        body: actGist(a),
        html:
          (a[lang].say ? say(a[lang].say) : "") + (a.hit ? rolled(a.hit) : "") + meta + b,
        foot: a[lang].say ? S.noDice : "",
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
      if (sv.proficient)
        rows.push([
          `${S.saveTerm}: ${v.mod} + ${lang === "en" ? "proficiency" : "competenza"} +2`,
          sv.bonus,
        ]);
      else rows.push([S.saveTerm, sv.bonus]);
      return {
        title: S.abil[k][0],
        value: v.mod,
        body: G("abilityScores"),
        html:
          buildTable({ rows: rows.slice(0, -1), total: rows[rows.length - 1] }) +
          `<p class="note-body" style="font-size:15px">${esc(G("savingThrow"))}</p>`,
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
        html: say(S.rollLine(sv.bonus)) + buildTable({ rows, total: [S.save, sv.bonus] }),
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
        body: G("spellSlot"),
        html: `<p class="note-body" style="font-size:15px">${esc(G("cantrip"))}</p>`,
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
            : window.ACTIONS.find((a) => a.id === "bard-bardic-inspiration").en.gist,
        html: `<p class="note-body" style="font-size:15px">${esc(G("bardicInspirationDie"))}</p>`,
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

  function noteHtml(n, headingId) {
    const kind = n.kind
      ? `<p class="note-kind">${mark(n.kind)}${esc(RES[n.kind].label)}</p>`
      : "";
    return `
      <div class="note-head">
        <h2 class="note-title" id="${headingId}">${esc(n.title)}</h2>
        ${n.value !== "" ? `<span class="note-value num">${n.value}</span>` : ""}
        <button class="note-close" type="button" data-close aria-label="${esc(S.close)}">${icon("x")}</button>
      </div>
      ${kind}
      ${n.body ? `<p class="note-body">${esc(n.body)}</p>` : ""}
      ${n.html || ""}
      ${n.foot ? `<p class="note-foot">${icon("dices")}${esc(n.foot)}</p>` : ""}`;
  }

  let openKey = null,
    openTrigger = null;
  function openNote(key, trigger) {
    const n = noteFor(key);
    if (!n) return;
    closeNote(false);
    openKey = key;
    // the first trigger that is actually rendered (the phone header holds hidden twins on desktop)
    openTrigger =
      trigger ||
      [...document.querySelectorAll(`[data-note="${CSS.escape(key)}"]`)].find(
        (el) => el.getClientRects().length
      );
    if (openTrigger) openTrigger.setAttribute("aria-expanded", "true");
    if (phone.matches) {
      const sheet = document.getElementById("sheet");
      sheet.innerHTML = `<div class="grabber" aria-hidden="true"></div>${noteHtml(n, "sheet-title")}`;
      paintIcons();
      requestAnimationFrame(() => sheet.classList.add("is-open"));
    } else {
      const note = document.getElementById("note"),
        col = document.getElementById("notes");
      note.innerHTML = noteHtml(n, "note-title");
      note.setAttribute("aria-labelledby", "note-title");
      note.hidden = false;
      paintIcons();
      const t = openTrigger.getBoundingClientRect(),
        c = col.getBoundingClientRect();
      const centre = t.top - c.top + Math.min(t.height / 2, 28);
      const top = Math.max(0, centre - 30);
      note.style.top = `${top}px`;
      note.style.setProperty("--leader", `${centre - top}px`);
      col.classList.add("has-note");
      requestAnimationFrame(() => note.classList.add("is-open"));
    }
    wireRoll();
  }
  function closeNote(restoreFocus = true) {
    if (openTrigger) openTrigger.setAttribute("aria-expanded", "false");
    const note = document.getElementById("note"),
      sheet = document.getElementById("sheet");
    note.classList.remove("is-open");
    note.hidden = true;
    sheet.classList.remove("is-open");
    document.getElementById("notes").classList.remove("has-note");
    if (restoreFocus && openTrigger) openTrigger.focus();
    openKey = null;
    openTrigger = null;
  }
  function wireRoll() {
    const inp = document.getElementById("roll-in");
    if (!inp) return;
    inp.addEventListener("input", () => {
      const v = parseInt(inp.value, 10);
      document.getElementById("roll-out").textContent =
        v >= 1 && v <= 20 ? S.rolledResult(v + Number(inp.dataset.hit)) : "";
    });
  }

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
    const a = window.ACTIONS.find((x) => x.id === id);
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
    openKey = null;
    openTrigger = null;
    render();
    window.scrollTo(0, y);
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest(
      "[data-note],[data-close],[data-check],[data-hp],#plan-toggle,#plan-expand,#show-hidden,[data-decl],[data-pin],[data-hide],[data-plan-off],#reset-turn,#toast-undo,[data-ask],[data-ask-key],[data-ask-clear],[data-focus-ask]"
    );
    if (!t) return;
    if (t.matches("[data-focus-ask]")) {
      e.preventDefault();
      return focusAsk();
    }
    if (t.matches("[data-ask]")) {
      state.ask = t.dataset.ask;
      state.askKey = "";
      syncAsk();
      return paintAnswers();
    }
    if (t.matches("[data-ask-key]")) {
      state.askKey = state.askKey === t.dataset.askKey ? "" : t.dataset.askKey;
      return paintAnswers();
    }
    if (t.matches("[data-ask-clear]")) {
      state.ask = "";
      state.askKey = "";
      syncAsk();
      return paintAnswers();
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
    if (t.matches("[data-plan-off]")) {
      state.planOff = t.dataset.planOff === "1";
      return rerender();
    }
    if (t.id === "plan-expand") {
      state.planExpanded = true;
      return rerender();
    }
    if (t.matches("[data-close]")) return closeNote();
    if (t.matches("[data-note]")) {
      const k = t.dataset.note;
      if (openKey === k && t.getAttribute("aria-expanded") === "true") return closeNote();
      return openNote(k, t);
    }
    if (t.matches("[data-check]")) return toggleDone(t.dataset.check);
    if (t.id === "plan-toggle") {
      state.planOpen = !state.planOpen;
      return rerender();
    }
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
      const f = document.getElementById("hp-entry");
      if (t.dataset.hp === "cancel") {
        f.classList.remove("is-open");
        return;
      }
      f.dataset.mode = t.dataset.hp;
      document.getElementById("hp-entry-label").textContent =
        t.dataset.hp === "damage" ? S.damagePrompt : S.healPrompt;
      f.classList.add("is-open");
      document.getElementById("hp-amount").focus();
    }
  });
  function syncAsk() {
    document.querySelectorAll(".ask-input").forEach((i) => {
      if (i.value !== state.ask) i.value = state.ask;
    });
  }
  function focusAsk() {
    if (phone.matches)
      document.getElementById("ask-section").scrollIntoView({ block: "start" });
    document
      .getElementById(phone.matches ? "ask-board" : "ask-margin")
      .focus({ preventScroll: !phone.matches });
  }
  document.addEventListener("input", (e) => {
    if (!e.target.classList.contains("ask-input")) return;
    state.ask = e.target.value;
    state.askKey = "";
    syncAsk();
    paintAnswers();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      focusAsk();
    }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.classList.contains("ask")) {
      e.preventDefault();
      return;
    }
    if (e.target.id !== "hp-entry") return;
    e.preventDefault();
    const n = parseInt(document.getElementById("hp-amount").value, 10);
    if (!(n > 0)) return;
    const prev = state.hp;
    const mode = e.target.dataset.mode;
    state.hp =
      mode === "damage" ? Math.max(0, state.hp - n) : Math.min(state.hpMax, state.hp + n);
    rerender();
    toast(
      `${mode === "damage" ? S.damage : S.heal} ${n} · ${S.hpShort} ${state.hp}/${state.hpMax}`,
      () => {
        state.hp = prev;
        rerender();
      }
    );
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "expert" || e.target.id === "expert-phone") {
      state.expert = e.target.checked;
      rerender();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openKey) closeNote();
  });

  render();
  const initial = params.get("note");
  if (initial) {
    const go = () => openNote(initial);
    document.fonts.ready.then(() => requestAnimationFrame(go));
  }
})();
