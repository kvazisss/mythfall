(() => {
  "use strict";

  const CLOUD_KEY = "mythfall_save_v1";
  const PRODUCTS = {
    hero_berserker: { id: "hero_berserker", kind: "hero", target: "berserker", price: 99, title: "Герой Берсерк" },
    hero_assassin: { id: "hero_assassin", kind: "hero", target: "assassin", price: 99, title: "Герой Ассасин" },
    hero_necromancer: { id: "hero_necromancer", kind: "hero", target: "necromancer", price: 99, title: "Герой Некромант" },
    god_frost: { id: "god_frost", kind: "god", target: "frost", price: 69, title: "Пантеон Фрост" },
    god_volt: { id: "god_volt", kind: "god", target: "volt", price: 69, title: "Пантеон Вольт" },
    vip_noads: { id: "vip_noads", kind: "noads", target: "noAds", price: 89, title: "Отключение рекламы (VIP)" },
  };

  let sdk = null;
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
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  async function waitForGlobalSdk(maxMs = 2600) {
    if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
    // Skip waiting if clearly running standalone on localhost/file without iframe
    if (!isInIframe() && (location.protocol === "file:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      return null;
    }
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
      await new Promise(r => setTimeout(r, 80));
    }
    return null;
  }

  async function readCloud() {
    if (!sdk?.storage) return null;
    try {
      let raw = null;
      if (typeof sdk.storage.get === "function") {
        raw = await withTimeout(sdk.storage.get(CLOUD_KEY), 2500);
      } else if (typeof sdk.storage.getData === "function") {
        const map = await withTimeout(sdk.storage.getData([CLOUD_KEY]), 2500);
        raw = map?.[CLOUD_KEY] ?? map;
      } else if (typeof sdk.storage.load === "function") {
        raw = await withTimeout(sdk.storage.load(CLOUD_KEY), 2500);
      }
      if (!raw) return null;
      if (typeof raw === "string") return JSON.parse(raw);
      if (typeof raw === "object" && raw[CLOUD_KEY]) {
        return typeof raw[CLOUD_KEY] === "string" ? JSON.parse(raw[CLOUD_KEY]) : raw[CLOUD_KEY];
      }
      return typeof raw === "object" ? raw : null;
    } catch {
      return null;
    }
  }

  async function flushCloudSave() {
    if (!sdk?.storage || !pendingCloudMeta) return;
    const payload = JSON.stringify(pendingCloudMeta);
    pendingCloudMeta = null;
    try {
      if (typeof sdk.storage.set === "function") {
        await sdk.storage.set(CLOUD_KEY, payload);
      } else if (typeof sdk.storage.setData === "function") {
        await sdk.storage.setData({ [CLOUD_KEY]: payload });
      } else if (typeof sdk.storage.save === "function") {
        await sdk.storage.save(CLOUD_KEY, payload);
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
      saveTimer = setTimeout(() => { saveTimer = null; flushCloudSave(); }, 1200);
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
    if (!sdk?.payments) return [];
    try {
      let list = null;
      if (typeof sdk.payments.getPurchases === "function") {
        list = await withTimeout(sdk.payments.getPurchases(), 2500);
      } else if (typeof sdk.payments.list === "function") {
        list = await withTimeout(sdk.payments.list(), 2500);
      }
      if (!Array.isArray(list)) return [];
      const ids = list.map(item => typeof item === "string" ? item : (item?.productId ?? item?.id ?? item?.product_id)).filter(Boolean);
      if (ids.length && callbacks.onPurchases) callbacks.onPurchases(ids);
      return ids;
    } catch {
      return [];
    }
  }

  async function init(opts = {}) {
    callbacks = { ...callbacks, ...opts };
    if (initialized) return !!sdk;
    initialized = true;
    try {
      const globalPkb = await waitForGlobalSdk();
      if (!globalPkb) return false;
      sdk = await withTimeout(globalPkb.init(), 3000);
      if (!sdk) return false;

      if (typeof sdk.on === "function") {
        sdk.on("userAuthorized", async () => {
          const cloud = await readCloud();
          if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
          await syncPurchases();
        });
      }

      const cloud = await readCloud();
      if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
      await syncPurchases();
      if (startedNotified && typeof sdk.gameStarted === "function") {
        sdk.gameStarted().catch?.(() => {});
      }
      return true;
    } catch {
      sdk = null;
      return false;
    }
  }

  function gameStarted() {
    startedNotified = true;
    if (sdk && typeof sdk.gameStarted === "function") {
      try { Promise.resolve(sdk.gameStarted()).catch(() => {}); } catch {}
    }
  }

  async function showRewarded() {
    if (!sdk?.ads) return { ok: false, usedPlatform: false };
    callbacks.onPauseAudio?.();
    try {
      let res = null;
      const rew = sdk.ads.rewarded;
      if (rew && typeof rew.show === "function") {
        const can = typeof rew.canShow === "function" ? await Promise.resolve(rew.canShow()) : true;
        if (!can) return { ok: false, usedPlatform: true, unavailable: true };
        res = await rew.show();
      } else if (typeof sdk.ads.showRewarded === "function") {
        res = await sdk.ads.showRewarded();
      } else {
        return { ok: false, usedPlatform: false };
      }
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
    if (!sdk?.payments) {
      // Local / GitHub Pages preview fallback
      return { ok: true, usedPlatform: false };
    }
    callbacks.onPauseAudio?.();
    try {
      let res = null;
      if (typeof sdk.payments.purchase === "function") {
        try {
          res = await sdk.payments.purchase({ id: productId });
        } catch {
          res = await sdk.payments.purchase(productId);
        }
      } else if (typeof sdk.payments.buy === "function") {
        res = await sdk.payments.buy(productId);
      } else {
        return { ok: false, usedPlatform: true };
      }
      const ok = res === true || res?.success === true || res?.status === "success" || !!res?.purchaseToken || !!res?.id;
      return { ok, usedPlatform: true };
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
