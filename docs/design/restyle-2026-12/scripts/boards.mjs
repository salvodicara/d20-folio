// Builds labelled side-by-side boards from .x-restyle/shots: one per screen.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const looks = [
  ["current", "Oggi", "lo stile attuale"],
  ["slate", "A · Slate", "neutro moderno, come Linear"],
  ["linen", "B · Linen", "chiaro e caldo, come Things"],
  ["legend", "C · Legend", "fantasy leggero, come Apple Games"],
];
const img = (f) =>
  "data:image/png;base64," + readFileSync(`.x-restyle/shots/${f}.png`).toString("base64");
const boards = {
  "play-desktop": { w: 720, files: ["play-desktop"] },
  "play-phone": { w: 300, files: ["play-phone", "play-phone-2"] },
  roster: { w: 720, files: ["roster"] },
};
const b = await chromium.launch();
for (const [name, { w, files }] of Object.entries(boards)) {
  const cols = looks
    .map(
      ([k, t, s]) => `<figure><figcaption><b>${t}</b><span>${s}</span></figcaption>
    <div class="row">${files.map((f) => `<img src="${img(k + "-" + f)}" width="${w}">`).join("")}</div></figure>`
    )
    .join("");
  const html = `<html><body style="margin:0;background:#e9e7e3;font:16px -apple-system,system-ui,sans-serif">
  <style>main{display:flex;gap:28px;padding:28px;align-items:flex-start}figure{margin:0}
  figcaption{display:flex;flex-direction:column;gap:2px;margin:0 0 12px}figcaption b{font-size:22px;color:#111}
  figcaption span{color:#555}.row{display:flex;gap:10px}img{display:block;border-radius:10px;box-shadow:0 2px 10px rgb(0 0 0/.18)}</style>
  <main>${cols}</main></body></html>`;
  const p = await b.newPage({
    viewport: { width: 800, height: 600 },
    deviceScaleFactor: 1,
  });
  await p.setContent(html);
  await p.waitForTimeout(300);
  await p.screenshot({
    path: `docs/design/restyle-2026-12/boards/board-${name}.png`,
    fullPage: true,
  });
  await p.close();
}
await b.close();
console.log("boards ok");
