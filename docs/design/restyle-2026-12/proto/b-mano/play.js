// Play screen for direction B · Mano. Renders Lyra's turn as a hand of cards from
// window.ENGINE (numbers, glossary, playbook) and window.CARDS (the hand). State lives in
// memory only: playing a card spends its resource and logs it with a one-tap undo.
(function () {
  const T = window.T,
    L = window.LANG,
    E = window.ENGINE;
  const D20 =
    "https://game-icons.net/icons/ffffff/transparent/1x1/delapouite/dice-twenty-faces-twenty.svg";
  const params = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  const fmt = (s) => (L === "it" ? String(s).replace(/(\d)\.(\d)/g, "$1,$2") : String(s));
  const SHAPE = {
    action: "ph-circle",
    bonus: "ph-triangle",
    reaction: "ph-diamond",
    move: "ph-footprints",
  };
  const KIND_WORD = { action: T.fAction, bonus: T.fBonus, reaction: T.fReaction };
  const COST_WORD = {
    cantrip: T.cantrip,
    slot1: T.slot1,
    slot2: T.slot2,
    weapon: T.weapon,
    basic: T.basic,
    feature: T.feature,
  };
  const shape = (k) => `<i class="ph-fill ${SHAPE[k]} shape" aria-hidden="true"></i>`;

  // ---------- State ----------
  const S = {
    res: { action: true, bonus: true, reaction: true, move: true },
    hp: 15,
    hpMax: 24,
    slots1: 3,
    slots2: 2,
    bi: 2,
    tab: ["hand", "spells", "pack", "hero"].includes(params.get("tab"))
      ? params.get("tab")
      : "hand",
    filter: ["all", "action", "bonus", "reaction"].includes(params.get("filter"))
      ? params.get("filter")
      : "all",
    view: params.get("view") === "list" ? "list" : "cards",
    open: null,
    // Situations the app cannot see; declared by one tap, cleared at each new round.
    // The prototype starts with «nemico adiacente» declared so the suggestions visibly follow it.
    sits: new Set((params.get("sit") ?? "adjacent").split(",").filter(Boolean)),
    planOff: params.get("plan") === "off",
    lastSay: null,
    pinned: new Set(),
    hiddenSteps: new Set(),
    log: [{ id: 0, text: T.logStart, when: T.now }],
  };
  let turnStart = snapshot();
  let logSeq = 1;
  function snapshot() {
    return JSON.parse(
      JSON.stringify({
        res: S.res,
        hp: S.hp,
        slots1: S.slots1,
        slots2: S.slots2,
        bi: S.bi,
      })
    );
  }
  function restore(snap) {
    Object.assign(S, JSON.parse(JSON.stringify(snap)));
  }

  // ---------- Playability (a hint, never a gate) ----------
  function costLeft(c) {
    if (c.cost === "slot1") return S.slots1 > 0;
    if (c.cost === "slot2") return S.slots2 > 0;
    if (c.id === "bardic-inspiration" || c.id === "cutting-words") return S.bi > 0;
    return true;
  }
  function stateOf(c) {
    if (!S.res[c.kind]) return { lit: false, flag: "spent" };
    if (!costLeft(c)) return { lit: false, flag: "spent" };
    if (c.kind === "reaction") return { lit: false, flag: "trigger" };
    return {
      lit: true,
      flag: leadSteps().some((st) => st.stepId === c.plan) ? "plan" : null,
    };
  }
  // Prototype mapping from a declared situation to the playbook steps that answer it. The steps,
  // their order and their words are the engine's; only this lookup is hand-written.
  const SIT_STEPS = {
    adjacent: ["action:default-attack", "reaction:opportunity-attack"],
    allyDown: ["bonus:heal-ally-down"],
    far: ["movement:position"],
    grouped: ["action:area-when-grouped"],
  };
  // The engine names the movement step's shape "movement"; the turn state calls it "move".
  const rk = (shapeName) => (shapeName === "movement" ? "move" : shapeName);
  const sitFor = (stepId) =>
    [...S.sits].find((k) => SIT_STEPS[k].includes(stepId)) || null;
  function rankedSteps() {
    const steps = E.playbook[L].filter(
      (st) => st.status === "ready" && S.res[rk(st.shape)]
    );
    const idx = (st) => (S.pinned.has(st.stepId) ? 0 : sitFor(st.stepId) ? 1 : 2);
    return steps
      .map((st, i) => [st, i])
      .sort((a, b) => idx(a[0]) - idx(b[0]) || a[1] - b[1])
      .map((x) => x[0]);
  }
  const leadSteps = () =>
    rankedSteps()
      .filter(
        (st) =>
          !S.hiddenSteps.has(st.stepId) &&
          (st.why || sitFor(st.stepId) || S.pinned.has(st.stepId)) &&
          st.shape !== "reaction"
      )
      .slice(0, 3);
  // The hand follows the plan: the lead moves first, then the other cards in their usual order.
  function orderedCards() {
    const lead = leadSteps()
      .map((st) => window.CARDS.find((c) => c.plan === st.stepId))
      .filter(Boolean);
    return [...lead, ...window.CARDS.filter((c) => !lead.includes(c))];
  }
  const visibleCards = () =>
    orderedCards().filter((c) => S.filter === "all" || c.kind === S.filter);
  const reasonTwo = (c) =>
    [
      KIND_WORD[c.kind],
      COST_WORD[c.cost],
      c.keyN ? `${fmt(c.keyN)} ${c.keyL}` : c.keyL,
    ].join(" · ");

  // ---------- Explanations (tap any number) ----------
  const G = (k) => E.glossary[k][L];
  const EX = {
    hp: { title: T.hpLong, math: T.exHp, body: G("hitPoints") },
    ac: { title: T.acLong, math: T.exAc, body: G("armorClass") },
    init: { title: T.init, math: T.exInit, body: G("initiative") },
    speed: { title: T.speed, math: T.exSpeed, body: G("speed") },
    dc: { title: T.dc, math: T.exDc, body: G("spellSaveDc") },
    atk: { title: T.spellAtk, math: T.exAtk, body: G("spellAttack") },
    prof: { title: T.proficiencyTitle, math: T.exProf, body: G("proficiencyBonus") },
    action: { title: T.gemAction, body: T.actionGloss },
    bonus: { title: T.gemBonus, body: G("bonusAction") },
    reaction: { title: T.gemReaction, body: G("reaction") },
    move: { title: T.gemMove, math: T.exSpeed, body: G("speed") },
    slots: { title: T.slotsTitle, math: T.exSlots, body: G("spellSlot") },
    bardic: { title: T.bardic, math: T.exBardic, body: G("bardicInspirationDie") },
  };

  // ---------- My number: saves and checks, built from ENGINE.dump ----------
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
  const AB = window.ABILITY_NAMES;
  const signed = (n) => (n < 0 ? "−" + Math.abs(n) : "+" + n);
  const modOf = (ab) => parseInt(E.dump.abilities[ab].mod.replace("−", "-"), 10);
  const PB = E.dump.proficiencyBonus;
  function skillParts(id) {
    const ab = SKILL_AB[id],
      p = E.dump.skills[id].proficiency;
    const parts = [[AB[ab], modOf(ab)]];
    if (p === "proficient") parts.push([T.profWord, PB]);
    if (p === "expertise") parts.push([T.expertiseWord, PB * 2]);
    if (p === "halfProficiency") parts.push([T.jackWord, Math.floor(PB / 2)]);
    return parts;
  }
  function saveParts(ab) {
    const parts = [[AB[ab], modOf(ab)]];
    if (E.dump.saves[ab].proficient) parts.push([T.profWord, PB]);
    return parts;
  }
  const partsText = (parts) => parts.map(([n, v]) => `${n} ${signed(v)}`).join(" + ");

  // Prototype only: matching words to a skill is new engine work (a fixed intent index built
  // from the 2024 rules' skill examples). These three intents are hard-coded for the capture.
  const INTENTS = [
    {
      label: { it: "arrampicarmi sul muro", en: "climb the wall" },
      words: { it: ["arramp", "scal", "muro"], en: ["climb", "wall"] },
      skills: ["athletics"],
    },
    {
      label: { it: "mentire", en: "lie" },
      words: { it: ["ment", "bugi", "ingann"], en: ["lie", "lying", "deceiv"] },
      skills: ["deception"],
    },
    {
      label: { it: "cercare trappole", en: "search for traps" },
      words: { it: ["trappol", "cerc"], en: ["trap", "search"] },
      skills: ["investigation", "perception"],
    },
  ];
  const matchIntent = (q) => {
    const s = q.trim().toLowerCase();
    if (s.length < 3) return null;
    return INTENTS.find((it) => it.words[L].some((w) => s.includes(w))) || null;
  };

  // ---------- Pieces ----------
  function cardHTML(c, i, opts = {}) {
    const st = stateOf(c);
    const cls = [
      "card",
      `k-${c.kind}`,
      st.lit ? "is-lit" : "is-dim",
      S.open === c.id ? "is-open" : "",
    ].join(" ");
    let flag = "";
    const sit = c.plan ? sitFor(c.plan) : null;
    if (st.flag === "plan")
      flag = sit
        ? `<span class="chip chip-flag is-sit"><i class="ph-fill ph-target" aria-hidden="true"></i>${T.sits[sit]}</span>`
        : `<span class="chip chip-flag"><i class="ph-fill ph-star" aria-hidden="true"></i>${T.inPlan}</span>`;
    if (st.flag === "trigger")
      flag = `<span class="chip chip-flag trigger"><i class="ph-fill ph-lightning" aria-hidden="true"></i>${T.onTrigger}</span>`;
    if (st.flag === "spent")
      flag = `<span class="chip chip-flag trigger"><i class="ph ph-hourglass-simple" aria-hidden="true"></i>${T.spentCue}</span>`;
    const key = c.keyN
      ? `<b class="num">${esc(fmt(c.keyN))}</b><span>${esc(c.keyL)}</span>`
      : `<span>${esc(c.keyL)}</span>`;
    const kbd = !opts.noKeys && i < 9 ? `<kbd aria-hidden="true">${i + 1}</kbd>` : "";
    return `<button type="button" class="${cls}" data-card="${c.id}" aria-label="${esc(c.title)}, ${esc(KIND_WORD[c.kind])}${c.keyN ? ", " + esc(c.keyN) : ""} ${esc(c.keyL)}">
      <span class="card-art"><img src="${c.art}" alt="" width="164" height="164" loading="eager" decoding="async">
        <span class="chip chip-kind">${shape(c.kind)}${KIND_WORD[c.kind]}</span>
        <span class="chip chip-cost">${COST_WORD[c.cost]}</span>${flag}</span>
      <span class="card-body"><span class="card-name">${esc(c.title)}</span><span class="card-key">${key}</span>${kbd}</span>
    </button>`;
  }

  function rowHTML(c, i) {
    const st = stateOf(c);
    const flag =
      st.flag === "plan"
        ? ` · <i class="ph-fill ph-star" style="color:var(--move)" aria-hidden="true"></i> ${T.inPlan}`
        : st.flag === "trigger"
          ? ` · ${T.onTrigger}`
          : st.flag === "spent"
            ? ` · ${T.spentCue}`
            : "";
    return `<li><button type="button" class="row k-${c.kind} ${st.lit ? "is-lit" : "is-dim"}" data-card="${c.id}">
      ${i < 9 ? `<kbd aria-hidden="true">${i + 1}</kbd>` : "<span></span>"}
      <img src="${c.art}" alt="" width="36" height="36">
      <span class="row-main"><span class="row-name">${esc(c.title)}</span><span class="row-meta">${shape(c.kind)} ${KIND_WORD[c.kind]} · ${COST_WORD[c.cost]}${flag}</span></span>
      <span class="row-key num">${c.keyN ? esc(fmt(c.keyN)) : ""}</span>
    </button></li>`;
  }

  const pips = (n, max) =>
    `<span class="pips" aria-label="${T.left(n, max)}">${Array.from({ length: max }, (_, i) => `<span class="pip ${i < n ? "" : "off"}"></span>`).join("")}<span class="count num">${n}/${max}</span></span>`;

  function heroCardHTML() {
    const pct = (S.hp / S.hpMax) * 100;
    return `<div class="hero-card">
        <img src="/docs/design/restyle-2026-12/proto/art/lyra.webp" alt="" width="800" height="1200">
        <div class="hero-info">
          <h2 class="hero-name" translate="no">Lyra Voss</h2>
          <div class="hero-class">${T.lyraRace} · ${T.lyraClass}</div>
          <div class="hero-stats">
            <button type="button" class="stat stat-hp hp-${window.hpBand(S.hp, S.hpMax)}" data-ex="hp"><span class="stat-label"><i class="ph-fill ph-heart hp-icon" aria-hidden="true"></i>${T.hpLong}</span><span class="stat-value num">${S.hp}<small> / ${S.hpMax}</small></span><span class="hp-bar"><span style="width:${pct}%"></span></span></button>
            <button type="button" class="stat" data-ex="ac"><span class="stat-label"><i class="ph-fill ph-shield" aria-hidden="true"></i>${T.ac}</span><span class="stat-value num">13</span></button>
          </div>
          <div class="hero-substats">
            <button type="button" class="sub" data-ex="init">${T.init} <b class="num">+2</b></button>
            <button type="button" class="sub" data-ex="speed">${T.speed} <b class="num">${T.gemMoveLeft}</b></button>
            <button type="button" class="sub" data-ex="dc">${L === "it" ? "CD" : "DC"} <b class="num">13</b></button>
            <button type="button" class="sub" data-ex="atk">${L === "it" ? "Att. inc." : "Spell atk"} <b class="num">+5</b></button>
          </div>
        </div>
      </div>`;
  }

  function resourcesHTML() {
    return `<div class="res">
        <button type="button" class="res-row" data-ex="slots"><span>${T.slotsL1}</span>${pips(S.slots1, 4)}</button>
        <button type="button" class="res-row" data-ex="slots"><span>${T.slotsL2}</span>${pips(S.slots2, 2)}</button>
        <button type="button" class="res-row" data-ex="bardic"><span>${T.bardic} · d6</span>${pips(S.bi, 3)}</button>
      </div>`;
  }

  const damageHTML = (id) =>
    `<input class="input num" id="${id}" name="${id}" autocomplete="off" type="number" inputmode="numeric" min="0" max="99" placeholder="0" aria-label="${T.damageLabel}"><button type="button" class="btn" data-hp="-" data-for="${id}">${T.damageBtn}</button><button type="button" class="btn btn-ghost" data-hp="+" data-for="${id}">${T.healBtn}</button>`;

  // Six saves, one glance: full names on desktop, short names on phone.
  function savesHTML(short) {
    const cells = Object.keys(E.dump.saves)
      .map((ab) => {
        const s = E.dump.saves[ab];
        return `<button type="button" class="save ${s.proficient ? "is-prof" : ""}" data-save="${ab}" aria-label="${esc(T.saveOf(AB[ab]))} ${s.bonus}">
        <span class="save-name">${short ? T.abbr[ab] : AB[ab]}</span><span class="save-val num">${s.bonus}</span></button>`;
      })
      .join("");
    return `<div class="saves" role="group" aria-label="${T.savesTitle}">${cells}</div>`;
  }

  function heroColHTML() {
    return `<aside class="hero-col" aria-label="Lyra Voss">${heroCardHTML()}
      <section class="mynum" aria-labelledby="svT"><div class="mynum-head"><h2 class="panel-title" id="svT">${T.savesTitle}</h2>
        <button type="button" class="link-btn" data-checks="open">${T.skillsAll}<i class="ph ph-caret-right" aria-hidden="true"></i></button></div>${savesHTML(false)}</section>
      ${resourcesHTML()}
      </aside>`;
  }

  function heroStripHTML() {
    // Phone: the portrait bleeds across the top as a wide crop on her face; stats sit on a scrim
    // tinted from the portrait's own backdrop, and the six saves follow directly under it.
    const pct = (S.hp / S.hpMax) * 100,
      band = window.hpBand(S.hp, S.hpMax);
    return `<div class="hero-strip">
      <div class="hero-banner">
        <img src="/docs/design/restyle-2026-12/proto/art/lyra.webp" alt="" width="800" height="1200" fetchpriority="high">
        <div class="banner-info">
          <div class="banner-id"><h2 class="hero-name" translate="no">Lyra Voss</h2><div class="hero-class">${T.lyraClass}</div></div>
          <div class="strip-stats">
            <button type="button" class="stat hp-${band}" data-ex="hp" aria-label="${T.hpLong} ${S.hp} / ${S.hpMax}. ${T.hpTap}"><span class="stat-label"><i class="ph-fill ph-heart hp-icon" aria-hidden="true"></i>${T.hp}</span><span class="stat-value num">${S.hp}<small>/${S.hpMax}</small></span><span class="hp-bar"><span style="width:${pct}%"></span></span></button>
            <button type="button" class="stat" data-ex="ac"><span class="stat-label"><i class="ph-fill ph-shield" aria-hidden="true"></i>${T.ac}</span><span class="stat-value num">13</span></button>
          </div>
        </div>
      </div>
      <div class="strip-saves">${savesHTML(true)}<button type="button" class="btn strip-more" data-checks="open" aria-label="${T.skillsAll}"><i class="ph ph-list-magnifying-glass" aria-hidden="true"></i></button></div>
    </div>`;
  }

  // «Cosa tiro?»: typed intent deals the matching check as a card; empty query lists my numbers.
  function checkCardHTML(id, idx) {
    const parts = skillParts(id),
      bonus = E.dump.skills[id].bonus,
      ab = SKILL_AB[id];
    const name = window.SKILL_NAMES[id];
    const jack = E.dump.skills[id].proficiency === "halfProficiency";
    return `<article class="check-card">
      <div class="check-top"><div><h3 class="check-name">${esc(T.checkOf(name, AB[ab]))}</h3></div><span class="check-bonus num">${bonus}</span></div>
      <div class="say"><div class="say-label"><img src="${D20}" alt="" width="20" height="20">${T.sayToDm}</div><p class="say-text">${esc(T.rollSay(bonus))}</p>
        <div class="roll"><label for="chk${idx}">${T.rolledLabel}</label><div class="roll-row"><input class="input num" id="chk${idx}" name="chk${idx}" type="number" inputmode="numeric" min="1" max="20" placeholder="${T.rolledPlaceholder}" data-checkroll="${id}" autocomplete="off"><output class="roll-out num" for="chk${idx}" aria-live="polite"></output></div></div></div>
      <dl class="facts"><dt>${T.builtAs}</dt><dd class="num">${esc(bonus)} = ${esc(partsText(parts))}${jack ? `<span class="why-s">${esc(T.jackGloss)}</span>` : ""}</dd></dl>
    </article>`;
  }

  function checksBodyHTML() {
    const q = S.checkQ || "";
    const it = S.checkSkill ? { skills: [S.checkSkill] } : matchIntent(q);
    const chips = INTENTS.map(
      (x) =>
        `<button type="button" class="chip-btn" data-intent="${esc(x.label[L])}">${esc(x.label[L])}</button>`
    ).join("");
    let body;
    if (it) {
      body = `<div class="check-deal">${it.skills.map(checkCardHTML).join("")}</div>${it.skills.length > 1 ? `<p class="panel-sub">${T.checkEither}</p>` : ""}`;
    } else if (q.trim().length >= 3) {
      body = `<p class="panel-sub">${T.checkNone}</p>`;
    } else {
      const rows = Object.keys(E.dump.skills)
        .sort((a, b) => window.SKILL_NAMES[a].localeCompare(window.SKILL_NAMES[b], L))
        .map((id) => {
          const p = E.dump.skills[id].proficiency;
          return `<li><button type="button" class="skill-row" data-skill="${id}"><span><span class="dot ${{ proficient: "p", expertise: "e", halfProficiency: "h" }[p] || ""}" aria-hidden="true"></span>${window.SKILL_NAMES[id]} <span class="ab">${T.abbr[SKILL_AB[id]]}</span></span><b class="num">${E.dump.skills[id].bonus}</b></button></li>`;
        })
        .join("");
      body = `<h3 class="panel-title">${T.myNumber}</h3><p class="panel-sub">${T.myNumberSub}</p>
        <h4 class="mini-h">${T.savesTitle}</h4>${savesHTML(false)}
        <h4 class="mini-h">${T.skillsAll} · ${T.passivePerception} <b class="num">${E.dump.passives.perception}</b></h4>
        <ul class="skill-list">${rows}</ul>
        <p class="panel-sub legend"><span class="dot p"></span>${T.proficient} <span class="dot e"></span>${T.expertise} <span class="dot h"></span>${T.jackWord}</p>`;
    }
    return `${body}<div class="quick"><span class="panel-sub">${T.checkQuick}</span>${chips}</div>`;
  }

  function openChecks(q, skill) {
    closePop();
    S.checkQ = q || "";
    S.checkSkill = skill || null;
    const el = $("#checks");
    el.innerHTML = `<div class="checks-head"><label class="search"><i class="ph ph-magnifying-glass" aria-hidden="true"></i><span class="sr-only">${T.checkLabel}</span>
        <input id="checkIn" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="${T.checkPlaceholder}" value="${esc(S.checkQ)}"></label>
        <button type="button" class="btn btn-ghost" data-checks="close"><i class="ph ph-x" aria-hidden="true"></i><span class="sr-only">${T.closeAll}</span></button></div>
      <div class="checks-body" id="checksBody">${checksBodyHTML()}</div>`;
    el.classList.add("open");
    $("#scrim").classList.add("open", "for-checks");
    const inp = $("#checkIn");
    inp.addEventListener("input", () => {
      S.checkQ = inp.value;
      S.checkSkill = null;
      $("#checksBody").innerHTML = checksBodyHTML();
    });
    if (!q) inp.focus({ preventScroll: true });
  }
  function closeChecks() {
    $("#checks").classList.remove("open");
    $("#scrim").classList.remove("open", "for-checks");
  }

  function planHTML() {
    // Top 2–3 moves, each with two plain reasons: the engine's why line, then cost and effect.
    const ranked = rankedSteps();
    const lead = leadSteps();
    const rest = ranked.filter((st) => !lead.includes(st));
    const item = (st) => {
      const card = window.CARDS.find((c) => c.plan === st.stepId);
      const trig = st.shape === "reaction";
      const sit = sitFor(st.stepId);
      const attr = card ? `data-card="${card.id}"` : `data-ex="move"`;
      const r2 = card ? `<span class="plan-why">${esc(reasonTwo(card))}</span>` : "";
      const k = rk(st.shape);
      const art = card
        ? `<img class="plan-art" src="${card.art}" alt="" width="44" height="44">`
        : `<span class="plan-art">${shape(k)}</span>`;
      return `<li><button type="button" class="plan-item k-${k} ${trig ? "is-trigger" : ""} ${sit ? "is-sit" : ""}" ${attr}>
        ${art}<span class="plan-text"><span>${shape(k)} ${esc(st.before)}<strong>${esc(st.strong)}</strong>${esc(st.after)}</span>${st.why ? `<span class="plan-why">${esc(fmt(st.why))}</span>` : ""}${r2}${sit ? `<span class="sit-tag"><i class="ph-fill ph-target" aria-hidden="true"></i>${esc(T.forSit(T.sits[sit]))}</span>` : ""}</span>
        <span class="tag">${S.pinned.has(st.stepId) ? `<i class="ph-fill ph-push-pin" aria-label="${T.pinnedTag}"></i>` : trig ? T.planTrigger : ""}</span></button>${menuBtn(st)}</li>`;
    };
    const chips = Object.keys(SIT_STEPS)
      .map(
        (k) =>
          `<button type="button" class="sit-chip" aria-pressed="${S.sits.has(k)}" data-sit="${k}">${S.sits.has(k) ? '<i class="ph-fill ph-check-circle" aria-hidden="true"></i>' : '<i class="ph ph-circle" aria-hidden="true"></i>'}${T.sits[k]}</button>`
      )
      .join("");
    const head = `<div class="plan-head"><h2 class="panel-title" id="planT"><i class="ph-fill ph-star" aria-hidden="true"></i> ${T.planTitle}</h2><span class="panel-sub">${S.planOff ? T.planSub : T.sitLabel}</span><button type="button" class="link-btn plan-toggle" data-plan="toggle" aria-pressed="${!S.planOff}">${S.planOff ? T.planShow : T.planHide}</button></div>`;
    if (S.planOff) {
      const t = lead[0];
      return `<section class="plan is-off" aria-labelledby="planT">${head}${t ? `<p class="plan-tip"><span class="panel-sub">${T.planTip}:</span> <strong>${esc(t.strong)}</strong>${esc(t.after)}</p>` : ""}</section>`;
    }
    return `<section class="plan" aria-labelledby="planT">${head}
      <div class="sits" role="group" aria-label="${esc(T.sitLabel)}">${chips}</div>
      <ul class="plan-list">${lead.map(item).join("")}</ul></section>`;
  }
  function menuBtn(st) {
    return `<button type="button" class="plan-menu" data-stepmenu="${st.stepId}" aria-label="${esc(T.stepMenu)}: ${esc(st.strong)}" aria-haspopup="true"><i class="ph ph-dots-three" aria-hidden="true"></i></button>`;
  }
  function planMoreHTML() {
    if (S.planOff) return "";
    const lead = leadSteps();
    const rest = rankedSteps().filter((st) => !lead.includes(st));
    const item = (st) => {
      const card = window.CARDS.find((c) => c.plan === st.stepId);
      const attr = card ? `data-card="${card.id}"` : `data-ex="move"`;
      return `<li><button type="button" class="plan-item k-${rk(st.shape)} ${st.shape === "reaction" ? "is-trigger" : ""}" ${attr}>${shape(rk(st.shape))}<span class="plan-text"><span>${esc(st.before)}<strong>${esc(st.strong)}</strong>${esc(st.after)}</span>${st.why ? `<span class="plan-why">${esc(fmt(st.why))}</span>` : ""}</span><span class="tag">${S.hiddenSteps.has(st.stepId) ? T.hiddenTag : st.shape === "reaction" ? T.planTrigger : ""}</span></button>${menuBtn(st)}</li>`;
    };
    return rest.length
      ? `<details class="plan-more"><summary>${T.planMore(rest.length)}</summary><ul class="plan-list">${rest.map(item).join("")}</ul></details>`
      : "";
  }

  function dmKnowHTML(where) {
    const items = [
      ["ph-shield-slash", T.dmResist],
      ["ph-sparkle", T.dmFey],
      [
        S.res.reaction ? "ph-diamond" : "ph-hourglass-simple",
        S.res.reaction ? T.dmReactionOn : T.dmReactionOff,
      ],
      ["ph-brain", T.dmConc],
    ];
    return `<section class="dm-know dm-${where}" aria-labelledby="dmT-${where}"><h2 class="panel-title" id="dmT-${where}">${T.dmKnow}</h2>
      <ul>${items.map(([i, t]) => `<li><i class="ph ${i}" aria-hidden="true"></i>${esc(t)}</li>`).join("")}</ul></section>`;
  }

  function gemsHTML() {
    const g = (k, name, short) => {
      const on = S.res[k];
      const state =
        k === "move" ? (on ? T.gemMoveLeft : T.gemSpentM) : on ? T.gemReady : T.gemSpent;
      return `<button type="button" class="gem k-${k} ${on ? "" : "is-spent"}" data-ex="${k}" aria-label="${name}: ${state}">
        <span class="gem-stone"><i class="ph-fill ${SHAPE[k]}" aria-hidden="true"></i></span>
        <span class="gem-text"><span class="gem-name"><span class="long">${name}</span><span class="short">${short || name}</span></span><span class="gem-state num">${state}</span></span></button>`;
    };
    return `<div class="gems" role="group" aria-label="${T.gemsLabel}">${g("action", T.gemAction)}${g("bonus", T.gemBonus, T.gemBonusShort)}${g("reaction", T.gemReaction)}${g("move", T.gemMove)}</div>`;
  }

  function boardHTML() {
    return `<section class="board" aria-labelledby="turnT">
      <div class="board-head">
        <div class="turn-title"><h1 id="turnT">${T.yourTurn}</h1><span class="round"><i class="ph-fill ph-hourglass-simple" aria-hidden="true"></i>${T.round}</span><p class="turn-hint">${T.turnHint} <span class="quiet">${T.tableQuiet}</span></p></div>
        <div class="board-actions"><button type="button" class="btn btn-ghost" id="reset"><i class="ph ph-arrow-counter-clockwise" aria-hidden="true"></i><span>${T.resetTurn}</span></button></div>
      </div>
      ${S.lastSay ? `<div class="last-say k-${S.lastSay.kind}"><img src="${D20}" alt="" width="20" height="20"><span><b>${T.sayToDm}:</b> ${esc(S.lastSay.text)}</span><button type="button" class="btn btn-ghost" data-undo="${S.lastSay.logId}"><i class="ph ph-arrow-u-up-left" aria-hidden="true"></i>${T.undo}</button></div>` : ""}
      <div class="board-mid">${planHTML()}
        <div class="board-foot">${planMoreHTML()}
</div>
        ${dmKnowHTML("phone")}
      </div>
      ${gemsHTML()}
    </section>`;
  }

  function logHTML() {
    const items = S.log
      .slice()
      .reverse()
      .map(
        (e) =>
          `<li class="log-item"><span>${esc(e.text)}</span>${e.undo ? `<button type="button" class="btn btn-ghost undo" data-undo="${e.id}"><i class="ph ph-arrow-u-up-left" aria-hidden="true"></i>${T.undo}</button>` : ""}<span class="when">${e.when}</span></li>`
      )
      .join("");
    return `<aside class="log" id="log" aria-labelledby="logT">${dmKnowHTML("desk")}<div class="log-head"><h2 class="panel-title" id="logT">${T.logTitle}</h2></div>
      <ul class="log-list" aria-live="polite">${items}</ul>
      <p class="credit">${T.credit.replace("game-icons.net", '<a href="https://game-icons.net">game-icons.net</a>')}</p></aside>`;
  }

  function handHTML() {
    const cards = visibleCards();
    const count = (k) => window.CARDS.filter((c) => k === "all" || c.kind === k).length;
    const f = (k, label) =>
      `<button type="button" aria-pressed="${S.filter === k}" data-filter="${k}">${k !== "all" ? shape(k) : ""}${label}<span class="cnt num">${count(k)}</span></button>`;
    const body =
      S.view === "cards"
        ? `<div class="hand-scroller"><div class="hand-row" id="handRow">${cards.map((c, i) => cardHTML(c, i)).join("")}</div>
          <button type="button" class="hand-nav prev" data-scroll="-1" aria-label="${T.scrollPrev}" aria-controls="handRow"><i class="ph ph-caret-left" aria-hidden="true"></i></button>
          <button type="button" class="hand-nav next" data-scroll="1" aria-label="${T.scrollNext}" aria-controls="handRow"><i class="ph ph-caret-right" aria-hidden="true"></i></button></div>`
        : `<ul class="hand-list">${cards.map(rowHTML).join("")}</ul>`;
    return `<section class="hand" id="hand" aria-labelledby="handT">
      <div class="hand-head">
        <h2 class="panel-title" id="handT">${T.handTitle}</h2>
        <div class="seg filter" role="group" aria-label="${T.filterLabel}">${f("all", T.fAll)}${f("action", T.fAction)}${f("bonus", T.fBonus)}${f("reaction", T.fReaction)}</div>
        <span class="spacer"></span>
        <span class="keys-hint"><kbd>1</kbd>–<kbd>9</kbd> ${T.keysHint.replace(/^\S+ \S+ /, "")}</span>
        <div class="seg" role="group" aria-label="${T.viewLabel}">
          <button type="button" aria-pressed="${S.view === "cards"}" data-view="cards"><i class="ph ph-cards" aria-hidden="true"></i>${T.viewCards}</button>
          <button type="button" aria-pressed="${S.view === "list"}" data-view="list"><i class="ph ph-list" aria-hidden="true"></i>${T.viewList}</button>
        </div>
      </div>${body}</section>`;
  }

  function spellsHTML() {
    const by = (ids) => ids.map((id) => window.CARDS.find((c) => c.id === id));
    const grp = (title, ids, extra) =>
      `<section class="deck-group"><h2>${title}${extra || ""}</h2><div class="deck-grid">${by(
        ids
      )
        .map((c, i) => cardHTML(c, i, { noKeys: true }))
        .join("")}</div></section>`;
    return `<section class="deck-view" aria-labelledby="spT"><h1 id="spT">${T.spellsTitle}</h1>
      ${grp(T.cantrips, ["vicious-mockery", "minor-illusion"])}
      ${grp(T.level1, ["thunderwave", "charm-person", "healing-word", "dissonant-whispers", "faerie-fire"], pips(S.slots1, 4))}
      ${grp(T.level2, ["shatter"], pips(S.slots2, 2))}</section>`;
  }

  function packHTML() {
    const it = window.ITEMS.map((x) => {
      const inner = `<span class="card-art"><img src="${x.art}" alt="" width="164" height="164"></span><span class="card-body"><span class="card-name">${esc(x.name[L])}</span><span class="card-key">${x.n ? `<b class="num">${x.n}</b>` : ""}<span>${esc(x.l[L])}</span></span></span>`;
      return x.card
        ? `<button type="button" class="card is-lit k-action" data-card="${x.card}">${inner}</button>`
        : `<div class="card">${inner}</div>`;
    }).join("");
    return `<section class="deck-view" aria-labelledby="pkT"><h1 id="pkT">${T.packTitle}</h1><p class="panel-sub">${T.packNote}</p><div class="deck-grid" style="margin-top:20px">${it}</div></section>`;
  }

  function heroSheetHTML() {
    const d = E.dump,
      A = window.ABILITY_NAMES,
      SK = window.SKILL_NAMES;
    const ab = Object.entries(d.abilities)
      .map(
        ([k, v]) =>
          `<div class="ability"><div class="ab-name">${A[k]}</div><div class="ab-mod num">${v.mod}</div><div class="ab-score num">${v.score}</div></div>`
      )
      .join("");
    const saves = Object.entries(d.saves)
      .map(
        ([k, v]) =>
          `<li><span><span class="dot ${v.proficient ? "p" : ""}" aria-hidden="true"></span>${A[k]}</span><b class="num">${v.bonus}</b></li>`
      )
      .join("");
    const dotCls = { proficient: "p", expertise: "e", halfProficiency: "h" };
    const sk = Object.entries(d.skills)
      .sort((a, b) => SK[a[0]].localeCompare(SK[b[0]], L))
      .map(
        ([k, v]) =>
          `<li><span><span class="dot ${dotCls[v.proficiency] || ""}" aria-hidden="true"></span>${SK[k]}</span><b class="num">${v.bonus}</b></li>`
      )
      .join("");
    const pas = Object.entries(d.passives)
      .map(([k, v]) => `<li><span>${SK[k]}</span><b class="num">${v}</b></li>`)
      .join("");
    return `<section class="deck-view" aria-labelledby="heT"><h1 id="heT">${T.heroBack}</h1><p class="panel-sub">${T.heroBackHint}</p>
      <div class="digital"><label class="switch"><input type="checkbox" role="switch" disabled><span class="switch-ui" aria-hidden="true"></span><span>${T.digitalRoll}</span></label><span class="panel-sub">${T.digitalRollHint}</span></div>
      <section class="deck-group"><h2>${T.abilities}</h2><div class="sheet-grid">${ab}</div></section>
      <div class="cols">
        <section class="deck-group"><h2>${T.saves}</h2><ul class="kv">${saves}</ul>
          <h2 style="margin-top:22px">${T.vitals}</h2><ul class="kv">
          <li><span>${T.acLong}</span><b class="num">13</b></li><li><span>${T.hpLong}</span><b class="num">${S.hp} / 24</b></li>
          <li><span>${T.init}</span><b class="num">+2</b></li><li><span>${T.speed}</span><b class="num">${T.gemMoveLeft}</b></li>
          <li><span>${T.proficiencyTitle}</span><b class="num">+${d.proficiencyBonus}</b></li><li><span>${T.dc}</span><b class="num">${d.spellcasting.saveDC}</b></li>
          <li><span>${T.spellAtk}</span><b class="num">+${d.spellcasting.attackBonus}</b></li></ul></section>
        <section class="deck-group"><h2>${T.skills}</h2><ul class="kv">${sk}</ul>
          <p class="panel-sub" style="margin-top:10px"><span class="dot p"></span>${T.proficient} <span class="dot e" style="margin-left:10px"></span>${T.expertise} <span class="dot h" style="margin-left:10px"></span>${T.half}</p></section>
        <section class="deck-group"><h2>${T.passives}</h2><ul class="kv">${pas}</ul></section>
      </div></section>`;
  }

  // ---------- Render ----------
  function render() {
    const stage = $("#stage");
    let main;
    if (S.tab === "hand") main = boardHTML() + logHTML() + handHTML();
    else main = { spells: spellsHTML, pack: packHTML, hero: heroSheetHTML }[S.tab]();
    stage.innerHTML = heroStripHTML() + heroColHTML() + main;
    syncURL();
    const row = $("#handRow");
    if (row) {
      row.addEventListener("scroll", () => edgeState(row), { passive: true });
      edgeState(row);
    }
  }
  // The hand fades at an edge only while more cards wait beyond it; the arrow buttons follow.
  function edgeState(row) {
    const sc = row.parentElement;
    sc.classList.toggle("more-left", row.scrollLeft > 4);
    sc.classList.toggle(
      "more-right",
      row.scrollLeft + row.clientWidth < row.scrollWidth - 4
    );
  }
  // The URL mirrors the hand's filter and view, so a shared link opens the same hand.
  function syncURL() {
    const p = new URLSearchParams(location.search);
    S.filter === "all" ? p.delete("filter") : p.set("filter", S.filter);
    S.view === "cards" ? p.delete("view") : p.set("view", S.view);
    const qs = p.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }

  function renderChrome() {
    const qs = (tab) => {
      const p = new URLSearchParams();
      if (tab !== "hand") p.set("tab", tab);
      if (L === "en") p.set("lang", "en");
      const s = p.toString();
      return s ? "?" + s : "play.html";
    };
    const tabs = [
      ["hand", T.tabHand, "ph-cards"],
      ["spells", T.tabSpells, "ph-sparkle"],
      ["pack", T.tabPack, "ph-backpack"],
      ["hero", T.tabHero, "ph-identification-card"],
    ];
    const link = ([k, label, icon]) =>
      `<a class="tab" href="${qs(k)}" ${S.tab === k ? 'aria-current="page"' : ""}><i class="ph${S.tab === k ? "-fill" : ""} ${icon}" aria-hidden="true"></i>${label}</a>`;
    $("#tabs").setAttribute("aria-label", T.navMain);
    $("#tabs").innerHTML = tabs.map(link).join("");
    $("#tabbar").setAttribute("aria-label", T.navMain);
    $("#tabbar").innerHTML = tabs.map(link).join("").replaceAll('class="tab"', "");
    const lp = new URLSearchParams(location.search);
    if (L === "en") lp.delete("lang");
    else lp.set("lang", "en");
    const lang = $("#lang");
    lang.href = "?" + lp.toString();
    lang.querySelector("span").textContent = T.langSwitch;
    lang.setAttribute("lang", L === "en" ? "it" : "en");
    $("#brand").setAttribute("aria-label", `${T.roster} · d20 Folio`);
    $("#logOpenLabel").textContent = T.logTitle;
    $("#checkTrigger").innerHTML =
      `<i class="ph ph-magnifying-glass" aria-hidden="true"></i><span class="ct-text">${T.checkPlaceholder}</span><kbd aria-hidden="true">/</kbd>`;
    $("#checkTrigger").setAttribute("aria-label", T.checkTitle);
    $("#checks").setAttribute("aria-label", T.checkTitle);
    document.querySelector(".sr-only[href='#hand']").textContent = T.skip;
  }

  // ---------- Detail: the card turned over ----------
  let lastFocus = null;
  function detailHTML(c) {
    const st = stateOf(c);
    const tags = [
      `<span class="tag-pill k-${c.kind}">${shape(c.kind)}${KIND_WORD[c.kind]}</span>`,
      `<span class="tag-pill">${COST_WORD[c.cost]}</span>`,
    ];
    if (c.planStep)
      tags.push(
        `<span class="tag-pill is-plan"><i class="ph-fill ph-star" aria-hidden="true"></i>${T.inPlan}</span>`
      );
    if (st.flag === "trigger")
      tags.push(
        `<span class="tag-pill"><i class="ph-fill ph-lightning" aria-hidden="true" style="color:var(--reaction)"></i>${T.onTrigger}</span>`
      );
    const roll = c.roll
      ? `<div class="roll"><label for="rollIn">${T.rolledLabel}</label><div class="roll-row"><input class="input num" id="rollIn" name="roll" type="number" inputmode="numeric" min="1" max="20" placeholder="${T.rolledPlaceholder}" autocomplete="off"><output class="roll-out num" id="rollOut" for="rollIn" aria-live="polite"></output></div></div>`
      : "";
    const facts = [];
    if (c.gistT) facts.push([T.rowWhat, esc(c.gistT)]);
    if (c.rangeT) facts.push([T.rowRange, esc(c.rangeT)]);
    if (c.durationT) facts.push([T.rowDuration, esc(c.durationT)]);
    if (c.mathT) facts.push([T.rowNumber, esc(c.mathT)]);
    if (c.planStep)
      facts.push([
        T.rowWhy,
        `${esc(c.planStep.before)}<b>${esc(c.planStep.strong)}</b>${esc(c.planStep.after)}${c.planStep.why ? `<span class="why-s">${esc(fmt(c.planStep.why))}</span>` : ""}`,
      ]);
    return `<div class="flip k-${c.kind}">
      <div class="face face-front" aria-hidden="true"><img src="${c.art}" alt="" width="420" height="640"></div>
      <div class="face face-back">
        <div class="back-scroll">
          <div class="back-head"><img src="${c.art}" alt="" width="64" height="64"><div><h2 class="back-title" id="detailTitle">${esc(c.title)}</h2><div class="back-tags">${tags.join("")}</div></div></div>
          <div class="say"><div class="say-label"><img src="${D20}" alt="" width="20" height="20">${T.sayToDm}</div><p class="say-text">${esc(c.sayT)}</p>${roll}</div>
          <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
        </div>
        <div class="back-foot"><button type="button" class="btn btn-play" id="playBtn">${T.play}</button><button type="button" class="btn" id="closeBtn"><i class="ph ph-x" aria-hidden="true"></i>${T.close}</button></div>
      </div></div>`;
  }

  function openCard(id, focusPlay = true) {
    const c = window.CARDS.find((x) => x.id === id);
    if (!c) return;
    closePop();
    lastFocus = document.activeElement;
    S.open = id;
    const det = $("#detail");
    det.className = `detail k-${c.kind}`;
    det.innerHTML = detailHTML(c);
    det.classList.add("open");
    $("#scrim").classList.add("open");
    document
      .querySelectorAll(".card.is-open")
      .forEach((el) => el.classList.remove("is-open"));
    document
      .querySelectorAll(`.card[data-card="${id}"]`)
      .forEach((el) => el.classList.add("is-open"));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => det.classList.add("flipped"))
    );
    const rollIn = $("#rollIn");
    if (rollIn) rollIn.addEventListener("input", () => updateRoll(c));
    if (focusPlay) setTimeout(() => $("#playBtn").focus({ preventScroll: true }), 30);
  }
  function updateRoll(c) {
    const v = parseInt($("#rollIn").value, 10);
    $("#rollOut").textContent =
      v >= 1 && v <= 20 ? T.totalSay(v + c.roll.mod, T[c.roll.what]) : "";
  }
  function closeCard() {
    if (!S.open) return;
    S.open = null;
    const det = $("#detail");
    det.classList.remove("flipped", "open");
    $("#scrim").classList.remove("open");
    document
      .querySelectorAll(".card.is-open")
      .forEach((el) => el.classList.remove("is-open"));
    if (lastFocus && document.contains(lastFocus))
      lastFocus.focus({ preventScroll: true });
  }

  function addLog(text, undo) {
    S.log.push({
      id: logSeq++,
      text,
      when: new Date().toLocaleTimeString(L === "it" ? "it-IT" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      undo,
    });
  }
  function play(id) {
    const c = window.CARDS.find((x) => x.id === id);
    const before = snapshot();
    S.res[c.kind] = false;
    if (c.cost === "slot1") S.slots1 = Math.max(0, S.slots1 - 1);
    if (c.cost === "slot2") S.slots2 = Math.max(0, S.slots2 - 1);
    if (c.id === "bardic-inspiration" || c.id === "cutting-words")
      S.bi = Math.max(0, S.bi - 1);
    addLog(
      T.logPlayed(c.title, [KIND_WORD[c.kind], COST_WORD[c.cost]].join(" · ")),
      before
    );
    S.lastSay = { text: c.sayT, kind: c.kind, logId: S.log[S.log.length - 1].id };
    closeCard();
    render();
  }
  function changeHp(sign, inputId) {
    const inp = document.getElementById(inputId);
    const n = parseInt(inp.value, 10);
    if (!(n > 0)) {
      inp.focus();
      return;
    }
    const before = snapshot();
    S.hp = sign === "-" ? Math.max(0, S.hp - n) : Math.min(S.hpMax, S.hp + n);
    addLog(sign === "-" ? T.logDamage(n, S.hp) : T.logHeal(n, S.hp), before);
    closePop();
    render();
  }

  // ---------- Explain popover ----------
  let popFor = null;
  function openPop(btn) {
    let ex = EX[btn.dataset.ex];
    if (btn.dataset.save) {
      const ab = btn.dataset.save,
        b = E.dump.saves[ab].bonus;
      ex = {
        title: T.saveOf(AB[ab]),
        say: T.rollSay(b),
        math: `${b} = ${partsText(saveParts(ab))}`,
        body: G("savingThrow"),
      };
    }
    if (!ex) return;
    const pop = $("#pop");
    if (popFor === btn && pop.classList.contains("open")) {
      closePop();
      return;
    }
    const say = ex.say
      ? `<p class="pop-say num"><img src="${D20}" alt="" width="18" height="18">${esc(ex.say)}</p>`
      : "";
    const dmg =
      btn.dataset.ex === "hp"
        ? `<div class="pop-dmg"><label for="dmgPop">${T.damageHint}</label><div class="dmg-row">${damageHTML("dmgPop")}</div></div>`
        : "";
    pop.style.width = "";
    pop.innerHTML = `<h3 id="popTitle">${esc(ex.title)}</h3>${say}${dmg}${ex.math ? `<p class="math num">${esc(ex.math)}</p>` : ""}<p>${esc(ex.body)}</p>`;
    const r = btn.getBoundingClientRect();
    const w = Math.min(320, innerWidth - 24);
    let left = Math.min(Math.max(12, r.left), innerWidth - w - 12);
    let top = r.bottom + 8;
    pop.style.left = left + "px";
    pop.style.top = top + "px";
    pop.classList.add("open");
    const ph = pop.offsetHeight;
    if (top + ph > innerHeight - 12) pop.style.top = Math.max(12, r.top - ph - 8) + "px";
    popFor = btn;
    btn.setAttribute("aria-expanded", "true");
  }
  function openStepMenu(btn) {
    const id = btn.dataset.stepmenu,
      pop = $("#pop");
    if (popFor === btn && pop.classList.contains("open")) {
      closePop();
      return;
    }
    const pinned = S.pinned.has(id),
      hidden = S.hiddenSteps.has(id);
    pop.innerHTML = `<h3 id="popTitle">${esc(T.stepMenu)}</h3><div class="menu">
      <button type="button" class="menu-item" data-pin="${id}"><i class="ph ph-push-pin" aria-hidden="true"></i>${pinned ? T.unpinStep : T.pinStep}</button>
      <button type="button" class="menu-item" data-hidestep="${id}"><i class="ph ${hidden ? "ph-eye" : "ph-eye-slash"}" aria-hidden="true"></i>${hidden ? T.showStep : T.hideStep}</button></div>`;
    placePop(btn, 240);
  }
  function placePop(btn, width) {
    const pop = $("#pop"),
      r = btn.getBoundingClientRect();
    const w = Math.min(width, innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.min(Math.max(12, r.right - w), innerWidth - w - 12) + "px";
    pop.style.top = r.bottom + 8 + "px";
    pop.classList.add("open");
    const ph = pop.offsetHeight;
    if (r.bottom + 8 + ph > innerHeight - 12)
      pop.style.top = Math.max(12, r.top - ph - 8) + "px";
    popFor = btn;
    btn.setAttribute("aria-expanded", "true");
  }
  function closePop() {
    $("#pop").classList.remove("open");
    if (popFor) popFor.setAttribute("aria-expanded", "false");
    popFor = null;
  }

  // ---------- Events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a, #scrim");
    if (!t) {
      if (!e.target.closest("#pop")) closePop();
      return;
    }
    if (t.id === "scrim") {
      closeChecks();
      return closeCard();
    }
    if (t.id === "closeBtn") return closeCard();
    if (t.id === "playBtn") return play(S.open);
    if (t.id === "reset") {
      S.lastSay = null;
      restore(turnStart);
      addLog(T.logReset);
      return render();
    }
    if (t.id === "logOpen") {
      $("#log")?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
      return;
    }
    if (t.dataset.ex || t.dataset.save) return openPop(t);
    if (t.dataset.checks === "open") return openChecks("");
    if (t.dataset.checks === "close") return closeChecks();
    if (t.dataset.intent) return openChecks(t.dataset.intent);
    if (t.dataset.skill)
      return openChecks(window.SKILL_NAMES[t.dataset.skill], t.dataset.skill);
    if (t.dataset.card) return openCard(t.dataset.card);
    if (t.dataset.filter) {
      S.filter = t.dataset.filter;
      return render();
    }
    if (t.dataset.view) {
      S.view = t.dataset.view;
      return render();
    }
    if (t.dataset.scroll) {
      const row = $("#handRow");
      row.scrollBy({
        left: +t.dataset.scroll * row.clientWidth * 0.8,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
      return;
    }
    if (t.dataset.stepmenu) return openStepMenu(t);
    if (t.dataset.pin) {
      const k = t.dataset.pin;
      S.pinned.has(k) ? S.pinned.delete(k) : S.pinned.add(k);
      S.hiddenSteps.delete(k);
      closePop();
      return render();
    }
    if (t.dataset.hidestep) {
      const k = t.dataset.hidestep;
      S.hiddenSteps.has(k) ? S.hiddenSteps.delete(k) : S.hiddenSteps.add(k);
      S.pinned.delete(k);
      closePop();
      return render();
    }
    if (t.dataset.sit) {
      const k = t.dataset.sit;
      S.sits.has(k) ? S.sits.delete(k) : S.sits.add(k);
      return render();
    }
    if (t.dataset.plan) {
      S.planOff = !S.planOff;
      return render();
    }
    if (t.dataset.undo) {
      if (S.lastSay && S.lastSay.logId === +t.dataset.undo) S.lastSay = null;
    }
    if (t.dataset.undo) {
      const i = S.log.findIndex((x) => x.id === +t.dataset.undo);
      if (i >= 0) {
        restore(S.log[i].undo);
        S.log.splice(i, 1);
        render();
      }
      return;
    }
    if (t.dataset.hp) return changeHp(t.dataset.hp, t.dataset.for);
    closePop();
  });
  document.addEventListener("input", (e) => {
    const id = e.target.dataset && e.target.dataset.checkroll;
    if (!id) return;
    const v = parseInt(e.target.value, 10),
      out = e.target.parentElement.querySelector("output");
    out.textContent =
      v >= 1 && v <= 20
        ? T.saidAs(
            v + parseInt(E.dump.skills[id].bonus.replace("−", "-"), 10),
            window.SKILL_NAMES[id]
          )
        : "";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("#pop").classList.contains("open")) closePop();
      else if ($("#checks").classList.contains("open")) closeChecks();
      else closeCard();
      return;
    }
    if (e.key === "/" && !e.target.matches("input")) {
      e.preventDefault();
      openChecks("");
      return;
    }
    if (e.target.matches("input") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (S.tab === "hand" && /^[1-9]$/.test(e.key)) {
      const c = visibleCards()[+e.key - 1];
      if (c) {
        e.preventDefault();
        openCard(c.id);
      }
    }
  });

  // ---------- Boot ----------
  document.title = `Lyra Voss · ${T.tabHand} · d20 Folio`;
  renderChrome();
  render();
  const ready = () => document.documentElement.classList.add("is-ready");
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() =>
    setTimeout(ready, 120)
  );
  const q = params.get("q");
  if (q !== null) setTimeout(() => openChecks(q), 200);
  const focusSave = params.get("focus");
  if (focusSave)
    setTimeout(() => {
      const btn = [...document.querySelectorAll(`[data-save="${focusSave}"]`)].find(
        (b) => b.offsetParent
      );
      if (btn) {
        btn.focus();
        openPop(btn);
      }
    }, 300);
  const flip = params.get("flip");
  if (flip) {
    setTimeout(() => {
      openCard(flip, false);
      const r = params.get("roll");
      if (r && $("#rollIn")) {
        $("#rollIn").value = r;
        updateRoll(window.CARDS.find((c) => c.id === flip));
      }
    }, 200);
  }
  window.__mano = { S, openCard, closeCard, play, render };
})();
