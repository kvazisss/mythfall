import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const delay = ms => new Promise(r => setTimeout(r, ms));
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const port = 9251;
const proc = spawn(chrome, [
  "--headless=new", "--window-size=1280,720",
  "--remote-debugging-port=" + port,
  "--user-data-dir=" + path.join(process.env.TEMP, "mf-boss-shader-qa"),
  pathToFileURL(path.resolve("prototype/index.html")).href + "?sandbox=1",
], { stdio: "ignore" });

let wsUrl;
for (let i = 0; i < 40; i++) {
  await delay(150);
  try {
    const list = await new Promise((res, rej) =>
      http.get("http://127.0.0.1:" + port + "/json", r => {
        let d = ""; r.on("data", c => d += c); r.on("end", () => res(JSON.parse(d)));
      }).on("error", rej));
    const p = list.find(t => t.type === "page");
    if (p) { wsUrl = p.webSocketDebuggerUrl; break; }
  } catch {}
}
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
ws.addEventListener("message", e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise(res => {
  const cid = ++id; pending.set(cid, res); ws.send(JSON.stringify({ id: cid, method, params }));
});
const ev = async expr => (await send("Runtime.evaluate", { expression: expr, returnByValue: true })).result?.result?.value;

await delay(900);
// 1. Capture Main Menu with GPU WebGL GLSL shader active
const menuShot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("docs/visual/live-ui-main-shader.png", Buffer.from(menuShot.result.data, "base64"));

// 2. Spawn Ancient Ent + 3 Mini-Bosses in Forest to inspect all Boss Shaders + Forest God-Rays + Lightmap!
await ev(`document.querySelector('[data-action=sandbox-start]').click()`);
await delay(300);
await ev(`
  document.querySelector('[data-action=sb-boss]').click();
  document.querySelector('[data-action=sb-mini][data-value=king]').click();
  document.querySelector('[data-action=sb-mini][data-value=alpha]').click();
  document.querySelector('[data-action=sb-mini][data-value=colossus]').click();
  document.querySelector('[data-action=sb-resume]').click();
`);
await delay(1100);
const bossShot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("docs/visual/boss-shaders-forest-v01.png", Buffer.from(bossShot.result.data, "base64"));

// 3. Switch to Scorched Lands + spawn Ancient Ent + Fireball to inspect Volcanic Lighting + Boss Shaders!
await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', code: 'F2', bubbles: true }))`);
await delay(250);
await ev(`
  document.querySelector('[data-action=sb-map][data-value=fire]').click();
  document.querySelector('[data-action=sb-boss]').click();
  document.querySelector('[data-action=sb-mini][data-value=alpha]').click();
  document.querySelector('[data-action=sb-auto][data-value=fireball]').click();
  document.querySelector('[data-action=sb-resume]').click();
`);
await delay(1200);
const fireBossShot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("docs/visual/boss-shaders-fire-v01.png", Buffer.from(fireBossShot.result.data, "base64"));

ws.close();
proc.kill();
console.log("CAPTURED boss-shaders-forest-v01.png, boss-shaders-fire-v01.png, live-ui-main-shader.png");
