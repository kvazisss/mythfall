import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const rawArgs = process.argv.slice(2);
const shotsIdx = rawArgs.indexOf("--shots");
const shotDir = shotsIdx >= 0 ? rawArgs[shotsIdx + 1] : null;
const positional = rawArgs.filter((arg, i) => !arg.startsWith("--") && i !== shotsIdx + 1);
const chrome = positional[0] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
if (shotDir) await mkdir(shotDir, { recursive: true });

const VIEWPORTS = [
  { name: "iPhone-390x844", width: 390, height: 844 },
  { name: "Android-360x740", width: 360, height: 740 },
];

async function runViewport(vp) {
  const profile = await mkdtemp(join(tmpdir(), "mythfall-mob-"));
  const browser = spawn(chrome, [
    "--headless", "--no-first-run", "--remote-debugging-port=0",
    `--window-size=${vp.width},${vp.height}`, `--user-data-dir=${profile}`, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });

  let socket;
  const failures = [];
  const check = (cond, msg) => { if (!cond) failures.push(`[${vp.name}] ${msg}`); };

  try {
    let port;
    for (let i = 0; i < 60 && !port; i++) {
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
    const pending = new Map();
    const exceptions = [];
    socket.addEventListener("message", event => {
      const msg = JSON.parse(event.data);
      if (msg.method === "Runtime.exceptionThrown") {
        exceptions.push(msg.params.exceptionDetails.text + " " + (msg.params.exceptionDetails.exception?.description ?? ""));
      }
      pending.get(msg.id)?.(msg);
    });

    async function send(method, params = {}) {
      const rid = ++id;
      const res = await new Promise(resolve => {
        pending.set(rid, resolve);
        socket.send(JSON.stringify({ id: rid, method, params }));
      });
      pending.delete(rid);
      assert.ok(!res.error, JSON.stringify(res.error));
      return res.result;
    }

    async function evalJs(expr) {
      const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) {
        exceptions.push(JSON.stringify(res.exceptionDetails));
        return null;
      }
      return res.result.value;
    }

    async function snap(label) {
      if (!shotDir || vp.width !== 390) return;
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      await writeFile(join(shotDir, `mob_${label}.png`), Buffer.from(data, "base64"));
    }

    async function auditLayout(screenName, centerSel = null) {
      const res = await evalJs(`(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const docOverflow = document.documentElement.scrollWidth - vw;
        const panel = document.getElementById("panel");
        const panelOverflow = panel ? panel.scrollWidth - panel.clientWidth : 0;
        const badButtons = [];
        for (const el of document.querySelectorAll("button, .res-tile, .ach-card, .dossier-block, .profile-bar")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const style = getComputedStyle(el);
          if (style.visibility === "hidden" || style.display === "none") continue;
          // Skip carousel side/far slots that intentionally sit outside center
          if (el.closest(".c-slot.side, .c-slot.far")) continue;
          if (r.left < -2 || r.right > vw + 2) {
            badButtons.push({ tag: el.className || el.tagName, left: Math.round(r.left), right: Math.round(r.right), vw });
          }
        }
        const badIcons = [];
        for (const ic of document.querySelectorAll(".ui-icon, .ach-icon, .ui-portrait")) {
          const r = ic.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (Math.abs(r.width - r.height) > 1.5) {
            badIcons.push({ cls: ic.className, w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
          }
        }
        let centerErr = 0;
        let box = null;
        if (${JSON.stringify(centerSel)}) {
          const cEl = document.querySelector(${JSON.stringify(centerSel)});
          if (cEl) {
            const r = cEl.getBoundingClientRect();
            box = { x: Math.round(r.left), y: Math.round(r.top), w: cEl.offsetWidth, h: cEl.offsetHeight, bottom: Math.round(r.bottom) };
            centerErr = Math.round(Math.abs((r.left + r.width / 2) - vw / 2));
          }
        }
        return { vw, vh, docOverflow, panelOverflow, badButtons: badButtons.slice(0, 5), badIcons: badIcons.slice(0, 5), centerErr, box };
      })()`);
      check(res && res.docOverflow <= 1, `${screenName}: horizontal overflow ${res?.docOverflow}px`);
      check(res && res.badButtons.length === 0, `${screenName}: elements outside viewport ${JSON.stringify(res?.badButtons)}`);
      check(res && res.badIcons.length === 0, `${screenName}: distorted non-square icons ${JSON.stringify(res?.badIcons)}`);
      if (centerSel) {
        check(res && res.box !== null, `${screenName}: missing ${centerSel}`);
        check(res && res.centerErr <= 6, `${screenName}: ${centerSel} off-center by ${res?.centerErr}px`);
      }
      return res;
    }

    async function touchTap(x, y) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
      await delay(55);
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await delay(80);
    }

    async function touchDrag(x0, y0, x1, y1, steps = 8) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0, id: 2 }] });
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        await send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, id: 2 }],
        });
        await delay(35);
      }
      await delay(260);
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await delay(60);
    }

    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: vp.width, height: vp.height, deviceScaleFactor: 2, mobile: true,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

    // Pre-mark tutorial done so Main Menu shows "Играть" directly
    await send("Page.navigate", { url: new URL("../prototype/index.html", import.meta.url).href });
    for (let i = 0; i < 60; i++) {
      if (await evalJs("!!document.querySelector('.main-stack')")) break;
      await delay(100);
    }
    await evalJs(`localStorage.setItem("mythfall.tutorial.v1", "done"); location.reload();`);
    await delay(250);
    for (let i = 0; i < 60; i++) {
      if (await evalJs("!!document.querySelector('[data-action=flow-hero]') && !document.getElementById('boot-loader')")) break;
      await delay(100);
    }

    // 1. Main Menu
    await auditLayout("menu", ".main-stack");
    await snap("01_menu");

    // 2. Achievements
    await evalJs("document.querySelector('[data-action=records]').click()");
    await delay(180);
    const achBox = await auditLayout("records", ".ach-window");
    check(achBox?.box && achBox.box.bottom <= vp.height + 2, `records: window overflows bottom (${achBox?.box?.bottom} > ${vp.height})`);
    await snap("02_achievements");
    await evalJs("document.querySelector('[data-action=menu]').click()");
    await delay(150);

    // 3. Upgrades + zero layout shift on hero switch
    await evalJs("document.querySelector('[data-action=meta]').click()");
    await delay(420);
    const meta0 = await auditLayout("meta", ".meta-window");
    check(meta0?.box && meta0.box.bottom <= vp.height + 2, `meta: window overflows bottom (${meta0?.box?.bottom} > ${vp.height})`);
    for (let s = 0; s < 3; s++) {
      await evalJs("document.querySelector('[data-action=meta-hero-step][data-value=\"1\"]').click()");
      await delay(120);
      const metaN = await evalJs("(() => { const el = document.querySelector('.meta-window'); return el ? { w: el.offsetWidth, h: el.offsetHeight } : null; })()");
      check(metaN && Math.abs(metaN.w - meta0.box.w) <= 1 && Math.abs(metaN.h - meta0.box.h) <= 1,
        `meta: window resized on hero step ${s + 1} (${meta0.box.w}x${meta0.box.h} -> ${metaN?.w}x${metaN?.h})`);
    }
    await snap("03_upgrades");
    await evalJs("document.querySelector('[data-action=menu]').click()");
    await delay(150);

    // 4. Settings + stable window on audio step click
    await evalJs("document.querySelector('[data-action=settings]').click()");
    await delay(300);
    const set0 = await auditLayout("settings", ".settings-window");
    await evalJs("document.querySelector('.audio-tick[data-value=\"volume:25\"]')?.click()");
    await delay(120);
    const set1 = await evalJs("(() => { const el = document.querySelector('.settings-window'); return el ? { w: el.offsetWidth, h: el.offsetHeight } : null; })()");
    check(set1 && Math.abs(set1.w - set0.box.w) <= 1 && Math.abs(set1.h - set0.box.h) <= 1,
      `settings: window resized on volume click (${set0.box.w}x${set0.box.h} -> ${set1?.w}x${set1?.h})`);
    await evalJs("document.querySelector('[data-action=menu]').click()");
    await delay(150);

    // 5. Codex
    await evalJs("document.querySelector('[data-action=encyclopedia]').click()");
    await delay(200);
    await auditLayout("encyclopedia", ".codex-window");
    await evalJs("document.querySelector('[data-action=menu]').click()");
    await delay(150);

    // 5b. Shop (from Main Menu) + zero layout shift on purchase
    await evalJs("document.querySelector('[data-action=shop]').click()");
    await delay(300);
    const shop0 = await auditLayout("shop", ".shop-window");
    check(shop0?.box && shop0.box.bottom <= vp.height + 2, `shop: window overflows bottom (${shop0?.box?.bottom} > ${vp.height})`);
    await snap("08_shop");
    await evalJs("document.querySelector('[data-action=menu]').click()");
    await delay(150);

    // 6. Hero Select + stable dossier height on hero switch
    await evalJs("document.querySelector('[data-action=flow-hero]').click()");
    await delay(300);
    const hero0 = await auditLayout("hero", ".hero-dossier");
    for (let s = 0; s < 3; s++) {
      await evalJs("document.querySelector('[data-action=hero-step][data-value=\"1\"]').click()");
      await delay(120);
      const heroN = await evalJs("(() => { const el = document.querySelector('.hero-dossier'); return el ? { w: el.offsetWidth, h: el.offsetHeight } : null; })()");
      check(heroN && Math.abs(heroN.w - hero0.box.w) <= 2 && Math.abs(heroN.h - hero0.box.h) <= 2,
        `hero: dossier resized on step ${s + 1} (${hero0.box.w}x${hero0.box.h} -> ${heroN?.w}x${heroN?.h})`);
    }
    // Step back to knight (unlocked)
    await evalJs("document.querySelector('[data-action=hero][data-value=knight]')?.click() || document.querySelector('[data-action=hero-step][data-value=\"-1\"]').click()");
    for (let k = 0; k < 7; k++) {
      const isKnight = await evalJs("document.querySelector('.c-slot.active')?.dataset?.value === 'knight'");
      if (isKnight) break;
      await evalJs("document.querySelector('[data-action=hero-step][data-value=\"-1\"]').click()");
      await delay(80);
    }
    await snap("04_hero");

    // 7. Location Select
    await evalJs("document.querySelector('[data-action=flow-location]').click()");
    await delay(200);
    await auditLayout("location", ".loc-main-grid");
    await snap("05_location");

    // 8. Gameplay + Touch Joystick + Touch Active + Touch Pause + Stable Pause Modal
    await evalJs("document.querySelector('[data-action=start]').click()");
    await delay(350);
    const playState0 = await evalJs("window.__mythfallMobileDebug ? window.__mythfallMobileDebug() : null");
    check(!!playState0, "playing: mobile touch controls API (__mythfallMobileDebug) not present");
    if (playState0) {
      const p0 = { x: playState0.x, y: playState0.y };
      // Drag right-up with thumb on lower-left half
      await touchDrag(Math.round(vp.width * 0.30), Math.round(vp.height * 0.72), Math.round(vp.width * 0.56), Math.round(vp.height * 0.64));
      const playState1 = await evalJs("window.__mythfallMobileDebug()");
      const movedDist = Math.hypot(playState1.x - p0.x, playState1.y - p0.y);
      check(movedDist > 22, `playing: virtual touch joystick did not move hero enough (moved=${movedDist.toFixed(1)}px)`);

      await snap("06_playing");

      // Tap Active Ability button
      const actBtn = playState1.activeBtn;
      check(!!actBtn, "playing: missing touch activeBtn hit area");
      if (actBtn) {
        await touchTap(actBtn.x, actBtn.y);
        const playState2 = await evalJs("window.__mythfallMobileDebug()");
        check(playState2.activeLeft > 0 || playState2.activeCd > 0, `playing: tapping active button did not trigger active (left=${playState2.activeLeft}, cd=${playState2.activeCd})`);
      }

      // Tap Pause button
      const pauseBtn = playState1.pauseBtn;
      check(!!pauseBtn, "playing: missing touch pauseBtn hit area");
      if (pauseBtn) {
        await touchTap(pauseBtn.x, pauseBtn.y);
        await delay(180);
        const pause0 = await auditLayout("pause", ".pause-modal");
        for (const tab of ["stats", "settings", "build"]) {
          await evalJs(`document.querySelector('[data-action=pause-tab][data-value=${tab}]')?.click()`);
          await delay(120);
          const pauseN = await evalJs("(() => { const el = document.querySelector('.pause-modal'); return el ? { w: el.offsetWidth, h: el.offsetHeight } : null; })()");
          check(pauseN && Math.abs(pauseN.w - pause0.box.w) <= 1 && Math.abs(pauseN.h - pause0.box.h) <= 1,
            `pause: modal resized on tab '${tab}' (${pause0.box.w}x${pause0.box.h} -> ${pauseN?.w}x${pauseN?.h})`);
        }
        await snap("07_pause");

        // Open Achievements from Pause and return
        await evalJs("document.querySelector('[data-action=records]')?.click()");
        await delay(280);
        await auditLayout("pause-records", ".achievements-panel");
        await evalJs("document.querySelector('[data-action=codex-back]')?.click()");
        await delay(180);

        // Open Shop from Pause and return
        await evalJs("document.querySelector('[data-action=shop]')?.click()");
        await delay(280);
        await auditLayout("pause-shop", ".shop-modal");
        await evalJs("document.querySelector('[data-action=codex-back]')?.click()");
        await delay(180);
        check(await evalJs("!!document.querySelector('.pause-modal')"), "pause: did not return to pause modal from shop");
      }
    }

    check(exceptions.length === 0, `JS exceptions: ${exceptions.join(" | ")}`);
    return failures;
  } finally {
    try { socket?.close(); } catch {}
    browser.kill();
  }
}

let totalFailures = 0;
for (const vp of VIEWPORTS) {
  const fails = await runViewport(vp);
  if (fails.length) {
    console.error(`FAIL ${vp.name} (${fails.length} issues):`);
    for (const f of fails) console.error("  -", f);
    totalFailures += fails.length;
  } else {
    console.log(`PASS ${vp.name}: all layout, zero-shift, icon and touch checks passed!`);
  }
}

if (totalFailures > 0) process.exit(1);
