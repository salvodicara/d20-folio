// Direction A roster ("lineup"): the character in a live fight leads, the rest follow as a
// lineup of portrait cards. Each card's ground comes from its portrait's own background colour.
(() => {
  const L = window.LANG;
  const S = window.STR[L];
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  document.documentElement.lang = L;
  document.title = `${S.roster} · d20 Folio`;
  document
    .querySelectorAll("[data-s]")
    .forEach((el) => (el.textContent = S[el.dataset.s]));
  $(".skip").textContent = L === "it" ? "Vai al contenuto" : "Skip to content";
  const lang = $("[data-lang-link]");
  lang.href = L === "it" ? "?lang=en" : "?";
  lang.setAttribute("hreflang", L === "it" ? "en" : "it");
  const withLang = (h) => (L === "en" ? h + "?lang=en" : h);

  // Portrait background colours, sampled from the art corners (see proto/art).
  const ART_BG = {
    lyra: "#132525",
    beatrice: "#4a3117",
    borin: "#351512",
    nyx: "#1e2032",
  };
  const tone = (c) => {
    const r = c.hp[0] / c.hp[1];
    return r > 0.5 ? "ok" : r > 0.25 ? "warn" : "bad";
  };
  const monogram = (n) =>
    n
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  const hpBar = (c) => `<div class="r-hp hp-${tone(c)}">
      <span class="r-hp-num num"><b>${c.hp[0]}</b>/${c.hp[1]} <span class="r-hp-lbl">${S.hpShort}</span></span>
      <span class="bar" aria-hidden="true"><span class="bar-fill" style="--v:${c.hp[0] / c.hp[1]}"></span></span>
    </div>`;
  const status = (c) =>
    `${c.campaign ? esc(c.campaign[L]) : S.noCampaign} · ${esc(c.last[L])}`;
  const art = (c, cls) =>
    c.art
      ? `<img class="${cls}" src="../art/${c.art}.webp" alt="" width="800" height="1200"${cls === "lead-img" ? ' fetchpriority="high"' : ""}>`
      : `<span class="${cls} mono" aria-hidden="true">${monogram(c.name)}</span>`;

  const lead = window.ROSTER.find((c) => c.live);
  $("#lead").innerHTML = `
    <article class="lead" style="--card:${ART_BG[lead.art]};--hue:${lead.hue}">
      <div class="lead-art">${art(lead, "lead-img")}</div>
      <div class="lead-body">
        <h2 class="lead-name" translate="no">${esc(lead.name)}</h2>
        <p class="lead-cls">${esc(lead.cls[L])} · ${esc(lead.race[L])}</p>
        <p class="live-line"><i class="ti ti-broadcast" aria-hidden="true"></i>${S.liveNow} · ${esc(lead.campaign[L])}</p>
        <div class="lead-stats">
          ${hpBar(lead)}
          <span class="lead-ac"><span class="stat-label">${S.ac}</span><span class="num">${lead.ac}</span></span>
        </div>
        <a class="btn btn-primary lead-cta" href="${withLang("play.html")}"><i class="ti ti-player-play" aria-hidden="true"></i>${S.resume}</a>
      </div>
      <div class="lead-live" role="img" aria-label="${S.liveNow}">
        <span class="lead-turn">${S.yourTurn}</span>
        <span class="lead-init">${S.round} · ${S.init} <b class="num">16</b></span>
      </div>
    </article>`;

  $("#lineup").innerHTML = window.ROSTER.filter((c) => !c.live)
    .map(
      (c) => `
    <li class="card" style="--card:${c.art ? ART_BG[c.art] : "#2f4325"};--hue:${c.hue}">
      <a class="card-link" href="#" aria-label="${S.open}: ${esc(c.name)}">
        <div class="card-art">${art(c, "card-img")}</div>
        <div class="card-body">
          <h3 class="card-name" translate="no">${esc(c.name)}</h3>
          <p class="card-cls">${esc(c.cls[L])} · ${esc(c.race[L])}</p>
          ${hpBar(c)}
          <p class="card-status">${status(c)}</p>
        </div>
      </a>
    </li>`
    )
    .join("");
  document.body.classList.add("is-entering");
  setTimeout(() => document.body.classList.remove("is-entering"), 900);
})();
