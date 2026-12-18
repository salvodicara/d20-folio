// Entry point: picks the view (phone frame or desktop canvas), mounts the app, wires the
// prototype panel (DM simulation, outside the app) and starts the demo when ?demo= is set.

import { mount, setLayout, ui, dmOpenEncounter, dmApplyOgreDamage, dmCloseEncounter, resetAll } from "./app.js";

const params = new URLSearchParams(location.search);
const demo = params.get("demo");
let view = demo || params.get("view") || (innerWidth >= 1100 ? "desktop" : "phone");
if (!["phone", "desktop"].includes(view)) view = "phone";

document.body.classList.add(`view-${view}`, demo ? "mode-demo" : "mode-interactive");
const device = document.getElementById("device");

function fitDesktop() {
  if (view !== "desktop" || demo) { device.style.transform = ""; return; }
  const s = Math.min(1, innerWidth / 1440, innerHeight / 900);
  device.style.transformOrigin = "top left";
  device.style.transform = s < 1 ? `scale(${s})` : "";
}

if (params.get("screen") === "home") ui.screen = "home";
mount(device, view);
fitDesktop();
addEventListener("resize", fitDesktop);

document.getElementById("proto-panel").addEventListener("click", (e) => {
  const b = e.target.closest("[data-proto]");
  if (!b) return;
  const act = b.dataset.proto;
  if (act === "view") {
    view = view === "phone" ? "desktop" : "phone";
    document.body.classList.remove("view-phone", "view-desktop");
    document.body.classList.add(`view-${view}`);
    setLayout(view);
    fitDesktop();
  }
  if (act === "open") dmOpenEncounter();
  if (act === "ogre") dmApplyOgreDamage(29);
  if (act === "close") dmCloseEncounter();
  if (act === "reset") resetAll();
});

if (demo) {
  await document.fonts.ready;
  const { runDemo } = await import("./demo.js");
  runDemo(view);
}
