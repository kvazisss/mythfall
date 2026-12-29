(() => {
  "use strict";

  const APP_VERSION = "0.0.4";
  const game = globalThis.Mythfall;
  const visuals = globalThis.MythfallVisuals;
  const shaders = globalThis.MythfallShaders;
  const hudRenderer = globalThis.MythfallHud;
  const pikabu = globalThis.MythfallPikabu;
  const demoMode = !!globalThis.__MYTHFALL_DEMO__;
  const graphics=visuals.options;
  const graphicsKey="mythfall.visual.v1";
  try {
    const saved=JSON.parse(localStorage.getItem(graphicsKey));
    if(["low","medium","high"].includes(saved?.quality)) graphics.quality=saved.quality;
    for(const key of ["numbers","shake","reduced"]) if(typeof saved?.[key]==="boolean") graphics[key]=saved[key];
  } catch { /* Defaults also work with disabled browser storage. */ }

  function volumeSliderHtml(key, title, pct) {
    const stops = [0, 25, 50, 75, 100];
    return '<div class="audio-slider-box">' +
      '<div class="audio-slider-head"><span>' + title + '</span><strong data-audio-val="' + key + '">' + pct + '%</strong></div>' +
      '<input class="audio-range" type="range" min="0" max="100" step="25" data-audio="' + key + '" value="' + pct + '">' +
      '<div class="audio-ticks">' + stops.map(s =>
        '<button type="button" class="audio-tick' + (pct === s ? ' active' : '') + '" data-action="audio-step" data-value="' + key + ':' + s + '">' + s + '%</button>'
      ).join("") + '</div></div>';
  }
  function graphicsSettings() {
    const audio = globalThis.MythfallAudio;
    const presets=[["low","Низкое"],["medium","Среднее"],["high","Высокое"]];
    const checks=[["numbers","Числа урона и лечения"],["shake","Тряска при сильных ударах"],["reduced","Ослабить эффекты"]];
    const sfxPct = audio ? Math.round(audio.settings.sfxVolume * 4) * 25 : 75;
    const musPct = audio ? Math.round(audio.settings.musicVolume * 4) * 25 : 50;
    const audioHtml = audio ? '<div class="p-slots-title">Звук и музыка</div>' +
      '<label><input type="checkbox" data-audio="enabled" ' + (audio.settings.enabled ? 'checked' : '') + '><span>Звук в игре</span></label>' +
      volumeSliderHtml("volume", "Громкость эффектов", sfxPct) +
      '<label><input type="checkbox" data-audio="musicEnabled" ' + (audio.settings.musicEnabled ? 'checked' : '') + '><span>Музыка</span></label>' +
      volumeSliderHtml("musicVolume", "Громкость музыки", musPct) : "";
    return '<div class="graphics">' + audioHtml + '<div class="p-slots-title">Графика и эффекты</div><label><span>Качество графики</span><select data-graphic="quality">'+
      presets.map(([id,name])=>'<option value="'+id+'" '+(graphics.quality===id?'selected':'')+'>'+name+'</option>').join("")+
      '</select></label>'+checks.map(([id,name])=>'<label><input type="checkbox" data-graphic="'+id+'" '+(graphics[id]?'checked':'')+'><span>'+name+'</span></label>').join("")+'</div>';
  }
  const atlas = globalThis.MythfallIconAtlas;
  const uiArt = globalThis.MythfallUiArt;
  const menuIcons = globalThis.MythfallMenuIcons;
  const uiAtlases = new Map([
    ...(uiArt?.atlases ?? []).flatMap(sheet => Object.keys(sheet.frames).map(id => [id, sheet])),
    ...Object.keys(menuIcons?.frames ?? {}).map(id => [id, menuIcons]),
  ]);
  const menuIconsImage = new Image();
  if (menuIcons) menuIconsImage.src = "../public/assets/" + (menuIcons.folder ?? "icons") + "/" + menuIcons.image;
  const heroes = game.HEROES;
  const gods = demoMode
    ? [["ignis", "Игнис"], ["nerea", "Нерея"], ["terra", "Терра"], ["zephyr", "Зефир"]]
    : [["ignis", "Игнис"], ["nerea", "Нерея"], ["terra", "Терра"], ["zephyr", "Зефир"], ["frost", "Фрост"], ["volt", "Вольт"]];
  const passiveIcons = Object.fromEntries(game.PASSIVE_CATALOG.map(item => [item.id, item.icon ?? item.id]));
  const iconImage = new Image();
  if (atlas) iconImage.src = "../public/assets/icons/" + atlas.image;
  const pickupAtlas = uiAtlases.get("pickup_hourglass");
  const pickupImage = new Image();
  if (pickupAtlas) pickupImage.src = "../public/assets/" + pickupAtlas.folder + "/" + pickupAtlas.image;
  const actionIcons = {
    start: "play", meta: "upgrades", menu: "back", resume: "play", quit: "quit",
    records: "achievements", shop: "shop",
    reroll: "reroll_free", "ad-reroll": "reroll_rewarded", revive: "revive",
    "ad-revive": "revive_rewarded", chest: "chest", claim: "gold", "ad-gold": "reward_double",
    "ad-success": "success", "ad-cancel": "cancel", "ad-error": "error",
  };
  const canvas = document.getElementById("field");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const panel = document.getElementById("panel");
  const keys = new Set();
  const isTouch = ("ontouchstart" in window) || ((navigator.maxTouchPoints || 0) > 0);
  let hudHitboxes = { activeBtn: null, pauseBtn: null };
  const touchJoy = { active: false, id: null, ox: 0, oy: 0, kx: 0, ky: 0, maxR: 50, vx: 0, vy: 0 };
  function resetTouchJoy() {
    touchJoy.active = false;
    touchJoy.id = null;
    touchJoy.vx = 0;
    touchJoy.vy = 0;
  }
  const SAVE_KEY = "mythfall.prototype.v1";
  const FIXED_STEP = 1 / 60;
  const heroUpgradesList = [
    ["maxHp", "Здоровье", "+5% максимального HP"],
    ["damage", "Урон", "+3% урона героя"],
    ["haste", "Скорость атаки", "+2% скорости атаки"],
    ["armor", "Броня", "+1 к броне героя"],
    ["speed", "Движение", "+2% скорости бега"],
  ];
  const globalUpgradesList = [
    ["luck", "Удача", "+5% удачи"],
    ["xp", "Опыт", "+3% получаемого XP"],
    ["magnet", "Сбор", "+5% радиуса сбора"],
    ["gold", "Золото", "+5% золота за забег"],
    ["cooldown", "Перезарядка", "−1% перезарядки активки"],
    ["reroll", "Реролл", "+1 обновление карточек"],
  ];
  const heroUpgradeLevel = (heroId, key) => meta.heroUpgrades?.[heroId]?.[key] ?? 0;
  const heroUpgradeCost = (heroId, key) => game.META_PRICES[heroUpgradeLevel(heroId, key)];
  const upgrades = Object.fromEntries([...heroUpgradesList, ...globalUpgradesList].map(([k, n, d]) => [k, [n, d]]));
  const display = { width: 0, height: 0, scale: 1, ratio: 1 };
  let cameraZoom = 1;
  const TUTORIAL_STAGE1_ZOOM = 1.18;
  function activeScale() { return display.scale * cameraZoom; }
  // Dedicated QA entry. Only active outside platform iframes so platform sandbox params never trigger it.
  const params = new URLSearchParams(location.search);
  const stand = !pikabu?.status?.().isInIframe && params.get("sandbox") === "1";
  if (!stand && params.get("reset") === "1") {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    params.delete("reset");
    const clean = location.pathname + (params.toString() ? "?" + params.toString() : "") + location.hash;
    history.replaceState(null, "", clean);
  }
  let storageAvailable = true;
  let meta;
  try {
    meta = stand ? game.profile() : game.restore(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null"));
  } catch {
    meta = game.profile();
    storageAvailable = false;
  }
  // Inside platform iframe or itch.io demo, never trust cached localStorage purchase flags
  if (!stand && (demoMode || pikabu?.status?.().isInIframe)) {
    meta.noAds = false;
    meta.premiumHeroes = {};
    meta.premiumGods = {};
  }
  let run = null;
  let screen = "menu";
  let pauseSub = null;
  let sandboxOpen = false;
  let sandboxGodMode = false;
  let pauseTab = "build";
  let unlockAll = false;
  let tutorial = null;
  const TUTORIAL_KEY = "mythfall.tutorial.v1";
  const isTutorialDone = () => { try { return localStorage.getItem(TUTORIAL_KEY) === "done"; } catch { return false; } };
  const markTutorialDone = () => { if (stand) return; try { localStorage.setItem(TUTORIAL_KEY, "done"); } catch {} };
  const heroOrder = demoMode
    ? ["knight", "archer", "mage", "druid"]
    : ["knight", "archer", "mage", "druid", "berserker", "assassin", "necromancer"];
  const heroUnlocks = {
    knight: { check: () => true, text: "Открыт сразу" },
    archer: { check: m => m.kills >= 1000, text: "1 000 убийств" },
    mage: { check: m => m.wins >= 1, text: "Первая победа" },
    druid: { check: m => m.wins >= 3, text: "3 победы" },
    berserker: { check: m => !!m.premiumHeroes?.berserker, text: "99 ₽ · Премиум", premium: true, price: "99 ₽" },
    assassin: { check: m => !!m.premiumHeroes?.assassin, text: "99 ₽ · Премиум", premium: true, price: "99 ₽" },
    necromancer: { check: m => !!m.premiumHeroes?.necromancer, text: "99 ₽ · Премиум", premium: true, price: "99 ₽" },
  };
  const premiumGodStore = [
    { id: "frost", name: "Фрост", title: "Лёд · 8 автоатак", price: "69 ₽" },
    { id: "volt", name: "Вольт", title: "Молния · 8 автоатак", price: "69 ₽" },
  ];
  const isHeroUnlocked = id => unlockAll || (heroUnlocks[id]?.check(meta) ?? true);
  const locationMeta = {
    forest: { cover: "../public/assets/maps/cover_forest_v01.jpg", boss: "Древний энт", desc: "Босс: Древний энт" },
    fire: { cover: "../public/assets/maps/cover_fire_v01.jpg", boss: "Древний энт", desc: "Босс: Древний энт" },
    sky: { cover: "../public/assets/maps/cover_sky_v01.jpg", boss: "Древний энт", desc: "Босс: Древний энт · бонусная арена" },
  };
  let difficulty = meta.difficulty;
  let selectedHeat = 0;
  let selectedLocation = "forest";
  let ad = null;
  let rendered = null;
  let chestShownAt = 0;
  let selectedHero = "knight";
  let deathStarted = null;
  let deathAge = null;
  const deathAnimationTime = .6;
  const activeLevel = () => selectedHero === "knight" ? meta.active : meta.heroActive[selectedHero];

  function save(immediate = false) {
    if (stand) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    pikabu?.saveCloud(meta, immediate);
  }

  let purchaseBusy = false;
  let rewardedBusy = false;
  let shopNotice = null;
  let shopNoticeTimer = null;
  function setShopNotice(text, tone = "info") {
    shopNotice = text ? { text, tone } : null;
    if (shopNoticeTimer) { clearTimeout(shopNoticeTimer); shopNoticeTimer = null; }
    if (text) {
      shopNoticeTimer = setTimeout(() => {
        shopNotice = null;
        shopNoticeTimer = null;
        renderOverlay(true);
      }, 4000);
    }
  }
  function productPrice(productId, fallback) {
    return pikabu?.getPriceLabel?.(productId) || fallback;
  }
  function applyProduct(productId) {
    const prod = pikabu?.PRODUCTS?.[productId];
    if (!prod) return false;
    if (prod.kind === "hero") {
      meta.premiumHeroes ??= {};
      meta.premiumHeroes[prod.target] = true;
    } else if (prod.kind === "god") {
      meta.premiumGods ??= {};
      meta.premiumGods[prod.target] = true;
      if (run?.unlockedGods) run.unlockedGods[prod.target] = true;
    } else if (prod.kind === "noads") {
      meta.noAds = true;
    }
    return true;
  }
  async function runPurchase(productId) {
    if (purchaseBusy) return;
    purchaseBusy = true;
    try {
      const res = pikabu ? await pikabu.purchase(productId) : { ok: true, usedPlatform: false };
      if (res?.ok && applyProduct(productId)) {
        save(true);
        globalThis.MythfallAudio?.spend?.();
        setShopNotice("Покупка успешно оформлена!", "ok");
        renderOverlay(true);
      } else {
        const msg = res?.reason === "unauthorized"
          ? "Войдите в аккаунт для совершения покупки"
          : res?.reason === "unavailable"
            ? "Платежи временно недоступны на этой площадке"
            : "Покупка отменена";
        setShopNotice(msg, "warn");
        renderOverlay(true);
      }
    } finally {
      purchaseBusy = false;
    }
  }
  async function runRewarded(kind) {
    if (meta.noAds) {
      if (kind === "reroll") game.reroll(run, true);
      else if (kind === "revive") game.revive(run, true);
      else if (kind === "gold") { game.claim(run, meta, true); save(true); }
      renderOverlay(true);
      return;
    }
    const st = pikabu?.status?.();
    if (!st?.isPlatform && !st?.isInIframe) {
      ad = kind;
      renderOverlay(true);
      return;
    }
    if (rewardedBusy) return;
    rewardedBusy = true;
    try {
      const res = await pikabu.showRewarded();
      if (res?.ok) {
        if (kind === "reroll") game.reroll(run, true);
        else if (kind === "revive") game.revive(run, true);
        else if (kind === "gold") { game.claim(run, meta, true); save(true); }
        setShopNotice(null);
      } else {
        setShopNotice(
          res?.unavailable ? "Реклама сейчас недоступна" : "Просмотр рекламы не завершён — награда не выдана",
          "warn"
        );
      }
      renderOverlay(true);
    } finally {
      rewardedBusy = false;
    }
  }

  function clock(time) {
    return [Math.floor(time / 60), Math.floor(time % 60)].map(n => String(n).padStart(2, "0")).join(":");
  }

  function art(id, className = "ui-icon", title = "", displayId = id) {
    const sheet = uiAtlases.get(id) ?? atlas;
    const frame = sheet?.frames[id];
    if (!frame) return "";
    const x = sheet.width === frame.width ? 0 : 100 * frame.x / (sheet.width - frame.width);
    const y = sheet.height === frame.height ? 0 : 100 * frame.y / (sheet.height - frame.height);
    const size = (100 * sheet.width / frame.width) + "% " + (100 * sheet.height / frame.height) + "%";
    const path = "../public/assets/" + (sheet.folder ?? "icons") + "/" + sheet.image;
    const cls = sheet.pixelated ? className + " px32" : className;
    return '<i class="' + cls + '" aria-hidden="true" data-icon="' + displayId + '"' +
      (title ? ' title="' + title + '"' : "") + ' style="background-image:url(' + path +
      ');background-size:' + size + ';background-position:' + x + "% " + y + '%"></i>';
  }

  function icon(id, title) {
    return art(id, "ui-icon", title);
  }

  function affinityMeta(aff) {
    if (aff >= 1.3) return { cls: "mega", label: "★★ +35%" };
    if (aff > 1) return { cls: "good", label: "★ +15%" };
    if (aff <= .65) return { cls: "worst", label: "▼▼ −40%" };
    if (aff < 1) return { cls: "bad", label: "▼ −20%" };
    return null;
  }
  function pantheonAffinityHtml(hero, compact = false) {
    const rows = [
      { cls: "mega",  icon: "★★", name: hero.megaGod,  val: "+35%", tip: "Мегабонус: +35% к урону способностей этого бога" },
      { cls: "good",  icon: "★",  name: hero.goodGod,  val: "+15%", tip: "Бонус: +15% к урону способностей этого бога" },
      { cls: "bad",   icon: "▼",  name: hero.badGod,   val: "−20%", tip: "Слабый отклик: −20% к урону способностей этого бога" },
      { cls: "worst", icon: "▼▼", name: hero.worstGod, val: "−40%", tip: "Сильный штраф: −40% к урону способностей этого бога" },
    ];
    return '<div class="d-affinity' + (compact ? " compact" : "") + '">' + rows.map(r =>
      '<span class="aff-pill ' + r.cls + '" title="' + r.tip + '">' + r.icon + " " + r.name + " " + r.val + "</span>"
    ).join("") + "</div>";
  }
  function godBadge(item, heroId) {
    const name = game.AUTO.find(attack => attack.id === item.id)?.god;
    const god = gods.find(([, title]) => title === name);
    if (!god) return "";
    const meta = heroId && game.godAffinity ? affinityMeta(game.godAffinity(heroId, name)) : null;
    const tag = meta ? '<span class="aff-tag ' + meta.cls + '">' + meta.label + "</span>" : "";
    return '<span class="god-badge">' + art("god_" + god[0] + "_portrait", "ui-portrait") +
      icon("god_" + god[0] + "_emblem") + god[1] + tag + "</span>";
  }

  function rewardDetail(item) {
    const god = game.AUTO.find(attack => attack.id === item.id)?.god;
    const prefix = god && god + " · ";
    if (!prefix || !item.detail.startsWith(prefix)) return item.detail;
    const detail = item.detail.slice(prefix.length);
    return detail.charAt(0).toUpperCase() + detail.slice(1);
  }

  function hudIcon(id, x, y, size) {
    const pxFrame = menuIcons?.frames[id];
    if (pxFrame && menuIconsImage.complete && menuIconsImage.naturalWidth) {
      const prev = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(menuIconsImage, pxFrame.x, pxFrame.y, pxFrame.width, pxFrame.height, Math.round(x), Math.round(y), size, size);
      ctx.imageSmoothingEnabled = prev;
      return;
    }
    const frame = atlas?.frames[id];
    if (frame && iconImage.complete && iconImage.naturalWidth) {
      ctx.drawImage(iconImage, frame.x, frame.y, frame.width, frame.height, x, y, size, size);
    }
  }

  function button(action, name, options = {}) {
    const id = options.icon ?? actionIcons[action];
    const symbol = options.noIcon ? "" : art(options.art ?? id, "ui-icon", "", id);
    const cls = options.primary ? "primary" : options.ghost ? "ghost" : options.danger ? "danger" : "";
    return '<button type="button" data-action="' + action + '"' +
      (options.value === undefined ? "" : ' data-value="' + options.value + '"') +
      (options.disabled ? " disabled" : "") + (cls ? ' class="' + cls + '"' : "") + ">" +
      symbol + '<span class="button-label">' + name + "</span></button>";
  }

  function actions(...buttons) {
    return '<div class="actions">' + buttons.join("") + "</div>";
  }

  const SCROLL_SELECTORS = [".p-body", ".sandbox", ".meta-cards", ".codex-results", ".ach-list"];
  function captureScrolls(sameScreen) {
    if (!sameScreen) return null;
    return {
      nodes: SCROLL_SELECTORS.map(sel => [sel, panel.querySelector(sel)?.scrollTop ?? 0]),
      overlay: overlay.scrollTop,
    };
  }
  function restoreScrolls(saved) {
    if (!saved) return;
    for (const [sel, top] of saved.nodes) {
      if (!top) continue;
      const el = panel.querySelector(sel);
      if (el) el.scrollTop = top;
    }
    if (saved.overlay) overlay.scrollTop = saved.overlay;
  }

  function costOf(key) {
    return game.META_PRICES[meta.upgrades[key]];
  }

  const number = new Intl.NumberFormat("ru-RU");
  let lastAchPoll = 0;
  const achToastHost = document.createElement("div");
  achToastHost.className = "ach-toasts";
  achToastHost.setAttribute("aria-live", "polite");
  document.body.appendChild(achToastHost);
  const achQueue = [];
  let achShowing = 0;

  function achIconHtml(ach, secret = false) {
    if (secret || !ach || ach.col === undefined) return "<span>?</span>";
    const x = (ach.col / 9 * 100).toFixed(4);
    const y = (ach.row / 5 * 100).toFixed(4);
    return '<i class="ach-icon" style="background-position:' + x + "% " + y + '%"></i>';
  }

  function pumpAchToasts() {
    while (achShowing < 2 && achQueue.length) {
      const ach = achQueue.shift();
      achShowing++;
      const rare = ach.rarity === "rare" || ach.rarity === "legendary";
      globalThis.MythfallAudio?.achievement?.(rare);
      const kicker = ach.rarity === "legendary" ? "✦ ЛЕГЕНДАРНОЕ ДОСТИЖЕНИЕ"
        : ach.rarity === "rare" ? "★ РЕДКОЕ ДОСТИЖЕНИЕ"
        : "ДОСТИЖЕНИЕ ПОЛУЧЕНО";
      const el = document.createElement("div");
      el.className = "ach-toast r-" + ach.rarity;
      el.innerHTML =
        '<div class="ach-slot toast-slot" aria-hidden="true">' + achIconHtml(ach, false) + '</div>' +
        '<div class="ach-toast-body">' +
        '<div class="ach-toast-kicker">' + kicker + '</div>' +
        '<div class="ach-toast-name">' + ach.name + '</div>' +
        '<div class="ach-toast-desc">' + ach.desc + '</div>' +
        '</div><div class="ach-toast-bar"></div>';
      achToastHost.appendChild(el);
      requestAnimationFrame(() => el.classList.add("in"));
      setTimeout(() => {
        el.classList.remove("in");
        el.classList.add("out");
        setTimeout(() => {
          el.remove();
          achShowing = Math.max(0, achShowing - 1);
          pumpAchToasts();
        }, 360);
      }, 4200);
    }
  }

  function queueAchievements(list) {
    if (!list?.length) return;
    for (const ach of list) achQueue.push(ach);
    pumpAchToasts();
  }

  function pollLiveAchievements(force = false) {
    if (tutorial || sandboxOpen || !game.checkAchievements) return;
    const now = performance.now();
    if (!force && now - lastAchPoll < 650) return;
    lastAchPoll = now;
    const earned = game.checkAchievements(meta, run);
    if (earned.length) {
      save();
      queueAchievements(earned);
    }
  }

  function saveOutcome() {
    if (run?.phase !== "result" || run.banked) return;
    const locked = heroOrder.filter(id => !isHeroUnlocked(id));
    game.bank(run,meta);
    run.unlocks = locked.filter(isHeroUnlocked).map(id => heroes[id].name);
    if (run.openedStage) run.unlocks.push(run.openedStage);
    save();
    if (run.newAchievements?.length) queueAchievements(run.newAchievements);
  }

  function recordScreen(inRun = false) {
    const pack = globalThis.MythfallAchievements;
    const catalog = pack?.CATALOG ?? [];
    const cats = pack?.CATEGORIES ?? [{ id: "all", name: "Все" }];
    const rarityLabels = pack?.RARITY_LABELS ?? {};
    const total = catalog.length;
    const unlockedCount = catalog.filter(a => meta.achievements[a.id]).length;
    const pct = total ? Math.round(unlockedCount * 100 / total) : 0;
    const rareList = catalog.filter(a => a.rarity === "rare" || a.rarity === "legendary");
    const rareUnlocked = rareList.filter(a => meta.achievements[a.id]).length;

    const renderCard = a => {
      const got = !!meta.achievements[a.id];
      const secret = a.hidden && !got;
      const rareCls = "r-" + a.rarity;
      const title = secret ? "Секретное достижение" : a.name;
      const desc = secret ? "Условие скрыто до получения — испытай себя в бою." : a.desc;
      let progHtml = "";
      if (!secret && a.progress) {
        const [rawCur, max] = a.progress(meta, null);
        const cur = got ? max : Math.min(max, Math.max(0, rawCur));
        const pPct = Math.min(100, Math.round(cur * 100 / Math.max(1, max)));
        progHtml = '<div class="ach-prog"><div class="ach-prog-track"><i style="width:' + pPct + '%"></i></div>' +
          '<span>' + number.format(cur) + " / " + number.format(max) + "</span></div>";
      }
      const badge = got
        ? '<span class="ach-state earned">Открыто</span>'
        : '<span class="ach-state locked">' + (secret ? "Скрыто" : "Закрыто") + "</span>";
      const rarityTag = (a.rarity === "rare" || a.rarity === "legendary")
        ? '<span class="ach-rarity ' + rareCls + '">' + (a.rarity === "legendary" ? "✦ " : "★ ") + (rarityLabels[a.rarity] ?? "") + "</span>"
        : "";
      return '<div class="ach-card ' + rareCls + (got ? " earned" : " locked") + '">' +
        '<div class="ach-slot" aria-hidden="true">' + achIconHtml(a, secret) + '</div>' +
        '<div class="ach-info">' +
        '<div class="ach-title-row"><b>' + title + '</b>' + rarityTag + '</div>' +
        '<div class="ach-desc">' + desc + '</div>' + progHtml +
        '</div>' + badge + '</div>';
    };

    let listHtml = "";
    for (const c of cats.filter(x => x.id !== "all")) {
      const items = catalog.filter(a => a.cat === c.id);
      const got = items.filter(a => meta.achievements[a.id]).length;
      listHtml += '<div class="ach-section-head"><span>' + c.name + '</span><b>' + got + " / " + items.length + '</b></div>' +
        '<div class="ach-grid">' + items.map(renderCard).join("") + '</div>';
    }

    const inner = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">ДОСТИЖЕНИЯ</div></div>' +
      '<div class="ach-top-records">' +
      Object.entries(game.records).map(([id, label]) => '<div class="res-tile"><b>' +
        number.format(meta.records[id]) + '</b><span>' + label + '</span></div>').join("") +
      '</div>' +
      '<div class="ach-summary">' +
      '<div class="ach-summary-head"><span>Общий прогресс: <b>' + unlockedCount + ' / ' + total + '</b> (' + pct + '%)</span>' +
      '<span class="ach-summary-rare">★ Редкие: <b>' + rareUnlocked + ' / ' + rareList.length + '</b></span></div>' +
      '<div class="ach-summary-bar"><i style="width:' + pct + '%"></i></div>' +
      '</div>' +
      '<div class="ach-list rpg-scroll">' + listHtml + '</div>' +
      actions(inRun ? button("codex-back", "← К паузе", { ghost: true, noIcon: true }) : button("menu", "← Назад", { ghost: true, noIcon: true }));

    if (inRun) return '<div class="ach-inrun">' + inner + '</div>';
    return '<div class="stage-bg bg-sanctuary scrim-center"><div class="bg-fx" aria-hidden="true"></div>' +
      '<div class="ach-stage"><div class="stone-box mat-stone ach-window">' + inner + '</div></div></div>';
  }

  function shopScreen(inRun = false) {
    const premHeroes = [
      { id: "berserker", price: "99 ₽", desc: "Два топора · Ярость: ×2 скорость атаки на 6 с" },
      { id: "assassin", price: "99 ₽", desc: "Кинжалы · Теневой рывок с критическим уроном" },
      { id: "necromancer", price: "99 ₽", desc: "Гримуар · Призыв 15 скелетов в бою" },
    ];
    const premGods = [
      { id: "frost", name: "Фрост", price: "69 ₽", desc: "Стихия льда · 8 автоатак, замедление и заморозка" },
      { id: "volt", name: "Вольт", price: "69 ₽", desc: "Стихия молнии · 8 автоатак, цепные разряды и криты" },
    ];
    const heroCards = premHeroes.map(item => {
      const h = heroes[item.id];
      const owned = isHeroUnlocked(item.id);
      const priceLabel = productPrice("hero_" + item.id, item.price);
      return '<div class="shop-card' + (owned ? " owned" : "") + '">' +
        art("hero_" + item.id + "_portrait", "ui-portrait") +
        '<div class="shop-card-info"><div class="shop-card-title"><b>' + h.name + '</b><span class="shop-tag">Герой</span></div>' +
        '<div class="shop-card-desc">' + item.desc + '</div></div>' +
        (owned
          ? '<span class="shop-owned">Открыт</span>'
          : '<button type="button" class="shop-buy" data-action="buy-hero" data-value="' + item.id + '">' + priceLabel + '</button>') +
        '</div>';
    }).join("");

    const godCards = premGods.map(item => {
      const owned = unlockAll || !!meta.premiumGods?.[item.id];
      const priceLabel = productPrice("god_" + item.id, item.price);
      return '<div class="shop-card' + (owned ? " owned" : "") + '">' +
        art("god_" + item.id + "_portrait", "ui-portrait") +
        '<div class="shop-card-info"><div class="shop-card-title"><b>' + item.name + '</b><span class="shop-tag god">Пантеон</span></div>' +
        '<div class="shop-card-desc">' + item.desc + '</div></div>' +
        (owned
          ? '<span class="shop-owned">Открыт</span>'
          : '<button type="button" class="shop-buy" data-action="buy-god" data-value="' + item.id + '">' + priceLabel + '</button>') +
        '</div>';
    }).join("");

    const noAdsOwned = unlockAll || !!meta.noAds;
    const noAdsPrice = productPrice("vip_noads", "89 ₽");
    const noAdsCard = '<div class="shop-card vip' + (noAdsOwned ? " owned" : "") + '">' +
      '<div class="shop-noads-icon">' + icon("menu_noads") + '</div>' +
      '<div class="shop-card-info"><div class="shop-card-title"><b>Отключить рекламу</b><span class="shop-tag vip">Бонус</span></div>' +
      '<div class="shop-card-desc">Мгновенные бонусы без просмотра рекламы: удвоение золота, дополнительные рероллы и воскрешение</div></div>' +
      (noAdsOwned
        ? '<span class="shop-owned">Активно</span>'
        : '<button type="button" class="shop-buy" data-action="buy-noads">' + noAdsPrice + '</button>') +
      '</div>';

    const noticeHtml = shopNotice
      ? '<div class="shop-notice ' + shopNotice.tone + '">' + shopNotice.text + '</div>'
      : "";

    const inner = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">МАГАЗИН</div></div>' +
      noticeHtml +
      '<div class="shop-body rpg-scroll">' +
      '<div class="ach-section-head"><span>Премиум-герои</span><b>' + premHeroes.filter(x => isHeroUnlocked(x.id)).length + ' / 3</b></div>' +
      '<div class="shop-grid">' + heroCards + '</div>' +
      '<div class="ach-section-head"><span>Божества Пантеона</span><b>' + premGods.filter(x => unlockAll || meta.premiumGods?.[x.id]).length + ' / 2</b></div>' +
      '<div class="shop-grid two">' + godCards + '</div>' +
      '<div class="ach-section-head"><span>Комфорт</span><b>' + (noAdsOwned ? "1 / 1" : "0 / 1") + '</b></div>' +
      noAdsCard +
      '</div>' +
      actions(inRun ? button("codex-back", "← К паузе", { ghost: true, noIcon: true }) : button("menu", "← Назад", { ghost: true, noIcon: true }));

    if (inRun) return '<div class="shop-inrun">' + inner + '</div>';
    return '<div class="stage-bg bg-realms scrim-center"><div class="bg-fx" aria-hidden="true"></div>' +
      '<div class="menu-modal-stage"><div class="stone-box mat-stone shop-window">' + inner + '</div></div></div>';
  }

  function runReport() {
    const sources = Object.entries(run.totals).sort((a,b)=>b[1]-a[1]);
    const total = sources.reduce((sum,[,n])=>sum+n,0);
    const lines = sources.map(([name,n])=>{
      const share = Math.round(100*n/(total || 1));
      return '<div class="damage-row"><span>' + name + '</span><meter min="0" max="100" value="' +
        share + '"></meter><b>' + number.format(Math.round(n)) + ' · ' + share + '%</b></div>';
    }).join("");
    const notices = [
      ["Открыто",run.unlocks],["Достижения",run.badges],
      ["Новые рекорды",run.newRecords.map(key=>game.records[key])]
    ].filter(([,items])=>items.length).map(([label,items])=>
      '<p class="unlock-note"><b>' + label + '</b> · ' + items.join(" • ") + '</p>').join("");
    return '<div class="run-report">' + notices +
      '<p>Урон <b>' + number.format(Math.round(total)) + '</b> · Получено <b>' + number.format(run.incoming) +
      '</b> · Криты <b>' + run.crits + ' / ' + run.hits + '</b> · Воскрешения <b>' + run.revives + '</b></p>' +
      lines + '<p>' + (stand ? "Тестовый профиль · без сохранения" : storageAvailable ? "Золото зачислено" :
        "Хранилище недоступно · награда сохранена только в этой вкладке") + '</p></div>';
  }

  function renderOverlay(force = false) {
    saveOutcome();
    const inDeathAnimation = deathAge !== null && deathAge < deathAnimationTime;
    const current = inDeathAnimation ? "playing" : ad ? "ad" : sandboxOpen ? "sandbox" : pauseSub ? pauseSub : run?.phase ?? screen;
    const sameScreen = rendered === current;
    if (!force && sameScreen) return;
    rendered = current;
    overlay.hidden = current === "playing";
    const inRunSub = !!pauseSub;
    const isMenuStage = !inRunSub && ["menu", "hero", "location", "records", "meta", "settings", "shop", "encyclopedia"].includes(current);
    overlay.classList.toggle("menu-backdrop", isMenuStage);
    if (globalThis.MythfallAudio) {
      if (!run) globalThis.MythfallAudio.setMode("menu");
      else if (!["playing", "level", "chest"].includes(current)) globalThis.MythfallAudio.setMode("silent");
      else if (run.foes?.some(f => f.kind === "final")) globalThis.MythfallAudio.setMode("boss");
      else globalThis.MythfallAudio.setMode("battle");
    }
    if (overlay.hidden) {
      shaders?.stopMenuShader?.();
      return;
    }
    if (!isMenuStage) shaders?.stopMenuShader?.();
    panel.classList.toggle("full-screen", isMenuStage);
    panel.classList.toggle("wide", ["sandbox"].includes(current) || inRunSub);
    panel.classList.toggle("meta-panel", false);
    panel.classList.toggle("achievements-panel", inRunSub && current === "records");
    panel.classList.toggle("shop-modal", inRunSub && current === "shop");
    panel.classList.toggle("pause-modal", current === "pause");
    panel.classList.toggle("centered-modal", ["death", "chest", "result", "ad"].includes(current));
    panel.classList.toggle("settings-modal", false);
    panel.classList.toggle("reward-panel", current === "level");
    panel.classList.toggle("codex-panel", current === "sandbox" || (current === "encyclopedia" && inRunSub));
    panel.classList.toggle("mat-tome", current === "encyclopedia" && inRunSub);
    panel.classList.toggle("mat-stone", inRunSub && (current === "records" || current === "shop"));
    panel.classList.toggle("mat-basalt", ["death", "result"].includes(current));
    panel.classList.toggle("no-anim", sameScreen);
    panel.setAttribute("aria-live", current === "encyclopedia" || current === "sandbox" ? "off" : "polite");
    const hero = heroes[run?.hero ?? selectedHero];
    let html = "";
    if (current === "records") html = recordScreen(inRunSub);
    else if (current === "shop") html = shopScreen(inRunSub);
    else if (current === "menu") {
      const firstTime = !isTutorialDone();
      html = '<div class="stage-bg bg-artifact scrim-main"><div class="bg-fx" aria-hidden="true"></div>' +
        (stand ? '<div class="main-top-bar">' + button("sandbox-start", "Тест-стенд", { ghost: true, noIcon: true }) + '</div>' : "") +
        '<div class="main-hero">' +
        '<div><h1 class="logo-main">MYTHFALL</h1><div class="logo-rule"></div><div class="logo-ver">v' + APP_VERSION + '</div></div>' +
        '<div class="main-stack">' +
        (firstTime
          ? button("tutorial-start", "Обучение", { primary: true, icon: "play" })
          : button("flow-hero", "Играть", { primary: true, icon: "play" })) +
        button("meta", "Улучшения", { icon: "upgrades" }) +
        '<div class="main-row2">' +
        button("encyclopedia", "Кодекс", { icon: "chest" }) +
        button("records", "Достижения", { icon: "achievements" }) + "</div>" +
        (firstTime
          ? '<div class="main-row-util single">' + button("settings", "Настройки", { ghost: true, noIcon: true }) + "</div>"
          : '<div class="main-row-util">' +
            button("settings", "Настройки", { ghost: true, noIcon: true }) +
            button("tutorial-start", "Обучение", { ghost: true, noIcon: true }) + "</div>") +
        (demoMode ? "" : '<button type="button" class="shop-btn" data-action="shop">' + icon("shop") + '<span class="button-label">Магазин</span></button>') +
        "</div></div>" +
        '<footer class="main-footer"><div class="profile-bar">' +
        '<div class="p-stat" title="Золото">' + icon("gold") + meta.gold + '</div>' +
        '<div class="p-stat" title="Убийства">' + icon("kills") + meta.kills + '</div>' +
        '<div class="p-stat" title="Победы">' + icon("chest") + meta.wins + '</div>' +
        '</div></footer></div>';
    } else if (current === "settings") {
      html = '<div class="stage-bg bg-artifact scrim-center"><div class="bg-fx" aria-hidden="true"></div>' +
        '<div class="menu-modal-stage"><div class="stone-box mat-stone settings-window">' +
        '<div class="kr-ribbon-wrap"><div class="kr-ribbon">НАСТРОЙКИ</div></div>' +
        '<div class="p-body rpg-scroll" style="text-align:left">' + graphicsSettings() + '</div>' +
        actions(button("menu", "Готово", { primary: true, noIcon: true })) +
        '</div></div></div>';
    } else if (current === "hero") {
      const idx = heroOrder.indexOf(selectedHero);
      const unlockedCount = heroOrder.filter(isHeroUnlocked).length;
      const unlocked = isHeroUnlocked(selectedHero);
      const offsets = [-1, 0, 1, 2];
      const wheel = offsets.map(off => {
        const id = heroOrder[(idx + off + heroOrder.length) % heroOrder.length];
        const h = heroes[id];
        const open = isHeroUnlocked(id);
        const cls = off === 0 ? "active" : Math.abs(off) === 1 ? "side" : "far";
        return '<button type="button" class="c-slot ' + cls + (open ? "" : " locked") +
          '" data-action="hero" data-value="' + id + '">' +
          '<div class="c-medallion">' + art("hero_" + id + "_portrait", "ui-portrait") +
          (open ? "" : '<div class="lock-overlay"><div class="lock-badge">🔒</div><div class="lock-cond">' + heroUnlocks[id].text + "</div></div>") +
          '</div><span class="c-name">' + h.name + "</span></button>";
      }).join("");
      const lv = activeLevel();
      const actDesc = selectedHero === "knight"
        ? game.ACTIVE_TIME[lv - 1] + " с · перезарядка " + game.ACTIVE_CD[lv - 1] + " с"
        : "Перезарядка " + hero.cd + " с";
      html = '<div class="stage-bg bg-sanctuary scrim-center"><div class="bg-fx" aria-hidden="true"></div><header class="flow-top">' +
        '<div class="stepper"><span class="step-dot done">1. Меню</span><span>→</span><span class="step-dot active">2. Герой</span><span>→</span><span class="step-dot">3. Локация</span></div>' +
        '<div style="font-size:13px;color:var(--gold);font-weight:700">' + unlockedCount + ' / ' + heroOrder.length + '</div></header>' +
        '<div class="carousel-stage"><div class="stage-title"><h1>Выбери героя</h1></div>' +
        '<div class="carousel-wheel"><button type="button" class="nav-arrow" data-action="hero-step" data-value="-1" aria-label="Предыдущий">‹</button>' +
        wheel + '<button type="button" class="nav-arrow" data-action="hero-step" data-value="1" aria-label="Следующий">›</button></div>' +
        '<div class="stone-box mat-stone hero-dossier">' +
        '<div class="dossier-block">' + icon(hero.icon) + '<div><div class="d-kicker">Оружие</div><div class="d-name">' + hero.weapon + '</div></div></div>' +
        '<div class="dossier-block">' + icon(hero.activeIcon) + '<div><div class="d-kicker">Активка · ' + lv + '/10</div><div class="d-name">' + hero.active + '</div><div class="d-desc">' + actDesc + '</div></div></div>' +
        '<div class="dossier-block">' + icon("maxHp") + '<div><div class="d-kicker">Статы</div><div class="d-name">HP ' + hero.hp + ' · Броня ' + hero.armor + '</div><div class="d-desc">' + hero.passive + '</div></div></div>' +
        '<div class="dossier-block dossier-pantheon"><div class="d-kicker">Отклик Пантеона</div>' + pantheonAffinityHtml(hero, false) + '</div>' +
        '</div><div class="flow-footer">' + button("menu", "← Назад", { ghost: true, noIcon: true }) +
        (unlocked
          ? button("flow-location", "Далее →", { primary: true })
          : heroUnlocks[selectedHero]?.premium
            ? button("buy-hero", "★ Открыть (" + productPrice("hero_" + selectedHero, heroUnlocks[selectedHero].price) + ")", { value: selectedHero, primary: true, noIcon: true })
            : button("flow-location", "🔒 " + heroUnlocks[selectedHero].text, { disabled: true })) +
        "</div></div></div>";
    } else if (current === "location") {
      const lm = locationMeta[selectedLocation] ?? locationMeta.forest;
      const thumbs = Object.values(game.MAPS).map(m => {
        const cov = (locationMeta[m.id] ?? locationMeta.forest).cover;
        return '<button type="button" class="b-thumb' + (m.id === selectedLocation ? " selected" : "") +
          '" data-action="pick-location" data-value="' + m.id + '" style="background-image:url(\'' + cov + '\')"><span>' + m.name + "</span></button>";
      }).join("");
      const diffCards = game.STAGES.map((stage, index) => {
        const locked = !unlockAll && index > meta.difficulty;
        const w = game.pickWeather(selectedLocation, index, selectedHeat);
        const wTag = w.id !== "clear" ? " · " + w.icon + " " + w.name : "";
        return '<button type="button" class="diff-card' + (index === difficulty ? " selected" : "") +
          '" data-action="pick-difficulty" data-value="' + index + '"' + (locked ? " disabled" : "") + '>' +
          '<div><div class="dc-title">' + (locked ? "🔒 " : "") + stage.name + '</div><div class="dc-sub">' +
          (locked ? "Пройди прошлую" : clock(stage.time) + " · ×" + stage.hpMult.toFixed(1) + " HP · " + stage.minis + (stage.minis < 5 ? " мини-босса" : " мини-боссов") + wTag) +
          '</div></div><div class="dc-gold">×' + stage.gold + " зол.</div></button>";
      }).join("");
      const activeWeather = game.pickWeather(selectedLocation, difficulty, selectedHeat);
      const heatHtml = '<div class="heat-box"><div class="heat-head"><span>Накал · HP и золото <strong>+' + (selectedHeat * 20) + '%</strong> · Урон врагов +' + (selectedHeat * 16) + '%</span>' +
        '<span class="weather-pill">' + activeWeather.icon + ' ' + activeWeather.name + '</span></div>' +
        '<input type="range" min="0" max="5" step="1" value="' + selectedHeat + '" data-heat-slider aria-label="Накал сложности">' +
        '<div class="heat-desc">' + activeWeather.desc + '</div></div>';
      html = '<div class="stage-bg bg-realms scrim-center"><div class="bg-fx" aria-hidden="true"></div><header class="flow-top">' +
        '<div class="stepper"><span class="step-dot done">1. Меню</span><span>→</span><span class="step-dot done">2. ' + hero.name + '</span><span>→</span><span class="step-dot active">3. Локация</span></div>' +
        '</header>' +
        '<div class="loc-stage"><div class="loc-main-grid"><div>' +
        '<div class="biome-hero" style="background-image:url(\'' + lm.cover + '\')"><h2>' + game.MAPS[selectedLocation].name + '</h2><p>' + lm.desc + " · " + (game.BIOME_MODS[selectedLocation]?.label ?? "") + "</p></div>" +
        '<div class="biome-thumbs">' + thumbs + '</div></div>' +
        '<div class="stone-box mat-basalt diff-panel"><div><h3>Сложность</h3><div class="diff-list">' + diffCards + '</div>' + heatHtml + '</div>' +
        '<div class="chosen-hero-mini">' + art("hero_" + selectedHero + "_portrait", "ui-portrait") +
        '<div><div style="font-size:15px;font-weight:700">' + hero.name + '</div><div style="font-size:12px;color:var(--text-2)">' + hero.active + " · " + activeLevel() + "/10</div></div></div></div></div>" +
        '<div class="flow-footer">' + button("flow-hero", "← Назад", { ghost: true, noIcon: true }) +
        button("start", "В бой", { primary: true, icon: "play" }) + "</div></div></div>";
    } else if (current === "sandbox" && run) {
      const sbGods = ["Игнис", "Нерея", "Терра", "Зефир", "Фрост", "Вольт"];
      const autoGroups = sbGods.map(god => {
        const list = game.AUTO.filter(a => a.god === god).map(a => {
          const lv = run.auto[a.id]?.level ?? 0;
          return button("sb-auto", a.name + (lv ? " · ур. " + lv : ""), { value: a.id, icon: a.id, primary: lv > 0 });
        }).join("");
        const tag = (god === "Фрост" || god === "Вольт") ? " ★ Премиум" : "";
        return '<div class="sb-group"><h3>' + god + tag + '</h3><div class="sb-grid">' + list + "</div></div>";
      }).join("");
      const heroBtns = Object.entries(heroes).map(([id, h]) =>
        button("sb-hero", (h.premium ? "★ " : "") + h.name, { value: id, primary: run.hero === id })).join("");
      const mapBtns = Object.values(game.MAPS).map(m =>
        button("sb-map", m.name, { value: m.id, primary: run.location.id === m.id })).join("");
      const weatherBtns = Object.values(game.WEATHERS).map(w =>
        button("sb-weather", w.icon + " " + w.name, { value: w.id, primary: run.weather?.id === w.id })).join("");
      const waveBtns = [1, 2, 3, 4, 5].map(w =>
        button("sb-wave", "Волна " + w, { value: String(w), primary: run.wave === w, noIcon: true })).join("");
      const heatBtns = [0, 1, 2, 3, 4, 5].map(h =>
        button("sb-heat", "Накал " + h, { value: String(h), primary: (run.heat ?? 0) === h, noIcon: true })).join("");
      html = '<div class="sandbox"><header class="codex-title"><h1>Тест-стенд · v' + APP_VERSION + '</h1>' +
        actions(button("sb-resume", "В бой (F2)", { primary: true }), button("sb-clear-auto", "Очистить атаки"), button("menu", "В меню")) +
        "</header>" +
        '<p class="sb-summary">Герой: <strong>' + hero.name + '</strong> · Локация: <strong>' + run.location.name +
        '</strong> · Волна ' + run.wave + '/5 · Накал ' + (run.heat ?? 0) + ' · Оружие ур. ' + run.weapon + ' · Автоатак: ' + Object.keys(run.auto).length + '</p>' +
        '<div class="sb-section"><h3>Герой, премиум и награды</h3><div class="sb-row">' +
        button("sb-godmode", sandboxGodMode ? "Бессмертие: ВКЛ" : "Бессмертие: ВЫКЛ", { primary: sandboxGodMode }) +
        button("sb-level", "+1 уровень (карточки)", { icon: "xp" }) +
        button("sb-heal", "Полное HP + Щит + Сброс перезарядки", { icon: "pickup_heart" }) +
        button("sb-hit-self", "Тест урона (-25 HP)", { icon: "kills" }) +
        button("sb-skeletons", "Призвать 15 скелетов", { icon: "hero_necromancer_active_icon" }) +
        button("sb-weapon", "Оружие +1 ур.", { icon: hero.icon }) +
        button("sb-auto-up", "+1 ур. всем атакам", { icon: "upgrades" }) +
        button("sb-gold", "+5 000 золота", { icon: "gold" }) +
        button("sb-unlock-all", unlockAll ? "Все герои/сложн.: ВКЛ" : "Открыть всех + премиум", { primary: unlockAll }) +
        button("tutorial-start", "Тест обучения (5 шагов)", { noIcon: true }) +
        "</div></div>" +
        '<div class="sb-section"><h3>Спавн на арене</h3><div class="sb-row">' +
        button("sb-horde", "Орда (18 врагов)", { icon: "kills" }) +
        button("sb-elite", "Элита", { icon: "passive_elite_damage" }) +
        button("sb-mini", "Король слизней", { value: "king", icon: "passive_boss_damage" }) +
        button("sb-mini", "Альфа-волк", { value: "alpha", icon: "passive_boss_damage" }) +
        button("sb-mini", "Грибной колосс", { value: "colossus", icon: "passive_boss_damage" }) +
        button("sb-boss", "Древний энт (босс)", { icon: "passive_boss_damage" }) +
        button("sb-pickups", "Все 6 пикапов", { icon: "pickup_magnet" }) +
        button("sb-chest", "Мини-сундук", { value: "mini", icon: "pickup_chest_mini" }) +
        button("sb-chest", "Финал-сундук", { value: "final", icon: "pickup_chest_final" }) +
        button("sb-clear-foes", "Очистить врагов", { icon: "cancel" }) +
        "</div></div>" +
        '<div class="sb-section"><h3>Герои (7) · Локации · Погода · Волны · Накал</h3><div class="sb-row">' + heroBtns + '</div><div class="sb-row">' + mapBtns + '</div><div class="sb-row">' + weatherBtns + '</div><div class="sb-row">' + waveBtns + '</div><div class="sb-row">' + heatBtns + "</div></div>" +
        '<div class="sb-section"><h3>Все 48 автоатак Пантеона (клик — добавить / +1 ур.)</h3>' + autoGroups + "</div></div>";
    } else if (current === "encyclopedia") {
      const codexInner = '<div class="codex"><header class="codex-title"><h1>Кодекс</h1>' +
        (inRunSub ? button("codex-back", "← К паузе", { ghost: true, noIcon: true }) : button("menu", "← В меню", { ghost: true, noIcon: true })) + '</header>' +
        '<input id="codex-search" type="search" placeholder="Поиск..." autocomplete="off">' +
        '<nav class="codex-filters" aria-label="Разделы энциклопедии"></nav><p class="codex-count" role="status"></p>' +
        '<div class="codex-results" tabindex="0" role="region" aria-label="Статьи энциклопедии"></div></div>';
      html = inRunSub
        ? codexInner
        : '<div class="stage-bg bg-sanctuary scrim-center"><div class="bg-fx" aria-hidden="true"></div>' +
          '<div class="menu-modal-stage"><div class="stone-box mat-tome codex-window">' + codexInner + '</div></div></div>';
    } else if (current === "meta") {
      const level = activeLevel();
      const activePrice = game.ACTIVE_PRICES[level - 1];
      const detail = selectedHero === "knight"
        ? game.ACTIVE_TIME[level - 1] + " с · перезарядка " + game.ACTIVE_CD[level - 1] + " с"
        : "Перезарядка " + Math.max(16, hero.cd - (level - 1)).toFixed(0) + " с";
      const heroPicker = '<div class="meta-hero-nav">' +
        '<button type="button" class="nav-arrow meta-arrow" data-action="meta-hero-step" data-value="-1" aria-label="Предыдущий герой">‹</button>' +
        '<div class="meta-hero-current">' + art("hero_" + selectedHero + "_portrait", "ui-portrait") +
        '<div><div class="mhc-kicker">Выбранный герой</div><div class="mhc-name">' + hero.name + (isHeroUnlocked(selectedHero) ? "" : " 🔒") + '</div></div></div>' +
        '<button type="button" class="nav-arrow meta-arrow" data-action="meta-hero-step" data-value="1" aria-label="Следующий герой">›</button>' +
        '</div>';
      const heroCards =
        button("upgrade", hero.active + " · " + level + "/10<span>" + detail +
          (activePrice ? " · " + activePrice + " зол." : " · Максимум") + "</span>",
        { value: "active", icon: hero.activeIcon, disabled: !activePrice || meta.gold < activePrice }) +
        heroUpgradesList.map(([id, label, desc]) => {
          const lv = heroUpgradeLevel(selectedHero, id);
          const price = heroUpgradeCost(selectedHero, id);
          const canBuy = lv < 10;
          return button("upgrade", label + " · " + lv + "/10<span>" + desc +
            (canBuy ? " · " + price + " зол." : " · Максимум") + "</span>",
          { value: "hero:" + id, icon: id, disabled: !canBuy || meta.gold < price });
        }).join("");
      const globalCards = globalUpgradesList.map(([id, label, desc]) => {
        const limit = id === "reroll" ? 5 : 10;
        const lv = meta.upgrades[id];
        const canBuy = lv < limit;
        return button("upgrade", label + " · " + lv + "/" + limit + "<span>" + desc +
          (canBuy ? " · " + costOf(id) + " зол." : " · Максимум") + "</span>",
        { value: id, icon: id === "reroll" ? "reroll_meta" : id, disabled: !canBuy || meta.gold < costOf(id) });
      }).join("");
      html = '<div class="stage-bg bg-realms scrim-center"><div class="bg-fx" aria-hidden="true"></div>' +
        '<div class="menu-modal-stage"><div class="stone-box mat-stone meta-window">' +
        '<div class="kr-ribbon-wrap"><div class="kr-ribbon">УЛУЧШЕНИЯ</div></div>' +
        '<div class="meta-bar centered">' + heroPicker + '</div>' +
        '<div class="meta-split">' +
        '<section class="meta-col"><div class="meta-col-head"><span>Улучшения героя · <b>' + hero.name + '</b></span><em>6 ячеек</em></div>' +
        '<div class="cards meta-col-grid">' + heroCards + '</div></section>' +
        '<section class="meta-col"><div class="meta-col-head"><span>Общие улучшения</span><em>Для всех · 6 ячеек</em></div>' +
        '<div class="cards meta-col-grid">' + globalCards + '</div></section>' +
        '</div>' +
        '<footer class="meta-footer">' +
        button("menu", "← Назад", { ghost: true, noIcon: true }) +
        '<div class="p-metric meta-gold-pill">' + icon("gold") + '<div><b style="color:var(--gold)">' + meta.gold + '</b><span>Золото</span></div></div>' +
        '</footer>' +
        '</div></div></div>';
    } else if (current === "level") {
      const tierMap = { Обычная: "r-t1", Необычная: "r-t2", Редкая: "r-t3", Эпическая: "r-t4", Легендарная: "r-t5", Мифическая: "r-t6", Божественная: "r-t7" };
      const tutHint = tutorial
        ? '<p class="modal-sub tutorial-note">Обучение: выбери одну из 3 карточек — силы богов Пантеона атакуют сами, пассивки усиливают героя.</p>'
        : "";
      html = '<div class="level-head"><div class="kicker">Уровень ' + run.level + '</div><h1>Выбери награду</h1>' + tutHint + '</div>' +
        '<div class="cards">' + run.cards.map((item, index) => {
          const godName = game.AUTO.find(a => a.id === item.id)?.god;
          const tierLabel = item.tier ? item.tier : !godName ? "Оружие" : "Автоатака";
          const rarityCls = item.tier ? (tierMap[item.tier] ?? "r-t1") : "r-none";
          return '<button type="button" class="' + rarityCls + '" data-action="card" data-value="' + index + '">' +
            '<span class="card-key">' + (index + 1) + '</span>' +
            '<span class="card-tier">' + tierLabel + "</span>" +
            icon(passiveIcons[item.id] ?? item.id) +
            '<span class="button-label"><strong>' + item.name + "</strong>" + godBadge(item, run.hero) +
            '<span class="reward-detail">' + rewardDetail(item) + "</span></span></button>";
        }).join("") + "</div>" +
        (shopNotice ? '<div class="shop-notice ' + shopNotice.tone + '">' + shopNotice.text + '</div>' : "") +
        (demoMode
          ? actions(button("reroll", "Обновить · " + run.rerolls, { disabled: !run.rerolls, icon: "reroll_free" }))
          : actions(button("reroll", "Обновить · " + run.rerolls, { disabled: !run.rerolls, icon: "reroll_free" }),
            button("ad-reroll", (meta.noAds ? "Без рекламы · " : "За рекламу · ") + run.adRerolls, { ghost: true, disabled: !run.adRerolls, icon: "reroll_rewarded" })));
    } else if (current === "pause") {
      const autoEntries = Object.entries(run.auto);
      let tabHtml = "";
      if (pauseTab === "build") {
        const slots = Array.from({ length: 6 }, (_, i) => {
          const entry = autoEntries[i];
          if (!entry) {
            return '<div class="p-slot empty"><div class="p-slot-socket" aria-hidden="true">+</div><div><b>Слот ' + (i + 1) + '</b><span>Свободно</span></div></div>';
          }
          const [id, state] = entry;
          const info = game.AUTO.find(a => a.id === id);
          const am = game.godAffinity ? affinityMeta(game.godAffinity(run.hero, info.god)) : null;
          const affMark = am ? ' <em class="aff-inline ' + am.cls + '">' + am.label + "</em>" : "";
          return '<div class="p-slot">' + icon(id) + '<div><b>' + info.name + "</b><span>" + info.god + affMark + " · ур. " + state.level + "</span></div></div>";
        }).join("");
        tabHtml = '<div class="p-gear-row">' +
          '<div class="p-gear">' + icon(hero.icon) + '<div><b>' + hero.weapon + " · " + run.weapon + '/10</b><span>Оружие</span></div></div>' +
          '<div class="p-gear">' + icon(hero.activeIcon) + '<div><b>' + hero.active + " · " + run.activeLevel + '/10</b><span>Пассивка · ' + hero.passive + "</span></div></div></div>" +
          '<div class="p-slots-title">Автоатаки Пантеона <span>' + autoEntries.length + " / 6</span></div>" +
          '<div class="p-slots">' + slots + "</div>";
      } else if (pauseTab === "stats") {
        const passiveChips = Object.entries(run.passives).map(([id, item]) =>
          '<span class="passive-chip">' + icon(passiveIcons[id]) + item.name + " " + game.passiveValue(item) + "</span>").join("");
        const traitRows = [
          ["HP", Math.ceil(run.player.hp) + " / " + Math.ceil(run.player.maxHp)],
          ["Урон", "+" + Math.round(run.player.damage * 100) + "%"],
          ["Скорость", "+" + Math.round(run.player.haste * 100) + "%"],
          ["Броня", (run.player.armor * (run.hero === "knight" ? 1.2 : 1)).toFixed(1)],
          ["Крит", Math.round((.05 + run.player.critChance) * 100) + "%"],
          ["Сбор", Math.round(run.player.magnet)],
        ].map(([k, v]) => '<div class="stat-row"><span>' + k + "</span><span>" + v + "</span></div>").join("");
        const totals = Object.entries(run.totals).sort((a, b) => b[1] - a[1]);
        const topDmg = totals[0]?.[1] || 1;
        const dmgRows = totals.slice(0, 6).map(([name, val]) =>
          '<div class="dmg-row"><span>' + name + '</span><div class="dmg-bar-bg"><div class="dmg-bar" style="width:' + Math.round(val / topDmg * 100) + '%"></div></div><span class="dmg-val">' + Math.round(val) + "</span></div>").join("");
        tabHtml = '<div class="p-slots-title">Отклик Пантеона</div>' +
          pantheonAffinityHtml(hero, false) +
          '<div class="p-slots-title">Пассивки <span>' + Object.keys(run.passives).length + "</span></div>" +
          '<div class="passives-wrap">' + (passiveChips || '<div class="empty-note">Пассивки ещё не получены</div>') + "</div>" +
          '<div class="p-slots-title">Характеристики</div><div class="stats-grid">' + traitRows + "</div>" +
          '<div class="p-slots-title">Нанесённый урон</div>' +
          (dmgRows ? '<div class="dmg-list">' + dmgRows + "</div>" : '<div class="empty-note">Урон появится после первых атак</div>');
      } else {
        tabHtml = graphicsSettings();
      }
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">ПАУЗА</div></div><header class="p-head"><div class="p-hero">' + art("hero_" + run.hero + "_portrait", "ui-portrait") +
        '<div><h1>' + hero.name + " · ур. " + run.level + "</h1><p>" + run.location.name + '</p></div></div>' +
        '<div class="p-metrics">' +
        '<div class="p-metric">' + icon("menu_time") + '<div><b>' + clock(run.elapsed) + '</b><span>Время</span></div></div>' +
        '<div class="p-metric">' + icon("menu_kills") + '<div><b>' + run.kills + '</b><span>Убийств</span></div></div>' +
        '<div class="p-metric">' + icon("menu_gold") + '<div><b style="color:var(--gold)">' + Math.floor(run.gold) + '</b><span>Золото</span></div></div>' +
        '</div></header>' +
        '<div class="p-tabs" role="tablist">' +
        '<button type="button" class="p-tab' + (pauseTab === "build" ? " active" : "") + '" data-action="pause-tab" data-value="build">Билд</button>' +
        '<button type="button" class="p-tab' + (pauseTab === "stats" ? " active" : "") + '" data-action="pause-tab" data-value="stats">Статы</button>' +
        '<button type="button" class="p-tab' + (pauseTab === "settings" ? " active" : "") + '" data-action="pause-tab" data-value="settings">Настройки</button></div>' +
        '<div class="p-body rpg-scroll">' + tabHtml + '</div>' +
        '<div class="p-menu-links">' +
        button("encyclopedia", "Кодекс", { icon: "chest" }) +
        button("records", "Достижения", { icon: "achievements" }) +
        (demoMode ? "" : '<button type="button" class="shop-btn" data-action="shop">' + icon("shop") + '<span class="button-label">Магазин</span></button>') +
        (stand ? button("sandbox-open", "Тест", { noIcon: true }) : "") +
        '</div>' +
        '<footer class="p-foot">' + button("quit", "Выйти", { danger: true, noIcon: true }) +
        button("resume", "Продолжить", { primary: true }) + "</footer>";
    } else if (current === "death") {
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (run.hero === "archer" ? "ЛУЧНИЦА ПАЛА" : hero.name.toUpperCase() + " ПАЛ") + '</div></div>' +
        '<div class="modal-hero-center">' + art("hero_" + run.hero + "_portrait", "ui-portrait") + '</div>' +
        '<div class="result-grid two">' +
        '<div class="res-tile">' + icon("menu_time") + '<b>' + clock(run.elapsed) + '</b><span>Время</span></div>' +
        '<div class="res-tile">' + icon("menu_kills") + '<b>' + run.kills + '</b><span>Убийства</span></div>' +
        '</div>' +
        (shopNotice ? '<div class="shop-notice ' + shopNotice.tone + '">' + shopNotice.text + '</div>' : "") +
        (demoMode
          ? actions(button("revive", "Воскреснуть · " + run.freeRevives, { disabled: !run.freeRevives, primary: true }),
            button("quit", "Завершить", { danger: true, noIcon: true }))
          : actions(button("revive", "Воскреснуть · " + run.freeRevives, { disabled: !run.freeRevives, primary: true }),
            button("ad-revive", (meta.noAds ? "Без рекламы · " : "За рекламу · ") + run.adRevives, { ghost: true, disabled: !run.adRevives }),
            button("quit", "Завершить", { danger: true, noIcon: true })));
    } else if (current === "chest") {
      const reward = run.reward;
      chestShownAt = performance.now();
      const glowColor = reward.color || (reward.end ? "#ffb84d" : "#7cc8ff");
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (reward.end ? "СУНДУК БОССА" : "СУНДУК МИНИ-БОССА") + '</div></div>' +
        '<div class="chest-stage" style="--chest-glow:' + glowColor + '">' +
        (visuals ? '<canvas class="chest-preview" width="160" height="114" aria-hidden="true"></canvas>' : "") + '</div>' +
        '<div class="chest-reward-card chest-reward-line">' +
        '<div class="chest-reward-title">' + icon(passiveIcons[reward.id] ?? reward.id) + '<strong' +
        (reward.color ? ' style="color:' + reward.color + '"' : "") + ">" + reward.name + "</strong></div>" +
        '<div class="chest-reward-desc">' + rewardDetail(reward) + "</div>" +
        godBadge(reward, run.hero) + '</div>' +
        actions(button("chest", reward.end ? "К итогам" : "Продолжить", { primary: true }));
    } else if (current === "result") {
      const goldVal = run.claimed ? run.paidGold : run.endGold;
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (run.won ? "ПОБЕДА" : "ЗАБЕГ ОКОНЧЕН") + '</div></div>' +
        '<div class="result-grid">' +
        '<div class="res-tile">' + icon("menu_time") + '<b>' + clock(run.elapsed) + '</b><span>Время</span></div>' +
        '<div class="res-tile">' + icon("menu_kills") + '<b>' + run.kills + '</b><span>Убийства</span></div>' +
        '<div class="res-tile">' + icon("menu_level") + '<b>' + run.level + '</b><span>Уровень</span></div>' +
        '<div class="res-tile">' + icon("menu_gold") + '<b style="color:var(--gold)">' + goldVal + '</b><span>Золото</span></div>' +
        '</div>' +
        runReport() +
        (shopNotice ? '<div class="shop-notice ' + shopNotice.tone + '">' + shopNotice.text + '</div>' : "") +
        (run.claimed ? actions(button("menu", "Главное меню", { primary: true })) :
          demoMode
            ? actions(button("claim", "Главное меню", { primary: true }))
            : actions(button("claim", "Главное меню", { primary: true }), button("ad-gold", meta.noAds ? "Удвоить золото (без рекламы)" : "Удвоить золото")));
    } else if (current === "ad") {
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">ДОБРОВОЛЬНАЯ РЕКЛАМА</div></div>' +
        '<p class="modal-sub">Выберите тестовый исход просмотра. Награду выдаёт подтверждённый успех.</p>' +
        actions(button("ad-success", "Успех", { primary: true }), button("ad-cancel", "Отмена", { ghost: true }), button("ad-error", "Ошибка", { danger: true, noIcon: true }));
    }
    if (!storageAvailable && ["menu", "meta", "result"].includes(current)) {
      html += '<p class="modal-sub">Хранилище браузера недоступно. Прогресс хранится в этой вкладке.</p>';
    }
    const savedScrolls = captureScrolls(sameScreen);
    const keepStage = sameScreen && isMenuStage ? panel.querySelector(".stage-bg") : null;
    if (keepStage) {
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      const nextStage = tmp.querySelector(".stage-bg");
      if (nextStage) {
        keepStage.className = nextStage.className;
        for (const child of Array.from(keepStage.children)) {
          if (!child.classList.contains("ui-glsl-bg") && !child.classList.contains("bg-fx")) child.remove();
        }
        for (const child of Array.from(nextStage.children)) {
          if (!child.classList.contains("bg-fx")) keepStage.appendChild(child);
        }
      } else {
        panel.innerHTML = html;
      }
    } else {
      panel.innerHTML = html;
    }
    restoreScrolls(savedScrolls);
    if (current === "sandbox") return;
    if (current === "encyclopedia") {
      globalThis.MythfallEncyclopedia.mount(panel.querySelector(".codex"), art, upgrades, inRunSub ? run : null);
      if (isMenuStage && graphics.quality !== "low") shaders?.mountMenuShader(panel.querySelector(".stage-bg"));
      panel.querySelector("#codex-search").focus({ preventScroll: true });
      return;
    }
    if (isMenuStage && graphics.quality !== "low") {
      shaders?.mountMenuShader(panel.querySelector(".stage-bg"));
    }
    if (!sameScreen) {
      if (current === "level") globalThis.MythfallAudio?.levelUp();
      else if (current === "chest") globalThis.MythfallAudio?.chest();
      else if (current === "result" && run) {
        if (run.won) globalThis.MythfallAudio?.victory();
        else globalThis.MythfallAudio?.defeat();
      }
      const first = panel.querySelector("button:not(:disabled), select:not(:disabled)");
      first?.focus({ preventScroll: true });
    }
  }

  function menu() {
    run = null;
    sandboxGodMode = false;
    unlockAll = false;
    if (stand) { meta = game.profile(); selectedHero = "knight"; difficulty = 0; selectedHeat = 0; }
    pauseSub = null;
    sandboxOpen = false;
    tutorial = null;
    cameraZoom = 1;
    screen = "menu";
    keys.clear();
  }

  function startTutorial() {
    sandboxGodMode = false;
    selectedHero = "knight";
    selectedLocation = "forest";
    difficulty = 0;
    selectedHeat = 0;
    run = game.createRun(meta, 0, Math.random, "knight", "forest", 0);
    run.nextSpawn = Infinity;
    run.nextEvent = Infinity;
    visuals?.preload("explosion");
    visuals?.preload("slam");
    cameraZoom = TUTORIAL_STAGE1_ZOOM;
    tutorial = {
      step: 0, startedAt: 0, moved: 0, lastX: run.player.x, lastY: run.player.y,
      stepKills: 0, spawnedForStep: -1, wave2Spawned: false, bastionUsedAt: null,
      goalLabel: "Пройдено: 0% · [Tab] пропустить",
    };
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function finishTutorial(skipped = false) {
    markTutorialDone();
    tutorial = null;
    if (!run) return;
    run.player.hp = run.player.maxHp;
    run.activeCd = 0;
    run.nextSpawn = run.elapsed + .8;
    run.nextEvent = run.elapsed + 65;
    run.banner = {
      text: skipped ? "ЗАБЕГ НАЧАЛСЯ" : "ОБУЧЕНИЕ ПРОЙДЕНО!",
      sub: "Переживи 5 волн, открой сундуки и победи Древнего энта",
      color: "#7be66e",
      started: run.elapsed,
      until: run.elapsed + 3.4,
    };
  }

  function spawnTutorialRing(count, types, dist, hp, angleOffset = 0) {
    const p = run.player;
    for (let i = 0; i < count; i++) {
      const a = angleOffset + (i / count) * Math.PI * 2;
      const sx = p.x + Math.cos(a) * dist;
      const sy = p.y + Math.sin(a) * (dist * 0.8);
      const pos = game.canStand(sx, sy, 16, run.location.tiles) ? { x: sx, y: sy } : { x: p.x + 150, y: p.y };
      game.spawnEnemy(run, types[i % types.length], pos);
      const foe = run.foes.at(-1);
      if (foe) {
        foe.hp = hp;
        foe.maxHp = hp;
      }
    }
  }

  function updateTutorial(dt) {
    if (!tutorial || !run || run.phase !== "playing") return;
    const p = run.player;
    // Keep player safe during onboarding
    if (p.hp < p.maxHp * 0.55) p.hp = p.maxHp * 0.55;
    tutorial.moved += Math.hypot(p.x - tutorial.lastX, p.y - tutorial.lastY);
    tutorial.lastX = p.x; tutorial.lastY = p.y;

    // Step 0 (~7-8s): Movement on an empty safe clearing
    if (tutorial.step === 0) {
      const distGoal = 820;
      const pct = Math.min(100, Math.round(tutorial.moved / distGoal * 100));
      tutorial.goalLabel = "Пройдено: " + pct + "% · [Tab] пропустить";
      if (tutorial.moved >= distGoal) {
        tutorial.step = 1;
        tutorial.startedAt = run.elapsed;
        tutorial.stepKills = run.kills;
        tutorial.wave2Spawned = false;
      }
      return;
    }

    // Step 1 (~10s): Weapon auto-attack against 8 slimes (2 waves of 4)
    if (tutorial.step === 1) {
      if (tutorial.spawnedForStep !== 1) {
        tutorial.spawnedForStep = 1;
        spawnTutorialRing(4, ["slime"], 190, 68, 0.35);
      }
      const done = Math.min(8, run.kills - tutorial.stepKills);
      if (!tutorial.wave2Spawned && (done >= 3 || run.foes.length <= 1)) {
        tutorial.wave2Spawned = true;
        spawnTutorialRing(4, ["slime"], 215, 68, 1.1);
      }
      if (run.xp >= run.goal - 1) run.xp = Math.max(0, run.goal - 2);
      tutorial.goalLabel = "Побеждено слизней: " + done + " / 8 · [Tab] пропустить";
      if (done >= 8) {
        tutorial.step = 2;
        tutorial.startedAt = run.elapsed;
        tutorial.wave2Spawned = false;
      }
      return;
    }

    // Step 2 (~8-9s): Collect 6 XP crystals across 3 spots -> exactly ONE level-up card pick
    if (tutorial.step === 2) {
      if (tutorial.spawnedForStep !== 2) {
        tutorial.spawnedForStep = 2;
        run.pickups = run.pickups.filter(item => item.kind !== "xp");
        const needed = Math.max(6, run.goal - run.xp);
        const per = Math.floor(needed / 6);
        const rem = needed - per * 6;
        const angles = [0, 2.15, -2.15];
        for (let g = 0; g < 3; g++) {
          const a = angles[g];
          const gx = p.x + Math.cos(a) * 210;
          const gy = p.y + Math.sin(a) * 160;
          const spot = game.canStand(gx, gy, 18, run.location.tiles) ? { x: gx, y: gy } : { x: p.x + (g - 1) * 110, y: p.y + 95 };
          for (let j = 0; j < 2; j++) {
            const idx = g * 2 + j;
            const val = per + (idx < rem ? 1 : 0);
            run.pickups.push({ x: spot.x + (j ? 18 : -18), y: spot.y + (j ? -10 : 10), kind: "xp", value: Math.max(1, val) });
          }
        }
      }
      const leftCrystals = run.pickups.filter(item => item.kind === "xp").length;
      tutorial.goalLabel = leftCrystals > 0
        ? "Собери кристаллы вокруг поляны (осталось: " + leftCrystals + ") · [Tab] пропустить"
        : "Выбери 1 благословение Пантеона · [Tab] пропустить";
      if (run.level >= 2) {
        if (!Object.keys(run.auto).length) run.auto.fireball = { level: 1, cd: 0 };
        tutorial.step = 3;
        tutorial.startedAt = run.elapsed;
        tutorial.stepKills = run.kills;
        tutorial.wave2Spawned = false;
      }
      return;
    }

    // Step 3 (~11-12s): Watch Pantheon power & god phantom work against 12 enemies (2 waves of 6)
    if (tutorial.step === 3) {
      if (tutorial.spawnedForStep !== 3) {
        tutorial.spawnedForStep = 3;
        spawnTutorialRing(6, ["slime", "slime", "wolf"], 205, 76, 0.2);
      }
      const done = Math.min(12, run.kills - tutorial.stepKills);
      if (!tutorial.wave2Spawned && (done >= 5 || run.foes.length <= 2)) {
        tutorial.wave2Spawned = true;
        spawnTutorialRing(6, ["slime", "wolf"], 230, 78, 0.75);
      }
      if (run.xp >= run.goal - 1) run.xp = Math.max(0, run.goal - 2);
      tutorial.goalLabel = "Побеждено с силой Пантеона: " + done + " / 12 · [Tab] пропустить";
      if (done >= 12) {
        tutorial.step = 4;
        tutorial.startedAt = run.elapsed;
        tutorial.bastionUsedAt = null;
        run.activeCd = 0;
      }
      return;
    }

    // Step 4 (~6-7s): Activate Bastion [Space] against wolves, feel 3s invulnerability -> Stage 2 camera (1.0x) & Wave 1
    if (tutorial.step === 4) {
      if (tutorial.spawnedForStep !== 4) {
        tutorial.spawnedForStep = 4;
        spawnTutorialRing(5, ["wolf"], 195, 72, 0.4);
      }
      if (run.xp >= run.goal - 1) run.xp = Math.max(0, run.goal - 2);
      if (tutorial.bastionUsedAt === null) {
        tutorial.goalLabel = "Нажми [Пробел] для активации Бастиона · [Tab] пропустить";
        if (run.activeLeft > 0) tutorial.bastionUsedAt = run.elapsed;
      } else {
        const left = Math.max(0, 2.8 - (run.elapsed - tutorial.bastionUsedAt));
        tutorial.goalLabel = "Бастион активен! Настоящий забег через " + left.toFixed(1) + " с...";
        if (left <= 0) finishTutorial(false);
      }
    }
  }

  function dispatch(action, value) {
    if (!stand && (action.startsWith("sb-") || action.startsWith("sandbox-"))) return;
    if (action === "start" && !isHeroUnlocked(selectedHero)) return;
    if (deathAge !== null && deathAge < deathAnimationTime) return;
    if (ad && !["ad-success", "ad-cancel", "ad-error"].includes(action)) return;
    const fromCodex = screen === "encyclopedia";
    switch (action) {
      case "records":
        if (run?.phase === "pause") pauseSub = "records";
        else if (!run) screen = "records";
        break;
      case "shop":
        if (demoMode) break;
        if (run?.phase === "pause") pauseSub = "shop";
        else if (!run) screen = "shop";
        break;
      case "hero":
        if (!run && ["menu", "hero"].includes(screen) && Object.hasOwn(heroes, value)) {
          selectedHero = value;
          visuals?.preload(value);
          if (value !== "knight") visuals?.preload(value + "Active");
        }
        break;
      case "buy-hero":
        if (demoMode) break;
        if (value && heroUnlocks[value]?.premium) {
          runPurchase("hero_" + value);
          return;
        }
        break;
      case "buy-god":
        if (demoMode) break;
        if (value === "frost" || value === "volt") {
          runPurchase("god_" + value);
          return;
        }
        break;
      case "buy-noads":
        if (demoMode) break;
        runPurchase("vip_noads");
        return;
      case "flow-hero":
        if (!run) screen = "hero";
        break;
      case "flow-location":
        if (!run && isHeroUnlocked(selectedHero)) screen = "location";
        break;
      case "hero-step":
        if (!run && screen === "hero") {
          const i = heroOrder.indexOf(selectedHero);
          const next = heroOrder[(i + Number(value) + heroOrder.length) % heroOrder.length];
          selectedHero = next;
          visuals?.preload(next);
          if (next !== "knight") visuals?.preload(next + "Active");
        }
        break;
      case "pick-location":
        if (!run && Object.hasOwn(game.MAPS, value)) selectedLocation = value;
        break;
      case "pick-difficulty":
        if (!run) {
          const d = Number(value);
          if (unlockAll || d <= meta.difficulty) difficulty = d;
        }
        break;
      case "audio-step": {
        const [k, raw] = String(value || "").split(":");
        const pct = Number(raw);
        if (globalThis.MythfallAudio && !Number.isNaN(pct)) {
          if (k === "volume") globalThis.MythfallAudio.setVolume(pct / 100);
          else if (k === "musicVolume") globalThis.MythfallAudio.setMusicVolume(pct / 100);
          globalThis.MythfallAudio.uiClick();
          renderOverlay(true);
        }
        return;
      }
      case "pause-tab":
        if (run?.phase === "pause" && ["build", "stats", "settings"].includes(value)) pauseTab = value;
        break;
      case "sb-unlock-all":
        unlockAll = !unlockAll;
        if (unlockAll) {
          meta.premiumHeroes = { berserker: true, assassin: true, necromancer: true };
          meta.premiumGods = { frost: true, volt: true };
          save();
        }
        break;
      case "tutorial-start":
        if (sandboxOpen || (!run && screen === "menu")) {
          sandboxOpen = false;
          startTutorial();
        }
        break;
      case "start":
      case "sandbox-start":
        if (!run && ["menu", "location"].includes(screen)) {
          run = game.createRun(meta, difficulty, Math.random, selectedHero, selectedLocation, selectedHeat);
          visuals?.preload("explosion");
          visuals?.preload("slam");
          if (selectedHero === "druid") {
            visuals?.preload("summon");
            visuals?.preload("natureShot");
          }
          if (action === "sandbox-start") {
            run.phase = "pause";
            run.unlockedGods = { ignis: true, nerea: true, terra: true, zephyr: true, frost: true, volt: true };
            sandboxOpen = true;
            sandboxGodMode = true;
          }
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        }
        break;
      case "sandbox-open":
        if (run && ["playing", "pause"].includes(run.phase)) {
          run.phase = "pause";
          sandboxOpen = true;
          pauseSub = null;
        }
        break;
      case "sb-resume":
        if (run) {
          sandboxOpen = false;
          run.phase = "playing";
        }
        break;
      case "sb-godmode":
        sandboxGodMode = !sandboxGodMode;
        break;
      case "sb-level":
        if (run) {
          sandboxOpen = false;
          run.phase = "playing";
          run.xp = run.goal;
          game.advance(run, 0.016, { x: 0, y: 0 }, viewport());
        }
        break;
      case "sb-hit-self":
        if (run) {
          sandboxOpen = false;
          sandboxGodMode = false;
          run.phase = "playing";
          const p = run.player;
          p.hp = Math.max(1, p.hp - 25);
          p.hitAt = run.elapsed;
          p.lastDamage = 25;
        }
        break;
      case "sb-skeletons":
        if (run) {
          const p = run.player;
          for (let i = 0; i < 15; i++) {
            const a = (i / 15) * Math.PI * 2;
            const r = 44 + (i % 3) * 18;
            const sx = p.x + Math.cos(a) * r, sy = p.y + Math.sin(a) * r;
            const spot = game.canStand(sx, sy, 10, run.location.tiles) ? { x: sx, y: sy } : { x: p.x, y: p.y };
            run.skeletons.push({ ...spot, radius: 10, expires: run.elapsed + 14, nextAttack: run.elapsed + .25, facing: Math.cos(a) < 0 ? -1 : 1 });
          }
        }
        break;
      case "sb-wave":
        if (run && value) {
          const w = Math.max(1, Math.min(5, Number(value) || 1));
          run.wave = w;
          run.elapsed = Math.max(run.elapsed, ((w - 1) / 5) * run.stage.time + 1);
          run.waveName = ["Разведчики", "Охотники", "Обстрел", "Ковен чащи", "Натиск орды"][w - 1] || run.waveName;
        }
        break;
      case "sb-heat":
        if (run && value !== undefined) {
          const h = Math.max(0, Math.min(5, Number(value) || 0));
          selectedHeat = h;
          run.heat = h;
          run.weather = game.pickWeather(run.location.id, run.difficulty, h);
        }
        break;
      case "sb-heal":
        if (run) {
          run.player.hp = run.player.maxHp;
          run.player.shield = 12;
          run.player.guard = Math.max(run.player.guard, 40);
          run.activeCd = 0;
        }
        break;
      case "sb-weapon":
        if (run && run.weapon < 10) run.weapon++;
        break;
      case "sb-gold":
        meta.gold += 5000;
        save();
        break;
      case "sb-auto":
        if (run && value) {
          const existing = run.auto[value];
          if (existing) existing.level = Math.min(10, existing.level + 1);
          else run.auto[value] = { level: 1, cd: 0 };
        }
        break;
      case "sb-auto-up":
        if (run) {
          for (const state of Object.values(run.auto)) state.level = Math.min(10, state.level + 1);
        }
        break;
      case "sb-clear-auto":
        if (run) {
          run.auto = {};
          run.pantheonFields = [];
        }
        break;
      case "sb-horde":
        if (run) {
          const types = ["slime", "wolf", "golem", "shooter", "bomb", "witch", "spirit", "fairy", "boar", "beetle"];
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            const d = 165 + (i % 3) * 45;
            const sx = run.player.x + Math.cos(a) * d, sy = run.player.y + Math.sin(a) * d;
            if (game.canStand(sx, sy, 18, run.location.tiles)) game.spawnEnemy(run, types[i % types.length], { x: sx, y: sy });
            else game.spawnEnemy(run, types[i % types.length]);
          }
        }
        break;
      case "sb-elite":
        if (run) {
          const sx = run.player.x + 155, sy = run.player.y;
          const pos = game.canStand(sx, sy, 26, run.location.tiles) ? { x: sx, y: sy } : undefined;
          game.spawnEnemy(run, "golem", pos, "elite");
        }
        break;
      case "sb-mini":
        if (run && value) {
          const sx = run.player.x + 185, sy = run.player.y;
          const pos = game.canStand(sx, sy, 36, run.location.tiles) ? { x: sx, y: sy } : undefined;
          game.spawnEnemy(run, value, pos, "mini");
        }
        break;
      case "sb-boss":
        if (run) {
          const sx = run.player.x + 220, sy = run.player.y;
          const pos = game.canStand(sx, sy, 48, run.location.tiles) ? { x: sx, y: sy } : undefined;
          game.spawnEnemy(run, "ent", pos, "final");
        }
        break;
      case "sb-pickups":
        if (run) {
          const kinds = ["heart", "magnet", "hourglass", "bomb", "boots", "rage"];
          kinds.forEach((kind, i) => {
            const a = -2.2 + i * .5;
            const drop = game.PICKUP_DROPS.find(d => d.kind === kind);
            run.pickups.push({
              kind, value: drop?.value ?? 1,
              x: run.player.x + Math.cos(a) * 92,
              y: run.player.y + Math.sin(a) * 68,
            });
          });
        }
        break;
      case "sb-chest":
        if (run) {
          run.chests.push({ kind: value === "final" ? "final" : "mini", x: run.player.x + 88, y: run.player.y });
        }
        break;
      case "sb-clear-foes":
        if (run) {
          run.foes = [];
          run.warnings = [];
          run.shots = [];
        }
        break;
      case "sb-hero":
        if (run && Object.hasOwn(heroes, value)) {
          selectedHero = value;
          const prevAuto = run.auto;
          run = game.createRun(meta, difficulty, Math.random, selectedHero, run.location.id, selectedHeat);
          run.auto = prevAuto;
          run.unlockedGods = { ignis: true, nerea: true, terra: true, zephyr: true, frost: true, volt: true };
          run.phase = "pause";
          sandboxOpen = true;
          visuals?.preload(selectedHero);
          if (selectedHero !== "knight") visuals?.preload(selectedHero + "Active");
          if (selectedHero === "druid") { visuals?.preload("summon"); visuals?.preload("natureShot"); }
        }
        break;
      case "sb-map":
        if (run && Object.hasOwn(game.MAPS, value)) {
          selectedLocation = value;
          const prevAuto = run.auto;
          run = game.createRun(meta, difficulty, Math.random, run.hero, selectedLocation, selectedHeat);
          run.auto = prevAuto;
          run.unlockedGods = { ignis: true, nerea: true, terra: true, zephyr: true, frost: true, volt: true };
          run.phase = "pause";
          sandboxOpen = true;
        }
        break;
      case "sb-weather":
        if (run && Object.hasOwn(game.WEATHERS, value)) {
          run.weather = game.WEATHERS[value];
        }
        break;
      case "settings":
        if (!run) screen = "settings";
        break;
      case "meta": if (!run) screen = "meta"; break;
      case "meta-hero":
        if (!run && screen === "meta" && Object.hasOwn(heroes, value)) selectedHero = value;
        break;
      case "meta-hero-step":
        if (!run && screen === "meta") {
          const i = heroOrder.indexOf(selectedHero);
          selectedHero = heroOrder[(i + Number(value) + heroOrder.length) % heroOrder.length];
        }
        break;
      case "encyclopedia":
        if (run?.phase === "pause") pauseSub = "encyclopedia";
        else if (!run && screen === "menu") screen = "encyclopedia";
        break;
      case "codex-back": pauseSub = null; break;
      case "menu": if (!run || run.claimed || sandboxOpen) menu(); break;
      case "upgrade": {
        if (run || screen !== "meta") break;
        if (value?.startsWith("hero:")) {
          const key = value.slice(5);
          if (!heroUpgradesList.some(([id]) => id === key)) break;
          const lv = heroUpgradeLevel(selectedHero, key);
          const price = heroUpgradeCost(selectedHero, key);
          if (lv >= 10 || !price || meta.gold < price) break;
          meta.gold -= price;
          meta.heroUpgrades ??= {};
          meta.heroUpgrades[selectedHero] ??= { maxHp: 0, damage: 0, haste: 0, armor: 0, speed: 0 };
          meta.heroUpgrades[selectedHero][key] = lv + 1;
          save();
          globalThis.MythfallAudio?.spend?.();
          pollLiveAchievements(true);
          break;
        }
        if (value !== "active" && !globalUpgradesList.some(([id]) => id === value)) break;
        const limit = value === "active" ? 10 : value === "reroll" ? 5 : 10;
        const level = value === "active" ? activeLevel() : meta.upgrades[value];
        const price = value === "active" ? game.ACTIVE_PRICES[level - 1] : costOf(value);
        if (level >= limit || !price || meta.gold < price) break;
        meta.gold -= price;
        if (value === "active" && selectedHero === "knight") meta.active++;
        else if (value === "active") meta.heroActive[selectedHero]++;
        else meta.upgrades[value]++;
        save();
        globalThis.MythfallAudio?.spend?.();
        pollLiveAchievements(true);
        break;
      }
      case "pause": if (run?.phase === "playing") run.phase = "pause"; break;
      case "resume": if (run?.phase === "pause") run.phase = "playing"; break;
      case "quit": if (run && ["pause", "death"].includes(run.phase)) game.finish(run, false); break;
      case "card": if (run) { game.takeCard(run, Number(value)); pollLiveAchievements(true); } break;
      case "reroll": if (run) game.reroll(run); break;
      case "revive": if (run) game.revive(run); break;
      case "chest": if (run) game.closeChest(run); break;
      case "claim":
        if (run?.phase === "result" && !run.claimed) { game.claim(run, meta); save(); menu(); }
        break;
      case "ad-reroll":
        if (!demoMode && run?.phase === "level" && run.adRerolls) { runRewarded("reroll"); return; }
        break;
      case "ad-revive":
        if (!demoMode && run?.phase === "death" && run.adRevives) { runRewarded("revive"); return; }
        break;
      case "ad-gold":
        if (!demoMode && run?.phase === "result" && !run.claimed) { runRewarded("gold"); return; }
        break;
      case "ad-success":
        if (ad === "reroll") game.reroll(run, true);
        if (ad === "revive") game.revive(run, true);
        if (ad === "gold") { game.claim(run, meta, true); save(); }
        ad = null;
        break;
      case "ad-cancel":
      case "ad-error":
        ad = null;
        break;
    }
    if (run?.phase !== "playing") {
      keys.clear();
      resetTouchJoy();
    }
    renderOverlay(true);
    if (action === "codex-back") panel.querySelector('[data-action="encyclopedia"]')?.focus({ preventScroll: true });
    if (action === "hero") panel.querySelector('[data-action="hero"][aria-pressed="true"]')?.focus({ preventScroll: true });
    if (action === "menu" && fromCodex) panel.querySelector('[data-action="encyclopedia"]')?.focus({ preventScroll: true });
  }

  panel.addEventListener("click", event => {
    const target = event.target.closest("button[data-action]");
    if (target) {
      const act = target.dataset.action;
      if (act === "pause-tab" || act === "hero-step" || act === "meta-hero-step") globalThis.MythfallAudio?.uiTab();
      else if (act !== "upgrade") globalThis.MythfallAudio?.uiClick();
      dispatch(act, target.dataset.value);
    }
  });
  function applyAudioInput(target, rebuild) {
    const audioKey = target?.dataset?.audio;
    if (!audioKey || !globalThis.MythfallAudio) return false;
    if (audioKey === "enabled") globalThis.MythfallAudio.setEnabled(target.checked);
    else if (audioKey === "musicEnabled") globalThis.MythfallAudio.setMusicEnabled(target.checked);
    else if (audioKey === "volume" || audioKey === "musicVolume") {
      const pct = Math.round(Number(target.value) / 25) * 25;
      if (audioKey === "volume") globalThis.MythfallAudio.setVolume(pct / 100);
      else globalThis.MythfallAudio.setMusicVolume(pct / 100);
      const valEl = panel.querySelector('[data-audio-val="' + audioKey + '"]');
      if (valEl) valEl.textContent = pct + "%";
      const box = target.closest(".audio-slider-box");
      if (box) {
        for (const btn of box.querySelectorAll(".audio-tick")) {
          btn.classList.toggle("active", btn.dataset.value === audioKey + ":" + pct);
        }
      }
      if (rebuild) globalThis.MythfallAudio.uiClick();
      return true;
    }
    if (rebuild) {
      globalThis.MythfallAudio.uiClick();
      renderOverlay(true);
    }
    return true;
  }
  panel.addEventListener("input", event => {
    if (applyAudioInput(event.target, false)) return;
  });
  panel.addEventListener("change", event => {
    if (applyAudioInput(event.target, true)) return;
    const setting=event.target.dataset.graphic;
    if(setting) {
      graphics[setting]=setting==="quality"?event.target.value:event.target.checked;
      try { localStorage.setItem(graphicsKey,JSON.stringify(graphics)); } catch { /* Session only. */ }
      resize();
      return;
    }
    if (event.target.matches?.("[data-heat-slider]")) {
      selectedHeat = Math.max(0, Math.min(5, Number(event.target.value) || 0));
      renderOverlay(true);
      panel.querySelector("[data-heat-slider]")?.focus({ preventScroll: true });
      return;
    }
  });

  window.addEventListener("keydown", event => {
    if(event.code==="F3") {
      event.preventDefault();
      debugDepth=!debugDepth;
      return;
    }
    if (event.code === "Tab" && tutorial && run?.phase === "playing") {
      event.preventDefault();
      finishTutorial(true);
      return;
    }
    if (stand && event.code === "F2" && run && ["playing", "pause"].includes(run.phase)) {
      event.preventDefault();
      dispatch(sandboxOpen ? "sb-resume" : "sandbox-open");
      return;
    }
    if (sandboxOpen && event.code === "Escape") {
      event.preventDefault();
      dispatch("sb-resume");
      return;
    }
    if (pauseSub && event.code === "Escape") {
      event.preventDefault();
      dispatch("codex-back");
      return;
    }
    if (!run && screen === "hero") {
      if (event.code === "ArrowLeft" || event.code === "KeyA") { event.preventDefault(); dispatch("hero-step", -1); return; }
      if (event.code === "ArrowRight" || event.code === "KeyD") { event.preventDefault(); dispatch("hero-step", 1); return; }
      if (event.code === "Escape") { event.preventDefault(); dispatch("menu"); return; }
    }
    if (!run && screen === "location" && event.code === "Escape") {
      event.preventDefault();
      dispatch("flow-hero");
      return;
    }
    if (!run && ["records", "encyclopedia", "settings", "meta", "shop"].includes(screen) && event.code === "Escape") {
      event.preventDefault();
      dispatch("menu");
      return;
    }
    if (!run || event.altKey || event.ctrlKey || event.metaKey) return;
    const code = event.code;
    const movement = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    if (run.phase === "playing" && movement.includes(code)) {
      event.preventDefault();
      keys.add(code);
    }
    if (event.repeat) return;
    if (code === "Escape") {
      if (ad) dispatch("ad-cancel");
      else if (run.phase === "playing") dispatch("pause");
      else if (run.phase === "pause") dispatch("resume");
    }
    if (code === "Space" && run.phase === "playing") {
      event.preventDefault();
      game.activate(run);
    }
    if (!ad && run.phase === "level" && /^Digit[123]$/.test(code)) {
      event.preventDefault();
      dispatch("card", Number(code.at(-1)) - 1);
    }
  });
  window.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("blur", () => {
    keys.clear();
    resetTouchJoy();
    if (run?.phase === "playing") dispatch("pause");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      keys.clear();
      resetTouchJoy();
      if (run?.phase === "playing") dispatch("pause");
    }
  });

  function canvasTouchPoint(touch) {
    const rect = canvas.getBoundingClientRect();
    return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }
  function hitCircle(pt, btn) {
    return !!btn && Math.hypot(pt.x - btn.x, pt.y - btn.y) <= btn.r;
  }
  canvas.addEventListener("touchstart", event => {
    if (!run || run.phase !== "playing" || ad) return;
    event.preventDefault();
    for (const touch of event.changedTouches) {
      const pt = canvasTouchPoint(touch);
      if (hitCircle(pt, hudHitboxes.pauseBtn)) {
        globalThis.MythfallAudio?.uiClick();
        dispatch("pause");
        return;
      }
      if (hitCircle(pt, hudHitboxes.activeBtn)) {
        game.activate(run);
        continue;
      }
      if (!touchJoy.active) {
        touchJoy.active = true;
        touchJoy.id = touch.identifier;
        touchJoy.ox = touchJoy.kx = pt.x;
        touchJoy.oy = touchJoy.ky = pt.y;
        touchJoy.vx = 0;
        touchJoy.vy = 0;
      }
    }
  }, { passive: false });
  canvas.addEventListener("touchmove", event => {
    if (!touchJoy.active || !run || run.phase !== "playing" || ad) return;
    for (const touch of event.changedTouches) {
      if (touch.identifier !== touchJoy.id) continue;
      event.preventDefault();
      const pt = canvasTouchPoint(touch);
      const dx = pt.x - touchJoy.ox;
      const dy = pt.y - touchJoy.oy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, touchJoy.maxR);
      if (dist > 0.001) {
        touchJoy.kx = touchJoy.ox + (dx / dist) * clamped;
        touchJoy.ky = touchJoy.oy + (dy / dist) * clamped;
      } else {
        touchJoy.kx = touchJoy.ox;
        touchJoy.ky = touchJoy.oy;
      }
      if (dist < 7) {
        touchJoy.vx = 0;
        touchJoy.vy = 0;
      } else {
        const mag = Math.min(1, dist / touchJoy.maxR);
        touchJoy.vx = (dx / dist) * mag;
        touchJoy.vy = (dy / dist) * mag;
      }
    }
  }, { passive: false });
  const endTouch = event => {
    if (!touchJoy.active) return;
    for (const touch of event.changedTouches) {
      if (touch.identifier === touchJoy.id) {
        resetTouchJoy();
        break;
      }
    }
  };
  canvas.addEventListener("touchend", endTouch, { passive: true });
  canvas.addEventListener("touchcancel", endTouch, { passive: true });

  function resize() {
    display.width = canvas.clientWidth;
    display.height = canvas.clientHeight;
    const maxRatio = graphics.quality === "low" ? 1 : (isTouch || display.width < 680 ? 1.5 : 2);
    display.ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
    // Portrait phones get a wider horizontal framing so threats from left/right remain readable.
    if (display.width < display.height) {
      display.scale = Math.max(.68, Math.min(1.05, (Math.min(display.width * 1.35, display.height) / 685) * graphics.zoom));
    } else {
      display.scale = Math.max(.74, Math.min(1.38, (display.height / 685) * graphics.zoom));
    }
    canvas.width = Math.round(display.width * display.ratio);
    canvas.height = Math.round(display.height * display.ratio);
  }

  function viewport(p = run?.player ?? game.MAPS[selectedLocation].spawn) {
    const sc = activeScale();
    const width = display.width / sc;
    const height = display.height / sc;
    return {
      width, height,
      x: width < game.WORLD.width ? Math.max(0, Math.min(game.WORLD.width - width, p.x - width / 2)) : (game.WORLD.width - width) / 2,
      y: height < game.WORLD.height ? Math.max(0, Math.min(game.WORLD.height - height, p.y - height / 2)) : (game.WORLD.height - height) / 2,
    };
  }

  function circle(x, y, radius, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
  }

  function text(value, x, y, color = "#f0f3ea", size = 14, align = "left", outline=false) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = "600 " + size + "px system-ui, sans-serif";
    if(outline) ctx.strokeText(value,x,y);
    ctx.fillText(value, x, y);
  }

  function bar(x, y, width, height, amount, color) {
    ctx.fillStyle = "#131a16";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, amount)), height);
  }

  const unitColors = { mob: "#a1b29a", elite: "#bc94e0", mini: "#df9c62", final: "#de7169" };
  const codes = { slime: "", wolf: "В", golem: "Г", shooter: "С", bomb: "Б", witch: "П", spirit: "+", fairy: "Л", boar: "Р", beetle: "", king: "К", alpha: "А", colossus: "Г", ent: "Э" };
  const xpColors = { 1: "#85c490", 5: "#83aee2", 25: "#bc9ae4", 100: "#d97f7b", 500: "#edcb72" };

  function arena(view) {
    const location = run?.location ?? game.MAPS[selectedLocation];
    if (visuals?.arena(ctx, view, run?.elapsed ?? 0, location, !!run)) return;
    const { TILE, COLS, ROWS } = game;
    const left = Math.max(0, Math.floor(view.x / TILE));
    const top = Math.max(0, Math.floor(view.y / TILE));
    const right = Math.min(COLS, Math.ceil((view.x + view.width) / TILE));
    const bottom = Math.min(ROWS, Math.ceil((view.y + view.height) / TILE));
    for (let row = top; row < bottom; row++) {
      for (let col = left; col < right; col++) {
        const open = location.tiles[row * COLS + col];
        ctx.fillStyle = location.id === "sky" ? (open ? "#809759" : "#81bbde") :
          location.id === "fire" ? (open ? "#b87844" : "#3a1c1a") : (open ? "#2a362c" : "#18201b");
        ctx.fillRect(col * TILE, row * TILE, TILE + .2, TILE + .2);
        if (open) {
          ctx.fillStyle = "#334134";
          ctx.fillRect(col * TILE + 23, row * TILE + 23, 2, 2);
        }
      }
    }
  }

  function drawFlash(effect, anchor) {
    if(effect.impactY !== undefined && !graphics.reduced && effect.max-effect.ttl < .105) {
      // The spark stays at the contact point while the number travels.
      const k=(effect.max-effect.ttl)/.105;
      const radius=(effect.crit?11:5)*(1-k);
      ctx.save();
      ctx.translate(effect.x,effect.impactY);
      ctx.rotate(effect.crit?.3:-.42);
      ctx.fillStyle=effect.crit?"#ffdb68":"#fff7d9";
      ctx.beginPath();
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, r=i%2?radius*.27:radius;
        ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      ctx.fill();
      ctx.restore();
    }
    if(effect.text && !graphics.numbers && /^[+-]?\d/.test(effect.text)) return;
    const dim=graphics.reduced && !effect.text && !effect.artZone && !effect.artDeath;
    ctx.globalAlpha = Math.min(1, effect.ttl / effect.max * 1.5)*(dim?.52:1);
    if (effect.text) {
      ctx.save();
      const progress=1-effect.ttl/effect.max;
      const isCrit=!!effect.crit;
      const isDodge=effect.text==="Уклон" || effect.text==="Уклон!";
      const isHurt=effect.text.startsWith("-");
      const isHeal=effect.text.startsWith("+");
      const pop=isCrit?(progress<.18?1+.42*Math.sin(progress/.18*Math.PI):1):1;
      const label=isCrit&&!effect.text.endsWith("!")?effect.text+"!":effect.text;
      const color=isCrit?"#ffd84d":isDodge?"#8ceeff":isHurt?"#ff695e":isHeal?"#7dffad":effect.color;
      const sz=Math.round((isCrit?22:isHurt?17:15)*pop);
      ctx.strokeStyle=isCrit?"#381608":"#1a1224";
      ctx.lineWidth=isCrit?4.2:3;
      ctx.lineJoin="round";
      const lane=effect.lane??0;
      const arc=Math.sqrt(progress);
      let x=effect.x+lane*(4+arc*9);
      const y=effect.y-24-arc*(isCrit?46:30)-Math.abs(lane)*3;
      if(effect.impactY!==undefined && run.beacon>0 && Math.abs(x-anchor.x)<36 && Math.abs(y-anchor.y+44)<42)
        x+= (x<anchor.x?-1:1)*(36-Math.abs(x-anchor.x)+Math.abs(lane)*6)*run.beacon;
      text(label,x,y,color,sz,"center",true);
      ctx.restore();
    } else if (!visuals?.effect(ctx, effect, anchor)) {
      if (effect.arc !== undefined) {
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius, effect.arc - 1.45, effect.arc + 1.45);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        circle(effect.x, effect.y, effect.radius, null, effect.color, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  let debugDepth=false;
  const experiencePulse=new WeakMap();
  function drawExperience(anchor) {
    const value=run.xp, last=experiencePulse.get(run);
    if(!last || last.value!==value) {
      experiencePulse.set(run,{value,start:value>0 && last?run.elapsed:-1});
    }
    const age=run.elapsed-experiencePulse.get(run).start;
    if(age>=.26 || graphics.reduced) return;
    ctx.save();
    ctx.globalAlpha=1-age/.26;
    for(let i=0;i<6;i++) {
      const angle=i*Math.PI/3+age;
      const r=10+age*61;
      circle(anchor.x+Math.cos(angle)*r,anchor.y-10+Math.sin(angle)*r*.48-48*age,2,"#acffde");
    }
    ctx.restore();
  }
  function worldObjects(view, presentation) {
    const p = run.player;
    const anchor = presentation?.player ?? p;
    const threats=[];
    let close=0;
    const visible=(item,margin)=>item.x>=view.x-margin && item.x<=view.x+view.width+margin &&
      item.y>=view.y-margin && item.y<=view.y+view.height+margin;
    const queue=[];
    queue.push({actor:p,pose:anchor,depth:anchor.y});
    if(run.summon && visible(run.summon,run.summon.radius*5+42)){
      const pose=visuals?.renderPosition(run.summon,run.elapsed,presentation.dt);
      queue.push({actor:run.summon,pose,depth:pose?.y??run.summon.y});
    }
    for(const actor of run.foes) {
      const d2=(actor.x-anchor.x)**2+(actor.y-anchor.y)**2;
      if(actor.kind==="final" || actor.kind==="mini" || d2<4096) threats.push(actor);
      if(d2<180**2) close++;
      if(!visible(actor,actor.radius*5+42)) continue;
      const pose=visuals?.renderPosition(actor,run.elapsed,presentation.dt);
      queue.push({actor,pose,depth:pose?.y??actor.y});
    }
    const beaconTarget=close>=6 || threats.some(e=>(e.x-anchor.x)**2+(e.y-anchor.y)**2<45**2)?1:0;
    const previousBeacon=run.beacon??0;
    run.beacon=previousBeacon+(beaconTarget-previousBeacon)*Math.min(1,presentation.dt*14);
    if(run.beacon<.01) run.beacon=0;
    const visProps = visuals?.visibleProps(run.location,view)??[];
    for(const prop of visProps) {
      visuals.fadeProp(prop,anchor,presentation.dt,run.warnings,threats);
      queue.push({prop,depth:prop.depth});
    }
    shaders?.updateMicroAnimations(run, anchor, presentation.dt, graphics.quality);
    for(const item of run.pickups) if(visible(item,40)) queue.push({item,depth:item.y});
    for(const chest of run.chests) if(visible(chest,64)) queue.push({chest,depth:chest.y});
    for(const sk of run.skeletons) if(visible(sk,60)) {
      visuals?.shadow(ctx,sk,10,"skeleton");
      queue.push({sk,depth:sk.y});
    }
    for(const entry of queue) {
      if(entry.actor && entry.actor.hp>0) {
        if (shaders?.castShadow) shaders.castShadow(ctx, entry.pose.x, entry.pose.y, entry.actor.radius, entry.actor.type, run.location?.id);
        else visuals?.shadow(ctx,entry.pose,entry.actor.radius,entry.actor.type);
        if (entry.actor.kind === "mini" || entry.actor.kind === "final") {
          shaders?.bossUnder(ctx, entry.actor, entry.pose, run.elapsed, graphics.quality);
        }
      }
    }
    shaders?.drawMicroParticles(ctx);
    for (const zone of run.warnings) {
      circle(zone.x,zone.y,zone.radius,"#96153e42","#6b1431",5);
      circle(zone.x,zone.y,zone.radius,null,"#ff7254",3);
      circle(zone.x, zone.y, zone.radius * (1 - zone.ttl / zone.max), "#d23d385c");
    }
    const swing = run.flashes.findLast(effect => effect.arc !== undefined);
    const hit = run.flashes.some(effect => effect.text?.startsWith("-"));
    ctx.save();
    ctx.globalAlpha=graphics.reduced?.52:1-.09*run.beacon;
    for (const field of run.pantheonFields) visuals?.pantheonPresence(ctx, field, anchor, run.elapsed);
    ctx.restore();
    for (const effect of run.flashes) {
      if (effect.ground) drawFlash(effect, anchor);
    }
    if (p.hp > 0) visuals?.pickupAuras(ctx, run, anchor);
    const bastion=run.hero==="knight" && run.activeLeft>0;
    if (bastion) visuals?.bastion(ctx, anchor, "back", run.elapsed);
    if (run.hero==="berserker" && run.activeLeft>0) visuals?.rageAura(ctx,anchor,run.elapsed);
    for (const {actor:enemy,pose,prop,item,chest,sk} of queue.sort((a,b)=>a.depth-b.depth)) {
      if(sk) {
        if(!visuals?.skeleton(ctx,sk,run.elapsed)) circle(sk.x,sk.y,8,"#d8f7e6","#1a2822",1.5);
        continue;
      }
      if(prop) {
        visuals.drawProp(ctx,prop,run.elapsed,debugDepth);
        continue;
      }
      if (item) {
        visuals?.pickupGlow(ctx, item, run.elapsed);
        if (visuals?.object(ctx, item, run.elapsed)) continue;
        const frame = pickupImage.naturalWidth && pickupAtlas?.frames["pickup_" + item.kind];
        if (frame) {
          ctx.drawImage(pickupImage, frame.x, frame.y, frame.width, frame.height, item.x - 12, item.y - 17, 24, 24);
          continue;
        }
        const color = item.kind === "gold" ? "#e9c268" : item.kind === "heart" ? "#eb8c96" :
          item.kind === "hourglass" ? "#b8e3ff" : xpColors[item.value] ?? "#8dc499";
        circle(item.x, item.y, item.kind === "xp" ? 3.8 : 5, color);
        continue;
      }
      if (chest) {
        visuals?.chestBeacon?.(ctx, chest, run.elapsed);
        if (visuals?.object(ctx, chest, run.elapsed)) continue;
        ctx.fillStyle = "#433820";
        ctx.strokeStyle = "#edc16b";
        ctx.lineWidth = 2;
        ctx.fillRect(chest.x - 12, chest.y - 8, 24, 16);
        ctx.strokeRect(chest.x - 12, chest.y - 8, 24, 16);
        text("Сундук", chest.x, chest.y - 13, "#f2d394", 13, "center");
        continue;
      }
  

      if (enemy === p) {
        if (p.guard > 0) circle(anchor.x, anchor.y, p.radius + 9, null, "#9cd6ee", 2);
        if (p.shield > 0 && !bastion && p.hp > 0) {
          if (visuals?.shieldDome) visuals.shieldDome(ctx, anchor, p.radius, run.elapsed);
          else circle(anchor.x, anchor.y, p.radius + 6, null, "#cad5da", 2);
        }
        if (!visuals?.unit(ctx, p, anchor, run.elapsed, run.hero, swing, run.activeLeft > 0, hit, deathAge)) {
          circle(anchor.x, anchor.y, p.radius, "#e8ecdf", "#111713", 2);
          text("Р", anchor.x, anchor.y + 4, "#273025", 13, "center");
        }
        continue;
      }
      if (enemy === run.summon) {
        if (!visuals?.unit(ctx, enemy, pose, run.elapsed, "summon")) circle(enemy.x, enemy.y, enemy.radius, "#9ac57a");
        continue;
      }
      const color = unitColors[enemy.kind];
      if (!visuals?.unit(ctx, enemy, pose, run.elapsed, enemy.type)) {
        circle(enemy.x, enemy.y, enemy.radius, enemy.hit > 0 ? "#eef0db" : color, "#162019", 1.6);
        if (codes[enemy.type]) text(codes[enemy.type], enemy.x, enemy.y + 4, "#20251e", enemy.radius > 20 ? 19 : 12, "center");
      }
      if (enemy.kind === "mini" || enemy.kind === "final") {
        shaders?.bossOver(ctx, enemy, pose, run.elapsed, graphics.quality);
      }
      visuals?.statusOverlay?.(ctx, enemy, pose, run.elapsed);
    }
    for (const enemy of run.foes) {
      if (enemy.kind === "mini" || enemy.kind === "elite") {
        const top = enemy.y - (enemy.kind === "mini" ? 92 : 56);
        bar(enemy.x - enemy.radius, top, enemy.radius * 2, 4, enemy.hp / enemy.maxHp, unitColors[enemy.kind]);
      }
    }
    hudRenderer?.drawHeroDamageBar(ctx, run, anchor);
    if(debugDepth) for(const {actor,pose,depth} of queue) {
      if(!actor) continue;
      circle(actor.x,actor.y,actor.radius,null,"#ff5151",1);
      circle(pose.x,pose.y,3,"#fff");
      text(Math.round(depth),pose.x,pose.y+16,"#251b34",12,"center");
    }
    drawExperience(anchor);
    for (const shot of run.shots) if (!visuals?.shot(ctx, shot, run.elapsed)) circle(shot.x, shot.y, 4, "#f1a294");
    for (const shot of run.friendlyShots) if (!visuals?.friendlyShot(ctx, shot, run.elapsed)) circle(shot.x, shot.y, 4, "#dce6a0");
    for (const effect of run.heroEffects) visuals?.heroEffect(ctx, effect, run.elapsed);
    if (bastion && !visuals?.bastion(ctx, anchor, "front", run.elapsed)) {
      circle(anchor.x, anchor.y, p.radius + 6, null, "#f8db88", 2);
    }
    for (const effect of run.flashes) {
      if (!effect.ground && !effect.text && visible(effect,effect.radius+180)) drawFlash(effect, anchor);
    }
    visuals?.godPhantoms?.(ctx, run, anchor, run.elapsed);
    for(const zone of run.warnings) {
      ctx.beginPath();
      ctx.arc(zone.x,zone.y,zone.radius,-Math.PI/2,Math.PI*(1.5-2*zone.ttl/zone.max));
      ctx.lineWidth=3;
      ctx.strokeStyle="#ffe0a2";
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle="#241d35";
      ctx.lineWidth=3;
      ctx.lineJoin="round";
      text(zone.label,zone.x,zone.y-zone.radius-6,"#fff0df",14,"center",true);
      ctx.restore();
    }
    for (const effect of run.flashes) {
      if (effect.text && visible(effect,80)) drawFlash(effect, anchor);
    }
    // Keep the marker visible through the crowd, without covering the sprite.
    if (p.hp>0 && run.beacon>0) {
      ctx.save();
      ctx.globalAlpha=run.beacon;
      ctx.translate(anchor.x,anchor.y-62+(graphics.reduced?0:Math.sin(run.elapsed*5)*1.8));
      ctx.beginPath();
      ctx.moveTo(-9,-5); ctx.lineTo(0,-2); ctx.lineTo(9,-5);
      ctx.lineTo(0,7); ctx.closePath();
      ctx.strokeStyle="#251934"; ctx.lineWidth=4; ctx.lineJoin="round"; ctx.stroke();
      ctx.fillStyle="#ffcc47"; ctx.fill();
      ctx.fillStyle="#fff6c4"; ctx.fillRect(-2,-4,4,5);
      ctx.restore();
    }
    return visProps;
  }

  function hud() {
    const boxes = hudRenderer?.render({
      ctx, display, run, game, tutorial, heroes, uiAtlases,
      circle, text, clock, hudIcon, touchJoy, isTouch,
    });
    if (boxes) hudHitboxes = boxes;
  }

  function atmosphere(view) {
    if(run.location.id!=="sky" || graphics.quality!=="high") return;
    const {x,y,width,height}=view;
    const haze=ctx.createLinearGradient(x,y,x+width,y+height);
    haze.addColorStop(0,"#ffedb513");
    haze.addColorStop(.53,"#eefaff00");
    haze.addColorStop(1,"#7da0e81f");
    ctx.fillStyle=haze;
    ctx.fillRect(x,y,width,height);
    if(graphics.reduced) return;
    for(let i=0;i<48;i++) {
      const px=(i*521+run.elapsed*9)%game.WORLD.width;
      const py=(i*271+12*Math.sin(i+run.elapsed*.7))%game.WORLD.height;
      if(px>x && px<x+width && py>y && py<y+height) circle(px,py,1.4,"#fffacf99");
    }
  }

  function render(view, presentation) {
    const { width, height, ratio } = display;
    const scale = activeScale();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#151b17";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-view.x, -view.y);
    if(graphics.shake && run) {
      const impact=run.flashes.find(e=>(e.artZone && e.radius>=70) || (e.text?.startsWith("-") && e.ttl/e.max>.65) || (e.crit && e.ttl/e.max>.82));
      if(impact) {
        const amp=impact.artZone?2.5:impact.crit?1.5:2.2;
        ctx.translate(Math.cos(run.elapsed*117)*amp*.6,Math.sin(run.elapsed*93)*amp*impact.ttl/impact.max);
      }
    }
    arena(view);
    let visProps = [];
    if (run) {
      visProps = worldObjects(view,presentation) ?? [];
      atmosphere(view);
    }
    ctx.restore();
    if (run) {
      shaders?.applyWorldLighting(ctx, run, presentation?.player ?? run.player, view, scale, width, height, visProps, run.elapsed, graphics.quality);
      if (cameraZoom > 1.02) {
        const focus = Math.max(0, Math.min(1, (cameraZoom - 1) / (TUTORIAL_STAGE1_ZOOM - 1)));
        const anchor = presentation?.player ?? run.player;
        const sx = (anchor.x - view.x) * scale;
        const sy = (anchor.y - view.y) * scale;
        const minSide = Math.min(width, height);
        const mask = ctx.createRadialGradient(sx, sy, minSide * 0.36, sx, sy, minSide * 0.85);
        mask.addColorStop(0, "rgba(10, 9, 14, 0)");
        mask.addColorStop(1, `rgba(8, 7, 12, ${(focus * 0.24).toFixed(3)})`);
        ctx.fillStyle = mask;
        ctx.fillRect(0, 0, width, height);
      }
      hud();
    }
  }

  let previous = 0;
  let accumulator = 0;
  function tick(now) {
    const frameDelta = previous ? Math.min(.09, (now - previous) / 1000) : 0;
    accumulator += frameDelta;
    previous = now;
    // Never spend a long frame replaying an unbounded backlog of simulation steps.
    // Cap catch-up to 3 steps to prevent lag death-spirals on slower mobile GPUs.
    accumulator = Math.min(accumulator, FIXED_STEP * 3);
    const view = viewport();
    while (accumulator >= FIXED_STEP) {
      accumulator -= FIXED_STEP;
      if (!run || run.phase !== "playing" || ad) continue;
      const down = (...list) => list.some(code => keys.has(code));
      let ix = Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft"));
      let iy = Number(down("KeyS", "ArrowDown")) - Number(down("KeyW", "ArrowUp"));
      if (touchJoy.active) {
        ix += touchJoy.vx;
        iy += touchJoy.vy;
      }
      const imag = Math.hypot(ix, iy);
      if (imag > 1) { ix /= imag; iy /= imag; }
      game.advance(run, FIXED_STEP, { x: ix, y: iy }, view);
      if (tutorial) updateTutorial(FIXED_STEP);
      if (stand && sandboxGodMode && run.player) {
        run.player.hp = run.player.maxHp;
        run.player.deathAt = undefined;
      }
    }
    if (run?.player.deathAt !== undefined) {
      deathStarted ??= now;
      deathAge = (now - deathStarted) / 1000;
    } else {
      deathStarted = null;
      deathAge = null;
    }
    renderOverlay();
    if (run?.phase === "playing" && !ad) pollLiveAchievements(false);
    const chest = run?.phase === "chest" ? panel.querySelector(".chest-preview") : null;
    if (chest) visuals?.chestPanel(chest, run.reward.end, (now - chestShownAt) / 1000);
    const dt = run?.phase === "playing" && !ad ? Math.min(.05, frameDelta) : 0;
    const targetZoom = tutorial ? TUTORIAL_STAGE1_ZOOM : 1;
    if (Math.abs(cameraZoom - targetZoom) > 0.003) {
      cameraZoom += (targetZoom - cameraZoom) * Math.min(1, frameDelta * 2.2);
    } else {
      cameraZoom = targetZoom;
    }
    const player = run && visuals?.renderPosition(run.player, run.elapsed, deathAge === null ? dt : Math.min(.05, frameDelta));
    render(viewport(player || undefined), { player, dt });
    requestAnimationFrame(tick);
  }

  function bootPreload() {
    const loader = document.getElementById("boot-loader");
    const fill = document.getElementById("boot-bar-fill");
    const label = document.getElementById("boot-label");
    if (!loader) return;
    const urls = [
      "../public/assets/ui/ui_menu_bg_artifact.webp",
      "../public/assets/ui/ui_menu_bg_sanctuary.webp",
      "../public/assets/ui/ui_menu_bg_realms.webp",
      "../public/assets/icons/ui_menu_32bit_v01.webp",
      "../public/assets/icons/ui_achievements_32bit_v01.webp",
      "../public/assets/icons/ui_icons_prototype_v01.webp",
      "../public/assets/portraits/ui_hero_portraits_v01.webp",
      "../public/assets/portraits/ui_god_portraits_v01.webp",
      "../public/assets/portraits/ui_premium_portraits_v01.webp",
      "../public/assets/tiles/forest_terrain_tiles_v01.webp",
      "../public/assets/atlases/hero_knight_v01.webp",
    ];
    let doneCount = 0;
    let finished = false;
    const finishBoot = () => {
      if (finished) return;
      finished = true;
      if (fill) fill.style.width = "100%";
      if (label) label.textContent = "Готово · 100%";
      pikabu?.gameStarted();
      setTimeout(() => {
        loader.classList.add("done");
        setTimeout(() => loader.remove(), 380);
      }, 120);
    };
    const step = () => {
      doneCount++;
      const pct = Math.min(100, Math.round(doneCount * 100 / urls.length));
      if (fill) fill.style.width = pct + "%";
      if (label) label.textContent = "Загрузка мира… " + pct + "%";
      if (doneCount >= urls.length) finishBoot();
    };
    for (const url of urls) {
      const img = new Image();
      img.onload = step;
      img.onerror = step;
      img.src = url;
    }
    setTimeout(finishBoot, 2200);
  }

  globalThis.__mythfallMobileDebug = () => run ? ({
    x: run.player.x,
    y: run.player.y,
    phase: run.phase,
    activeLeft: run.activeLeft,
    activeCd: run.activeCd,
    activeBtn: hudHitboxes.activeBtn,
    pauseBtn: hudHitboxes.pauseBtn,
    joyActive: touchJoy.active,
  }) : null;

  if (!stand && pikabu) {
    pikabu.init({
      onCloudData(cloud) {
        meta = pikabu.mergeProfile(meta, cloud, game);
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch {}
        difficulty = Math.min(difficulty, meta.difficulty);
        renderOverlay(true);
      },
      onCatalog() {
        renderOverlay(true);
      },
      onPurchases(ids, authoritative = false) {
        if (authoritative) {
          meta.noAds = false;
          meta.premiumHeroes = {};
          meta.premiumGods = {};
        }
        let changed = authoritative;
        for (const id of ids) if (applyProduct(id)) changed = true;
        if (changed) {
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch {}
          renderOverlay(true);
        }
      },
      onPauseAudio() {
        keys.clear();
        resetTouchJoy();
        if (run?.phase === "playing") dispatch("pause");
        globalThis.MythfallAudio?.setMode("silent");
      },
      onResumeAudio() {
        renderOverlay(true);
      },
    });
  }

  window.addEventListener("resize", resize);
  resize();
  renderOverlay();
  bootPreload();
  requestAnimationFrame(tick);
})();

