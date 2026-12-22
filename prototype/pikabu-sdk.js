(() => {
  "use strict";

  const CLOUD_KEY = "mythfall_save_v1";
  const PRODUCTS = {
    hero_berserker: { id: "hero_berserker", kind: "hero", target: "berserker", price: 99, title: "Герой Берсерк" },
    hero_assassin: { id: "hero_assassin", kind: "hero", target: "assassin", price: 99, title: "Герой Ассасин" },
    hero_necromancer: { id: "hero_necromancer", kind: "hero", target: "necromancer", price: 99, title: "Герой Некромант" },
    god_frost: { id: "god_frost", kind: "god", target: "frost", price: 69, title: "Пантеон Фрост" },
    god_volt: { id: "god_volt", kind: "god", target: "volt", price: 69, title: "Пантеон Вольт" },
    vip_noads: { id: "vip_noads", kind: "noads", target: "noAds", price: 89, title: "Отключение рекламы" },
  };

  let sdk = null;
  let initPromise = null;
  let initialized = false;
  let startedNotified = false;
  let saveTimer = null;
  let pendingCloudMeta = null;
  let callbacks = { onCloudData: null, onPurchases: null, onPauseAudio: null, onResumeAudio: null };

  function isInIframe() {
    try { return window.self !== window.top; } catch { return true; }
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  async function waitForGlobalSdk(maxMs = 4000) {
    if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
    if (!isInIframe() && (location.protocol === "file:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      return null;
    }
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
      await new Promise(r => setTimeout(r, 60));
    }
    return null;
  }

  function readCloud() {
    if (!sdk?.storage || typeof sdk.storage.get !== "function") return null;
    try {
      const raw = sdk.storage.get(CLOUD_KEY);
      if (!raw) return null;
      if (typeof raw === "string") return JSON.parse(raw);
      return typeof raw === "object" ? raw : null;
    } catch {
      return null;
    }
  }

  async function flushCloudSave() {
    if (!sdk?.storage || !pendingCloudMeta) return;
    const data = pendingCloudMeta;
    pendingCloudMeta = null;
    try {
      sdk.storage.set(CLOUD_KEY, data);
      if (typeof sdk.storage.flush === "function") {
        await sdk.storage.flush();
      }
    } catch {
      // Cloud write errors must never crash gameplay (AdBlock / offline safe)
    }
  }

  function saveCloud(meta, immediate = false) {
    if (!sdk?.storage || !meta) return;
    pendingCloudMeta = structuredClone ? structuredClone(meta) : JSON.parse(JSON.stringify(meta));
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (immediate) {
      flushCloudSave();
    } else {
      saveTimer = setTimeout(() => { saveTimer = null; flushCloudSave(); }, 1000);
    }
  }

  function mergeProfile(localMeta, cloudMeta, game) {
    if (!cloudMeta || !game?.restore) return localMeta;
    const c = game.restore(cloudMeta);
    const l = game.restore(localMeta);
    const merged = game.restore(l);
    merged.gold = Math.max(l.gold, c.gold);
    merged.wins = Math.max(l.wins, c.wins);
    merged.runs = Math.max(l.runs, c.runs);
    merged.kills = Math.max(l.kills, c.kills);
    merged.difficulty = Math.max(l.difficulty, c.difficulty);
    merged.active = Math.max(l.active, c.active);
    merged.noAds = !!(l.noAds || c.noAds);
    for (const k of Object.keys(merged.heroActive)) {
      merged.heroActive[k] = Math.max(l.heroActive[k] ?? 1, c.heroActive[k] ?? 1);
    }
    for (const h of Object.keys(merged.heroUpgrades)) {
      for (const stat of Object.keys(merged.heroUpgrades[h])) {
        merged.heroUpgrades[h][stat] = Math.max(l.heroUpgrades[h]?.[stat] ?? 0, c.heroUpgrades[h]?.[stat] ?? 0);
      }
    }
    for (const k of Object.keys(merged.upgrades)) {
      merged.upgrades[k] = Math.max(l.upgrades[k] ?? 0, c.upgrades[k] ?? 0);
    }
    for (const k of Object.keys(merged.records)) {
      merged.records[k] = Math.max(l.records[k] ?? 0, c.records[k] ?? 0);
    }
    for (const k of Object.keys(c.heroWins || {})) {
      merged.heroWins[k] = Math.max(l.heroWins?.[k] ?? 0, c.heroWins[k] ?? 0);
    }
    for (const k of Object.keys(c.mapWins || {})) {
      merged.mapWins[k] = Math.max(l.mapWins?.[k] ?? 0, c.mapWins[k] ?? 0);
    }
    for (const k of Object.keys(c.premiumHeroes || {})) if (c.premiumHeroes[k]) merged.premiumHeroes[k] = true;
    for (const k of Object.keys(c.premiumGods || {})) if (c.premiumGods[k]) merged.premiumGods[k] = true;
    for (const k of Object.keys(c.achievements || {})) if (c.achievements[k]) merged.achievements[k] = true;
    return merged;
  }

  async function syncPurchases() {
    if (!sdk?.store || typeof sdk.store.getPurchases !== "function") return [];
    try {
      const list = await withTimeout(sdk.store.getPurchases(), 3000);
      if (!Array.isArray(list)) return [];
      const ids = list.map(item =>
        typeof item === "string" ? item : (item?.productId ?? item?.id ?? item?.product_id)
      ).filter(Boolean);
      if (ids.length && callbacks.onPurchases) callbacks.onPurchases(ids);
      return ids;
    } catch {
      return [];
    }
  }

  async function init(opts = {}) {
    callbacks = { ...callbacks, ...opts };
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        const globalPkb = await waitForGlobalSdk();
        if (!globalPkb) { initialized = true; return false; }
        sdk = await withTimeout(globalPkb.init(), 4500);
        initialized = true;
        if (!sdk) return false;

        if (typeof sdk.on === "function") {
          sdk.on("userAuthorized", async () => {
            const cloud = readCloud();
            if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
            await syncPurchases();
          });
        }

        const cloud = readCloud();
        if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
        await syncPurchases();
        if (startedNotified && typeof sdk.gameStarted === "function") {
          try { sdk.gameStarted(); } catch {}
        }
        return true;
      } catch {
        initialized = true;
        sdk = null;
        return false;
      }
    })();
    return initPromise;
  }

  function gameStarted() {
    startedNotified = true;
    if (sdk && typeof sdk.gameStarted === "function") {
      try { sdk.gameStarted(); } catch {}
    }
  }

  async function showRewarded() {
    if (initPromise && !initialized) await initPromise;
    if (!sdk?.ads?.rewarded) return { ok: false, usedPlatform: false };
    callbacks.onPauseAudio?.();
    try {
      const rew = sdk.ads.rewarded;
      if (!rew.isSupported) return { ok: false, usedPlatform: true, unavailable: true };
      const can = typeof rew.canShow === "function" ? await rew.canShow() : true;
      if (!can) return { ok: false, usedPlatform: true, unavailable: true };
      const res = await rew.show();
      const ok = res === true || res?.reward === true || res?.rewarded === true || res?.status === "rewarded";
      return { ok, usedPlatform: true };
    } catch {
      return { ok: false, usedPlatform: true };
    } finally {
      callbacks.onResumeAudio?.();
    }
  }

  async function purchase(productId) {
    if (!PRODUCTS[productId]) return { ok: false, usedPlatform: false };
    if (initPromise && !initialized) await initPromise;
    if (!sdk?.store) {
      // Only allow local mock purchase when running standalone outside iframe (local dev / GitHub Pages preview)
      if (!isInIframe()) return { ok: true, usedPlatform: false };
      return { ok: false, usedPlatform: true };
    }
    callbacks.onPauseAudio?.();
    try {
      // Ensure user is authorized on Pikabu before opening payment modal
      if (sdk.player && !sdk.player.isAuthorized && sdk.auth?.openAuthDialog) {
        await sdk.auth.openAuthDialog();
      }
      const res = await sdk.store.purchase({ productId });
      const ok = !!(res?.success && res?.purchase) || res === true || res?.success === true;
      return { ok, usedPlatform: true, purchase: res?.purchase ?? null };
    } catch {
      return { ok: false, usedPlatform: true };
    } finally {
      callbacks.onResumeAudio?.();
    }
  }

  function status() {
    return {
      initialized,
      isPlatform: !!sdk,
      playerId: sdk?.player?.id ?? null,
      authorized: !!sdk?.player?.isAuthorized,
    };
  }

  globalThis.MythfallPikabu = {
    PRODUCTS,
    init,
    gameStarted,
    saveCloud,
    mergeProfile,
    syncPurchases,
    showRewarded,
    purchase,
    status,
  };
})();
