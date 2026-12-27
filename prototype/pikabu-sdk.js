(() => {
  "use strict";

  const GP_CLOUD_FIELD = "save_v1";
  const PRODUCTS = {
    hero_berserker: { id: "hero_berserker", kind: "hero", target: "berserker", price: 99, currency: "₽", title: "Герой Берсерк" },
    hero_assassin: { id: "hero_assassin", kind: "hero", target: "assassin", price: 99, currency: "₽", title: "Герой Ассасин" },
    hero_necromancer: { id: "hero_necromancer", kind: "hero", target: "necromancer", price: 99, currency: "₽", title: "Герой Некромант" },
    god_frost: { id: "god_frost", kind: "god", target: "frost", price: 69, currency: "₽", title: "Пантеон Фрост" },
    god_volt: { id: "god_volt", kind: "god", target: "volt", price: 69, currency: "₽", title: "Пантеон Вольт" },
    vip_noads: { id: "vip_noads", kind: "noads", target: "noAds", price: 89, currency: "₽", title: "Отключение рекламы" },
  };

  let gp = null;
  let initPromise = null;
  let initialized = false;
  let startedNotified = false;
  let saveTimer = null;
  let pendingCloudMeta = null;
  let catalogPrices = {};
  let callbacks = {
    onCloudData: null,
    onPurchases: null,
    onCatalog: null,
    onPauseAudio: null,
    onResumeAudio: null,
  };

  function isInIframe() {
    try { return window.self !== window.top; } catch { return true; }
  }

  function isLocalStandalone() {
    return !isInIframe() && (
      location.protocol === "file:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1"
    );
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  function waitForGP(maxMs = 6000) {
    if (globalThis.__mythfallGP) return Promise.resolve(globalThis.__mythfallGP);
    if (isLocalStandalone()) return Promise.resolve(null);
    return new Promise(resolve => {
      let done = false;
      const finish = instance => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (globalThis.__mythfallOnGPInit === onReady) globalThis.__mythfallOnGPInit = null;
        resolve(instance || null);
      };
      const onReady = instance => finish(instance);
      const prev = globalThis.__mythfallOnGPInit;
      globalThis.__mythfallOnGPInit = instance => {
        if (typeof prev === "function") { try { prev(instance); } catch {} }
        onReady(instance);
      };
      const timer = setTimeout(() => finish(globalThis.__mythfallGP || null), maxMs);
    });
  }

  function formatProductPrice(prod) {
    if (!prod) return null;
    if (typeof prod.priceString === "string" && prod.priceString.trim()) return prod.priceString.trim();
    const price = Number(prod.price ?? prod.amount);
    if (!Number.isFinite(price) || price <= 0) return null;
    const sym = prod.currencySymbol || (prod.currency === "RUB" ? "₽" : prod.currency) || "₽";
    const numStr = Number.isInteger(price) ? String(price) : price.toFixed(2).replace(/\.00$/, "");
    return numStr + " " + sym;
  }

  function getPriceLabel(productId) {
    if (catalogPrices[productId]) return catalogPrices[productId];
    const fallback = PRODUCTS[productId];
    return fallback ? (fallback.price + " " + fallback.currency) : "";
  }

  function readCloud() {
    if (!gp?.player || typeof gp.player.get !== "function") return null;
    try {
      const raw = gp.player.get(GP_CLOUD_FIELD);
      if (!raw) return null;
      if (typeof raw === "string") return JSON.parse(raw);
      return typeof raw === "object" ? raw : null;
    } catch {
      return null;
    }
  }

  async function flushCloudSave() {
    if (!gp?.player || !pendingCloudMeta) return;
    const data = pendingCloudMeta;
    pendingCloudMeta = null;
    // Never persist platform purchase flags inside generic cloud save blob
    const clean = { ...data, noAds: false, premiumHeroes: {}, premiumGods: {} };
    try {
      if (typeof gp.player.set === "function") gp.player.set(GP_CLOUD_FIELD, JSON.stringify(clean));
      if (typeof gp.player.sync === "function") await gp.player.sync();
    } catch {
      // Cloud write errors must never crash gameplay
    }
  }

  function saveCloud(meta, immediate = false) {
    if (!gp?.player || !meta) return;
    pendingCloudMeta = structuredClone ? structuredClone(meta) : JSON.parse(JSON.stringify(meta));
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (immediate) {
      flushCloudSave();
    } else {
      saveTimer = setTimeout(() => { saveTimer = null; flushCloudSave(); }, 1500);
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
    // Keep purchase ownership strictly controlled by platform SDK (gp.payments) when on platform
    if (!gp && !isInIframe()) {
      merged.noAds = !!(l.noAds || c.noAds);
      for (const k of Object.keys(c.premiumHeroes || {})) if (c.premiumHeroes[k]) merged.premiumHeroes[k] = true;
      for (const k of Object.keys(c.premiumGods || {})) if (c.premiumGods[k]) merged.premiumGods[k] = true;
    }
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
    for (const k of Object.keys(c.achievements || {})) if (c.achievements[k]) merged.achievements[k] = true;
    return merged;
  }

  async function syncPurchases() {
    if (!gp?.payments) return [];
    try {
      const owned = new Set();
      let products = [];
      let playerPurchases = [];

      if (typeof gp.payments.fetchProducts === "function") {
        const res = await withTimeout(gp.payments.fetchProducts(), 5000);
        if (Array.isArray(res)) {
          products = res;
        } else if (res && typeof res === "object") {
          products = Array.isArray(res.products) ? res.products : [];
          playerPurchases = Array.isArray(res.playerPurchases) ? res.playerPurchases : [];
        }
      }

      const idToTag = new Map();
      let pricesChanged = false;
      for (const p of products) {
        const tag = p?.tag || p?.id;
        if (p?.id != null && p?.tag) idToTag.set(String(p.id), p.tag);
        if (tag && PRODUCTS[tag]) {
          const label = formatProductPrice(p);
          if (label && catalogPrices[tag] !== label) {
            catalogPrices[tag] = label;
            pricesChanged = true;
          }
        }
      }
      if (pricesChanged) callbacks.onCatalog?.();

      const purchasesList = playerPurchases.length
        ? playerPurchases
        : (Array.isArray(gp.payments.purchases) ? gp.payments.purchases : []);

      for (const item of purchasesList) {
        const rawTag = typeof item === "string"
          ? item
          : (item?.tag || idToTag.get(String(item?.productId ?? item?.id ?? "")) || item?.productId);
        if (rawTag && PRODUCTS[rawTag]) owned.add(rawTag);
      }

      if (typeof gp.payments.has === "function") {
        for (const tag of Object.keys(PRODUCTS)) {
          try { if (gp.payments.has(tag)) owned.add(tag); } catch {}
        }
      }

      const ids = Array.from(owned);
      // Authoritative sync: always pass ids (even []) so stale localStorage flags are cleared on platform
      callbacks.onPurchases?.(ids, true);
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
        const instance = await waitForGP();
        if (!instance) {
          initialized = true;
          return false;
        }
        if (instance.ready) {
          await withTimeout(instance.ready, 6000);
        }
        gp = instance;
        initialized = true;

        if (typeof gp.on === "function") {
          gp.on("pause", () => callbacks.onPauseAudio?.());
          gp.on("resume", () => callbacks.onResumeAudio?.());
        }
        if (gp.player && typeof gp.player.on === "function") {
          gp.player.on("sync", () => {
            const cloud = readCloud();
            if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
          });
        }

        const cloud = readCloud();
        if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
        await syncPurchases();

        if (startedNotified && typeof gp.gameStart === "function") {
          try { gp.gameStart(); } catch {}
        }
        return true;
      } catch {
        initialized = true;
        gp = null;
        return false;
      }
    })();
    return initPromise;
  }

  function gameStarted() {
    startedNotified = true;
    if (gp && typeof gp.gameStart === "function") {
      try { gp.gameStart(); } catch {}
    }
  }

  async function showRewarded() {
    if (initPromise && !initialized) await initPromise;
    if (!gp?.ads || typeof gp.ads.showRewardedVideo !== "function") {
      return { ok: false, usedPlatform: false };
    }
    if (gp.ads.isRewardedAvailable === false) {
      return { ok: false, usedPlatform: true, unavailable: true };
    }
    callbacks.onPauseAudio?.();
    try {
      const res = await gp.ads.showRewardedVideo();
      const ok = res === true || res?.success === true || res?.reward === true || res?.rewarded === true;
      return { ok, usedPlatform: true };
    } catch {
      return { ok: false, usedPlatform: true };
    } finally {
      callbacks.onResumeAudio?.();
    }
  }

  async function purchase(productId) {
    if (!PRODUCTS[productId]) return { ok: false, usedPlatform: false, reason: "invalid" };
    if (initPromise && !initialized) await initPromise;
    if (!gp?.payments || typeof gp.payments.purchase !== "function") {
      // Allow local mock purchase ONLY when running standalone outside iframe (local dev preview)
      if (!isInIframe()) return { ok: true, usedPlatform: false };
      return { ok: false, usedPlatform: true, reason: "unavailable" };
    }
    if (gp.payments.isAvailable === false) {
      return { ok: false, usedPlatform: true, reason: "unavailable" };
    }
    callbacks.onPauseAudio?.();
    try {
      const res = await gp.payments.purchase({ tag: productId });
      const ok = res === true || res?.success === true || !!res?.purchase || !!res?.product ||
        (typeof gp.payments.has === "function" && !!gp.payments.has(productId));
      return {
        ok,
        usedPlatform: true,
        purchase: res?.purchase ?? null,
        reason: ok ? null : "cancelled",
      };
    } catch (err) {
      const msg = String(err?.message || err || "").toLowerCase();
      const reason = msg.includes("unavail") || msg.includes("support") ? "unavailable" : "cancelled";
      return { ok: false, usedPlatform: true, reason };
    } finally {
      callbacks.onResumeAudio?.();
    }
  }

  function status() {
    return {
      initialized,
      mode: gp ? "gamepush" : null,
      isPlatform: !!gp,
      isInIframe: isInIframe(),
      paymentsAvailable: !!(gp?.payments && gp.payments.isAvailable !== false),
      platformType: gp?.platform?.type ?? null,
      playerId: gp?.player?.id ?? null,
      authorized: !!gp?.player?.isLoggedIn,
    };
  }

  const api = {
    PRODUCTS,
    init,
    gameStarted,
    saveCloud,
    mergeProfile,
    syncPurchases,
    getPriceLabel,
    showRewarded,
    purchase,
    status,
  };

  globalThis.MythfallPikabu = api;
  globalThis.MythfallPlatform = api;
})();
