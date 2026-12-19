import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const chrome = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mythfall-fire-qa-"));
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
  async function snap(relPath) {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(new URL("../" + relPath, import.meta.url), Buffer.from(data, "base64"));
  }

  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: new URL("../prototype/index.html?sandbox=1", import.meta.url).href });

  for (let i = 0; i < 60; i++) {
    if (await evaluate("!!window.MythfallVisuals && !!document.querySelector('[data-action=flow-hero]')")) break;
    await delay(100);
  }

  // Verify fire map stats
  const fireStats = await evaluate(`(() => {
    const m = Mythfall.MAPS.fire;
    return {
      exists: !!m,
      name: m?.name,
      openTiles: m?.openTiles?.length ?? 0,
      bossFloor: m?.bossFloor?.length ?? 0,
      props: m?.props?.length ?? 0,
      spawnValid: Mythfall.canStand(m.spawn.x, m.spawn.y, 16, m.tiles)
    };
  })()`);
  console.log("Fire map stats:", fireStats);
  assert.ok(fireStats.exists && fireStats.openTiles > 750 && fireStats.bossFloor > 400 && fireStats.spawnValid, JSON.stringify(fireStats));

  // Capture live Main Menu, Encyclopedia (Leather Tome), Hero Carousel (Temple Stone), Location Select (Basalt Stone), then start Scorched Lands
  await delay(300);
  await snap("docs/visual/live-ui-main.png");
  await evaluate("document.querySelector('[data-action=encyclopedia]').click()");
  await delay(250);
  await snap("docs/visual/live-ui-codex.png");
  await evaluate("document.querySelector('[data-action=menu]').click()");
  await delay(200);
  await evaluate("document.querySelector('[data-action=flow-hero]').click()");
  await delay(250);
  await snap("docs/visual/live-ui-hero.png");
  await evaluate("document.querySelector('[data-action=flow-location]').click()");
  await delay(250);
  await evaluate("document.querySelector('[data-action=pick-location][data-value=fire]').click()");
  await delay(250);
  await snap("docs/visual/live-ui-location.png");
  await evaluate("document.querySelector('[data-action=start]').click()");

  // Wait for fire assets to load and render
  for (let i = 0; i < 60; i++) {
    await delay(100);
    const ready = await evaluate(`(() => {
      const c = document.getElementById('field');
      return c.width > 0;
    })()`);
    if (ready && i > 12) break;
  }

  // Take live gameplay screenshot right at west clearing (spawn)
  await delay(700);
  await snap("docs/visual/fire-gameplay-v01.png");

  // Capture Pause modal (Seamless Oak Wood) and Level-Up cards (Oak + Stone tablets)
  await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))");
  await delay(250);
  await snap("docs/visual/live-ui-pause.png");
  await evaluate("document.querySelector('[data-action=sandbox-open]').click()");
  await delay(200);
  await evaluate("document.querySelector('[data-action=sb-level]').click()");
  await delay(250);
  await snap("docs/visual/live-ui-level.png");
  await evaluate("document.querySelector('[data-action=card]').click()");
  await delay(200);

  // Render full overview of Scorched Lands onto an overlay canvas and capture via CDP
  await evaluate(`(() => {
    const { WORLD, MAPS } = Mythfall;
    const c = document.createElement('canvas');
    c.id = 'qa-overlay';
    c.width = 1280; c.height = 720;
    c.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px;z-index:9999;background:#1a0d0a';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const s = Math.min(c.width / WORLD.width, c.height / WORLD.height);
    ctx.translate((c.width - WORLD.width * s) / 2, (c.height - WORLD.height * s) / 2);
    ctx.scale(s, s);
    MythfallVisuals.arena(ctx, { x: 0, y: 0, width: WORLD.width, height: WORLD.height }, 2.0, MAPS.fire, false);
  })()`);
  await delay(200);
  await snap("assets/previews/fire_map_prototype_v01.png");

  // Render a dedicated QA showcase frame showing Scorched Lands + Elite Aura + all 6 World Pickups + NW Forge
  await evaluate(`(() => {
    const { WORLD, MAPS } = Mythfall;
    const run = { elapsed: 12.5, player: { x: 760, y: 760, radius: 14, hp: 150, maxHp: 150, hit: 0 }, pickups: [], foes: [] };
    const kinds = ["heart", "magnet", "hourglass", "bomb", "boots", "rage"];
    kinds.forEach((kind, i) => {
      const a = -2.4 + i * 0.52;
      run.pickups.push({ kind, x: run.player.x + Math.cos(a) * 115, y: run.player.y + Math.sin(a) * 78, value: 1 });
    });
    run.foes.push(
      { type: "golem", kind: "elite", x: run.player.x + 150, y: run.player.y - 35, radius: 24, hp: 180, maxHp: 220, hit: 0 },
      { type: "wolf", kind: "mob", x: run.player.x + 115, y: run.player.y + 62, radius: 14, hp: 40, maxHp: 40, hit: 0 },
      { type: "slime", kind: "mob", x: run.player.x - 140, y: run.player.y + 40, radius: 14, hp: 30, maxHp: 30, hit: 0 },
    );
    const c = document.getElementById('qa-overlay');
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const zoom = 1.12;
    const vw = c.width / zoom, vh = c.height / zoom;
    const view = { x: Math.max(0, run.player.x - vw / 2), y: Math.max(0, run.player.y - vh / 2), width: vw, height: vh };
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-view.x, -view.y);
    MythfallVisuals.arena(ctx, view, run.elapsed, MAPS.fire, true);
    const queue = [];
    for (const prop of MythfallVisuals.visibleProps(MAPS.fire, view)) {
      prop.fade = 1;
      queue.push({ prop, depth: prop.depth });
    }
    for (const item of run.pickups) queue.push({ item, depth: item.y });
    const pPose = MythfallVisuals.renderPosition(run.player, run.elapsed, 0.016);
    queue.push({ actor: run.player, pose: pPose, depth: pPose.y, role: "knight" });
    for (const foe of run.foes) {
      const fp = MythfallVisuals.renderPosition(foe, run.elapsed, 0.016);
      queue.push({ actor: foe, pose: fp, depth: fp.y, role: foe.type });
    }
    for (const e of queue) if (e.actor) MythfallVisuals.shadow(ctx, e.pose, e.actor.radius, e.role);
    for (const e of queue.sort((a, b) => a.depth - b.depth)) {
      if (e.prop) MythfallVisuals.drawProp(ctx, e.prop, run.elapsed, false);
      else if (e.item) { MythfallVisuals.pickupGlow(ctx, e.item, run.elapsed); MythfallVisuals.object(ctx, e.item, run.elapsed); }
      else if (e.actor) MythfallVisuals.unit(ctx, e.actor, e.pose, run.elapsed, e.role);
    }
    ctx.restore();
  })()`);
  await delay(200);
  await snap("docs/visual/fire-forge-showcase-v01.png");
  await evaluate("document.getElementById('qa-overlay')?.remove()");

  // Measure FPS in Scorched Lands live run
  const fps = await evaluate(`new Promise(resolve => {
    const times = [];
    let count = 0;
    let last = performance.now();
    function step(now) {
      if (count >= 10) times.push(now - last);
      last = now;
      count++;
      if (times.length < 60) requestAnimationFrame(step);
      else {
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        resolve({ avgMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1) });
      }
    }
    requestAnimationFrame(step);
  })`);
  console.log("Scorched Lands live FPS:", fps);

  assert.equal(exceptions.length, 0, "Runtime exceptions: " + exceptions.join("; "));
  console.log("ALL FIRE BIOME & VISUAL GAP CHECKS PASSED");
} finally {
  socket?.close();
  browser.kill();
}
