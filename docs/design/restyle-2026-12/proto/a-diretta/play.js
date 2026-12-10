// Direction A (Diretta): Lyra's live turn. Renders the score strip, the "Adesso" panel built
// around the engine playbook, the damage input, the play-by-play feed and the explain caption.
// Prototype only: the state lives in memory and resets on reload.
(() => {
  const L = window.LANG;
  const S = window.STR[L];
  const E = window.ENGINE;
  const q = new URLSearchParams(location.search);
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.lang = L;
  const withLang = (href) =>
    L === "en" ? href + (href.includes("?") ? "&" : "?") + "lang=en" : href;

  // ---- state -------------------------------------------------------------------------------
  const HP_MAX = 24;
  const state = {
    hp: 15,
    slots: { 1: 3, 2: 2 },
    insp: 2,
    used: { action: null, bonus: null, reaction: null, move: false },
    open:
      q.get("open") ||
      (matchMedia("(min-width: 1024px)").matches ? "action:default-attack" : null),
    pinned: new Set(),
    hidden: new Set(),
    menu: null,
    sits: new Set((q.get("sit") ?? "adjacent").split(",").filter(Boolean)),
    tips: q.get("tips") !== "0",
    mode: q.get("mode") === "explore" ? "explore" : "fight",
    query: q.get("q") || "",
    rolled: {},
    log: [],
    allOpen: q.get("all") === "1",
    tab: q.get("tab") || "live",
  };

  // ---- lookups -----------------------------------------------------------------------------
  const opt = (id) => window.OPTIONS.find((o) => o.id === id);
  function optName(o) {
    if (o.name) return o.name[L];
    if (o.spell) return E.spells[o.id][L].name;
    if (o.feature) return E.features[o.id][L].name;
    return o.id;
  }
  function optGist(o) {
    if (o.spell) return L === "it" ? E.spells[o.id].it.gist : o.en;
    if (o.feature)
      return L === "it" ? E.features[o.id].it.gist : E.features[o.id].en.gist;
    return o.gloss ? E.glossary[o.gloss][L] : "";
  }
  // Can this option still be played this turn? Routes that close drop off the list.
  function playable(o) {
    if (state.used[o.res]) return false;
    if (o.slot && !(state.slots[1] > 0 || state.slots[2] > 0)) return false;
    if (o.slot === 2 && state.slots[2] <= 0) return false;
    if (
      (o.id === "bard-bardic-inspiration" || o.id === "bard-lore-cutting-words") &&
      state.insp <= 0
    )
      return false;
    return true;
  }
  const RES = ["action", "bonus", "reaction", "move"];
  const SHAPE = {
    // BG3's cost language: circle = Action, triangle = Bonus Action, diamond = Reaction.
    action:
      '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/></svg>',
    bonus:
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 14.5H1z"/></svg>',
    reaction:
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 15 8 8 15 1 8z"/></svg>',
    move: '<i class="ti ti-walk" aria-hidden="true"></i>',
  };
  const RES_TERM = {
    action: "action",
    bonus: "bonusAction",
    reaction: "reaction",
    move: "speedMove",
  };

  // ---- static chrome -----------------------------------------------------------------------
  function chrome() {
    document.querySelectorAll("[data-s]").forEach((el) => {
      const v = el.dataset.s.split(".").reduce((o, k) => o[k], S);
      el.textContent = v;
    });
    $("#palette-input").setAttribute("placeholder", S.cmdHint + "…");
    $("#palette-input").setAttribute("aria-label", S.cmdHint);
    $(".skip").textContent = L === "it" ? "Vai al contenuto" : "Skip to content";
    document
      .querySelectorAll("[data-aria]")
      .forEach((el) => el.setAttribute("aria-label", S[el.dataset.aria]));
    $("[data-href-lang]").href = withLang("roster.html");
    const lang = $("[data-lang-link]");
    lang.href = L === "it" ? "?lang=en" : "?";
    lang.setAttribute("hreflang", L === "it" ? "en" : "it");
    const tabs = $("#tabs");
    tabs.removeAttribute("role");
    const icons = { live: "broadcast", sheet: "list-details", diary: "notebook" };
    tabs.innerHTML = `<div role="tablist" class="tablist">${["live", "sheet", "diary"]
      .map(
        (k) => `
      <button type="button" role="tab" id="tab-${k}" aria-controls="view-${k}" data-tab="${k}">
        <i class="ti ti-${icons[k]}" aria-hidden="true"></i><span>${S.tabs[k]}</span>
      </button>`
      )
      .join("")}</div>`;
    document.querySelectorAll(".view").forEach((v) => {
      v.id = "view-" + v.dataset.view;
      v.setAttribute("role", "tabpanel");
      v.setAttribute("aria-labelledby", "tab-" + v.dataset.view);
    });
  }

  function setTab(k) {
    state.tab = k;
    const u = new URL(location.href);
    if (k === "live") u.searchParams.delete("tab");
    else u.searchParams.set("tab", k);
    history.replaceState(null, "", u);
    document.querySelectorAll("[role=tab]").forEach((b) => {
      const on = b.dataset.tab === k;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".view").forEach((v) => (v.hidden = v.dataset.view !== k));
    if (k === "sheet") renderSheet();
    if (k === "diary") renderDiary();
  }

  // ---- score strip -------------------------------------------------------------------------
  function hpTone(hp) {
    const r = hp / HP_MAX;
    return r > 0.5 ? "ok" : r > 0.25 ? "warn" : "bad";
  }
  function pips(left, total) {
    return `<span class="pips" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < left ? "on" : ""}"></i>`).join("")}</span>`;
  }
  function stat(term, label, value, extra = "") {
    return `<button type="button" class="stat ${extra}" data-explain="${term}">
      <span class="stat-label">${label}</span><span class="stat-value num">${value}</span></button>`;
  }
  function renderStrip() {
    const sp = (n) => (L === "it" ? `${n} m` : `${n} ft`);
    $("#strip").innerHTML = `
      <div class="strip-in">
        <div class="who">
          <div class="who-art"><img src="../art/lyra.webp" alt="" width="800" height="1200" fetchpriority="high"></div>
          <div class="who-text">
            <h1 class="who-name" translate="no">Lyra Voss</h1>
            <p class="who-cls">${S.cls}</p>
          </div>
        </div>
        <button type="button" class="hp hp-${hpTone(state.hp)}" data-explain="hitPoints">
          <span class="hp-top">
            <span class="stat-label">${S.hp} <i class="ti ti-heart-minus hp-edit" aria-hidden="true"></i></span>
            <span class="hp-num num"><b id="hp-now">${state.hp}</b><span class="hp-max">/${HP_MAX}</span></span>
          </span>
          <span class="bar" aria-hidden="true"><span class="bar-fill" style="--v:${state.hp / HP_MAX}"></span></span>
        </button>
        <div class="stats">
          ${stat("armorClass", S.ac, "13", "stat-ac")}
          ${stat("initiative", S.init, "+2")}
          ${stat("speed", S.speed, sp(L === "it" ? 9 : 30))}
          ${stat("spellSaveDc", S.dc, "13")}
          ${stat("spellAttack", S.spAtk, "+5", "stat-spatk")}
          <button type="button" class="stat stat-res stat-slots" data-explain="spellSlot">
            <span class="stat-label">${S.slots}</span>
            <span class="stat-value"><span class="num">${S.slotL1}</span>${pips(state.slots[1], 4)}<span class="ph num">${state.slots[1]}/4</span> <span class="num">${S.slotL2}</span>${pips(state.slots[2], 2)}<span class="ph num">${state.slots[2]}/2</span></span>
          </button>
          <button type="button" class="stat stat-res" data-explain="bardicInspiration">
            <span class="stat-label">${S.insp}</span>
            <span class="stat-value"><span class="num">${state.insp}/3</span>${pips(state.insp, 3)}</span>
          </button>
          ${stat("conditions", S.cond, S.condNone, "stat-slot")}
          <button type="button" class="stat stat-slot stat-conc" data-explain="concentration">
            <span class="stat-label"><span class="lbl-long">${S.conc}</span><span class="lbl-short" aria-hidden="true">${S.concShort}</span></span><span class="stat-value">${S.concNone}</span></button>
          <button type="button" class="stat stat-rolls" data-rolls aria-haspopup="dialog">
            <span class="stat-label">${S.rolls}</span><span class="stat-value"><i class="ti ti-dice-5" aria-hidden="true"></i></span></button>
        </div>
      </div>`;
  }

  function renderDmKnow() {
    const items = [
      ["resistances", "shield", S.dmResist],
      ["feyAncestry", "sparkles", S.dmFey],
      ["reaction", null, state.used.reaction ? S.dmReactionUsed : S.dmReaction],
      ["concentration", "brain", S.dmConc],
    ];
    // On phone the score strip keeps only AC, Init, Speed and DC; these move in here.
    const phoneOnly = [
      [
        "spellSlot",
        "flame",
        `${S.slots} ${S.slotL1} ${state.slots[1]}/4 · ${S.slotL2} ${state.slots[2]}/2`,
      ],
      ["bardicInspiration", "music", `${S.insp} ${state.insp}/3`],
      ["conditions", "circle-dashed", `${S.cond}: ${S.condNone.toLowerCase()}`],
      ["spellAttack", "wand", `${S.spAtk} +5`],
    ];
    const wide = matchMedia("(min-width: 721px)").matches;
    $("#dmknow").innerHTML =
      `<details class="dmk-x" ${wide || state.dmkOpen ? "open" : ""}><summary><h2 class="dmk-title" id="dmk-title">${S.dmKnow}</h2>
      <span class="dmk-sum num">· ${items.length}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
      <ul class="dmk-list">${items
        .map(
          ([k, ic, txt]) => `<li><button type="button" class="dmk" data-explain="${k}">
        ${ic ? `<i class="ti ti-${ic}" aria-hidden="true"></i>` : `<span class="glyph g-reaction">${SHAPE.reaction}</span>`}<span>${esc(txt)}</span></button></li>`
        )
        .join(
          ""
        )}${phoneOnly.map(([k, ic, txt]) => `<li class="phone-only"><button type="button" class="dmk" data-explain="${k}"><i class="ti ti-${ic}" aria-hidden="true"></i><span>${esc(txt)}</span></button></li>`).join("")}</ul></details>`;
  }

  // ---- now panel ---------------------------------------------------------------------------
  function resSegment(r) {
    const used = r === "move" ? state.used.move : !!state.used[r];
    const label = S.res[r];
    const val =
      r === "move"
        ? used
          ? S.moveLeft(0)
          : S.moveLeft(L === "it" ? 9 : 30)
        : used
          ? S.resUsed
          : S.resReady;
    return `<li class="seg seg-${r} ${used ? "is-used" : ""}">
      <button type="button" class="seg-btn" data-explain="${RES_TERM[r]}">
        <span class="seg-head"><span class="glyph g-${r}">${SHAPE[r]}</span><span class="seg-label">${label}</span></span>
        <span class="seg-val num">${val}</span>
      </button>
      <span class="seg-bar" aria-hidden="true"><span class="bar-fill" style="--v:${used ? 0 : 1}"></span></span>
    </li>`;
  }

  function sayBlock(o, key) {
    const r = state.rolled[key];
    const total = r ? Number(r) + o.d20 : null;
    return `<div class="say">
      <p class="say-line"><span class="say-label"><i class="ti ti-message-2" aria-hidden="true"></i>${S.sayLabel}</span>
      <span class="say-text">${esc(o.say[L])}</span></p>
      ${
        o.d20
          ? `<div class="rolled">
        <label for="roll-${key}">${S.rolledLabel}</label>
        <input id="roll-${key}" class="num" inputmode="numeric" type="number" min="1" max="20" autocomplete="off" name="d20" data-roll="${key}" value="${r || ""}">
        <output for="roll-${key}" class="rolled-out" aria-live="polite">${total ? esc(S.rolledSay(total)) + (Number(r) === 20 ? `<span class="crit">${S.rolledCrit}</span>` : "") : ""}</output>
      </div>`
          : ""
      }
    </div>`;
  }

  function playRow(step, top = true) {
    const id = window.STEP_OPTION[step.stepId];
    const isMove = id === "move";
    const o = isMove ? null : opt(id);
    const res = isMove ? "move" : o.res;
    const open = state.open === step.stepId;
    const explainKey = isMove ? "speedMove" : id;
    const hasSay = !isMove;
    return `<li class="play-row ${open ? "is-open" : ""} ${top ? "" : "is-compact"}" data-step="${step.stepId}">
      <span class="glyph g-${res}" title="${S.res[res]}">${SHAPE[res]}</span>
      <div class="play-main">
        <p class="play-text">${state.pinned.has(step.stepId) ? `<i class="ti ti-pin pin-mark" role="img" aria-label="${S.pinned}"></i> ` : ""}<button type="button" class="term" data-explain="${explainKey}">${esc(step.strong)}</button>${esc(step.after)}</p>
        ${top ? `<ul class="play-why">${step.why ? `<li>${esc(step.why)}</li>` : ""}<li>${esc(window.STEP_COST[step.stepId][L])}</li></ul>` : ""}
        ${open && hasSay ? sayBlock(o, step.stepId) : ""}
      </div>
      <div class="play-actions">
        ${
          hasSay && top
            ? `<button type="button" class="btn btn-quiet btn-say" aria-expanded="${open}" data-toggle="${step.stepId}">
          <span>${S.sayToggle}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></button>`
            : ""
        }
        <button type="button" class="btn ${open ? "btn-primary" : "btn-neutral"}" data-done="${step.stepId}">
          <i class="ti ti-check" aria-hidden="true"></i><span>${S.done}</span></button>
        <div class="more-wrap">
          <button type="button" class="btn btn-quiet btn-icon" aria-label="${S.moreFor(step.strong)}" aria-haspopup="true" aria-expanded="${state.menu === step.stepId}" data-menu="${step.stepId}"><i class="ti ti-dots" aria-hidden="true"></i></button>
          ${
            state.menu === step.stepId
              ? `<ul class="menu">
            <li><button type="button" data-pin="${step.stepId}"><i class="ti ti-pin" aria-hidden="true"></i>${state.pinned.has(step.stepId) ? S.unpin : S.pin}</button></li>
            <li><button type="button" data-hide="${step.stepId}"><i class="ti ti-eye-off" aria-hidden="true"></i>${state.hidden.has(step.stepId) ? S.unhide : S.hide}</button></li>
          </ul>`
              : ""
          }
        </div>
      </div>
    </li>`;
  }

  function allOptions() {
    const groups = ["action", "bonus", "reaction"]
      .map((r) => {
        const list = window.OPTIONS.filter((o) => o.res === r); // complete: a hint never gates
        if (!list.length) return "";
        return `<div class="opt-group">
        <h3 class="opt-head"><span class="glyph g-${r}">${SHAPE[r]}</span>${S.res[r]}<span class="count num">${list.length}</span></h3>
        <ul class="opt-list">${list
          .map(
            (o) => `<li class="opt">
          ${o.spell || o.art ? `<img class="opt-art" src="${o.art || "/public/assets/art/spell/" + o.id + ".webp"}" alt="" width="40" height="40" loading="lazy">` : ""}
          <div class="opt-main">
            <button type="button" class="term" data-explain="${o.id}">${esc(optName(o))}</button>
            <span class="opt-tag">${esc(o.tag[L])}</span>
            <p class="opt-say">${esc(o.say[L])}</p>
          </div>
          <button type="button" class="btn btn-neutral btn-sm" data-done-opt="${o.id}"><i class="ti ti-check" aria-hidden="true"></i><span>${S.done}</span></button>
        </li>`
          )
          .join("")}</ul></div>`;
      })
      .join("");
    const n = window.OPTIONS.length;
    return `<details class="all" ${state.allOpen ? "open" : ""}>
      <summary><span>${S.allOptions}</span><span class="count num">${S.allOptionsCount(n)}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
      <div class="all-body">${groups}</div>
    </details>`;
  }

  function stepPlayable(step) {
    const id = window.STEP_OPTION[step.stepId];
    if (id === "move") return !state.used.move;
    return playable(opt(id));
  }

  // Top 2-3 moves: steps raised by a declared situation first, then the unconditional ones,
  // both in engine order. Conditional steps wait in "Other moves" until their situation is declared.
  function rankSteps(steps) {
    const sits = window.SITUATIONS.filter((x) => state.sits.has(x.id));
    const raised = new Set(sits.flatMap((x) => x.raises));
    const dropped = new Set(sits.flatMap((x) => x.drops || []));
    const cond = new Set(window.CONDITIONAL_STEPS);
    const shown = steps.filter((st) => !state.hidden.has(st.stepId));
    const pinned = shown.filter((st) => state.pinned.has(st.stepId));
    const up = shown.filter((st) => raised.has(st.stepId) && !pinned.includes(st));
    const plain = shown.filter(
      (st) =>
        !raised.has(st.stepId) &&
        !cond.has(st.stepId) &&
        !dropped.has(st.stepId) &&
        !pinned.includes(st)
    );
    const top = [...pinned, ...up, ...plain].slice(0, Math.max(3, pinned.length));
    return { top, rest: steps.filter((st) => !top.includes(st)) };
  }
  function lastDone() {
    const e = [...state.log].reverse().find((x) => x.spend && x.spend.opt);
    if (!e) return "";
    const o = e.spend.opt === "move" ? null : opt(e.spend.opt);
    const name = o ? optName(o) : S.res.move;
    return `<div class="last" role="status">
      <i class="ti ti-check" aria-hidden="true"></i>
      <div class="last-main"><p class="last-what">${esc(S.doneLine(name))}</p>
        ${o ? `<p class="last-say"><span class="say-label"><i class="ti ti-message-2" aria-hidden="true"></i>${S.sayLabel}</span> ${esc(o.say[L])}</p>` : ""}</div>
      <button type="button" class="btn btn-neutral" data-undo="${e.undo}"><i class="ti ti-arrow-back-up" aria-hidden="true"></i><span>${S.undo}</span></button>
    </div>`;
  }
  function situations() {
    return `<div class="sits" role="group" aria-labelledby="sit-label">
      <p id="sit-label" class="sits-label">${S.sitLabel} <span>${S.sitNote}</span></p>
      <div class="sits-chips">${window.SITUATIONS.map(
        (
          x
        ) => `<button type="button" class="sit" aria-pressed="${state.sits.has(x.id)}" data-sit="${x.id}">
        <i class="ti ti-${state.sits.has(x.id) ? "check" : "plus"}" aria-hidden="true"></i>${esc(x[L])}</button>`
      ).join("")}</div>
    </div>`;
  }

  function renderNow() {
    if (state.mode === "explore") return renderAsk();
    const steps = E.playbook[L].filter((s) => s.status === "ready" && stepPlayable(s));
    const { top, rest } = rankSteps(steps);
    const anyUsed = state.log.length > 0;
    $("#now").innerHTML = `
      <header class="now-head">
        <div>
          <h2 id="now-title" class="now-title">${S.yourTurn} <span class="now-round">· ${S.round}</span></h2>
          <p class="now-note">${S.turnNote}</p>
        </div>
        <div class="now-ctl">
          <button type="button" class="btn btn-quiet" data-reset ${anyUsed ? "" : "disabled"}><i class="ti ti-refresh" aria-hidden="true"></i><span>${S.resetTurn}</span></button>
          <button type="button" class="btn btn-neutral" data-end><i class="ti ti-player-track-next" aria-hidden="true"></i><span>${S.endTurn}</span></button>
        </div>
      </header>
      <ul class="segs">${RES.map(resSegment).join("")}</ul>
      ${lastDone()}
      <section class="playbook" aria-labelledby="pb-title">
        <div class="pb-head">
          <h3 id="pb-title">${S.playbookTitle}</h3>
          <label class="switch"><input type="checkbox" data-tips ${state.tips ? "checked" : ""}><span class="switch-ui" aria-hidden="true"></span><span>${S.tipsSwitch}</span></label>
        </div>
        ${
          state.tips
            ? `${situations()}
        ${top.length ? `<ol class="plays">${top.map((st) => playRow(st, true)).join("")}</ol>` : `<p class="empty">${S.emptyPlaybook}</p>`}
        ${
          rest.length
            ? `<details class="others"><summary><span>${S.otherMoves(rest.length)}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
          <ol class="plays">${rest.map((st) => playRow(st, false)).join("")}</ol></details>`
            : ""
        }`
            : ""
        }
      </section>
      ${allOptions()}`;
  }

  // ---- damage + feed -----------------------------------------------------------------------
  function damageForm() {
    return `<div class="dmg">
      <h3 class="dmg-title"><i class="ti ti-heart" aria-hidden="true"></i>${S.dmgTitle} <span>${S.dmgNote}</span></h3>
      <form class="dmg-form" novalidate>
        <label class="dmg-field"><span>${S.dmgLabel}</span>
          <input class="num" name="pts" type="number" inputmode="numeric" min="0" max="99" autocomplete="off"></label>
        <fieldset class="segctl"><legend class="sr">${S.dmgKind}</legend>
          <label><input type="radio" name="kind" value="dmg" checked><span>${S.dmgDamage}</span></label>
          <label><input type="radio" name="kind" value="heal"><span>${S.dmgHeal}</span></label>
        </fieldset>
        <button class="btn btn-neutral" type="submit">${S.dmgApply}</button>
      </form>
      <p class="dmg-note"><i class="ti ti-shield" aria-hidden="true"></i>${S.dmgResist}</p></div>`;
  }

  const FEED_ICON = {
    session: "broadcast",
    bonus: "sparkles",
    spell: "wand",
    fight: "flag",
    hit: "heart-minus",
    turn: "player-play",
    done: "check",
    heal: "heart-plus",
  };
  function feedItems() {
    const src =
      state.mode === "explore"
        ? window.FEED.filter((f) => !["fight", "hit", "turn"].includes(f.kind))
        : window.FEED;
    const fixed = src.map((f) => ({ ...f, text: f[L] }));
    return [...fixed, ...state.log];
  }
  function renderFeed() {
    const items = feedItems().slice().reverse();
    $("#feed").innerHTML = `
      <div class="feed-head">
        <h2 id="feed-title" class="panel-title"><i class="ti ti-history" aria-hidden="true"></i>${S.feedTitle}</h2>
        <p class="panel-note">${S.feedNote}</p>
      </div>
      <ol class="feed-list">${items
        .map(
          (f) => `
        <li class="fi fi-${f.kind} ${f.live ? "is-live" : ""}">
          <span class="fi-t num">${f.live ? S.now : f.t}</span>
          <span class="fi-ico"><i class="ti ti-${FEED_ICON[f.kind] || "point"}" aria-hidden="true"></i></span>
          <span class="fi-text">${esc(f.text)}</span>
          ${f.undo ? `<button type="button" class="btn btn-quiet btn-sm" data-undo="${f.undo}"><i class="ti ti-arrow-back-up" aria-hidden="true"></i><span>${S.undo}</span></button>` : ""}
        </li>`
        )
        .join("")}</ol>`;
  }

  // ---- doing things ------------------------------------------------------------------------
  let seq = 0;
  const TIME = new Intl.DateTimeFormat(L === "it" ? "it-IT" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const now = () => TIME.format(new Date());
  function doOption(id) {
    if (id === "move") {
      state.used.move = true;
      log("done", L === "it" ? "Lyra si muove." : "Lyra moves.", {
        move: true,
        opt: "move",
      });
      return;
    }
    const o = opt(id);
    const spend = { res: state.used[o.res] ? null : o.res, opt: id };
    state.used[o.res] = id;
    if (o.slot && (state.slots[1] > 0 || state.slots[2] > 0)) {
      const lvl = state.slots[o.slot] > 0 ? o.slot : 2;
      state.slots[lvl] -= 1;
      spend.slot = lvl;
    }
    if (
      (o.id === "bard-bardic-inspiration" || o.id === "bard-lore-cutting-words") &&
      state.insp > 0
    ) {
      state.insp -= 1;
      spend.insp = true;
    }
    const n = optName(o);
    log(
      o.spell ? "spell" : "done",
      L === "it" ? `Lyra usa ${n}.` : `Lyra uses ${n}.`,
      spend
    );
  }
  function log(kind, text, spend) {
    const key = "u" + ++seq;
    state.log.push({ t: now(), kind, text, undo: key, spend });
    state.open = null;
    rerender();
  }
  function undo(key) {
    const i = state.log.findIndex((e) => e.undo === key);
    if (i < 0) return;
    const { spend } = state.log[i];
    if (spend.move) state.used.move = false;
    if (spend.res) state.used[spend.res] = null;
    if (spend.slot) state.slots[spend.slot] += 1;
    if (spend.insp) state.insp += 1;
    if (spend.hp != null) state.hp = spend.hp;
    state.log.splice(i, 1);
    rerender();
  }
  function rerender() {
    renderStrip();
    renderDmKnow();
    renderNow();
    renderFeed();
    if (state.tab === "diary") renderDiary();
  }

  // ---- sheet + diary (thin but real) -------------------------------------------------------
  const AB = {
    it: {
      STR: "Forza",
      DEX: "Destrezza",
      CON: "Costituzione",
      INT: "Intelligenza",
      WIS: "Saggezza",
      CHA: "Carisma",
    },
    en: {
      STR: "Strength",
      DEX: "Dexterity",
      CON: "Constitution",
      INT: "Intelligence",
      WIS: "Wisdom",
      CHA: "Charisma",
    },
  };
  const SK = {
    it: {
      acrobatics: "Acrobazia",
      "animal-handling": "Addestrare animali",
      arcana: "Arcano",
      athletics: "Atletica",
      deception: "Inganno",
      history: "Storia",
      insight: "Intuizione",
      intimidation: "Intimidire",
      investigation: "Indagare",
      medicine: "Medicina",
      nature: "Natura",
      perception: "Percezione",
      performance: "Intrattenere",
      persuasion: "Persuasione",
      religion: "Religione",
      "sleight-of-hand": "Rapidità di mano",
      stealth: "Furtività",
      survival: "Sopravvivenza",
    },
    en: {
      acrobatics: "Acrobatics",
      "animal-handling": "Animal Handling",
      arcana: "Arcana",
      athletics: "Athletics",
      deception: "Deception",
      history: "History",
      insight: "Insight",
      intimidation: "Intimidation",
      investigation: "Investigation",
      medicine: "Medicine",
      nature: "Nature",
      perception: "Perception",
      performance: "Performance",
      persuasion: "Persuasion",
      religion: "Religion",
      "sleight-of-hand": "Sleight of Hand",
      stealth: "Stealth",
      survival: "Survival",
    },
  };
  function renderSheet() {
    const d = E.dump;
    const v = $('[data-view="sheet"]');
    v.innerHTML = `<div class="sheet">
      <section class="panel"><h2 class="panel-title">${S.abilities}</h2>
        <ul class="abil">${Object.entries(d.abilities)
          .map(
            ([
              k,
              a,
            ]) => `<li><button type="button" class="abil-btn" data-explain="abilityScores">
          <span class="abil-name">${AB[L][k]}</span><span class="abil-mod num">${a.mod}</span><span class="abil-score num">${a.score}</span></button></li>`
          )
          .join("")}</ul></section>
      <section class="panel"><h2 class="panel-title"><button type="button" class="term" data-explain="savingThrow">${S.saves}</button></h2>
        <ul class="kv">${Object.entries(d.saves)
          .map(
            ([k, s]) =>
              `<li><span>${AB[L][k]}${s.proficient ? ` <span class="dot" title="${S.profMark}"></span>` : ""}</span><span class="num">${s.bonus}</span></li>`
          )
          .join("")}</ul></section>
      <section class="panel sheet-skills"><h2 class="panel-title"><button type="button" class="term" data-explain="skillCheck">${S.skills}</button></h2>
        <ul class="kv kv-cols">${Object.entries(d.skills)
          .map(
            ([k, s]) =>
              `<li><span>${SK[L][k]}${s.proficiency === "proficient" || s.proficiency === "expertise" ? ` <span class="dot ${s.proficiency === "expertise" ? "dot-2" : ""}" title="${S.profMark}"></span>` : ""}</span><span class="num">${s.bonus}</span></li>`
          )
          .join("")}</ul></section>
      <section class="panel"><h2 class="panel-title"><button type="button" class="term" data-explain="passiveScore">${S.passives}</button></h2>
        <ul class="kv">${Object.entries(d.passives)
          .map(
            ([k, p]) => `<li><span>${SK[L][k]}</span><span class="num">${p}</span></li>`
          )
          .join("")}</ul></section>
    </div>`;
  }
  function renderDiary() {
    $('[data-view="diary"]').innerHTML =
      `<section class="panel diary"><h2 class="panel-title">${S.diaryTitle}</h2><p class="panel-note">${S.diaryNote}</p>
      <ol class="feed-list">${feedItems()
        .map(
          (f) =>
            `<li class="fi fi-${f.kind}"><span class="fi-t num">${f.t}</span><span class="fi-ico"><i class="ti ti-${FEED_ICON[f.kind] || "point"}" aria-hidden="true"></i></span><span class="fi-text">${esc(f.text)}</span></li>`
        )
        .join("")}</ol></section>`;
  }

  // ---- task 1: "my number" (saves, skills, passive Perception) -------------------------
  const n = (v) => Number(String(v).replace("−", "-"));
  const sign = (v) => (v < 0 ? "−" + Math.abs(v) : "+" + v);
  function skillParts(k) {
    const sk = E.dump.skills[k],
      ab = window.SKILL_ABILITY[k];
    const parts = [[AB[L][ab], n(E.dump.abilities[ab].mod)]];
    if (sk.proficiency === "proficient") parts.push([S.prof, E.dump.proficiencyBonus]);
    if (sk.proficiency === "expertise")
      parts.push([S.expertise, E.dump.proficiencyBonus * 2]);
    if (sk.proficiency === "halfProficiency")
      parts.push([S.jack, Math.floor(E.dump.proficiencyBonus / 2)]);
    const ok = parts.reduce((a, [, v]) => a + v, 0) === n(sk.bonus); // never show arithmetic that does not add up
    return ok ? parts : null;
  }
  function saveParts(a) {
    const sv = E.dump.saves[a];
    const parts = [[AB[L][a], n(E.dump.abilities[a].mod)]];
    if (sv.proficient) parts.push([S.prof, E.dump.proficiencyBonus]);
    return parts.reduce((x, [, v]) => x + v, 0) === n(sv.bonus) ? parts : null;
  }
  const partsText = (parts) =>
    parts.map(([k, v], i) => (i ? `${k} ${sign(v)}` : `${k} ${sign(v)}`)).join(" + ");
  const ABBR = {
    it: { STR: "FOR", DEX: "DES", CON: "COS", INT: "INT", WIS: "SAG", CHA: "CAR" },
    en: { STR: "STR", DEX: "DEX", CON: "CON", INT: "INT", WIS: "WIS", CHA: "CHA" },
  };

  function rollsBody() {
    const d = E.dump;
    const skills = Object.entries(d.skills).sort((a, b) =>
      SK[L][a[0]].localeCompare(SK[L][b[0]], L)
    );
    return `
      <h3 class="rolls-sub"><button type="button" class="term" data-explain="savingThrow">${S.savesShort}</button> · ${S.skillsHint}</h3>
      <ul class="saves">${Object.entries(d.saves)
        .map(
          ([a, sv]) => `<li>
        <button type="button" class="save" data-explain="save:${a}">
          <span class="save-name">${AB[L][a]}${sv.proficient ? ` <span class="dot" title="${S.profMark}"></span>` : ""}</span>
          <span class="save-val num">${sv.bonus}</span></button></li>`
        )
        .join("")}</ul>
      <p class="passive"><button type="button" class="term" data-explain="passiveScore">${S.passivePerc}</button> <b class="num">${d.passives.perception}</b></p>
      <details class="skills-x" ${state.skillsOpen ? "open" : ""}>
        <summary><span>${S.skillsAll(skills.length)}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
        <ul class="skills">${skills
          .map(
            ([
              k,
              sk,
            ]) => `<li><button type="button" class="skill" data-explain="skill:${k}">
          <span class="skill-name">${SK[L][k]} <span class="skill-ab">${ABBR[L][window.SKILL_ABILITY[k]]}</span>${sk.proficiency === "proficient" || sk.proficiency === "expertise" ? ` <span class="dot ${sk.proficiency === "expertise" ? "dot-2" : ""}" title="${S.profMark}"></span>` : ""}</span>
          <span class="skill-val num">${sk.bonus}</span></button></li>`
          )
          .join("")}</ul>
      </details>`;
  }
  function renderRolls() {
    $("#rolls").innerHTML = `
      <div class="panel-row"><h2 id="rolls-title" class="panel-title"><i class="ti ti-dice-5" aria-hidden="true"></i>${S.rollsTitle}</h2>
        <button type="button" class="btn btn-quiet btn-sm" data-explore><i class="ti ti-search" aria-hidden="true"></i><span>${state.mode === "explore" ? S.backToFight : S.toExplore}</span></button></div>
      <p class="panel-note">${S.rollsNote}</p>
      ${rollsBody()}`;
  }
  function openRollsSheet(hl) {
    lastTrigger = document.activeElement;
    const cap = $("#caption");
    state.skillsOpen = true;
    cap.innerHTML = `
      <div class="cap-band">
        <span class="cap-glyph glyph"><i class="ti ti-dice-5" aria-hidden="true"></i></span>
        <div class="cap-titles"><h2 class="cap-title" id="cap-title">${S.rollsTitle}</h2><p class="cap-kind">${S.rollsNote}</p></div>
        <button type="button" class="cap-close" data-close aria-label="${S.close}"><i class="ti ti-x" aria-hidden="true"></i></button>
      </div>
      <div class="cap-body rolls-sheet">${rollsBody()}</div>`;
    cap.setAttribute("aria-labelledby", "cap-title");
    cap.hidden = false;
    requestAnimationFrame(() => cap.classList.add("is-in"));
    if (hl)
      cap
        .querySelectorAll(`[data-explain="${hl}"]`)
        .forEach((e) => e.classList.add("is-explained"));
  }

  // ---- task 10: "what do I roll?" (outside combat, the main input of Live) ---------------
  function matchIntent(text) {
    const t = text.trim().toLowerCase();
    if (!t) return null;
    const hit = window.INTENTS.find((i) => i.words.some((w) => t.includes(w)));
    if (hit) return hit.skills;
    const byName = Object.keys(E.dump.skills).filter((k) =>
      SK[L][k].toLowerCase().includes(t)
    );
    return byName.length ? byName : [];
  }
  function answer(k) {
    const sk = E.dump.skills[k],
      ab = window.SKILL_ABILITY[k];
    const parts = skillParts(k);
    const jack = sk.proficiency === "halfProficiency";
    return `<article class="ans">
      <span class="ans-val num">${sk.bonus}</span>
      <div class="ans-main">
        <h3 class="ans-title"><button type="button" class="term" data-explain="skill:${k}">${S.checkOf(SK[L][k], AB[L][ab])}</button></h3>
        <p class="say-line"><span class="say-label"><i class="ti ti-message-2" aria-hidden="true"></i>${S.sayLabel}</span>
          <span class="say-text">${L === "it" ? `Prova di ${SK[L][k]}: ` : `${SK[L][k]} check: `}${S.rollSay(sk.bonus).replace(/^T/, "t").replace(/^R/, "r")}</span></p>
        ${parts ? `<p class="ans-built"><span class="cap-k">${S.built}</span>${esc(partsText(parts))} = ${sk.bonus}</p>` : ""}
        ${jack ? `<p class="ans-help"><i class="ti ti-sparkles" aria-hidden="true"></i><span><b>${S.helps}:</b> ${esc(S.jackText)}</span></p>` : ""}
      </div>
    </article>`;
  }
  function renderAnswer() {
    const m = matchIntent(state.query);
    const el = $("#ask-out");
    if (!el) return;
    el.innerHTML =
      m == null
        ? ""
        : !m.length
          ? `<p class="empty">${S.askNone}</p>`
          : m.map(answer).join(`<p class="ans-or">${S.askOr}</p>`);
  }
  function renderAsk() {
    const others = window.INTENTS.filter(
      (i) => !i.words.some((w) => state.query.toLowerCase().includes(w))
    );
    $("#now").innerHTML = `
      <header class="now-head now-head-explore">
        <div>
          <h2 id="now-title" class="now-title">${S.askTitle} <span class="now-round">· ${S.explore}</span></h2>
          <p class="now-note">${S.askNote}</p>
        </div>
        <div class="now-ctl"><button type="button" class="btn btn-neutral" data-explore><i class="ti ti-swords" aria-hidden="true"></i><span>${S.backToFight}</span></button></div>
      </header>
      <form class="ask" role="search" novalidate>
        <label for="ask-input" class="ask-label">${S.askLabel}</label>
        <div class="ask-field"><i class="ti ti-search" aria-hidden="true"></i>
          <input id="ask-input" name="q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" value="${esc(state.query)}" placeholder="${esc(S.askPlaceholder)}" aria-label="${esc(S.askPlaceholder)}"></div>
        <p class="chips"><span>${S.askTry}</span>${others.map((i) => `<button type="button" class="chip" data-ask="${esc(i.q[L])}">${esc(i.q[L])} <span class="chip-res">→ ${i.skills.map((k) => `${SK[L][k]}\u00a0${E.dump.skills[k].bonus}`).join(" / ")}</span></button>`).join("")}</p>
      </form>
      <div id="ask-out" class="ask-out" aria-live="polite"></div>`;
    renderAnswer();
  }

  // ---- explain caption (lower third) -------------------------------------------------------
  function captionFor(key) {
    if (key.startsWith("save:")) {
      const a = key.slice(5),
        sv = E.dump.saves[a],
        parts = saveParts(a);
      return {
        title: S.saveOf(AB[L][a]),
        big: sv.bonus,
        body: E.glossary.savingThrow[L],
        mine: parts ? `${partsText(parts)} = ${sv.bonus}` : null,
        say: S.rollSay(sv.bonus),
      };
    }
    if (key.startsWith("skill:")) {
      const k = key.slice(6),
        sk = E.dump.skills[k],
        parts = skillParts(k);
      return {
        title: S.checkOf(SK[L][k], AB[L][window.SKILL_ABILITY[k]]),
        big: sk.bonus,
        body: E.glossary.skillCheck[L],
        mine: parts ? `${partsText(parts)} = ${sk.bonus}` : null,
        say: S.rollSay(sk.bonus),
      };
    }
    const t = window.TERMS[key];
    if (t) {
      const g =
        t.gloss && t.gloss.startsWith("feature:")
          ? E.features[t.gloss.slice(8)][L].gist
          : (E.glossary[t.gloss || key]?.[L] ?? t.text?.[L]);
      const res = Object.keys(RES_TERM).find((r) => RES_TERM[r] === key);
      const live = {
        hitPoints: {
          it: `Hai ${state.hp} PF su ${HP_MAX} massimi, nessun PF temporaneo.`,
          en: `You have ${state.hp} of ${HP_MAX} HP, no temporary HP.`,
        },
        spellSlot: {
          it: `1° livello: ${state.slots[1]} rimasti su 4. 2° livello: ${state.slots[2]} su 2.`,
          en: `1st level: ${state.slots[1]} of 4 left. 2nd level: ${state.slots[2]} of 2.`,
        },
        bardicInspiration: {
          it: `Ti restano ${state.insp} usi su 3; il dado è un d6. Usi pari al Carisma (+3).`,
          en: `${state.insp} of 3 uses left; the die is a d6. Uses equal your Cha (+3).`,
        },
      }[key];
      if (live) t.mine = live;
      if (key === "spellSlot") t.big = `${state.slots[1]}/4 · ${state.slots[2]}/2`;
      if (key === "bardicInspiration") t.big = `${state.insp}/3`;
      return {
        title: t.name[L],
        big: key === "hitPoints" ? `${state.hp}/${HP_MAX}` : t.big,
        glyph: res,
        body: g,
        mine: t.mine[L],
        form: key === "hitPoints",
      };
    }
    const o = opt(key);
    if (!o) return null;
    const sp = o.spell ? E.spells[o.id][L] : null;
    const kind = o.cantrip
      ? L === "it"
        ? "Trucchetto"
        : "Cantrip"
      : o.slot
        ? L === "it"
          ? `Incantesimo di ${o.slot}° livello`
          : `Level ${o.slot} spell`
        : o.tag[L];
    return {
      title: optName(o),
      kind,
      res: o.res,
      body: optGist(o),
      extraGloss: o.gloss && o.spell ? null : null,
      facts: [
        sp && [S.range, sp.range],
        sp && [S.duration, sp.duration],
        o.dice && o.dice !== "—" && [S.dice, o.dice],
      ].filter(Boolean),
      say: o.say[L],
      art: o.art || (o.spell ? `/public/assets/art/spell/${o.id}.webp` : null),
    };
  }
  let lastTrigger = null;
  function openCaption(key, trigger) {
    const c = captionFor(key);
    if (!c) return;
    lastTrigger = trigger || null;
    const cap = $("#caption");
    const long = c.body && c.body.length > 240;
    cap.innerHTML = `
      <div class="cap-band">
        ${c.art ? `<img class="cap-art" src="${c.art}" alt="" width="56" height="56">` : c.glyph ? `<span class="cap-glyph glyph g-${c.glyph}">${SHAPE[c.glyph]}</span>` : c.big ? `<span class="cap-big num">${esc(c.big)}</span>` : ""}
        <div class="cap-titles">
          <h2 class="cap-title" id="cap-title">${esc(c.title)}</h2>
          ${c.kind ? `<p class="cap-kind">${c.res ? `<span class="glyph g-${c.res}">${SHAPE[c.res]}</span>${S.res[c.res]} · ` : ""}${esc(c.kind)}</p>` : ""}
        </div>
        <button type="button" class="cap-close" data-close aria-label="${S.close}"><i class="ti ti-x" aria-hidden="true"></i></button>
      </div>
      <div class="cap-body">
        ${
          c.body
            ? `<p class="cap-text ${long ? "is-clamped" : ""}" id="cap-text">${esc(c.body)}</p>
          ${long ? `<button type="button" class="link" data-more aria-controls="cap-text" aria-expanded="false">${S.more}</button>` : ""}`
            : ""
        }
        ${c.mine ? `<p class="cap-mine"><span class="cap-k">${S.yourNumber}</span>${esc(c.mine)}</p>` : ""}
        ${c.facts && c.facts.length ? `<dl class="cap-facts">${c.facts.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${c.form ? damageForm() : ""}
        ${c.say ? `<p class="say-line cap-say"><span class="say-label"><i class="ti ti-message-2" aria-hidden="true"></i>${S.sayLabel}</span><span class="say-text">${esc(c.say)}</span></p>` : ""}
      </div>`;
    cap.setAttribute("aria-labelledby", "cap-title");
    cap.hidden = false;
    requestAnimationFrame(() => cap.classList.add("is-in"));
    document
      .querySelectorAll("[data-explain].is-explained")
      .forEach((e) => e.classList.remove("is-explained"));
    document
      .querySelectorAll(`[data-explain="${key}"]`)
      .forEach((e) => e.classList.add("is-explained"));
  }
  function closeCaption() {
    const cap = $("#caption");
    if (cap.hidden) return;
    cap.classList.remove("is-in");
    document
      .querySelectorAll(".is-explained")
      .forEach((e) => e.classList.remove("is-explained"));
    setTimeout(() => (cap.hidden = true), reduced ? 0 : 220);
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  }

  // ---- command palette (veteran path): every option and term in one searchable list ---
  function paletteItems() {
    const opts = window.OPTIONS.map((o) => ({
      key: o.id,
      name: optName(o),
      res: o.res,
      hint: o.tag[L],
    }));
    const terms = Object.entries(window.TERMS).map(([k, t]) => ({
      key: k,
      name: t.name[L],
      hint: t.big,
    }));
    const saves = Object.entries(E.dump.saves).map(([a, sv]) => ({
      key: "save:" + a,
      name: S.saveOf(AB[L][a]),
      hint: sv.bonus,
    }));
    const skills = Object.entries(E.dump.skills).map(([k, sk]) => ({
      key: "skill:" + k,
      name: SK[L][k],
      hint: sk.bonus,
    }));
    return [...saves, ...skills, ...opts, ...terms];
  }
  function renderPalette(filter = "") {
    const f = filter.trim().toLowerCase();
    const items = paletteItems().filter((i) => !f || i.name.toLowerCase().includes(f));
    $("#palette-list").innerHTML = items
      .map(
        (i) => `<li><button type="button" class="pal-item" data-pick="${i.key}">
      ${i.res ? `<span class="glyph g-${i.res}">${SHAPE[i.res]}</span>` : `<span class="glyph"><i class="ti ti-info-circle" aria-hidden="true"></i></span>`}
      <span class="pal-name">${esc(i.name)}</span><span class="pal-hint num">${esc(i.hint)}</span></button></li>`
      )
      .join("");
  }
  function openPalette() {
    const d = $("#palette");
    if (d.open) return;
    $("#palette-input").value = "";
    renderPalette();
    d.showModal();
  }
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "palette-input") renderPalette(ev.target.value);
  });

  // ---- events ------------------------------------------------------------------------------
  document.addEventListener("click", (ev) => {
    if (state.menu && !ev.target.closest(".more-wrap")) {
      state.menu = null;
      renderNow();
    }
    const t = ev.target.closest("button, [data-tab]");
    if (!t) return;
    if (t.dataset.tab) return setTab(t.dataset.tab);
    if (t.dataset.explain) return openCaption(t.dataset.explain, t);
    if (t.hasAttribute("data-rolls")) {
      if (matchMedia("(max-width: 720px)").matches) return openRollsSheet();
      const r = $("#rolls");
      r.scrollIntoView({ block: "nearest" });
      return r.querySelector(".save")?.focus();
    }
    if (t.dataset.menu) {
      state.menu = state.menu === t.dataset.menu ? null : t.dataset.menu;
      renderNow();
      return $(`[data-menu="${t.dataset.menu}"]`)?.focus();
    }
    if (t.dataset.pin) {
      const k = t.dataset.pin;
      state.pinned.has(k) ? state.pinned.delete(k) : state.pinned.add(k);
      state.menu = null;
      renderNow();
      return $(`[data-menu="${k}"]`)?.focus();
    }
    if (t.dataset.hide) {
      const k = t.dataset.hide;
      state.hidden.has(k) ? state.hidden.delete(k) : state.hidden.add(k);
      state.menu = null;
      renderNow();
      return;
    }
    if (t.dataset.sit) {
      const k = t.dataset.sit;
      state.sits.has(k) ? state.sits.delete(k) : state.sits.add(k);
      renderNow();
      $(`[data-sit="${k}"]`)?.focus();
      return;
    }
    if (t.hasAttribute("data-explore")) {
      state.mode = state.mode === "explore" ? "fight" : "explore";
      renderNow();
      renderFeed();
      return $("#now").scrollIntoView({ block: "start" });
    }
    if (t.dataset.ask) {
      state.query = t.dataset.ask;
      return renderAsk();
    }
    if (t.hasAttribute("data-close")) return closeCaption();
    if (t.hasAttribute("data-more")) {
      const x = $("#cap-text");
      const on = x.classList.toggle("is-clamped");
      t.textContent = on ? S.more : S.less;
      t.setAttribute("aria-expanded", String(!on));
      return;
    }
    if (t.dataset.toggle) {
      state.open = state.open === t.dataset.toggle ? null : t.dataset.toggle;
      renderNow();
      $(`[data-toggle="${t.dataset.toggle}"]`)?.focus();
      return;
    }
    if (t.dataset.done) return doOption(window.STEP_OPTION[t.dataset.done]);
    if (t.dataset.doneOpt) return doOption(t.dataset.doneOpt);
    if (t.dataset.undo) return undo(t.dataset.undo);
    if (t.hasAttribute("data-reset")) {
      [...state.log].reverse().forEach((e) => {
        if (e.spend && !("hp" in e.spend)) undo(e.undo);
      });
      return;
    }
    if (t.hasAttribute("data-end")) {
      log("turn", L === "it" ? "Lyra termina il turno." : "Lyra ends her turn.", {});
      return;
    }
    if (t.classList.contains("cmdk")) return openPalette();
    if (t.dataset.pick) {
      $("#palette").close();
      return openCaption(t.dataset.pick);
    }
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches("[data-tips]")) {
      state.tips = ev.target.checked;
      renderNow();
      $("[data-tips]").focus();
    }
  });
  document.addEventListener(
    "toggle",
    (ev) => {
      if (ev.target.matches(".dmk-x")) state.dmkOpen = ev.target.open;
    },
    true
  );
  document.addEventListener(
    "toggle",
    (ev) => {
      if (ev.target.matches("details.all")) state.allOpen = ev.target.open;
    },
    true
  );
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "ask-input") {
      state.query = ev.target.value;
      return renderAnswer();
    }
    const k = ev.target.dataset.roll;
    if (!k) return;
    const n = Number(ev.target.value);
    state.rolled[k] = n >= 1 && n <= 20 ? n : null;
    const o = opt(window.STEP_OPTION[k]);
    const out = ev.target.parentElement.querySelector("output");
    out.innerHTML = state.rolled[k]
      ? esc(S.rolledSay(state.rolled[k] + o.d20)) +
        (n === 20 ? `<span class="crit">${S.rolledCrit}</span>` : "")
      : "";
  });
  document.addEventListener("submit", (ev) => {
    if (ev.target.matches(".ask")) {
      ev.preventDefault();
      return;
    }
    if (!ev.target.matches(".dmg-form")) return;
    ev.preventDefault();
    const f = new FormData(ev.target);
    const pts = Math.max(0, Math.floor(Number(f.get("pts")) || 0));
    if (!pts) return;
    const before = state.hp;
    const heal = f.get("kind") === "heal";
    state.hp = heal ? Math.min(HP_MAX, before + pts) : Math.max(0, before - pts);
    const text = heal
      ? L === "it"
        ? `Lyra recupera ${pts} PF. Ora ${state.hp} su ${HP_MAX}.`
        : `Lyra regains ${pts} HP. Now ${state.hp} of ${HP_MAX}.`
      : L === "it"
        ? `Lyra subisce ${pts} danni. Ora ${state.hp} su ${HP_MAX}.`
        : `Lyra takes ${pts} damage. Now ${state.hp} of ${HP_MAX}.`;
    const key = "u" + ++seq;
    state.log.push({
      t: now(),
      kind: heal ? "heal" : "hit",
      text,
      undo: key,
      spend: { hp: before },
    });
    renderStrip();
    renderFeed();
    tickHp(before, state.hp);
    openCaption("hitPoints");
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (state.menu) {
        const k = state.menu;
        state.menu = null;
        renderNow();
        $(`[data-menu="${k}"]`)?.focus();
      } else closeCaption();
    }
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      openPalette();
    }
    if (
      ev.target.getAttribute("role") === "tab" &&
      (ev.key === "ArrowRight" || ev.key === "ArrowLeft")
    ) {
      const tabs = [...document.querySelectorAll("[role=tab]")];
      const i = tabs.indexOf(ev.target) + (ev.key === "ArrowRight" ? 1 : -1);
      const n = tabs[(i + tabs.length) % tabs.length];
      n.focus();
      setTab(n.dataset.tab);
    }
  });

  // ---- the one authored moment: bars wipe in and the HP numeral ticks down -----------------
  function tickHp(from, to) {
    const el = $("#hp-now");
    if (!el || reduced || from === to) {
      if (el) el.textContent = to;
      return;
    }
    const t0 = performance.now(),
      dur = 600;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3); // ease-out, never overshoots
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  chrome();
  setTab(state.tab);
  renderStrip();
  renderDmKnow();
  renderNow();
  renderRolls();
  renderFeed();
  document.body.classList.add("is-entering");
  tickHp(HP_MAX, state.hp);
  setTimeout(() => document.body.classList.remove("is-entering"), 900);
  if (q.get("explain")) openCaption(q.get("explain"));
  if (q.get("rolls")) openRollsSheet(q.get("hl"));
  else if (q.get("hl"))
    document
      .querySelectorAll(`[data-explain="${q.get("hl")}"]`)
      .forEach((e) => e.classList.add("is-explained"));
})();
