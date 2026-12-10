import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await (
  await b.newContext({ viewport: { width: 1440, height: 900 } })
).newPage();
for (const path of ["/characters/mock-1", "/"]) {
  await p.goto("http://localhost:5291" + path);
  await p.locator(".fui").first().waitFor();
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const out = {};
    const add = (k, el) => {
      const c =
        [...el.classList].filter((x) => x.startsWith("f-")).join(".") ||
        el.tagName.toLowerCase();
      (out[k] ??= new Set()).add(c);
    };
    for (const el of document.querySelectorAll(".fui *")) {
      const s = getComputedStyle(el);
      if (s.backgroundImage.includes("gradient")) add("gradient", el);
      if (s.textShadow !== "none") add("textShadow", el);
      if (s.boxShadow !== "none") add("boxShadow", el);
      if (s.textTransform === "uppercase") add("upper", el);
      if (s.filter !== "none") add("filter", el);
      if (s.clipPath !== "none" || s.maskImage !== "none") add("clipMask", el);
      add("font:" + s.fontFamily.split(",")[0], el);
    }
    return Object.fromEntries(
      Object.entries(out).map(([k, v]) => [k, [...v].slice(0, 60)])
    );
  });
  console.log("==", path);
  for (const [k, v] of Object.entries(r)) console.log(k, v.length, v.join(" | "));
}
await b.close();
