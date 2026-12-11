/* «Lobby»: Lyra's turn as a game-client hub. Pattern source: game launchers and their companion
 * apps (a full-bleed hero banner, a health bar with ticks, a stat strip, an ability bar for the
 * turn economy, build-guide rows that expand in place), with the screen's job from D&D Beyond's
 * combat tab (HP, AC, economy, actions). */
(() => {
  const { S, CARDS, state, esc } = GX;
  const app = document.getElementById("app");
  let filter = "action";
  let open = null;

  const portrait = "/docs/design/restyle-2026-12/proto/art/lyra.webp";
  const tier = (c) =>
    c.cost === 0 ? "free" : c.cost === "insp" ? "insp" : `lv${c.cost}`;
  const costTag = (c) =>
    c.cost === 0
      ? c.id === "vicious-mockery"
        ? S.cantrip
        : ""
      : c.cost === "insp"
        ? `${S.insp} d6`
        : `${S.slot} ${S.lvl} ${c.cost}`;
  const statCell = (c) =>
    c.statKind === "hit"
      ? `<b>${c.stat}</b><small>${S.toHit}</small>`
      : c.statKind === "dc"
        ? `<b>${S.dcShort} ${c.stat}</b><small>${S.save} ${S[c.save]}</small>`
        : c.statKind === "heal"
          ? `<b>${c.stat}</b><small>${S.heal}</small>`
          : c.stat
            ? `<b>${c.stat}</b><small>${S.insp}</small>`
            : "";

  function row(c) {
    const ok = GX.canUse(c);
    const sug = state.advice && c.suggest;
    const isOpen = open === c.id;
    const acts = [
      c.hit !== undefined
        ? `<button class="gx-btn" data-act="hit">${GX.diceIcon()}<span>${S.rollHit}</span><b>d20 +${c.hit}</b></button>`
        : "",
      c.dmg
        ? `<button class="gx-btn" data-act="dmg">${GX.diceIcon()}<span>${c.dmgType === "heal" ? S.heal : S.rollDmg}</span><b>${c.dmg}</b></button>`
        : "",
    ].join("");
    return `<li class="lb-row ${tier(c)} ${ok ? "" : "is-off"} ${sug ? "is-suggested" : ""} ${isOpen ? "is-open" : ""}" data-row="${c.id}">
      <button class="lb-row-head" aria-expanded="${isOpen}" data-toggle="${c.id}">
        <span class="lb-thumb" style="--art:url('${c.art}')"></span>
        <span class="lb-row-text">
          <span class="lb-row-name">${esc(c.name)}${sug ? `<em>${S.suggested}</em>` : ""}</span>
          <span class="lb-row-line">${costTag(c) ? `<i class="lb-tier"></i>${esc(costTag(c))} · ` : ""}${esc(c.line)}</span>
        </span>
        <span class="lb-row-stat">${statCell(c)}</span>
      </button>
      <div class="lb-row-more"><div>
        <div class="lb-acts">${acts}<button class="lb-use" data-act="use" ${ok ? "" : "disabled"}>${ok ? `${S.use} · ${S[c.kind]}` : S.used}</button></div>
      </div></div>
    </li>`;
  }

  const list = () =>
    CARDS.filter((c) => c.kind === filter)
      .map(row)
      .join("");
  const count = (k) => CARDS.filter((c) => c.kind === k).length;

  function abilityBar() {
    const slot = (
      k,
      label,
      key
    ) => `<button class="lb-ab ${state.econ[k] ? "on" : ""}" data-explain="${k}" data-econ="${k}">
      <span class="lb-ab-key">${key}</span><span class="lb-ab-l">${label}</span></button>`;
    const pips = (left, total, cls) =>
      Array.from(
        { length: total },
        (_, i) => `<i class="${cls} ${i < left ? "on" : ""}"></i>`
      ).join("");
    return `${slot("action", S.action, "A")}${slot("bonus", S.bonus, "B")}${slot("reaction", S.reaction, "R")}
      <div class="lb-ab move"><span class="lb-ab-key">${GX.speedLabel}</span><span class="lb-ab-l">${S.move}</span></div>
      <button class="lb-res" data-explain="slots"><span class="lb-ab-l">${S.slots}</span>
        <span class="lb-pips"><em>I</em>${pips(state.slots[1].left, 4, "lb-pip lv1")}</span>
        <span class="lb-pips"><em>II</em>${pips(state.slots[2].left, 2, "lb-pip lv2")}</span></button>
      <button class="lb-res" data-explain="insp"><span class="lb-ab-l">${S.insp}</span>
        <span class="lb-pips"><em>d6</em>${pips(state.insp.left, 3, "lb-pip insp")}</span></button>`;
  }

  function render() {
    app.innerHTML = `
    <div class="lb-shell">
      <section class="lb-hero" style="--p:url('${portrait}')">
        <div class="lb-hero-top">
          <span class="lb-live"><i></i><b>${S.round}</b> · <span class="lb-turn">${S.yourTurn}</span></span>
          <label class="lb-advice"><input type="checkbox" ${state.advice ? "checked" : ""} /><span class="lb-switch"></span>${S.advice}</label>
        </div>
        <div class="lb-hero-id">
          <h1>Lyra Voss</h1>
          <p>${S.class}</p>
          <button class="lb-hp" data-hp aria-label="${S.hp}">
            <span class="lb-hp-top"><b data-hp-num>${state.hp}</b><span>/ ${state.hpMax} ${S.hpNow}</span><span class="lb-float" aria-hidden="true"></span></span>
            <span class="lb-hp-bar"><span class="lb-hp-ghost"></span><span class="lb-hp-fill"></span><span class="lb-hp-ticks"></span></span>
          </button>
        </div>
        <span class="lb-hit" aria-hidden="true"></span>
      </section>

      <section class="lb-strip">
        <button data-explain="ac"><small>${S.ac}</small><b>13</b></button>
        <button data-explain="init"><small>${S.init}</small><b>+4</b></button>
        <button data-explain="speed"><small>${S.speed}</small><b>${GX.speedLabel}</b></button>
        <button data-explain="dc"><small>${S.dcShort}</small><b>13</b></button>
        <button data-explain="spellAtk"><small>${S.atkShort}</small><b>+5</b></button>
      </section>

      <main class="lb-main">
        <nav class="lb-tabs" role="tablist">
          <span class="lb-tab-pill"></span>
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
        </nav>
        <ul class="lb-list">${list()}</ul>
      </main>

      <aside class="lb-bar">
        <div class="lb-abilities">${abilityBar()}</div>
        <button class="lb-end"><span>${S.endTurn}</span></button>
      </aside>
    </div>
    <div class="lb-toastturn" aria-hidden="true"></div>`;
    paintHp(state.hp, false);
    movePill(false);
  }

  function paintHp(hp, animate, delta) {
    const pct = (hp / state.hpMax) * 100;
    const box = app.querySelector(".lb-hp");
    box.dataset.band = pct <= 33 ? "low" : pct <= 66 ? "mid" : "high";
    app.querySelector(".lb-hp-fill").style.width = `${pct}%`;
    const ghost = app.querySelector(".lb-hp-ghost");
    const num = app.querySelector("[data-hp-num]");
    if (!animate) {
      ghost.style.width = `${pct}%`;
      num.textContent = hp;
      return;
    }
    num.dataset.from = num.textContent;
    GX.countUp(num, hp, 520);
    setTimeout(() => (ghost.style.width = `${pct}%`), delta < 0 ? 300 : 0);
    const fl = app.querySelector(".lb-float");
    fl.textContent = delta < 0 ? `−${-delta}` : `+${delta}`;
    fl.className = `lb-float go ${delta < 0 ? "dmg" : "heal"}`;
    const hero = app.querySelector(".lb-hero");
    hero.classList.remove("is-hit", "is-healed");
    void hero.offsetWidth;
    hero.classList.add(delta < 0 ? "is-hit" : "is-healed");
  }

  function movePill(animate = true) {
    const on = app.querySelector(".lb-tabs .is-on");
    const pill = app.querySelector(".lb-tab-pill");
    if (!on || !pill) return;
    pill.style.transition = animate ? "" : "none";
    pill.style.width = `${on.offsetWidth}px`;
    pill.style.transform = `translateX(${on.offsetLeft - 4}px)`;
  }

  function setFilter(k) {
    filter = k;
    open = null;
    app
      .querySelectorAll("[data-filter]")
      .forEach((b) => b.classList.toggle("is-on", b.dataset.filter === k));
    movePill();
    const ul = app.querySelector(".lb-list");
    ul.innerHTML = list();
    ul.classList.remove("in");
    void ul.offsetWidth;
    ul.classList.add("in");
  }

  function toggle(id) {
    open = open === id ? null : id;
    app.querySelectorAll(".lb-row").forEach((r) => {
      const on = r.dataset.row === open;
      r.classList.toggle("is-open", on);
      r.querySelector(".lb-row-head").setAttribute("aria-expanded", on);
    });
  }

  function refreshList() {
    app.querySelector(".lb-list").innerHTML = list();
    app.querySelector(".lb-abilities").innerHTML = abilityBar();
  }

  app.addEventListener("click", (e) => {
    const t = e.target.closest(
      "[data-explain], [data-hp], [data-filter], [data-toggle], [data-act], .lb-end"
    );
    if (!t) return;
    if (t.dataset.explain) return GX.explain(t, t.dataset.explain);
    if (t.dataset.hp !== undefined) return GX.hpSheet(t);
    if (t.dataset.filter) return setFilter(t.dataset.filter);
    if (t.dataset.toggle) return toggle(t.dataset.toggle);
    if (t.classList.contains("lb-end")) return GX.endTurn();
    const c = CARDS.find((x) => x.id === t.closest("[data-row]").dataset.row);
    if (t.dataset.act === "hit") GX.rollD20(c.hit, c.name);
    if (t.dataset.act === "dmg")
      GX.rollExpr(c.dmg, c.name, c.dmgType === "heal" ? "heal" : "dmg");
    if (t.dataset.act === "use") {
      const rowEl = t.closest(".lb-row");
      rowEl.classList.add("is-cast");
      setTimeout(
        () => {
          open = null;
          GX.useCard(c);
        },
        GX.reduced ? 0 : 380
      );
    }
  });
  app.addEventListener("change", (e) => {
    if (e.target.matches(".lb-advice input")) GX.setAdvice(e.target.checked);
  });

  GX.on((what, d) => {
    if (what === "hp") paintHp(d.to, true, d.delta);
    if (what === "econ" || what === "advice") {
      app
        .querySelector(".lb-end")
        .classList.toggle("is-ready", !state.econ.action && !state.econ.bonus);
      refreshList();
      if (what === "econ" && d.card)
        app.querySelector(`[data-econ="${d.card.kind}"]`)?.classList.add("just-spent");
    }
    if (what === "turn-end") announce(S.turnOver, "");
    if (what === "turn-start") {
      app.querySelector(".lb-live b").textContent = S.nextRound;
      announce(S.yourTurn, S.nextRound);
    }
  });

  function announce(text, sub) {
    const el = app.parentElement.querySelector(".lb-toastturn");
    el.innerHTML = `${sub ? `<small>${sub}</small>` : ""}<span>${text}</span>`;
    el.classList.remove("go");
    void el.offsetWidth;
    el.classList.add("go");
  }

  render();
  requestAnimationFrame(() => {
    app.querySelector(".lb-shell").classList.add("is-in");
    announce(S.yourTurn, S.round);
  });
  addEventListener("resize", () => movePill(false));
  document.fonts?.ready.then(() => movePill(false));
})();
