// Shared shell for Direction C: language, icons, sidebar (desktop) and bottom tab bar (phone).
(function () {
  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") === "en" ? "en" : "it";
  document.documentElement.lang = lang;
  const S = window.STR[lang];

  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
    );
  const icon = (name, cls = "") =>
    `<i data-lucide="${name}" class="icon ${cls}" aria-hidden="true"></i>`;
  const withLang = (href) =>
    lang === "en" ? `${href}${href.includes("?") ? "&" : "?"}lang=en` : href;
  const paintIcons = () =>
    window.lucide && window.lucide.createIcons({ attrs: { "stroke-width": 1.5 } });

  function langLink(code) {
    const p = new URLSearchParams(location.search);
    if (code === "en") p.set("lang", "en");
    else p.delete("lang");
    const q = p.toString();
    return location.pathname + (q ? `?${q}` : "");
  }

  function sidebar(current) {
    const live = window.ROSTER.find((c) => c.live);
    return `
    <aside class="sidebar" aria-label="${esc(S.appName)}">
      <a class="brand" href="${withLang("roster.html")}"><span class="brand-mark">${icon("book-open-text")}</span><span translate="no">${esc(S.appName)}</span></a>
      <button class="search" type="button" data-focus-ask aria-keyshortcuts="Meta+K">${icon("search")}<span>${esc(S.searchHint)}</span><kbd>⌘K</kbd></button>
      <nav class="nav" aria-label="${esc(S.appName)}">
        <a href="${withLang("roster.html")}" ${current === "roster" || current === "play" ? 'aria-current="page"' : ""}>${icon("users")}${esc(S.navCharacters)}</a>
        <div class="nav-sub">
          <a href="${withLang("play.html")}" ${current === "play" ? 'aria-current="page"' : ""}><span class="dot" aria-hidden="true"></span>${esc(live.name)}</a>
        </div>
        <a href="#">${icon("map")}${esc(S.navCampaigns)}</a>
        <a href="#">${icon("library")}${esc(S.navCompendium)}</a>
      </nav>
      <div class="sidebar-foot">
        <nav class="lang-seg" aria-label="${esc(S.lang)}">
          <a href="${langLink("it")}" aria-current="${lang === "it"}">IT</a>
          <a href="${langLink("en")}" aria-current="${lang === "en"}">EN</a>
        </nav>
        <div class="nav"><a href="#">${icon("settings")}${esc(S.settings)}</a></div>
      </div>
    </aside>`;
  }

  function tabbar() {
    return `
    <nav class="tabbar" aria-label="${esc(S.appName)}">
      <a href="${withLang("roster.html")}" aria-current="page">${icon("users")}${esc(S.navCharacters)}</a>
      <a href="#">${icon("map")}${esc(S.navCampaigns)}</a>
      <a href="#">${icon("library")}${esc(S.navCompendium)}</a>
      <a href="#ask-section" data-focus-ask>${icon("search")}${esc(S.navAsk)}</a>
    </nav>`;
  }

  window.SHELL = { lang, S, params, esc, icon, withLang, paintIcons, sidebar, tabbar };
})();
