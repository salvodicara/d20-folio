// Direction C · Guida — the roster as a calm index (Apple Games library rows, Linear rows):
// the live character first, then the rest, one status line each. Not a grid of same-size cards.
(function () {
  const { lang, S, esc, icon, withLang, paintIcons, sidebar, tabbar } = window.SHELL;
  document.title = `${S.rosterTitle} · ${S.appName}`;

  const initials = (name) =>
    name
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("");

  function row(c) {
    const pct = Math.round((c.hp[0] / c.hp[1]) * 100);
    const art = c.art
      ? `<span class="vignette"><img src="/docs/design/restyle-2026-12/proto/art/${c.art}.webp" alt="" width="128" height="192" loading="${c.live ? "eager" : "lazy"}"></span>`
      : `<span class="monogram" style="background:${c.hue}" aria-hidden="true">${esc(initials(c.name))}</span>`;
    const status = c.live
      ? `<span class="live" aria-hidden="true"></span><span class="live-text">${esc(c.last[lang])}</span>`
      : `<span>${esc(c.last[lang])}</span>`;
    const campaign = c.campaign ? c.campaign[lang] : S.noCampaign;
    return `<li class="char ${c.live ? "char-live" : ""}" style="--hue:${c.hue}">
      <a href="${c.live ? withLang("play.html") : "#"}">
        ${art}
        <span style="min-width:0">
          <span class="char-name" style="display:block" translate="no">${esc(c.name)}</span>
          <span class="char-class" style="display:block">${esc(c.race[lang])} · ${esc(c.cls[lang])}</span>
          <span class="char-status">${status}<span class="sep" aria-hidden="true">·</span><span class="campaign">${esc(campaign)}</span></span>
          ${c.live ? `<span class="resume">${icon("swords")}${esc(S.resumeTurn)}</span>` : ""}
        </span>
        <span class="char-vitals">
          <span class="char-hp"><span>${esc(S.hpShort)} <b class="num">${c.hp[0]}/${c.hp[1]}</b></span><span>${esc(S.acShort)} <b class="num">${c.ac}</b></span></span>
          <span class="hp-bar" role="img" aria-label="${esc(S.hpTerm)} ${c.hp[0]} / ${c.hp[1]}"><i style="width:${pct}%"></i></span>
        </span>
        ${icon("chevron-right", "chev")}
      </a>
    </li>`;
  }

  const live = window.ROSTER.filter((c) => c.live);
  const rest = window.ROSTER.filter((c) => !c.live);
  document.getElementById("app").innerHTML = `
    <a class="skip" href="#roster-main">${esc(lang === "en" ? "Skip to the list" : "Vai all'elenco")}</a>
    ${sidebar("roster")}
    <div class="main">
      <header class="topbar">
        <nav class="crumbs" aria-label="breadcrumb"><strong>${esc(S.rosterTitle)}</strong></nav>
      </header>
      <main class="roster" id="roster-main" tabindex="-1">
        <div class="roster-head">
          <div><h1>${esc(S.rosterTitle)}</h1><p>${esc(S.rosterSub)}</p></div>
          <button class="btn btn-primary" type="button">${icon("plus")}${esc(S.newCharacter)}</button>
        </div>
        <section class="roster-group" aria-labelledby="g-live">
          <h2 id="g-live">${esc(S.playingNow)}</h2>
          <ul class="roster-list">${live.map(row).join("")}</ul>
        </section>
        <section class="roster-group" aria-labelledby="g-all">
          <h2 id="g-all">${esc(S.allCharacters)}</h2>
          <ul class="roster-list">${rest.map(row).join("")}</ul>
        </section>
      </main>
    </div>
    ${tabbar()}`;
  paintIcons();
})();
