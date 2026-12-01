// Screenshot pages in viewport-sized slices for visual review.
// Usage: node _build/tests/shoot.mjs <baseURL> <outDir> <page> [page...] [--desktop] [--light] [--slices=N] [--eval=JS]
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const args = process.argv.slice(2);
const base = args[0], out = args[1];
const flags = args.filter((a) => a.startsWith("--"));
const pages = args.slice(2).filter((a) => !a.startsWith("--"));
const desktop = flags.includes("--desktop"), light = flags.includes("--light");
const slices = +((flags.find((f) => f.startsWith("--slices=")) || "--slices=6").split("=")[1]);
const evalJs = (flags.find((f) => f.startsWith("--eval=")) || "").slice(7);
mkdirSync(out, { recursive: true });
const port = 9334;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${out}/prof2`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find((t) => t.type === "page"); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch {} await sleep(250); }
if (ws.readyState !== 1) await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = new Map();
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const W = desktop ? 1366 : 390, H = desktop ? 860 : 844;
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: desktop ? 1 : 2, mobile: !desktop });
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: light ? "light" : "dark" }] });
for (const p of pages) {
  await send("Page.navigate", { url: base + p }); await sleep(3200);
  if (evalJs) { await send("Runtime.evaluate", { expression: evalJs, awaitPromise: true }); await sleep(1200); }
  const total = (await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight", returnByValue: true })).result.result.value;
  for (let s = 0; s < slices && s * H < total; s++) {
    await send("Runtime.evaluate", { expression: `document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,${s * H})` });
    await sleep(900);
    const shot = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(out, `${p.replace(/\//g, "_").replace(".html", "")}${desktop ? "-d" : ""}${light ? "-l" : ""}-${s}.png`), Buffer.from(shot.result.data, "base64"));
  }
  console.log("shot", p, "height", total);
}
ws.close(); chrome.kill();
