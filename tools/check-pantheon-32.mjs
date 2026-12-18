import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const chrome = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mythfall-pantheon32-"));
const browser = spawn(chrome, [
  "--headless", "--no-first-run", "--remote-debugging-port=0",
  "--window-size=1600,900", `--user-data-dir=${profile}`, "about:blank",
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
  await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: new URL("../prototype/index.html", import.meta.url).href });
  for (let i = 0; i < 60; i++) {
    if (await evaluate("!!window.MythfallVisuals && !!document.querySelector('[data-action=start]')")) break;
    await delay(100);
  }

  await evaluate(`(() => {
    for (const k of ["explosion","mageActive","kingFx","slam","spikes","spiritFx","fairyFx","golem","spirit"]) {
      MythfallVisuals.preload(k);
    }
  })()`);
  await delay(900);

  await evaluate(`(() => {
    const V = MythfallVisuals;
    const c = document.createElement('canvas');
    c.width = 1600; c.height = 900;
    c.style.cssText = 'position:fixed;inset:0;width:1600px;height:900px;z-index:9999;background:#1d1e26';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d1e26';
    ctx.fillRect(0, 0, 1600, 900);

    const rows = [
      { god: "Игнис", color: "#ff9b54", ids: ["fireball","ring","ignis_meteor_shower_icon","ignis_fire_blades_icon","ignis_phoenix_icon","ignis_fire_trail_icon","ignis_volcano_icon","ignis_fire_breath_icon"] },
      { god: "Нерея", color: "#6eeaff", ids: ["sphere","whirlpool","nerea_tidal_wave_icon","nerea_orbital_drops_icon","nerea_water_elemental_icon","nerea_geyser_icon","nerea_water_whip_icon","nerea_healing_rain_icon"] },
      { god: "Терра", color: "#ffd573", ids: ["boulder","quake","terra_stone_spikes_icon","terra_orbital_stones_icon","terra_lesser_golem_icon","terra_stone_hail_icon","terra_shockwave_icon","terra_stone_hammer_icon"] },
      { god: "Зефир", color: "#9ef7d4", ids: ["blade","tornado","zephyr_wind_gust_icon","zephyr_orbital_feathers_icon","zephyr_air_spirit_icon","zephyr_vortex_trail_icon","zephyr_air_volley_icon","zephyr_cutting_storm_icon"] },
    ];
    const cw = 200, ch = 225;
    rows.forEach((row, r) => {
      row.ids.forEach((id, col) => {
        const atk = Mythfall.AUTO.find(a => a.id === id);
        const x = col * cw, y = r * ch;
        const cx = x + cw / 2, cy = y + ch / 2 + 10;
        ctx.fillStyle = '#282a36';
        ctx.fillRect(x + 4, y + 4, cw - 8, ch - 8);
        ctx.strokeStyle = '#3d4154';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 4, y + 4, cw - 8, ch - 8);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 6, y + 6, cw - 12, ch - 12);
        ctx.clip();

        // Render orbit or summon presence if applicable
        if (atk.shape === "orbit" || atk.target === "summon") {
          V.pantheonPresence(ctx, {
            attack: atk, x: cx, y: cy, started: 0, done: 1, pulses: 3, radius: 52
          }, { x: cx, y: cy }, 1.2);
        }
        // Render spell effect (facing left on spikes & trail to verify zero upside-down bugs!)
        const facing = (id === "terra_stone_spikes_icon" || id === "ignis_fire_trail_icon") ? Math.PI : -.18;
        const rad = Math.min(72, atk.area * .62);
        V.effect(ctx, {
          pantheon: id, x: cx - (atk.shape === "line" || atk.shape === "cone" ? 28 : 0), y: cy,
          radius: rad, width: atk.width ?? .52, max: .8, ttl: .42,
          color: atk.color ?? row.color, facing, pulse: 1,
          points: [{ x: cx + 28, y: cy - 16 }, { x: cx - 24, y: cy + 18 }]
        }, { x: cx, y: cy });
        ctx.restore();

        ctx.fillStyle = row.color;
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(atk.name, cx, y + 24);
      });
    });
  })()`);
  await delay(200);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(new URL("../docs/visual/pantheon-all-32-v02.png", import.meta.url), Buffer.from(data, "base64"));
  assert.equal(exceptions.length, 0, "Exceptions: " + exceptions.join("; "));
  console.log("ALL 32 PANTHEON EFFECTS CAPTURED WITH 0 ERRORS");
} finally {
  socket?.close();
  browser.kill();
}
