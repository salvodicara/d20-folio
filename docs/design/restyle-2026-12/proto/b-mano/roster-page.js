// Roster for direction B · Mano: the cast as a collection of tall 2:3 hero cards
// (Steam library / Apple Games), the live one lifted and lit, plus a card-shaped add slot.
(function () {
  const T = window.T,
    L = window.LANG;
  const params = new URLSearchParams(location.search);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  const heroes = window.ROSTER;
  const camps = [...new Set(heroes.filter((h) => h.campaign).map((h) => h.campaign[L]))];
  let filter = params.get("camp") || "all";
  const playHref = L === "en" ? "play.html?lang=en" : "play.html";

  function tile(h) {
    const pct = Math.round((h.hp[0] / h.hp[1]) * 100);
    const initials = h.name
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
    const art = h.art
      ? `<img src="/docs/design/restyle-2026-12/proto/art/${h.art}.webp" alt="" width="800" height="1200" loading="eager">`
      : `<span class="monogram" aria-hidden="true">${initials}</span>`;
    const camp = h.campaign ? h.campaign[L] : T.noCampaign;
    return `<li><a class="hero-tile ${h.live ? "is-live" : ""}" href="${h.live ? playHref : "#"}" style="--hue:${h.hue}" aria-label="${esc(T.openHero(h.name))}">
      ${art}
      ${h.live ? `<span class="live-chip"><i class="ph-fill ph-circle" aria-hidden="true"></i>${T.liveNow}</span>` : ""}
      <span class="tile-info">
        <span class="tile-name" style="display:block">${esc(h.name)}</span>
        <span class="tile-class" style="display:block">${esc(h.race[L])} · ${esc(h.cls[L])}</span>
        <span class="tile-stats num hp-${window.hpBand(h.hp[0], h.hp[1])}"><span><i class="ph-fill ph-heart hp-icon" aria-hidden="true"></i>${T.hpShort(h.hp[0], h.hp[1])}</span><span><i class="ph-fill ph-shield" aria-hidden="true"></i>${T.ac} ${h.ac}</span></span>
        <span class="hp-bar tile-hp hp-${window.hpBand(h.hp[0], h.hp[1])}"><span style="width:${pct}%"></span></span>
        <span class="tile-camp" style="display:block">${esc(camp)} · ${esc(h.last[L])}</span>
      </span></a></li>`;
  }

  function render() {
    const list = heroes.filter(
      (h) => filter === "all" || (h.campaign && h.campaign[L] === filter)
    );
    const seg = [
      ["all", T.fAllHeroes, heroes.length],
      ...camps.map((c) => [
        c,
        c,
        heroes.filter((h) => h.campaign && h.campaign[L] === c).length,
      ]),
    ]
      .map(
        ([k, label, n]) =>
          `<button type="button" aria-pressed="${filter === k}" data-camp="${esc(k)}">${esc(label)}<span class="cnt num">${n}</span></button>`
      )
      .join("");
    document.getElementById("main").innerHTML = `
      <div class="roster-head"><div><h1>${T.rosterTitle}</h1><p>${T.rosterSub}</p></div>
        <div class="seg" role="group" aria-label="${T.fAllHeroes}">${seg}</div></div>
      <ul class="roster-grid">${list.map(tile).join("")}
        <li><a class="add-tile" href="#"><span class="plus"><i class="ph ph-plus" aria-hidden="true"></i></span><b>${T.newChar}</b><span>${T.newCharSub}</span></a></li></ul>
      <p class="credit roster-foot">${T.credit.replace("game-icons.net", '<a href="https://game-icons.net">game-icons.net</a>')}</p>`;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-camp]");
    if (b) {
      filter = b.dataset.camp;
      render();
    }
  });
  document.title = `${T.rosterTitle} · d20 Folio`;
  const lp = new URLSearchParams(location.search);
  if (L === "en") lp.delete("lang");
  else lp.set("lang", "en");
  const lang = document.getElementById("lang");
  lang.href = "?" + lp.toString();
  lang.querySelector("span").textContent = T.langSwitch;
  render();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() =>
    setTimeout(() => document.documentElement.classList.add("is-ready"), 120)
  );
})();
