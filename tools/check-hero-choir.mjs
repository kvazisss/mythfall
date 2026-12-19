import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const delay = ms => new Promise(r => setTimeout(r, ms));
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const port = 9249;
const proc = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--window-size=1280,720",
  "--remote-debugging-port=" + port,
  "--user-data-dir=" + path.join(process.env.TEMP, "mf-choir-qa"),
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

await delay(700);
await ev(`document.querySelector('[data-action=sandbox-start]').click()`);
await delay(300);
await ev(`
  document.querySelector('[data-action=sb-horde]').click();
  document.querySelector('[data-action=sb-auto][data-value=fireball]').click();
  document.querySelector('[data-action=sb-auto][data-value=whirlpool]').click();
  document.querySelector('[data-action=sb-auto][data-value=quake]').click();
  document.querySelector('[data-action=sb-auto][data-value=tornado]').click();
  document.querySelector('[data-action=sb-resume]').click();
`);
await delay(900);
const shot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("docs/visual/hero-pantheon-choir-v01.png", Buffer.from(shot.result.data, "base64"));
ws.close();
proc.kill();
console.log("CAPTURED docs/visual/hero-pantheon-choir-v01.png");
