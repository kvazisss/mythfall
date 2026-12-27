(() => {
  "use strict";

  const PIKABU_CLOUD_KEY = "mythfall_save_v1";
  const GP_CLOUD_FIELD = "save_v1";
  const PRODUCTS = {
    hero_berserker: { id: "hero_berserker", kind: "hero", target: "berserker", price: 99, currency: "₽", title: "Герой Берсерк" },
    hero_assassin: { id: "hero_assassin", kind: "hero", target: "assassin", price: 99, currency: "₽", title: "Герой Ассасин" },
    hero_necromancer: { id: "hero_necromancer", kind: "hero", target: "necromancer", price: 99, currency: "₽", title: "Герой Некромант" },
    god_frost: { id: "god_frost", kind: "god", target: "frost", price: 69, currency: "₽", title: "Пантеон Фрост" },
    god_volt: { id: "god_volt", kind: "god", target: "volt", price: 69, currency: "₽", title: "Пантеон Вольт" },
    vip_noads: { id: "vip_noads", kind: "noads", target: "noAds", price: 89, currency: "₽", title: "Отключение рекламы" },
  };

  let mode = null; // "pikabu" | "gamepush" | null
  let pkb = null;
  let pkbInitPromise = null;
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

  function isLikelyPikabuHost() {
    const ref = (document.referrer || "").toLowerCase();
    const host = (location.hostname || "").toLowerCase();
    return ref.includes("pikabu.ru") || host.includes("pikabu.ru");
  }

  function isLikelyGamePushHost() {
    if (isLikelyPikabuHost()) return false;
    const ref = (document.referrer || "").toLowerCase();
    return ref.includes("gamepush.com");
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  async function waitForPikabuGlobal(maxMs = 6000) {
    if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
    if (isLocalStandalone() || isLikelyGamePushHost()) return null;
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (globalThis.PkbSDK && typeof globalThis.PkbSDK.init === "function") return globalThis.PkbSDK;
      await new Promise(r => setTimeout(r, 60));
    }
    return null;
  }

  function waitForGP(maxMs = 5000) {
    if (globalThis.__mythfallGP) return Promise.resolve(globalThis.__mythfallGP);
    if (isLocalStandalone() || isLikelyPikabuHost()) return Promise.resolve(null);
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

  function formatProductPrice(prod, minorUnits = false) {
    if (!prod) return null;
    if (typeof prod.priceString === "string" && prod.priceString.trim()) return prod.priceString.trim();
    const rawPrice = Number(prod.price ?? prod.amount);
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) return null;
    const price = minorUnits ? rawPrice / 100 : rawPrice;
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
    try {
      let raw = null;
      if (mode === "pikabu" && pkb?.storage && typeof pkb.storage.get === "function") {
        raw = pkb.storage.get(PIKABU_CLOUD_KEY);
      } else if (mode === "gamepush" && gp?.player && typeof gp.player.get === "function") {
        raw = gp.player.get(GP_CLOUD_FIELD);
      }
      if (!raw) return null;
      if (typeof raw === "string") return JSON.parse(raw);
      return typeof raw === "object" ? raw : null;
    } catch {
      return null;
    }
  }

  async function flushCloudSave() {
    if (!pendingCloudMeta) return;
    const data = pendingCloudMeta;
    pendingCloudMeta = null;
    // Never persist platform purchase flags inside generic cloud save blob
    const clean = { ...data, noAds: false, premiumHeroes: {}, premiumGods: {} };
    try {
      if (mode === "pikabu" && pkb?.storage) {
        pkb.storage.set(PIKABU_CLOUD_KEY, clean);
        if (typeof pkb.storage.flush === "function") await pkb.storage.flush();
      } else if (mode === "gamepush" && gp?.player) {
        if (typeof gp.player.set === "function") gp.player.set(GP_CLOUD_FIELD, JSON.stringify(clean));
        if (typeof gp.player.sync === "function") await gp.player.sync();
      }
    } catch {
      // Cloud write errors must never crash gameplay
    }
  }

  function saveCloud(meta, immediate = false) {
    if (!mode || !meta) return;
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
    // Keep purchase ownership strictly controlled by platform store when on platform or in iframe
    if (!mode && !isInIframe()) {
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

  async function syncPikabuStore() {
    if (!pkb?.store) return [];
    try {
      if (typeof pkb.store.getProducts === "function") {
        try {
          const rawProducts = await withTimeout(pkb.store.getProducts(), 3500);
          const products = Array.isArray(rawProducts)
            ? rawProducts
            : (Array.isArray(rawProducts?.products) ? rawProducts.products : []);
          let changed = false;
          for (const p of products) {
            const id = p?.productId ?? p?.id;
            if (id && PRODUCTS[id]) {
              const label = formatProductPrice(p, true);
              if (label && catalogPrices[id] !== label) {
                catalogPrices[id] = label;
                changed = true;
              }
            }
          }
          if (changed) callbacks.onCatalog?.();
        } catch {}
      }

      const owned = new Set();
      if (typeof pkb.store.getPurchases === "function") {
        const rawList = await withTimeout(pkb.store.getPurchases(), 4000);
        const list = Array.isArray(rawList)
          ? rawList
          : (Array.isArray(rawList?.purchases) ? rawList.purchases : []);
        for (const item of list) {
          const id = typeof item === "string"
            ? item
            : (item?.productId ?? item?.id ?? item?.product_id);
          if (id && PRODUCTS[id]) owned.add(id);
        }
      }
      const ids = Array.from(owned);
      // Authoritative sync: always pass ids (even []) so stale localStorage flags are cleared
      callbacks.onPurchases?.(ids, true);
      return ids;
    } catch {
      return [];
    }
  }

  async function syncGamePushStore() {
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
      callbacks.onPurchases?.(ids, true);
      return ids;
    } catch {
      return [];
    }
  }

  async function syncPurchases() {
    if (mode === "pikabu") return syncPikabuStore();
    if (mode === "gamepush") return syncGamePushStore();
    return [];
  }

  async function init(opts = {}) {
    callbacks = { ...callbacks, ...opts };
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        // 1. Try direct Pikabu Games SDK first when on Pikabu or when PkbSDK is present
        const globalPkb = await waitForPikabuGlobal();
        if (globalPkb) {
          try {
            if (!pkbInitPromise) pkbInitPromise = Promise.resolve(globalPkb.init());
            const pkbInstance = await withTimeout(pkbInitPromise, 12000);
            if (pkbInstance) {
              pkb = pkbInstance;
              mode = "pikabu";
              initialized = true;
              console.info("[MythfallSDK] Initialized PkbSDK", { authorized: !!pkb.player?.isAuthorized });

              if (typeof pkb.on === "function") {
                pkb.on("userAuthorized", async () => {
                  const cloud = readCloud();
                  if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
                  await syncPikabuStore();
                });
              }

              const cloud = readCloud();
              if (cloud && callbacks.onCloudData) callbacks.onCloudData(cloud);
              await syncPikabuStore();
              if (startedNotified && typeof pkb.gameStarted === "function") {
                try { pkb.gameStarted(); } catch {}
              }
              return true;
            }
          } catch {
            // PkbSDK.init() fails outside Pikabu Games; fall through to GamePush
          }
        }

        // 2. Fallback to GamePush SDK (GamePush Hosting / Sandbox / Distribution)
        const gpInstance = await waitForGP();
        if (gpInstance) {
          if (gpInstance.ready) await withTimeout(gpInstance.ready, 6000);
          gp = gpInstance;
          mode = "gamepush";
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
          await syncGamePushStore();
          if (startedNotified && typeof gp.gameStart === "function") {
            try { gp.gameStart(); } catch {}
          }
          return true;
        }

        initialized = true;
        return false;
      } catch {
        initialized = true;
        mode = null;
        pkb = null;
        gp = null;
        return false;
      }
    })();
    return initPromise;
  }

  function gameStarted() {
    startedNotified = true;
    if (mode === "pikabu" && pkb && typeof pkb.gameStarted === "function") {
      try { pkb.gameStarted(); } catch {}
    } else if (mode === "gamepush" && gp && typeof gp.gameStart === "function") {
      try { gp.gameStart(); } catch {}
    }
  }

  async function showRewarded() {
    if (initPromise && !initialized) await initPromise;
    if (mode === "pikabu" && pkb?.ads?.rewarded) {
      callbacks.onPauseAudio?.();
      try {
        const rew = pkb.ads.rewarded;
        if (rew.isSupported === false) return { ok: false, usedPlatform: true, unavailable: true };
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
    if (mode === "gamepush" && gp?.ads && typeof gp.ads.showRewardedVideo === "function") {
      if (gp.ads.isRewardedAvailable === false) return { ok: false, usedPlatform: true, unavailable: true };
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
    return { ok: false, usedPlatform: false };
  }

  async function purchase(productId) {
    if (!PRODUCTS[productId]) return { ok: false, usedPlatform: false, reason: "invalid" };
    if (initPromise && !initialized) await initPromise;
    if (!mode && (globalThis.PkbSDK || globalThis.__mythfallGP)) {
      initPromise = null;
      initialized = false;
      await init();
    }

    if (mode === "pikabu" && pkb?.store && typeof pkb.store.purchase === "function") {
      callbacks.onPauseAudio?.();
      try {
        if (pkb.player && !pkb.player.isAuthorized && pkb.auth?.openAuthDialog) {
          await pkb.auth.openAuthDialog();
        }
        const res = await pkb.store.purchase({ productId });
        if (res?.reason === "NON_CONSUMABLE_ALREADY_OWNED") {
          syncPikabuStore();
          return { ok: true, usedPlatform: true, purchase: res?.purchase ?? null };
        }
        const ok = !!(res?.success && res?.purchase) || res === true || res?.success === true;
        if (ok) return { ok: true, usedPlatform: true, purchase: res?.purchase ?? null };
        const reason = res?.reason === "USER_UNAUTHORIZED" ? "unauthorized" : "cancelled";
        return { ok: false, usedPlatform: true, reason };
      } catch {
        return { ok: false, usedPlatform: true, reason: "cancelled" };
      } finally {
        callbacks.onResumeAudio?.();
      }
    }

    if (mode === "gamepush" && gp?.payments && typeof gp.payments.purchase === "function") {
      if (gp.payments.isAvailable === false) return { ok: false, usedPlatform: true, reason: "unavailable" };
      callbacks.onPauseAudio?.();
      try {
        const res = await gp.payments.purchase({ tag: productId });
        const ok = res === true || res?.success === true || !!res?.purchase || !!res?.product ||
          (typeof gp.payments.has === "function" && !!gp.payments.has(productId));
        return { ok, usedPlatform: true, purchase: res?.purchase ?? null, reason: ok ? null : "cancelled" };
      } catch (err) {
        const msg = String(err?.message || err || "").toLowerCase();
        const reason = msg.includes("unavail") || msg.includes("support") ? "unavailable" : "cancelled";
        return { ok: false, usedPlatform: true, reason };
      } finally {
        callbacks.onResumeAudio?.();
      }
    }

    // Allow local mock purchase ONLY when running standalone outside iframe (local dev / GitHub Pages preview)
    if (!isInIframe()) return { ok: true, usedPlatform: false };
    console.warn("[MythfallSDK] Purchase unavailable", status(), { hasPkbGlobal: !!globalThis.PkbSDK, hasStore: !!pkb?.store });
    return { ok: false, usedPlatform: true, reason: "unavailable" };
  }

  function status() {
    return {
      initialized,
      mode,
      isPlatform: !!mode,
      isInIframe: isInIframe(),
      playerId: mode === "pikabu" ? (pkb?.player?.id ?? null) : (gp?.player?.id ?? null),
      authorized: mode === "pikabu" ? !!pkb?.player?.isAuthorized : !!gp?.player?.isLoggedIn,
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
