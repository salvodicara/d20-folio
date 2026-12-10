import { chromium } from "@playwright/test";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
if (process.argv[3])
  await ctx.addInitScript(() => localStorage.setItem("d20-dev-roster", "1"));
const p = await ctx.newPage();
await p.goto("http://localhost:5291" + process.argv[2]);
await p.locator(".fui").first().waitFor();
await p.waitForTimeout(1500);
const t = await p.evaluate(() => {
  const seen = new Map();
  for (const el of document.querySelectorAll(".fui [class]")) {
    const own = [...el.classList].filter((c) => c.startsWith("f-")).join(".");
    if (!own) continue;
    const par = el.parentElement?.closest("[class*='f-']");
    const pc = par ? [...par.classList].filter((c) => c.startsWith("f-")).join(".") : "";
    const k = pc + " > " + el.tagName.toLowerCase() + "." + own;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return [...seen].map(([k, n]) => n + "\t" + k).join("\n");
});
console.log(t);
await b.close();
