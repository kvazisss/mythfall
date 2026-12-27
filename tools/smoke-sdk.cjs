const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SDK_SRC = fs.readFileSync(path.join(__dirname, "..", "prototype", "pikabu-sdk.js"), "utf8");

function loadSdkInSandbox({ inIframe = true, referrer = "", hostname = "s3.eponesh.com", pkbGlobal = null, gpInstance = null } = {}) {
  const topObj = inIframe ? {} : null;
  const win = {
    location: { protocol: "https:", hostname },
    document: { referrer },
    PkbSDK: pkbGlobal,
    __mythfallGP: gpInstance,
    setTimeout,
    clearTimeout,
    structuredClone,
  };
  win.window = win;
  win.self = win;
  win.top = inIframe ? topObj : win;
  win.globalThis = win;
  const ctx = vm.createContext(win);
  vm.runInContext(SDK_SRC, ctx, { filename: "pikabu-sdk.js" });
  return { api: win.MythfallPikabu, win };
}

test("Pikabu SDK: authoritative purchase sync clears stale flags, loads prices, handles all 6 products & rewarded ads", async () => {
  const storageMap = new Map();
  let flushed = 0;
  let started = 0;
  let authOpened = 0;
  let authorized = false;
  let paused = 0;
  let resumed = 0;
  let nextPurchaseResult = { success: true, purchase: { purchaseId: "p1", productId: "hero_berserker" } };
  let nextAdResult = { reward: true };
  let adCanShow = true;

  const pkbSdk = {
    player: { get isAuthorized() { return authorized; }, id: "u42" },
    auth: { openAuthDialog: async () => { authOpened++; authorized = true; } },
    storage: {
      get: (k) => storageMap.get(k),
      set: (k, v) => storageMap.set(k, v),
      flush: async () => { flushed++; },
    },
    store: {
      getProducts: async () => [
        { productId: "hero_berserker", price: 9900, currency: "RUB" },
        { productId: "god_frost", price: 6900, currency: "RUB" },
        { productId: "vip_noads", priceString: "89 ₽" },
      ],
      getPurchases: async () => [], // Clean account: zero purchases
      purchase: async ({ productId }) => {
        if (typeof nextPurchaseResult === "function") return nextPurchaseResult(productId);
        return nextPurchaseResult;
      },
    },
    ads: {
      rewarded: {
        isSupported: true,
        canShow: async () => adCanShow,
        show: async () => nextAdResult,
      },
    },
    gameStarted: () => { started++; },
    on: () => {},
  };

  const { api } = loadSdkInSandbox({
    inIframe: true,
    referrer: "https://games.pikabu.ru/sandbox/test",
    pkbGlobal: { init: async () => pkbSdk },
  });

  let syncedIds = null;
  let syncedAuth = null;
  let catalogCalls = 0;
  const okInit = await api.init({
    onPurchases(ids, authoritative) { syncedIds = ids; syncedAuth = authoritative; },
    onCatalog() { catalogCalls++; },
    onPauseAudio() { paused++; },
    onResumeAudio() { resumed++; },
  });

  assert.equal(okInit, true);
  assert.equal(api.status().mode, "pikabu");
  assert.deepEqual(Array.from(syncedIds), []);
  assert.equal(syncedAuth, true, "Must trigger authoritative sync even when purchase list is empty");
  assert.equal(api.getPriceLabel("hero_berserker"), "99 ₽");
  assert.equal(api.getPriceLabel("vip_noads"), "89 ₽");
  assert.equal(catalogCalls, 1);

  // gameStarted
  api.gameStarted();
  assert.equal(started, 1);

  // All 6 product IDs exist
  assert.deepEqual(Array.from(Object.keys(api.PRODUCTS)).sort(), [
    "god_frost", "god_volt", "hero_assassin", "hero_berserker", "hero_necromancer", "vip_noads",
  ]);

  // Purchase opens auth if unauthorized, pauses & resumes audio, succeeds
  const buyRes = await api.purchase("hero_berserker");
  assert.equal(authOpened, 1);
  assert.equal(buyRes.ok, true);
  assert.equal(paused, 1);
  assert.equal(resumed, 1);

  // Purchase cancelled
  nextPurchaseResult = { success: false, reason: "CANCELLED" };
  const cancelRes = await api.purchase("god_frost");
  assert.equal(cancelRes.ok, false);
  assert.equal(cancelRes.reason, "cancelled");

  // Already owned returns ok: true
  nextPurchaseResult = { success: false, reason: "NON_CONSUMABLE_ALREADY_OWNED" };
  const ownedRes = await api.purchase("vip_noads");
  assert.equal(ownedRes.ok, true);

  // Cloud save MUST strip purchase flags
  api.saveCloud({ gold: 500, noAds: true, premiumHeroes: { berserker: true }, premiumGods: { volt: true } }, true);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(flushed, 1);
  const saved = storageMap.get("mythfall_save_v1");
  assert.equal(saved.gold, 500);
  assert.equal(saved.noAds, false);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.premiumHeroes)), {});
  assert.deepEqual(JSON.parse(JSON.stringify(saved.premiumGods)), {});

  // Rewarded ad: reward true -> ok: true
  const adOk = await api.showRewarded();
  assert.equal(adOk.ok, true);

  // Rewarded ad: closed early (reward: false) -> ok: false
  nextAdResult = { reward: false };
  const adEarly = await api.showRewarded();
  assert.equal(adEarly.ok, false);

  // Rewarded ad: canShow false -> unavailable: true
  adCanShow = false;
  const adUnavail = await api.showRewarded();
  assert.equal(adUnavail.ok, false);
  assert.equal(adUnavail.unavailable, true);
});

test("GamePush SDK: fetches catalog prices, syncs owned purchases, handles purchase & rewarded ads", async () => {
  const ownedTags = new Set(["god_volt"]);
  let gpStarted = 0;
  const gp = {
    ready: Promise.resolve(),
    gameStart: () => { gpStarted++; },
    on: () => {},
    platform: { type: "NONE" },
    player: { id: 1, isLoggedIn: true, get: () => null, set: () => {}, sync: async () => {}, on: () => {} },
    payments: {
      isAvailable: true,
      fetchProducts: async () => ({
        products: [
          { id: 28666, tag: "hero_berserker", price: 99, currency: "GP", currencySymbol: "GP'ов" },
          { id: 28671, tag: "vip_noads", price: 89, currency: "GP", currencySymbol: "GP'ов" },
        ],
        playerPurchases: [{ productId: 28670, tag: "god_volt" }],
      }),
      has: (tag) => ownedTags.has(tag),
      purchase: async ({ tag }) => {
        ownedTags.add(tag);
        return { success: true, purchase: { tag } };
      },
    },
    ads: {
      isRewardedAvailable: true,
      showRewardedVideo: async () => true,
    },
  };

  const { api } = loadSdkInSandbox({
    inIframe: true,
    referrer: "https://gamepush.com/panel/projects/36528/sandbox/",
    gpInstance: gp,
  });

  let synced = null;
  const ok = await api.init({ onPurchases(ids) { synced = ids; } });
  assert.equal(ok, true);
  assert.equal(api.status().mode, "gamepush");
  assert.deepEqual(Array.from(synced), ["god_volt"]);
  assert.equal(api.getPriceLabel("hero_berserker"), "99 GP'ов");
  assert.equal(api.getPriceLabel("vip_noads"), "89 GP'ов");

  api.gameStarted();
  assert.equal(gpStarted, 1);

  const buy = await api.purchase("vip_noads");
  assert.equal(buy.ok, true);
  assert.equal(ownedTags.has("vip_noads"), true);

  const ad = await api.showRewarded();
  assert.equal(ad.ok, true);
});

test("Security: inside iframe with no SDK, mock purchases are NEVER granted", async () => {
  const { api } = loadSdkInSandbox({ inIframe: true, referrer: "https://games.pikabu.ru/sandbox/x" });
  const res = await api.purchase("vip_noads");
  assert.equal(res.ok, false);
  assert.equal(res.reason, "unavailable");
});

test("Regression: async PkbSDK loading on s3.eponesh.com inside Pikabu iframe initializes & opens purchase", async () => {
  const { api, win } = loadSdkInSandbox({
    inIframe: true,
    hostname: "s3.eponesh.com",
    referrer: "https://games.pikabu.ru/sandbox/926ee66e-62b7-4b37-be7c-bed2126e6f99",
    pkbGlobal: null,
  });

  // Simulate async <script src="https://games.pikabu.ru/sdk/sdk.js"> arriving 120ms after init() starts
  setTimeout(() => {
    win.PkbSDK = {
      init: async () => ({
        player: { isAuthorized: true, id: "u1" },
        store: {
          getProducts: async () => [{ productId: "hero_berserker", price: 9900, currency: "RUB" }],
          getPurchases: async () => [],
          purchase: async ({ productId }) => ({ success: true, purchase: { productId } }),
        },
        ads: { rewarded: { isSupported: true, canShow: async () => true, show: async () => ({ reward: true }) } },
        gameStarted: () => {},
      }),
    };
  }, 120);

  const ok = await api.init({});
  assert.equal(ok, true);
  assert.equal(api.status().mode, "pikabu");
  assert.equal(api.getPriceLabel("hero_berserker"), "99 ₽");
  const buy = await api.purchase("hero_berserker");
  assert.equal(buy.ok, true);
});
