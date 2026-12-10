// Captures the three restyle screens for one look:
//   node docs/design/restyle-2026-12/scripts/shoot.mjs <look|current> [outdir]
// A look is docs/design/restyle-2026-12/looks/<look>.css, injected with the fonts; html gets data-look.
import { readFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";
const look = process.argv[2] ?? "current";
const out = process.argv[3] ?? ".x-restyle/shots";
const base = "http://localhost:5291";
const css =
  look === "current"
    ? ""
    : readFileSync("docs/design/restyle-2026-12/looks/_fonts.css", "utf8") +
      readFileSync("docs/design/restyle-2026-12/looks/_base.css", "utf8") +
      readFileSync(`docs/design/restyle-2026-12/looks/${look}.css`, "utf8");
const browser = await chromium.launch();
async function shot(
  ctxOpts,
  path,
  file,
  ready,
  { roster = false, clipH, scrollTo } = {}
) {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
  await ctx.addInitScript(
    ([l, r]) => {
      if (r) localStorage.setItem("d20-dev-roster", "1");
    },
    [look, roster]
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto(base + path);
  await page.evaluate((l) => (document.documentElement.dataset.look = l), look);
  if (css) await page.addStyleTag({ content: css });
  await page.locator(ready).first().waitFor({ timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  if (scrollTo) {
    await page
      .locator(scrollTo)
      .first()
      .evaluate((el) =>
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64)
      );
    await page.waitForTimeout(600);
  }
  const vp = page.viewportSize();
  await page.screenshot({
    path: `${out}/${look}-${file}.png`,
    ...(clipH
      ? { fullPage: true, clip: { x: 0, y: 0, width: vp.width, height: clipH } }
      : {}),
  });
  await ctx.close();
}
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const phone = { ...devices["Pixel 7"], deviceScaleFactor: 2 };
const only = process.argv[4];
if (!only || only === "d")
  await shot(desk, "/characters/mock-1", "play-desktop", ".f-sheet", { clipH: 1300 });
if (!only || only === "p") {
  await shot(phone, "/characters/mock-1", "play-phone", ".f-sheet");
  await shot(phone, "/characters/mock-1", "play-phone-2", ".f-sheet", {
    scrollTo: ".f-centre",
  });
}
if (!only || only === "r") await shot(desk, "/", "roster", ".f-ccard", { roster: true });
await browser.close();
console.log("ok", look);
