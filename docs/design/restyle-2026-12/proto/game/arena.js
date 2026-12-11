/* «Arena»: Lyra's turn as a hand of cards on a lit table. Pattern source: digital card games
 * (a hand you inspect and play, mana gems for spell slots, a turn banner, an end-turn button)
 * with the screen's job from D&D Beyond's combat tab (HP, AC, economy, actions). */
(() => {
  const { S, CARDS, state, esc, h } = GX;
  const app = document.getElementById("app");
  let filter = "action";

  const portrait = "/docs/design/restyle-2026-12/proto/art/lyra.webp";
  const costGem = (c) =>
    c.cost === 0
      ? ""
      : c.cost === "insp"
        ? `<span class="ar-gem insp" aria-label="${S.insp}">d6</span>`
        : `<span class="ar-gem lv${c.cost}" aria-label="${S.slots} ${S.lvl} ${c.cost}">${c.cost === 1 ? "I" : "II"}</span>`;
  const statLabel = (c) =>
    c.statKind === "hit"
      ? `<small>${S.toHit}</small><b>${c.stat}</b>`
      : c.statKind === "dc"
        ? `<small>${S.save} ${S[c.save]} · ${S.dcShort}</small><b>${c.stat}</b>`
        : `<small>${c.statKind === "heal" ? S.heal : S.insp}</small><b>${c.stat}</b>`;

  function card(c) {
    const ok = GX.canUse(c);
    const sug = state.advice && c.suggest;
    return `<button class="ar-card ${ok ? "" : "is-off"} ${sug ? "is-suggested" : ""}" data-card="${c.id}" style="--art:url('${c.art}')">
      <span class="ar-art"></span>
      ${costGem(c)}
      ${sug ? `<span class="ar-ribbon">${S.suggested}</span>` : ""}
      <span class="ar-body">
        <span class="ar-name">${esc(c.name)}</span>
        <span class="ar-line">${esc(c.line)}</span>
        ${c.stat ? `<span class="ar-stat">${statLabel(c)}</span>` : ""}
      </span>
    </button>`;
  }

  const pips = (left, total, cls) =>
    Array.from(
      { length: total },
      (_, i) => `<i class="${cls} ${i < left ? "on" : ""}"></i>`
    ).join("");

  function tokens() {
    const tk = (
      k,
      label,
      shape
    ) => `<button class="ar-token ${state.econ[k] ? "on" : ""}" data-explain="${k}" data-econ="${k}">
      <span class="ar-token-orb ${shape}"></span><span>${label}</span></button>`;
    return `${tk("action", S.action, "circle")}${tk("bonus", S.bonus, "diamond")}${tk("reaction", S.reaction, "tri")}
      <div class="ar-move"><b>${GX.speedLabel}</b><span>${S.move}</span></div>`;
  }

  function resources() {
    return `<button class="ar-res" data-explain="slots">
        <span class="ar-res-l">${S.slots}</span>
        <span class="ar-res-row"><em>I</em>${pips(state.slots[1].left, 4, "ar-pip lv1")}</span>
        <span class="ar-res-row"><em>II</em>${pips(state.slots[2].left, 2, "ar-pip lv2")}</span>
      </button>
      <button class="ar-res" data-explain="insp">
        <span class="ar-res-l">${S.insp}</span>
        <span class="ar-res-row"><em>d6</em>${pips(state.insp.left, 3, "ar-pip insp")}</span>
      </button>`;
  }

  function hand() {
    const list = CARDS.filter((c) => c.kind === filter);
    return list.map(card).join("");
  }

  const count = (k) => CARDS.filter((c) => c.kind === k).length;

  function render() {
    app.innerHTML = `
    <div class="ar-table">
      <header class="ar-top">
        <span class="ar-round"><b>${S.round}</b><span>${S.yourTurn}</span></span>
        <label class="ar-advice"><input type="checkbox" ${state.advice ? "checked" : ""} /><span class="ar-switch"></span>${S.advice}</label>
      </header>

      <section class="ar-hero">
        <div class="ar-portrait" style="--p:url('${portrait}')"><span class="ar-hit"></span></div>
        <div class="ar-id">
          <h1>Lyra Voss</h1>
          <p>${S.class}</p>
          <button class="ar-hp" data-hp aria-label="${S.hp}">
            <span class="ar-hp-num"><b data-hp-num>${state.hp}</b><span>/ ${state.hpMax}</span></span>
            <span class="ar-hp-bar"><span class="ar-hp-ghost"></span><span class="ar-hp-fill"></span></span>
            <span class="ar-float" aria-hidden="true"></span>
          </button>
        </div>
        <div class="ar-stats">
          <button data-explain="ac" class="ar-stat-chip ac"><span>${S.ac}</span><b>13</b></button>
          <button data-explain="init" class="ar-stat-chip"><span>${S.init}</span><b>+4</b></button>
          <button data-explain="speed" class="ar-stat-chip"><span>${S.speed}</span><b>${GX.speedLabel}</b></button>
          <button data-explain="dc" class="ar-stat-chip"><span>${S.dcShort}</span><b>13</b></button>
          <button data-explain="spellAtk" class="ar-stat-chip"><span>${S.atkShort}</span><b>+5</b></button>
        </div>
      </section>

      <section class="ar-econ">${tokens()}</section>
      <section class="ar-resources">${resources()}</section>

      <nav class="ar-tabs" role="tablist">
        ${[
          ["action", S.tabActions],
          ["bonus", S.tabBonus],
          ["reaction", S.tabReact],
        ]
          .map(
            ([k, l]) =>
              `<button role="tab" data-filter="${k}" class="${filter === k ? "is-on" : ""}">${l}<small>${count(k)}</small></button>`
          )
          .join("")}
        <span class="ar-tab-ink"></span>
      </nav>

      <section class="ar-hand" aria-live="polite">${hand()}</section>

      <footer class="ar-foot"><button class="ar-end"><span>${S.endTurn}</span></button></footer>
    </div>
    <div class="ar-banner" aria-hidden="true"><span><b>${S.round}</b>${S.yourTurn}</span></div>`;
    paintHp(state.hp, false);
    moveInk(false);
  }

  /* ---------- HP ---------- */
  function paintHp(hp, animate, delta) {
    const pct = (hp / state.hpMax) * 100;
    const fill = app.querySelector(".ar-hp-fill");
    const ghost = app.querySelector(".ar-hp-ghost");
    const num = app.querySelector("[data-hp-num]");
    const hpBox = app.querySelector(".ar-hp");
    hpBox.dataset.band = pct <= 33 ? "low" : pct <= 66 ? "mid" : "high";
    fill.style.width = `${pct}%`;
    if (!animate) {
      ghost.style.width = `${pct}%`;
      num.textContent = hp;
      return;
    }
    num.dataset.from = num.textContent;
    GX.countUp(num, hp, 520);
    setTimeout(() => (ghost.style.width = `${pct}%`), delta < 0 ? 300 : 0);
    const fl = app.querySelector(".ar-float");
    fl.textContent = delta < 0 ? `−${-delta}` : `+${delta}`;
    fl.className = `ar-float go ${delta < 0 ? "dmg" : "heal"}`;
    const hero = app.querySelector(".ar-hero");
    hero.classList.remove("is-hit", "is-healed");
    void hero.offsetWidth;
    hero.classList.add(delta < 0 ? "is-hit" : "is-healed");
  }

  /* ---------- tabs ---------- */
  function moveInk(animate = true) {
    const on = app.querySelector(".ar-tabs .is-on");
    const ink = app.querySelector(".ar-tab-ink");
    if (!on || !ink) return;
    ink.style.transition = animate ? "" : "none";
    ink.style.width = `${on.offsetWidth}px`;
    ink.style.transform = `translateX(${on.offsetLeft}px)`;
  }
  function setFilter(k) {
    filter = k;
    app
      .querySelectorAll("[data-filter]")
      .forEach((b) => b.classList.toggle("is-on", b.dataset.filter === k));
    moveInk();
    const handEl = app.querySelector(".ar-hand");
    handEl.innerHTML = hand();
    handEl.classList.remove("deal");
    void handEl.offsetWidth;
    handEl.classList.add("deal");
  }

  /* ---------- inspect a card ---------- */
  function inspect(id, fromEl) {
    const c = CARDS.find((x) => x.id === id);
    const ok = GX.canUse(c);
    const from = fromEl.getBoundingClientRect();
    const rolls = [
      c.hit !== undefined
        ? `<button class="gx-btn" data-act="hit">${GX.diceIcon()}<span>${S.rollHit}</span><b>d20 +${c.hit}</b></button>`
        : "",
      c.save
        ? `<p class="ar-save">${S.targetSave} <b>${S[c.save]}</b> · ${S.dcShort} <b>13</b></p>`
        : "",
      c.dmg
        ? `<button class="gx-btn" data-act="dmg">${GX.diceIcon()}<span>${c.dmgType === "heal" ? S.heal : S.rollDmg}</span><b>${c.dmg}</b></button>`
        : "",
    ].join("");
    const el = h(`<div class="ar-inspect" role="dialog" aria-label="${esc(c.name)}">
      <div class="ar-inspect-card">${card(c)}</div>
      <div class="ar-inspect-acts">${rolls}
        <button class="ar-play" data-act="use" ${ok ? "" : "disabled"}>${ok ? `${S.use} · ${S[c.kind]}` : S.used}</button>
      </div></div>`);
    document.body.append(el);
    const big = el.querySelector(".ar-card");
    const to = big.getBoundingClientRect();
    if (!GX.reduced) {
      big.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
          },
          { transform: "none" },
        ],
        { duration: 380, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" }
      );
    }
    const close = () => {
      el.classList.add("is-leaving");
      setTimeout(() => el.remove(), GX.reduced ? 0 : 220);
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) {
        if (!e.target.closest(".ar-inspect-card")) close();
        return;
      }
      if (b.dataset.act === "hit") GX.rollD20(c.hit, c.name);
      if (b.dataset.act === "dmg")
        GX.rollExpr(c.dmg, c.name, c.dmgType === "heal" ? "heal" : "dmg");
      if (b.dataset.act === "use") {
        if (!GX.useCard(c)) return;
        big.classList.add("is-played");
        setTimeout(close, GX.reduced ? 0 : 420);
      }
    });
  }

  /* ---------- events ---------- */
  app.addEventListener("click", (e) => {
    const t = e.target.closest(
      "[data-explain], [data-hp], [data-filter], [data-card], .ar-end"
    );
    if (!t) return;
    if (t.dataset.explain) GX.explain(t, t.dataset.explain);
    else if (t.dataset.hp !== undefined) GX.hpSheet(t);
    else if (t.dataset.filter) setFilter(t.dataset.filter);
    else if (t.dataset.card) inspect(t.dataset.card, t);
    else if (t.classList.contains("ar-end")) GX.endTurn();
  });
  app.addEventListener("change", (e) => {
    if (e.target.matches(".ar-advice input")) GX.setAdvice(e.target.checked);
  });

  GX.on((what, d) => {
    if (what === "hp") paintHp(d.to, true, d.delta);
    if (what === "econ" || what === "advice") {
      app
        .querySelector(".ar-end")
        .classList.toggle("is-ready", !state.econ.action && !state.econ.bonus);
      app.querySelector(".ar-econ").innerHTML = tokens();
      app.querySelector(".ar-resources").innerHTML = resources();
      app.querySelector(".ar-hand").innerHTML = hand();
      if (what === "econ" && d.card) {
        const tok = app.querySelector(`[data-econ="${d.card.kind}"]`);
        tok?.classList.add("just-spent");
      }
    }
    if (what === "turn-end") banner(S.turnOver, "", "end");
    if (what === "turn-start") {
      app.querySelector(".ar-round b").textContent = S.nextRound;
      banner(S.yourTurn, S.nextRound, "start");
    }
  });

  function banner(text, sub, kind) {
    const b = app.querySelector(".ar-banner") || document.querySelector(".ar-banner");
    b.querySelector("span").innerHTML = `${sub ? `<b>${sub}</b>` : ""}${text}`;
    b.className = `ar-banner ${kind}`;
    void b.offsetWidth;
    b.classList.add("go");
  }

  render();
  requestAnimationFrame(() => banner(S.yourTurn, S.round, "start"));
  addEventListener("resize", () => moveInk(false));
  document.fonts?.ready.then(() => moveInk(false));
})();
