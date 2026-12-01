// Loads every page in headless Chrome via the DevTools Protocol, collects console errors /
// exceptions, runs per-page sanity checks and saves mobile screenshots.
// Usage: node _build/tests/browser-check.mjs <baseURL> <outDir>
import { spawn } from "node:child_process";
import { readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "http://127.0.0.1:8765/";
const out = process.argv[3] || "/tmp/shots";
mkdirSync(out, { recursive: true });
const here = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(here, "..", "pages");
const pages = [];
for (const d of ["", "units", "lab"]) {
  for (const f of readdirSync(join(pagesDir, d))) if (f.endsWith(".html")) pages.push((d ? d + "/" : "") + f);
}
const CH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const port = 9333;
const chrome = spawn(CH, ["--headless=new", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${out}/prof`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const pg = list.find((t) => t.type === "page");
    if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; }
  } catch { /* not up yet */ }
  await sleep(250);
}
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map(); const events = [];
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method) events.push(msg);
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");
const mobile = process.argv.includes("--desktop") ? null : { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };
if (mobile) await send("Emulation.setDeviceMetricsOverride", mobile);
else await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
const theme = process.argv.includes("--light") ? "light" : "dark";
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: process.argv.includes("--reduced") ? "reduce" : "no-preference" }] });

const CHECK = `(() => {
  const r = {};
  r.title = document.title;
  r.ckt = document.querySelectorAll("svg.ckt").length;
  r.dots = document.querySelectorAll("svg.ckt .dot").length;
  r.quizQ = document.querySelectorAll(".quiz-q").length;
  r.widgets = [...document.querySelectorAll("[data-widget],[data-sim],[data-tool]")].map(e => e.getAttribute("data-widget")||e.getAttribute("data-sim")||e.getAttribute("data-tool")+":"+(e.children.length>0)).join(",");
  r.failed = [...document.querySelectorAll("[data-widget],[data-sim],[data-tool]")].filter(e => /تعذّر/.test(e.textContent)).length;
  r.hiddenReveal = [...document.querySelectorAll(".reveal:not(.is-in)")].length;
  r.overflowX = document.documentElement.scrollWidth > window.innerWidth + 1 ? (document.documentElement.scrollWidth + ">" + window.innerWidth) : 0;
  const wide = [...document.querySelectorAll("body *")].filter(e => { const b = e.getBoundingClientRect(); return b.right > window.innerWidth + 2 && getComputedStyle(e).position !== "fixed" && !e.closest(".table-wrap,.eq,.drawer,svg"); }).slice(0,4).map(e => e.tagName + "." + (e.className && e.className.baseVal === undefined ? e.className : ""));
  r.wide = wide.join(" | ");
  r.links = [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href")).filter(h => !/^(https?:|mailto:|#)/.test(h));
  return JSON.stringify(r);
})()`;

const results = [];
for (const p of pages) {
  events.length = 0;
  await send("Page.navigate", { url: base + p });
  await sleep(2600);
  // scroll through the page so inView reveals fire, then back to top
  await send("Runtime.evaluate", { expression: "window.scrollTo(0, document.body.scrollHeight/2)" }); await sleep(400);
  await send("Runtime.evaluate", { expression: "window.scrollTo(0, document.body.scrollHeight)" }); await sleep(600);
  await send("Runtime.evaluate", { expression: "document.documentElement.style.scrollBehavior='auto';window.scrollTo(0, 0)" }); await sleep(900);
  const ev = await send("Runtime.evaluate", { expression: CHECK, returnByValue: true });
  const info = JSON.parse(ev.result.result.value);
  const errs = events.filter((e) => e.method === "Runtime.exceptionThrown" || (e.method === "Runtime.consoleAPICalled" && ["error", "warning", "assert"].includes(e.params.type)) || (e.method === "Log.entryAdded" && ["error", "warning"].includes(e.params.entry.level)))
    .map((e) => e.method === "Runtime.exceptionThrown" ? "EXC " + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text) : e.method === "Log.entryAdded" ? "LOG " + e.params.entry.text + " " + (e.params.entry.url || "") : "CON " + e.params.args.map((a) => a.value || a.description).join(" "));
  const full = process.argv.includes("--full");
  const hgt = full ? Math.min(6000, (await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight", returnByValue: true })).result.result.value) : 0;
  const shot = await send("Page.captureScreenshot", full ? { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: mobile ? 390 : 1366, height: hgt, scale: 1 } } : { format: "png" });
  const name = p.replace(/\//g, "_").replace(".html", "") + (mobile ? "" : "-desk") + (theme === "light" ? "-light" : "") + ".png";
  writeFileSync(join(out, name), Buffer.from(shot.result.data, "base64"));
  results.push({ p, info, errs });
  console.log(`${errs.length ? "✗" : "✓"} ${p}  ckt=${info.ckt} dots=${info.dots} quiz=${info.quizQ} failed=${info.failed} hidden=${info.hiddenReveal} overflow=${info.overflowX}${info.wide ? " wide=" + info.wide : ""}`);
  errs.forEach((e) => console.log("    " + e.slice(0, 300)));
}
// link check against the page list + assets
const known = new Set(pages);
let bad = 0;
for (const r of results) {
  const dir = r.p.includes("/") ? r.p.split("/")[0] + "/" : "";
  for (const h of r.info.links) {
    const clean = h.split("#")[0].split("?")[0];
    if (!clean) continue;
    let path = dir + clean; const parts = [];
    for (const seg of path.split("/")) { if (seg === "..") parts.pop(); else if (seg !== ".") parts.push(seg); }
    path = parts.join("/");
    if (!known.has(path)) { bad++; console.log("BROKEN LINK in", r.p, "→", h); }
  }
}
console.log(`\npages: ${results.length}, pages with errors: ${results.filter((r) => r.errs.length).length}, broken links: ${bad}`);
ws.close(); chrome.kill();
