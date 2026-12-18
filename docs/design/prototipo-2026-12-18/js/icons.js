// Icons for the throwaway prototype.
// Chrome icons are Lucide (ISC licence), copied as path data from lucide-react 1.16.
// Game glyphs come from the repo sprite public/assets/ui-icons.svg (game-icons.net, CC BY 3.0).
// Turn-economy shapes (circle, diamond, triangle, hexagon) are drawn here: they are plain geometry.

const LUCIDE = {
  back: [["path", { d: "m15 18-6-6 6-6" }]],
  search: [["path", { d: "m21 21-4.34-4.34" }], ["circle", { cx: "11", cy: "11", r: "8" }]],
  menu: [["path", { d: "M4 5h16" }], ["path", { d: "M4 12h16" }], ["path", { d: "M4 19h16" }]],
  close: [["path", { d: "M18 6 6 18" }], ["path", { d: "m6 6 12 12" }]],
  pen: [
    ["path", { d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" }],
    ["path", { d: "m15 5 4 4" }],
  ],
  undo: [["path", { d: "M9 14 4 9l5-5" }], ["path", { d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" }]],
  copy: [
    ["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" }],
    ["path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }],
  ],
  plus: [["path", { d: "M5 12h14" }], ["path", { d: "M12 5v14" }]],
  check: [["path", { d: "M20 6 9 17l-5-5" }]],
  diary: [
    ["path", { d: "M15 12h-5" }],
    ["path", { d: "M15 8h-5" }],
    ["path", { d: "M19 17V5a2 2 0 0 0-2-2H4" }],
    ["path", { d: "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" }],
  ],
  moon: [["path", { d: "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" }]],
  languages: [
    ["path", { d: "m5 8 6 6" }],
    ["path", { d: "m4 14 6-6 2-3" }],
    ["path", { d: "M2 5h12" }],
    ["path", { d: "M7 2h1" }],
    ["path", { d: "m22 22-5-10-5 10" }],
    ["path", { d: "M14 18h6" }],
  ],
  bulb: [
    ["path", { d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" }],
    ["path", { d: "M9 18h6" }],
    ["path", { d: "M10 22h4" }],
  ],
  logout: [["path", { d: "m16 17 5-5-5-5" }], ["path", { d: "M21 12H9" }], ["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }]],
  users: [
    ["path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" }],
    ["path", { d: "M16 3.128a4 4 0 0 1 0 7.744" }],
    ["path", { d: "M22 21v-2a4 4 0 0 0-3-3.87" }],
    ["circle", { cx: "9", cy: "7", r: "4" }],
  ],
  hourglass: [
    ["path", { d: "M5 22h14" }],
    ["path", { d: "M5 2h14" }],
    ["path", { d: "M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" }],
    ["path", { d: "M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" }],
  ],
  award: [
    ["path", { d: "m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" }],
    ["circle", { cx: "12", cy: "8", r: "6" }],
  ],
  info: [["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M12 16v-4" }], ["path", { d: "M12 8h.01" }]],
  footprints: [
    ["path", { d: "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z" }],
    ["path", { d: "M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z" }],
    ["path", { d: "M16 17h4" }],
    ["path", { d: "M4 13h4" }],
  ],
  droplet: [["path", { d: "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" }]],
};

/** A Lucide chrome icon, 24 px grid, 2 px stroke. */
export function lu(name, size = 22) {
  const nodes = LUCIDE[name] || [];
  const inner = nodes
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export const SPRITE = "../../../public/assets/ui-icons.svg";

/** A game-icons.net glyph from the repo sprite. */
export function gi(id, size = 22) {
  return `<svg class="ico gi" width="${size}" height="${size}" aria-hidden="true"><use href="${SPRITE}#${id}"/></svg>`;
}

// Turn-economy shapes. Available = filled in the token colour; used = the same shape, dimmed.
// (A slash read as "forbidden"; a dimmed shape reads as "already used".)
const SHAPES = {
  action: '<circle cx="12" cy="12" r="8.5"/>',
  bonus: '<path d="M12 2.8 21.2 12 12 21.2 2.8 12Z"/>',
  reaction: '<path d="M12 3.2 21.4 20H2.6Z"/>',
  slot: '<path d="M12 2.5 20.2 7.25v9.5L12 21.5 3.8 16.75v-9.5Z"/>',
};

export function shape(kind, { spent = false, size = 22, label = "" } = {}) {
  return `<svg class="shape shape-${kind}${spent ? " is-spent" : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" fill-opacity="${spent ? 0.22 : 1}" stroke="currentColor" stroke-opacity="${spent ? 0.55 : 0}" stroke-width="1.4" aria-hidden="true"${label ? ` data-label="${label}"` : ""}>${SHAPES[kind]}</svg>`;
}

/** The d20 glyph used in «Tira …» pills: a drawn icosahedron outline. */
export function d20(size = 18) {
  return `<svg class="ico d20" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path d="M12 2 7.5 9.5h9Z"/><path d="M3 7l4.5 2.5L12 18l4.5-8.5L21 7"/><path d="M3 17l4.5-7.5M21 17l-4.5-7.5M12 18v4"/></svg>`;
}

/** A d6 glyph for Hit Dice: a drawn cube face with pips. */
export function d6(size = 20) {
  return `<svg class="ico d6" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" stroke="none"/></svg>`;
}

/**
 * The wizard's class sigil: a rune ring, an eight-pointed arcane star and small sparks, drawn as
 * a dark cut plus a lit metal edge so it reads as engraving. It sits large behind the emblem and
 * is cropped by the header, so the class reads at a glance even with the text covered.
 */
export function sigil(size = 112) {
  const c = 50;
  const pt = (r, a) => [(c + Math.cos(a) * r).toFixed(2), (c + Math.sin(a) * r).toFixed(2)];
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i * Math.PI) / 24;
    const [x1, y1] = pt(i % 4 === 0 ? 43 : 45, a);
    const [x2, y2] = pt(47, a);
    return `M${x1} ${y1}L${x2} ${y2}`;
  }).join("");
  // Rune marks between the two outer rings: short angled strokes, eight groups.
  const runes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const [x1, y1] = pt(37.5, a - 0.05), [x2, y2] = pt(41.5, a + 0.04), [x3, y3] = pt(37.5, a + 0.1);
    return `M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}`;
  }).join("");
  const star = (rot) => {
    const p = Array.from({ length: 4 }, (_, i) => pt(34, rot + (i * Math.PI) / 2));
    return `M${p.map((q) => q.join(" ")).join("L")}Z`;
  };
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const [x, y] = pt(25, (i * Math.PI) / 4);
    return `M${x} ${(+y - 1.6).toFixed(2)}V${(+y + 1.6).toFixed(2)}M${(+x - 1.6).toFixed(2)} ${y}H${(+x + 1.6).toFixed(2)}`;
  }).join("");
  const art = `<circle cx="50" cy="50" r="47"/><circle cx="50" cy="50" r="43"/><circle cx="50" cy="50" r="35.5"/><path d="${ticks}"/><path d="${runes}"/><path d="${star(0)}"/><path d="${star(Math.PI / 4)}"/><circle cx="50" cy="50" r="22" stroke-dasharray="1.2 2.6"/><path d="${sparks}"/>`;
  return `<svg class="sigil" width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" aria-hidden="true">
    <g stroke="rgba(0,0,0,0.7)" stroke-width="0.9" transform="translate(0.45 0.6)">${art}</g>
    <g stroke="url(#sigil-metal)" stroke-width="0.7">${art}</g>
    <defs><linearGradient id="sigil-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6d6b8"/><stop offset="0.5" stop-color="#a8937a"/><stop offset="1" stop-color="#6b5d4c"/></linearGradient></defs></svg>`;
}

/** The thin ornamental divider under a sheet title: a burnished line with a centre lozenge. */
export function ornament() {
  return `<svg class="orn" viewBox="0 0 240 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5H108M132 5H240" stroke="url(#orn-g)" stroke-width="1"/><path d="M120 1 125 5 120 9 115 5Z" fill="#b39773"/><path d="M110 5 112 3 114 5 112 7ZM126 5 128 3 130 5 128 7Z" fill="#7d6851"/><defs><linearGradient id="orn-g"><stop offset="0" stop-color="#b39773" stop-opacity="0"/><stop offset=".45" stop-color="#b39773"/><stop offset=".55" stop-color="#b39773"/><stop offset="1" stop-color="#b39773" stop-opacity="0"/></linearGradient></defs></svg>`;
}
