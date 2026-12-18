import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mythfall-ui-concepts-"));
const browser = spawn(chrome, [
  "--headless", "--no-first-run", "--remote-debugging-port=0",
  "--window-size=1280,720", `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });

let socket;
try {
  let port;
  for (let i = 0; i < 50 && !port; i++) {
    port = await readFile(join(profile, "DevToolsActivePort"), "utf8").then(s => s.split(/\r?\n/)[0], () => null);
    if (!port) await delay(100);
  }
  const [page] = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, rej) => { socket.addEventListener("open", r, { once: true }); socket.addEventListener("error", rej, { once: true }); });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", ev => { const m = JSON.parse(ev.data); pending.get(m.id)?.(m); });
  const send = (method, params = {}) => new Promise(resolve => {
    const rid = ++id;
    pending.set(rid, m => { pending.delete(rid); resolve(m.result); });
    socket.send(JSON.stringify({ id: rid, method, params }));
  });

  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: new URL("../assets/previews/ui_concepts_v01.html", import.meta.url).href });
  await delay(900);
  await send("Runtime.evaluate", { expression: "document.body.classList.add('capture')" });

  const artifactDir = "C:/Users/kvazirog/.gemini/antigravity/brain/fc58b7ff-d1b1-448a-a359-522d6b7ae6db/";
  for (const name of ["main", "pause", "level"]) {
    await send("Runtime.evaluate", { expression: `window.showConcept('${name}')` });
    await delay(250);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const buf = Buffer.from(data, "base64");
    await writeFile(new URL(`../docs/visual/ui-concept-${name}-v01.png`, import.meta.url), buf);
    await writeFile(`${artifactDir}ui-concept-${name}-v01.png`, buf);
    console.log(`Captured ui-concept-${name}-v01.png`);
  }
} finally {
  socket?.close();
  browser.kill();
}
