// Records the demo videos with headless Chromium (Playwright from the repo's dev dependencies).
// Usage, from a checkout with node_modules installed and the static server running:
//   python3 -m http.server 8765 --bind 127.0.0.1   (from the repo root)
//   node docs/design/prototipo-2026-12-18/record.mjs <out-dir> [phone|desktop|both]
// Writes <out-dir>/phone.webm, <out-dir>/desktop.webm and <out-dir>/<view>-marks.json
// (moment timestamps relative to the start of the video, with the ledger at each moment).

import { createRequire } from "node:module";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { chromium } = require("@playwright/test");

const out = process.argv[2] || "tmp/prototipo-video";
const which = process.argv[3] || "both";
const base = process.env.PROTO_URL || "http://127.0.0.1:8765/docs/design/prototipo-2026-12-18/index.html";
mkdirSync(out, { recursive: true });

async function record(view) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: { dir: out, size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  const t0 = Date.now();
  page.on("console", (m) => { if (m.type() === "error") console.error(`[${view}]`, m.text()); });
  page.on("pageerror", (e) => console.error(`[${view}] pageerror`, e.message));
  await page.goto(`${base}?demo=${view}`);
  const navMs = await page.evaluate(() => performance.timeOrigin);
  await page.waitForFunction(() => window.__demoDone === true, null, { timeout: 240000, polling: 250 });
  await page.waitForTimeout(1500);
  const marks = await page.evaluate(() => window.__marks);
  const err = await page.evaluate(() => window.__demoError || null);
  const offset = (navMs - t0) / 1000;
  writeFileSync(join(out, `${view}-marks.json`), JSON.stringify({ offset, error: err, marks: marks.map((m) => ({ ...m, s: offset + m.t / 1000 })) }, null, 2));
  const video = page.video();
  await context.close();
  await browser.close();
  renameSync(await video.path(), join(out, `${view}.webm`));
  console.log(`${view}: done${err ? ` with error ${err}` : ""}`);
}

if (which === "both" || which === "phone") await record("phone");
if (which === "both" || which === "desktop") await record("desktop");
