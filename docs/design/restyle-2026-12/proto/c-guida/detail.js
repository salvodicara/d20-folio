// Direction C · Guida — the detail sheet and the global search (principle 8).
// One panel shows any spell, condition or rule from window.DETAILS (public SRD text), and any
// action the page registers (weapons, features). It is a right side panel on desktop, where the
// page stays visible, and an 85% bottom sheet on phone. Links inside the text push onto a
// history stack, so «Indietro» walks back like a wiki. The search is a view of the same panel.
(function () {
  const { lang, S, esc, icon, paintIcons } = window.SHELL;
  const DT = window.DETAILS;
  const phone = window.matchMedia("(max-width: 1023px)");

  // The page (play.js) registers its own views and extras; the roster page registers none.
  const hooks = {
    build: {}, // kind -> (id) => view
    extra: () => "", // (ref) => html for the player's own numbers, shown after «In breve»
    searchItems: () => [], // extra rows for the search: [{ ref, name, kind }]
    intents: () => [], // «Cosa tiro?» rows for a query: [{ ref, name, kind, value, say }]
    rollMode: false, // the page answers «Cosa tiro?»: show its sample phrases
  };

  // ---------- links inside text (DETAILS.links: longest term first, current locale) ----------
  const links = [...DT.links[lang]].sort((a, b) => b.term.length - a.term.length);
  const linkByTerm = new Map(links.map((l) => [l.term.toLowerCase(), l]));
  const linkRe = new RegExp(
    `(?<![\\p{L}])(${links.map((l) => l.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}])`,
    "giu"
  );
  // `push` decides whether the link adds to the stack (inside the sheet) or starts a new one.
  function linkify(text, self = "", push = true) {
    return String(text)
      .split(linkRe)
      .map((part, i) => {
        if (i % 2 === 0) return esc(part);
        const l = linkByTerm.get(part.toLowerCase());
        const ref = `${l.kind}:${l.id}`;
        if (ref === self) return esc(part);
        return `<button class="link" type="button" ${push ? "data-detail-push" : "data-detail"}="${ref}">${esc(part)}</button>`;
      })
      .join("");
  }
  const paras = (text, self) =>
    String(text)
      .split(/\n\n+/)
      .map((p) => `<p>${linkify(p, self)}</p>`)
      .join("");
  const firstSentence = (text) => {
    const m = String(text).match(/^.+?[.!?](?=\s|$)/s);
    return m ? m[0] : text;
  };

  // ---------- views ----------
  const L = S.detail;
  function spellView(id) {
    const s = DT.spell[id];
    const t = s[lang];
    const ref = `spell:${id}`;
    const chips = [
      s.level === 0 ? L.cantrip : L.level(s.level),
      L.school[s.school],
      L.cast[s.castingTime] || s.castingTime,
      t.range,
      t.duration,
      s.components.split("").join(", "),
    ];
    if (s.concentration) chips.push(L.concentration);
    return {
      ref,
      kind: L.kinds.spell,
      title: t.name,
      chips,
      brief: `<p>${linkify(t.gist || firstSentence(t.description), ref)}</p>`,
      full:
        paras(t.description, ref) +
        (t.higherLevels
          ? `<h4>${esc(L.higher)}</h4><p>${linkify(t.higherLevels, ref)}</p>`
          : ""),
      lore: true,
    };
  }
  function conditionView(id) {
    const t = DT.condition[id][lang];
    const ref = `condition:${id}`;
    return {
      ref,
      kind: L.kinds.condition,
      title: t.name,
      chips: [],
      brief: `<ul>${t.effects.map((e) => `<li>${linkify(e, ref)}</li>`).join("")}</ul>`,
      full: paras(t.description, ref),
      lore: true,
    };
  }
  function ruleView(id) {
    const t = DT.rule[id][lang];
    const ref = `rule:${id}`;
    const full = hooks.ruleText ? hooks.ruleText(id) : "";
    return {
      ref,
      kind: id.startsWith("action.") ? L.kinds.action : L.kinds.rule,
      title: t.name,
      chips: [],
      brief: `<p>${linkify(t.effect, ref)}</p>`,
      full: full ? paras(full, ref) : "",
      lore: true,
    };
  }
  const builders = { spell: spellView, condition: conditionView, rule: ruleView };

  function viewFor(ref) {
    const i = ref.indexOf(":");
    const kind = ref.slice(0, i),
      id = ref.slice(i + 1);
    const b = builders[kind] || hooks.build[kind];
    if (!b) return null;
    if (builders[kind] && !DT[kind][id]) return null;
    return b(id);
  }

  function viewHtml(v) {
    const chips = v.chips.filter(Boolean);
    return `
      <header class="dt-head">
        <h2 class="dt-title" id="detail-title">${esc(v.title)}</h2>
        <ul class="dt-chips"><li class="is-kind">${esc(v.kind)}</li>${chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      </header>
      <section class="dt-sec dt-brief" aria-labelledby="dt-brief-h">
        <h3 id="dt-brief-h">${esc(L.brief)}</h3>
        ${v.brief}
      </section>
      ${v.mine || hooks.extra(v.ref) || ""}
      ${v.full ? `<section class="dt-sec dt-full" aria-labelledby="dt-full-h"><h3 id="dt-full-h">${esc(L.full)}</h3><div class="dt-text">${v.full}</div></section>` : ""}
      ${v.lore ? `<details class="dt-lore"><summary>${icon("chevron-right")}${esc(L.lore)}</summary><p>—</p></details>` : ""}`;
  }

  // ---------- search: spells, conditions, rules, the page's actions, and «Cosa tiro?» ----------
  const fold = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  function catalogue() {
    const rows = [];
    hooks.searchItems().forEach((r) => rows.push({ ...r, group: L.groups.mine }));
    Object.entries(DT.spell).forEach(([id, s]) =>
      rows.push({
        ref: `spell:${id}`,
        name: s[lang].name,
        kind: s.level === 0 ? L.cantrip : L.level(s.level),
        group: L.groups.spell,
      })
    );
    Object.entries(DT.condition).forEach(([id, c]) =>
      rows.push({
        ref: `condition:${id}`,
        name: c[lang].name,
        kind: L.kinds.condition,
        group: L.groups.condition,
      })
    );
    Object.entries(DT.rule).forEach(([id, r]) =>
      rows.push({
        ref: `rule:${id}`,
        name: r[lang].name,
        kind: id.startsWith("action.") ? L.kinds.action : L.kinds.rule,
        group: L.groups.rule,
      })
    );
    return rows;
  }
  let query = "";
  function resultsHtml() {
    const q = fold(query.trim());
    const rows = catalogue();
    const hits = q ? rows.filter((r) => fold(r.name).includes(q)) : rows;
    const intents = q
      ? hooks.intents(query).map((r) => ({ ...r, group: L.groups.roll }))
      : [];
    const all = [...intents, ...hits];
    if (!all.length) return `<p class="sr-none">${esc(L.noResults)}</p>`;
    const groups = [];
    all.forEach((r) => {
      let g = groups.find((x) => x.name === r.group);
      if (!g) groups.push((g = { name: r.group, rows: [] }));
      if (!g.rows.some((x) => x.ref === r.ref)) g.rows.push(r);
    });
    return groups
      .map(
        (g) =>
          `<section class="sr-group"><h3>${esc(g.name)}</h3><ul>${g.rows
            .map(
              (r) =>
                `<li><button class="sr-row" type="button" data-detail-push="${r.ref}"><span class="sr-name">${esc(r.name)}</span><span class="sr-kind">${esc(r.kind)}</span>${r.value ? `<b class="num">${esc(r.value)}</b>` : icon("chevron-right")}</button>${r.say ? `<div class="say sr-say"><p class="say-label">${icon("message-square-quote")}${esc(S.sayToDm)}</p><p class="say-line">${esc(r.say)}</p></div>` : ""}</li>`
            )
            .join("")}</ul></section>`
      )
      .join("");
  }
  function searchHtml() {
    const chips = !hooks.rollMode
      ? ""
      : `<div class="ask-chips">${S.askChips
          .filter((c) => c !== query.trim())
          .map(
            (c) =>
              `<button class="chip" type="button" data-search-chip="${esc(c)}">${esc(c)}</button>`
          )
          .join("")}</div>`;
    return `
      <header class="dt-head"><h2 class="dt-title" id="detail-title">${esc(S.searchHint)}</h2></header>
      <form class="sr-form" role="search">
        <label class="visually-hidden" for="sr-input">${esc(S.searchHint)}</label>
        <span class="sr-field">${icon("search")}<input class="field" id="sr-input" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.searchPlaceholder)}" value="${esc(query)}"></span>
        ${chips}
      </form>
      <div class="sr-results" id="sr-results">${resultsHtml()}</div>`;
  }

  // ---------- the panel ----------
  const el = document.createElement("div");
  el.className = "detail";
  el.id = "detail";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "false");
  el.setAttribute("aria-labelledby", "detail-title");
  el.hidden = true;
  el.tabIndex = -1;
  const scrim = document.createElement("div");
  scrim.className = "detail-scrim";
  scrim.hidden = true;
  document.body.append(scrim, el);

  let stack = [],
    returnFocus = null;
  function paint() {
    const ref = stack[stack.length - 1];
    const body = ref === "search" ? searchHtml() : viewHtml(viewFor(ref));
    const back =
      stack.length > 1
        ? `<button class="dt-back" type="button" data-detail-back>${icon("chevron-left")}${esc(L.back)}</button>`
        : "";
    el.innerHTML = `
      <div class="dt-bar">
        <div class="grabber" data-grab aria-hidden="true"></div>
        ${back}
        <button class="note-close dt-close" type="button" data-detail-close aria-label="${esc(L.close)}">${icon("x")}</button>
      </div>
      <div class="dt-body">${body}</div>`;
    paintIcons();
    el.querySelector(".dt-body").scrollTop = 0;
    if (hooks.after) hooks.after(el);
  }
  function show() {
    el.hidden = false;
    scrim.hidden = !phone.matches;
    document.body.classList.add("has-detail");
    requestAnimationFrame(() => {
      el.classList.add("is-open");
      scrim.classList.add("is-open");
    });
  }
  function open(ref, { push = false } = {}) {
    if (ref !== "search" && !viewFor(ref)) return false;
    if (el.hidden) returnFocus = document.activeElement;
    if (push && !el.hidden) stack.push(ref);
    else stack = [ref];
    paint();
    show();
    if (ref !== "search") el.focus({ preventScroll: true });
    return true;
  }
  function openSearch(q) {
    if (typeof q === "string") query = q;
    open("search");
    const inp = el.querySelector("#sr-input");
    inp.focus({ preventScroll: true });
    // caret after the query, not the whole query selected
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }
  function close() {
    el.classList.remove("is-open");
    scrim.classList.remove("is-open");
    el.style.transform = "";
    document.body.classList.remove("has-detail");
    setTimeout(() => {
      if (!el.classList.contains("is-open")) {
        el.hidden = true;
        scrim.hidden = true;
      }
    }, 220);
    stack = [];
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest(
      "[data-detail],[data-detail-push],[data-detail-back],[data-detail-close],[data-focus-ask],[data-search-chip]"
    );
    if (!t) {
      if (e.target === scrim) close();
      return;
    }
    e.preventDefault();
    if (t.matches("[data-focus-ask]")) return openSearch();
    if (t.matches("[data-detail-close]")) return close();
    if (t.matches("[data-detail-back]")) {
      stack.pop();
      return paint();
    }
    if (t.matches("[data-search-chip]")) {
      query = t.dataset.searchChip;
      el.querySelector("#sr-input").value = query;
      el.querySelector("#sr-results").innerHTML = resultsHtml();
      return paintIcons();
    }
    if (t.matches("[data-detail-push]"))
      return open(t.dataset.detailPush, { push: !el.hidden });
    open(t.dataset.detail);
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "sr-input") return;
    query = e.target.value;
    el.querySelector("#sr-results").innerHTML = resultsHtml();
    paintIcons();
  });
  document.addEventListener("submit", (e) => {
    if (!e.target.classList.contains("sr-form")) return;
    e.preventDefault();
    const first = el.querySelector(".sr-row");
    if (first) first.click();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearch();
    }
    if (e.key === "Escape" && !el.hidden) close();
  });

  // phone: drag the handle down to dismiss
  let drag = null;
  el.addEventListener("pointerdown", (e) => {
    if (!phone.matches || !e.target.closest(".dt-bar") || e.target.closest("button"))
      return;
    drag = { y: e.clientY, dy: 0 };
    el.setPointerCapture(e.pointerId);
    el.classList.add("is-dragging");
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    el.style.transform = `translateY(${drag.dy}px)`;
  });
  const endDrag = () => {
    if (!drag) return;
    el.classList.remove("is-dragging");
    const far = drag.dy > 120;
    drag = null;
    el.style.transform = "";
    if (far) close();
  };
  el.addEventListener("pointerup", endDrag);
  el.addEventListener("pointercancel", endDrag);

  window.DETAIL = { open, openSearch, close, linkify, hooks, isOpen: () => !el.hidden };

  // screenshots: ?detail=spell:thunderwave, ?q=… opens the search with a query
  const p = new URLSearchParams(location.search);
  const boot = () => {
    if (p.get("detail")) open(p.get("detail"));
    else if (p.get("q")) openSearch(p.get("q"));
    else if (p.get("search") === "1") openSearch("");
  };
  window.addEventListener("load", () => requestAnimationFrame(boot));
})();
