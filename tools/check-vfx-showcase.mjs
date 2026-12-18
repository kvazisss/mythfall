import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const chrome = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mythfall-vfx-qa-"));
const browser = spawn(chrome, [
  "--headless", "--no-first-run", "--remote-debugging-port=0",
  "--window-size=1280,720", `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });

let socket;
try {
  let port;
  for (let attempt = 0; attempt < 50 && !port; attempt++) {
    port = await readFile(join(profile, "DevToolsActivePort"), "utf8").then(s => s.split(/\r?\n/)[0], () => null);
    if (!port) await delay(100);
  }
  assert.ok(port, "Chrome did not start");
  const [page] = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map(), exceptions = [];
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text + " " + (message.params.exceptionDetails.exception?.description ?? ""));
    pending.get(message.id)?.(message);
  });
  async function send(method, params = {}) {
    const requestId = ++id;
    const result = await new Promise(resolve => {
      pending.set(requestId, resolve);
      socket.send(JSON.stringify({ id: requestId, method, params }));
    });
    pending.delete(requestId);
    assert.ok(!result.error, JSON.stringify(result.error));
    return result.result;
  }
  async function evaluate(expression) {
    const response = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
    return response.result.value;
  }

  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: new URL("../prototype/index.html", import.meta.url).href });
  for (let i = 0; i < 60; i++) {
    if (await evaluate("!!window.MythfallVisuals && !!document.querySelector('[data-action=start]')")) break;
    await delay(100);
  }

  // Trigger preload of fire + sprites
  await evaluate(`(() => {
    for (const k of ["fireMaterials","fireDetails","kingFx","slam","spiritFx","fairyFx","natureShot","shot","sword","golem","wolf","slime","knight","pickup_chest_final"]) {
      MythfallVisuals.preload(k);
    }
  })()`);
  await delay(900);

  await evaluate(`(() => {
    const { MAPS } = Mythfall;
    const V = MythfallVisuals;
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 720;
    c.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px;z-index:9999';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const now = 6.4;
    const cx = 740, cy = 1020;
    const view = { x: cx - 570, y: cy - 320, width: 1140, height: 640 };
    ctx.save();
    ctx.scale(1280 / view.width, 720 / view.height);
    ctx.translate(-view.x, -view.y);
    V.arena(ctx, view, now, MAPS.fire, true);

    // Pantheon ground & air spells showcase across arena
    const spells = [
      { pantheon: "quake", x: cx - 340, y: cy - 140, radius: 130, max: .6, ttl: .28, color: "#e4bd8b", facing: 0 },
      { pantheon: "nerea_healing_rain_icon", x: cx - 10, y: cy - 155, radius: 95, max: .9, ttl: .42, color: "#76caff", facing: 0, pulse: 1 },
      { pantheon: "tornado", x: cx + 310, y: cy - 135, radius: 105, max: .9, ttl: .45, color: "#bdedd9", facing: 0 },
      { pantheon: "sphere", x: cx - 330, y: cy + 140, radius: 64, max: .5, ttl: .24, color: "#76caff", facing: 0 },
      { pantheon: "terra_stone_hammer_icon", x: cx + 25, y: cy + 150, radius: 74, max: .6, ttl: .36, color: "#e3b888", facing: 0 },
      { pantheon: "blade", x: cx + 300, y: cy + 145, radius: 68, max: .35, ttl: .18, color: "#ddffe1", facing: -.3 },
      { impactFx: "mage", x: cx + 170, y: cy - 15, radius: 56, max: .24, ttl: .12, color: "#d4a3ff" },
      { impactFx: "ricochet", x: cx - 120, y: cy + 50, toX: cx - 40, toY: cy + 10, radius: 24, max: .18, ttl: .08, color: "#ffe47a" },
    ];
    for (const s of spells) V.effect(ctx, s, { x: cx, y: cy });

    // Chest with golden beacon
    const chest = { kind: "final", x: cx - 210, y: cy + 20 };
    V.chestBeacon(ctx, chest, now);
    V.object(ctx, chest, now);

    // Hero with periodic shield dome + sword slash
    const hero = { x: cx - 60, y: cy + 10, radius: 15, hp: 150, maxHp: 150, hit: 0 };
    const hp = V.renderPosition(hero, now, .016);
    V.shadow(ctx, hp, hero.radius, "knight");
    V.unit(ctx, hero, hp, now, "knight");
    V.shieldDome(ctx, hp, hero.radius, now);

    // Hero projectiles & enemy shot
    V.friendlyShot(ctx, { type: "archer", x: cx + 15, y: cy - 35, angle: -.15 }, now);
    V.friendlyShot(ctx, { type: "mage", x: cx + 65, y: cy - 5, angle: 0 }, now);
    V.friendlyShot(ctx, { type: "druid", x: cx + 20, y: cy + 32, angle: .18 }, now);
    V.shot(ctx, { x: cx - 140, y: cy - 28 }, now);

    // 4 enemies with distinct status overlays (frozen, stunned, burning, slowed)
    const foes = [
      { type: "golem", kind: "mob", x: cx + 170, y: cy - 115, radius: 20, hp: 100, maxHp: 100, hit: 0, frozenUntil: now + 3 },
      { type: "golem", kind: "elite", x: cx + 175, y: cy + 90, radius: 22, hp: 180, maxHp: 220, hit: 0, stunUntil: now + 2 },
      { type: "wolf", kind: "mob", x: cx - 165, y: cy - 95, radius: 15, hp: 50, maxHp: 50, hit: 0, burn: { dps: 4 } },
      { type: "slime", kind: "mob", x: cx - 155, y: cy + 105, radius: 14, hp: 40, maxHp: 40, hit: 0, moveSlowUntil: now + 2 },
    ];
    for (const foe of foes) {
      const fp = V.renderPosition(foe, now, .016);
      V.shadow(ctx, fp, foe.radius, foe.type);
      V.unit(ctx, foe, fp, now, foe.type);
      V.statusOverlay(ctx, foe, fp, now);
    }
    ctx.restore();
  })()`);
  await delay(200);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(new URL("../docs/visual/vfx-showcase-v01.png", import.meta.url), Buffer.from(data, "base64"));
  assert.equal(exceptions.length, 0, "Exceptions: " + exceptions.join("; "));
  console.log("VFX SHOWCASE CAPTURED WITH 0 ERRORS");
} finally {
  socket?.close();
  browser.kill();
}
