(() => {
  "use strict";

  const APP_VERSION = "0.03";
  const game = globalThis.Mythfall;
  const visuals = globalThis.MythfallVisuals;
  const shaders = globalThis.MythfallShaders;
  const hudRenderer = globalThis.MythfallHud;
  const graphics=visuals.options;
  const graphicsKey="mythfall.visual.v1";
  try {
    const saved=JSON.parse(localStorage.getItem(graphicsKey));
    if(["low","medium","high"].includes(saved?.quality)) graphics.quality=saved.quality;
    for(const key of ["numbers","shake","reduced"]) if(typeof saved?.[key]==="boolean") graphics[key]=saved[key];
  } catch { /* Defaults also work with disabled browser storage. */ }

  function graphicsSettings() {
    const presets=[["low","Низкое"],["medium","Среднее"],["high","Высокое"]];
    const checks=[["numbers","Числа урона и лечения"],["shake","Тряска при сильных ударах"],["reduced","Ослабить эффекты"]];
    return '<details class="graphics"><summary>Графика и эффекты</summary><label>Качество <select data-graphic="quality">'+
      presets.map(([id,name])=>'<option value="'+id+'" '+(graphics.quality===id?'selected':'')+'>'+name+'</option>').join("")+
      '</select></label>'+checks.map(([id,name])=>'<label><input type="checkbox" data-graphic="'+id+'" '+(graphics[id]?'checked':'')+'> '+name+'</label>').join("")+'</details>';
  }
  const atlas = globalThis.MythfallIconAtlas;
  const uiArt = globalThis.MythfallUiArt;
  const uiAtlases = new Map((uiArt?.atlases ?? []).flatMap(sheet =>
    Object.keys(sheet.frames).map(id => [id, sheet])));
  const heroes = game.HEROES;
  const gods = [["ignis", "Игнис"], ["nerea", "Нерея"], ["terra", "Терра"], ["zephyr", "Зефир"]];
  const passiveIcons = Object.fromEntries(game.PASSIVE_CATALOG.map(item => [item.id, item.icon ?? item.id]));
  const iconImage = new Image();
  if (atlas) iconImage.src = "../public/assets/icons/" + atlas.image;
  const pickupAtlas = uiAtlases.get("pickup_hourglass");
  const pickupImage = new Image();
  if (pickupAtlas) pickupImage.src = "../public/assets/" + pickupAtlas.folder + "/" + pickupAtlas.image;
  const actionIcons = {
    start: "play", meta: "upgrades", menu: "back", resume: "play", quit: "quit",
    reroll: "reroll_free", "ad-reroll": "reroll_rewarded", revive: "revive",
    "ad-revive": "revive_rewarded", chest: "chest", claim: "gold", "ad-gold": "reward_double",
    "ad-success": "success", "ad-cancel": "cancel", "ad-error": "error",
  };
  const canvas = document.getElementById("field");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const panel = document.getElementById("panel");
  const keys = new Set();
  const SAVE_KEY = "mythfall.prototype.v1";
  const FIXED_STEP = 1 / 60;
  const upgrades = {
    maxHp: ["Здоровье", "+5% максимального HP"], damage: ["Урон", "+3% урона"],
    haste: ["Скорость атаки", "+2% скорости атаки"], speed: ["Движение", "+2% скорости движения"],
    luck: ["Удача", "+5% удачи"], xp: ["Опыт", "+3% XP"], armor: ["Броня", "+1 к броне"],
    magnet: ["Сбор", "+5% радиуса сбора"], gold: ["Золото", "+5% золота"], cooldown: ["Перезарядка", "−1% CD активки"],
    reroll: ["Реролл", "+1 обновление карточек за забег"],
  };
  const display = { width: 0, height: 0, scale: 1, ratio: 1 };
  let storageAvailable = true;
  let meta;
  try {
    meta = game.restore(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null"));
  } catch {
    meta = game.profile();
    storageAvailable = false;
  }
  let run = null;
  let screen = "menu";
  let readingRunCodex = false;
  let sandboxOpen = false;
  let sandboxGodMode = false;
  let pauseTab = "build";
  let unlockAll = false;
  let tutorial = null;
  const TUTORIAL_KEY = "mythfall.tutorial.v1";
  const isTutorialDone = () => { try { return localStorage.getItem(TUTORIAL_KEY) === "done"; } catch { return false; } };
  const markTutorialDone = () => { try { localStorage.setItem(TUTORIAL_KEY, "done"); } catch {} };
  const heroOrder = ["knight", "archer", "mage", "druid"];
  const heroUnlocks = {
    knight: { check: () => true, text: "Открыт сразу" },
    archer: { check: m => m.kills >= 1000, text: "1 000 убийств" },
    mage: { check: m => m.wins >= 1, text: "Первая победа" },
    druid: { check: m => m.wins >= 3, text: "3 победы" },
  };
  const isHeroUnlocked = id => unlockAll || (heroUnlocks[id]?.check(meta) ?? true);
  const locationMeta = {
    forest: { cover: "../references/approved_forest_map.png", boss: "Древний энт", desc: "Босс: Древний энт" },
    fire: { cover: "../assets/source/biomes/fire/fire_concept_map_v01.png", boss: "Огненный титан", desc: "Босс: Огненный титан" },
    sky: { cover: "../assets/source/biomes/sky/sky_concept_map_v01.png", boss: "Древний энт", desc: "Босс: Древний энт · бонусная арена" },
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

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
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
    return '<i class="' + className + '" aria-hidden="true" data-icon="' + displayId + '"' +
      (title ? ' title="' + title + '"' : "") + ' style="background-image:url(' + path +
      ');background-size:' + size + ';background-position:' + x + "% " + y + '%"></i>';
  }

  function icon(id, title) {
    return art(id, "ui-icon", title);
  }

  function godBadge(item) {
    const name = game.AUTO.find(attack => attack.id === item.id)?.god;
    const god = gods.find(([, title]) => title === name);
    return god ? '<span class="god-badge">' + art("god_" + god[0] + "_portrait", "ui-portrait") +
      icon("god_" + god[0] + "_emblem") + god[1] + "</span>" : "";
  }

  function rewardDetail(item) {
    const god = game.AUTO.find(attack => attack.id === item.id)?.god;
    const prefix = god && god + " · ";
    if (!prefix || !item.detail.startsWith(prefix)) return item.detail;
    const detail = item.detail.slice(prefix.length);
    return detail.charAt(0).toUpperCase() + detail.slice(1);
  }

  function hudIcon(id, x, y, size) {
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

  function statLines(entries) {
    return "<dl>" + entries.map(([name, value]) => "<dt>" + name + "</dt><dd>" + value + "</dd>").join("") + "</dl>";
  }

  function costOf(key) {
    return game.META_PRICES[meta.upgrades[key]];
  }

  function renderOverlay(force = false) {
    const inDeathAnimation = deathAge !== null && deathAge < deathAnimationTime;
    const current = inDeathAnimation ? "playing" : ad ? "ad" : sandboxOpen ? "sandbox" : readingRunCodex ? "encyclopedia" : run?.phase ?? screen;
    if (!force && rendered === current) return;
    rendered = current;
    overlay.hidden = current === "playing";
    overlay.classList.toggle("menu-backdrop", ["menu", "hero", "location"].includes(current));
    if (overlay.hidden) return;
    panel.classList.toggle("full-screen", ["menu", "hero", "location"].includes(current));
    panel.classList.toggle("wide", ["meta", "encyclopedia", "sandbox"].includes(current));
    panel.classList.toggle("pause-modal", current === "pause");
    panel.classList.toggle("reward-panel", current === "level");
    panel.classList.toggle("codex-panel", current === "encyclopedia" || current === "sandbox");
    panel.classList.toggle("mat-tome", current === "encyclopedia");
    panel.classList.toggle("mat-basalt", ["death", "result"].includes(current));
    panel.setAttribute("aria-live", current === "encyclopedia" || current === "sandbox" ? "off" : "polite");
    const hero = heroes[run?.hero ?? selectedHero];
    let html = "";
    if (current === "menu") {
      html = '<div class="stage-bg scrim-main"><div class="main-hero">' +
        '<div><h1 class="logo-main">MYTHFALL</h1><div class="logo-rule"></div><div style="text-align:center;font-size:11px;letter-spacing:.18em;color:#e8d3ab99;margin-top:6px">v' + APP_VERSION + '</div></div>' +
        '<div class="main-stack">' +
        button("flow-hero", "Играть", { primary: true, icon: "play" }) +
        '<div class="main-row2">' + button("meta", "Улучшения", { icon: "upgrades" }) +
        button("encyclopedia", "Кодекс", { icon: "chest" }) + "</div>" +
        '<div class="main-row-util">' +
        button("tutorial-start", isTutorialDone() ? "Обучение" : "★ Обучение", { ghost: true, noIcon: true }) +
        button("sandbox-start", "Тест-стенд", { ghost: true, noIcon: true }) + "</div>" +
        "</div></div>" +
        '<footer class="main-footer"><div class="profile-bar">' +
        '<div class="p-stat" title="Золото">' + icon("gold") + meta.gold + '</div>' +
        '<div class="p-stat" title="Убийства">' + icon("kills") + meta.kills + '</div>' +
        '<div class="p-stat" title="Победы">' + icon("chest") + meta.wins + '</div>' +
        '</div></footer></div>';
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
        ? game.ACTIVE_TIME[lv - 1] + " с · CD " + game.ACTIVE_CD[lv - 1] + " с"
        : "CD " + hero.cd + " с";
      html = '<div class="stage-bg scrim-center"><header class="flow-top">' +
        '<div class="stepper"><span class="step-dot done">1. Меню</span><span>→</span><span class="step-dot active">2. Герой</span><span>→</span><span class="step-dot">3. Локация</span></div>' +
        '<div style="font-size:13px;color:var(--gold);font-weight:700">' + unlockedCount + ' / 4</div></header>' +
        '<div class="carousel-stage"><div class="stage-title"><h1>Выбери героя</h1></div>' +
        '<div class="carousel-wheel"><button type="button" class="nav-arrow" data-action="hero-step" data-value="-1" aria-label="Предыдущий">‹</button>' +
        wheel + '<button type="button" class="nav-arrow" data-action="hero-step" data-value="1" aria-label="Следующий">›</button></div>' +
        '<div class="stone-box mat-stone hero-dossier">' +
        '<div class="dossier-block">' + icon(hero.icon) + '<div><div class="d-kicker">Оружие</div><div class="d-name">' + hero.weapon + '</div></div></div>' +
        '<div class="dossier-block">' + icon(hero.activeIcon) + '<div><div class="d-kicker">Активка · ' + lv + '/10</div><div class="d-name">' + hero.active + '</div><div class="d-desc">' + actDesc + '</div></div></div>' +
        '<div class="dossier-block">' + icon("maxHp") + '<div><div class="d-kicker">Статы</div><div class="d-name">HP ' + hero.hp + ' · Броня ' + hero.armor + '</div><div class="d-desc">' + hero.passive + '</div></div></div>' +
        '</div><div class="flow-footer">' + button("menu", "← Назад", { ghost: true, noIcon: true }) +
        button("flow-location", unlocked ? "Далее →" : "🔒 " + heroUnlocks[selectedHero].text, { primary: unlocked, disabled: !unlocked }) +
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
          (locked ? "Пройди прошлую" : clock(stage.time) + " · ×" + stage.hpMult.toFixed(1) + " HP · " + stage.minis + " босса" + wTag) +
          '</div></div><div class="dc-gold">×' + stage.gold + " зол.</div></button>";
      }).join("");
      const activeWeather = game.pickWeather(selectedLocation, difficulty, selectedHeat);
      const heatHtml = '<div class="heat-box"><div class="heat-head"><span>Накал: <strong>+' + (selectedHeat * 20) + '%</strong> врагов / золота</span>' +
        '<span class="weather-pill">' + activeWeather.icon + ' ' + activeWeather.name + '</span></div>' +
        '<input type="range" min="0" max="5" step="1" value="' + selectedHeat + '" data-heat-slider aria-label="Накал сложности">' +
        '<div class="heat-desc">' + activeWeather.desc + '</div></div>';
      html = '<div class="stage-bg scrim-center"><header class="flow-top">' +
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
      const gods = ["Игнис", "Нерея", "Терра", "Зефир"];
      const autoGroups = gods.map(god => {
        const list = game.AUTO.filter(a => a.god === god).map(a => {
          const lv = run.auto[a.id]?.level ?? 0;
          return button("sb-auto", a.name + (lv ? " · ур. " + lv : ""), { value: a.id, icon: a.id, primary: lv > 0 });
        }).join("");
        return '<div class="sb-group"><h3>' + god + '</h3><div class="sb-grid">' + list + "</div></div>";
      }).join("");
      const heroBtns = Object.entries(heroes).map(([id, h]) =>
        button("sb-hero", h.name, { value: id, primary: run.hero === id })).join("");
      const mapBtns = Object.values(game.MAPS).map(m =>
        button("sb-map", m.name, { value: m.id, primary: run.location.id === m.id })).join("");
      const weatherBtns = Object.values(game.WEATHERS).map(w =>
        button("sb-weather", w.icon + " " + w.name, { value: w.id, primary: run.weather?.id === w.id })).join("");
      html = '<div class="sandbox"><header class="codex-title"><h1>Тест-стенд</h1>' +
        actions(button("sb-resume", "В бой (F2)", { primary: true }), button("sb-clear-auto", "Очистить атаки"), button("menu", "В меню")) +
        "</header>" +
        '<p>Герой: <strong>' + hero.name + '</strong> · Локация: <strong>' + run.location.name +
        '</strong> · Оружие ур. ' + run.weapon + ' · Автоатак: ' + Object.keys(run.auto).length + '</p>' +
        '<div class="sb-section"><h3>Герой и награды</h3><div class="sb-row">' +
        button("sb-godmode", sandboxGodMode ? "Бессмертие: ВКЛ" : "Бессмертие: ВЫКЛ", { primary: sandboxGodMode }) +
        button("sb-level", "+1 уровень (карточки)", { icon: "xp" }) +
        button("sb-heal", "Полное HP + Щит + CD 0", { icon: "pickup_heart" }) +
        button("sb-weapon", "Оружие +1 ур.", { icon: hero.icon }) +
        button("sb-auto-up", "+1 ур. всем атакам", { icon: "upgrades" }) +
        button("sb-gold", "+5 000 золота", { icon: "gold" }) +
        button("sb-unlock-all", unlockAll ? "Все герои/сложн.: ВКЛ" : "Открыть всех героев", { primary: unlockAll }) +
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
        '<div class="sb-section"><h3>Сменить героя / локацию / погоду</h3><div class="sb-row">' + heroBtns + '</div><div class="sb-row">' + mapBtns + '</div><div class="sb-row">' + weatherBtns + "</div></div>" +
        '<div class="sb-section"><h3>Все 32 автоатаки Пантеона (клик — добавить / +1 ур.)</h3>' + autoGroups + "</div></div>";
    } else if (current === "encyclopedia") {
      html = '<div class="codex"><header class="codex-title"><h1>Кодекс</h1>' +
        (readingRunCodex ? button("codex-back", "← К паузе", { ghost: true, noIcon: true }) : button("menu", "← В меню", { ghost: true, noIcon: true })) + '</header>' +
        '<input id="codex-search" type="search" placeholder="Поиск..." autocomplete="off">' +
        '<nav class="codex-filters" aria-label="Разделы энциклопедии"></nav><p class="codex-count" role="status"></p>' +
        '<div class="codex-results" tabindex="0" role="region" aria-label="Статьи энциклопедии"></div></div>';
    } else if (current === "meta") {
      const level = activeLevel();
      const activePrice = game.ACTIVE_PRICES[level - 1];
      const detail = selectedHero === "knight" ? game.ACTIVE_TIME[level - 1] + " с · CD " + game.ACTIVE_CD[level - 1] + " с" :
        "CD " + hero.cd + " с";
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">УЛУЧШЕНИЯ</div></div><p>' + icon("gold") + ' <strong style="color:var(--gold)">' + meta.gold + '</strong></p><div class="cards">' +
        button("upgrade", hero.active + " · " + level + "/10<span>" + detail +
          (activePrice ? " · " + activePrice + " зол." : "") + "</span>",
        { value: "active", icon: hero.activeIcon, disabled: !activePrice || meta.gold < activePrice }) +
        Object.entries(upgrades).map(([id, [label, detail]]) => {
          const limit = id === "reroll" ? 5 : 10;
          const level = meta.upgrades[id];
          const canBuy = level < limit;
          return button("upgrade", label + " · " + level + "/" + limit + "<span>" + detail +
            (canBuy ? " · " + costOf(id) + " зол." : "") + "</span>",
          { value: id, icon: id === "reroll" ? "reroll_meta" : id, disabled: !canBuy || meta.gold < costOf(id) });
        }).join("") + "</div>" + actions(button("menu", "← Назад", { ghost: true, noIcon: true }));
    } else if (current === "level") {
      const tierMap = { Обычная: "r-t1", Необычная: "r-t2", Редкая: "r-t3", Эпическая: "r-t4", Легендарная: "r-t5", Мифическая: "r-t6", Божественная: "r-t7" };
      html = '<div class="level-head"><div class="kicker">Уровень ' + run.level + '</div><h1>Выбери награду</h1></div>' +
        '<div class="cards">' + run.cards.map((item, index) => {
          const godName = game.AUTO.find(a => a.id === item.id)?.god;
          const tierLabel = item.tier ? item.tier : !godName ? "Оружие" : "Автоатака";
          const rarityCls = item.tier ? (tierMap[item.tier] ?? "r-t1") : "r-none";
          return '<button type="button" class="' + rarityCls + '" data-action="card" data-value="' + index + '">' +
            '<span class="card-key">' + (index + 1) + '</span>' +
            '<span class="card-tier">' + tierLabel + "</span>" +
            icon(passiveIcons[item.id] ?? item.id) +
            '<span class="button-label"><strong>' + item.name + "</strong>" + godBadge(item) +
            '<span class="reward-detail">' + rewardDetail(item) + "</span></span></button>";
        }).join("") + "</div>" +
        actions(button("reroll", "Обновить · " + run.rerolls, { disabled: !run.rerolls, icon: "reroll_free" }),
          button("ad-reroll", "За рекламу · " + run.adRerolls, { ghost: true, disabled: !run.adRerolls, icon: "reroll_rewarded" }));
    } else if (current === "pause") {
      const autoEntries = Object.entries(run.auto);
      let tabHtml = "";
      if (pauseTab === "build") {
        const slots = Array.from({ length: 6 }, (_, i) => {
          const entry = autoEntries[i];
          if (!entry) return '<div class="p-slot empty">—</div>';
          const [id, state] = entry;
          const info = game.AUTO.find(a => a.id === id);
          return '<div class="p-slot">' + icon(id) + '<div><b>' + info.name + "</b><span>" + info.god + " · " + state.level + "</span></div></div>";
        }).join("");
        tabHtml = '<div class="p-gear-row">' +
          '<div class="p-gear">' + icon(hero.icon) + '<div><b>' + hero.weapon + " · " + run.weapon + '/10</b><span>Оружие</span></div></div>' +
          '<div class="p-gear">' + icon(hero.activeIcon) + '<div><b>' + hero.active + " · " + run.activeLevel + '/10</b><span>' + hero.passive + "</span></div></div></div>" +
          '<div class="p-slots-title">Автоатаки <span>' + autoEntries.length + " / 6</span></div>" +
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
        tabHtml = '<div class="p-slots-title">Пассивки <span>' + Object.keys(run.passives).length + "</span></div>" +
          '<div class="passives-wrap">' + (passiveChips || '<span style="color:var(--text-3);font-size:13px">—</span>') + "</div>" +
          '<div class="p-slots-title">Статы</div><div class="stats-grid">' + traitRows + "</div>" +
          (dmgRows ? '<div class="p-slots-title">Урон</div><div class="dmg-list">' + dmgRows + "</div>" : "");
      } else {
        tabHtml = graphicsSettings();
      }
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">ПАУЗА</div></div><header class="p-head"><div class="p-hero">' + art("hero_" + run.hero + "_portrait", "ui-portrait") +
        '<div><h1>' + hero.name + " · ур. " + run.level + "</h1><p>" + run.location.name + "</p></div></div>" +
        '<div class="p-metrics"><div><b>' + clock(run.elapsed) + "</b><span>Время</span></div><div><b>" + run.kills +
        "</b><span>Убийств</span></div><div><b>" + Math.floor(run.gold) + "</b><span>Золото</span></div></div></header>" +
        '<div class="p-tabs" role="tablist">' +
        '<button type="button" class="p-tab' + (pauseTab === "build" ? " active" : "") + '" data-action="pause-tab" data-value="build">Билд</button>' +
        '<button type="button" class="p-tab' + (pauseTab === "stats" ? " active" : "") + '" data-action="pause-tab" data-value="stats">Статы</button>' +
        '<button type="button" class="p-tab' + (pauseTab === "settings" ? " active" : "") + '" data-action="pause-tab" data-value="settings">Настройки</button></div>' +
        tabHtml +
        '<footer class="p-foot">' + button("quit", "Выйти", { danger: true, noIcon: true }) +
        '<div class="p-foot-right">' + button("encyclopedia", "Кодекс", { ghost: true }) + button("sandbox-open", "Тест", { ghost: true }) +
        button("resume", "Продолжить", { primary: true }) + "</div></footer>";
    } else if (current === "death") {
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (run.hero === "archer" ? "ЛУЧНИЦА ПАЛА" : hero.name.toUpperCase() + " ПАЛ") + '</div></div>' +
        "<p>" + clock(run.elapsed) + " · " + run.kills + " убийств</p>" +
        actions(button("revive", "Воскреснуть · " + run.freeRevives, { disabled: !run.freeRevives, primary: true }),
          button("ad-revive", "За рекламу · " + run.adRevives, { ghost: true, disabled: !run.adRevives }),
          button("quit", "Завершить", { danger: true, noIcon: true }));
    } else if (current === "chest") {
      const reward = run.reward;
      chestShownAt = performance.now();
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (reward.end ? "СУНДУК БОССА" : "СУНДУК МИНИ-БОССА") + '</div></div>' +
        (visuals ? '<canvas class="chest-preview" width="160" height="114" aria-hidden="true"></canvas>' : "") +
        '<p>' + icon(passiveIcons[reward.id] ?? reward.id) + '<strong' +
        (reward.color ? ' style="color:' + reward.color + '"' : "") + ">" + reward.name + "</strong> · " + rewardDetail(reward) + "</p>" +
        godBadge(reward) +
        actions(button("chest", reward.end ? "К итогам" : "Продолжить", { primary: true }));
    } else if (current === "result") {
      html = '<div class="kr-ribbon-wrap"><div class="kr-ribbon">' + (run.won ? "ПОБЕДА" : "ЗАБЕГ ОКОНЧЕН") + '</div></div>' +
        statLines([["Время", clock(run.elapsed)], ["Убийства", run.kills], ["Уровень", run.level],
          ["Золото", run.claimed ? run.paidGold : run.endGold]]) +
        (run.claimed ? actions(button("menu", "Главное меню", { primary: true })) :
          actions(button("claim", "Забрать золото", { primary: true }), button("ad-gold", "Тест удвоения золота")));
    } else if (current === "ad") {
      html = "<h1>Тест добровольной рекламы</h1><p>Выберите исход просмотра. Награду выдаёт подтверждённый успех.</p>" +
        actions(button("ad-success", "Успех", { primary: true }), button("ad-cancel", "Отмена"), button("ad-error", "Ошибка"));
    }
    if (!storageAvailable && ["menu", "meta", "result"].includes(current)) {
      html += "<p>Хранилище браузера недоступно. Прогресс хранится в этой вкладке.</p>";
    }
    const prevSandboxScroll = current === "sandbox" ? (panel.querySelector(".sandbox")?.scrollTop ?? 0) : 0;
    const prevOverlayScroll = current === "sandbox" ? overlay.scrollTop : 0;
    panel.innerHTML = html;
    if (current === "sandbox") {
      const sb = panel.querySelector(".sandbox");
      if (sb) sb.scrollTop = prevSandboxScroll;
      overlay.scrollTop = prevOverlayScroll;
      return;
    }
    if (current === "encyclopedia") {
      globalThis.MythfallEncyclopedia.mount(panel.querySelector(".codex"), art, upgrades, readingRunCodex ? run : null);
      panel.querySelector("#codex-search").focus({ preventScroll: true });
      return;
    }
    if (["menu", "hero", "location"].includes(current) && graphics.quality !== "low") {
      shaders?.mountMenuShader(panel.querySelector(".stage-bg"));
    }
    const first = panel.querySelector("button:not(:disabled), select:not(:disabled)");
    first?.focus({ preventScroll: true });
  }

  function menu() {
    run = null;
    readingRunCodex = false;
    sandboxOpen = false;
    tutorial = null;
    screen = "menu";
    keys.clear();
  }

  function startTutorial() {
    selectedHero = "knight";
    selectedLocation = "forest";
    difficulty = 0;
    selectedHeat = 0;
    run = game.createRun(meta, 0, Math.random, "knight", "forest", 0);
    run.nextSpawn = Infinity;
    run.nextEvent = Infinity;
    visuals?.preload("explosion");
    visuals?.preload("slam");
    tutorial = {
      step: 0, startedAt: 0, moved: 0, lastX: run.player.x, lastY: run.player.y,
      stepKills: 0, spawnedForStep: -1,
    };
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function finishTutorial(skipped = false) {
    markTutorialDone();
    tutorial = null;
    if (!run) return;
    run.player.hp = run.player.maxHp;
    run.activeCd = 0;
    run.nextSpawn = run.elapsed + .6;
    run.nextEvent = run.elapsed + 65;
    run.banner = {
      text: skipped ? "ЗАБЕГ НАЧАЛСЯ" : "ОБУЧЕНИЕ ПРОЙДЕНО!",
      sub: "Переживи 5 волн, открой сундуки и победи Древнего энта",
      color: "#7be66e",
      started: run.elapsed,
      until: run.elapsed + 3.4,
    };
  }

  function updateTutorial(dt) {
    if (!tutorial || !run || run.phase !== "playing") return;
    const p = run.player;
    tutorial.moved += Math.hypot(p.x - tutorial.lastX, p.y - tutorial.lastY);
    tutorial.lastX = p.x; tutorial.lastY = p.y;
    const age = run.elapsed - tutorial.startedAt;

    if (tutorial.step === 0) {
      if (tutorial.spawnedForStep !== 0) {
        tutorial.spawnedForStep = 0;
        for (let i = 0; i < 3; i++) {
          const a = -0.6 + i * 0.6;
          const sx = p.x + Math.cos(a) * 145, sy = p.y + Math.sin(a) * 110;
          game.spawnEnemy(run, "slime", game.canStand(sx, sy, 14, run.location.tiles) ? { x: sx, y: sy } : { x: p.x + 120, y: p.y });
          run.foes.at(-1).hp = run.foes.at(-1).maxHp = 34;
        }
      }
      if ((tutorial.moved > 35 && run.kills >= 2) || age > 9) {
        tutorial.step = 1;
        tutorial.startedAt = run.elapsed;
      }
    } else if (tutorial.step === 1) {
      if (tutorial.spawnedForStep !== 1) {
        tutorial.spawnedForStep = 1;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          run.pickups.push({ x: p.x + Math.cos(a) * 76, y: p.y + Math.sin(a) * 56, kind: "xp", value: 4 });
        }
      }
      if (Object.keys(run.auto).length > 0 || run.level >= 2) {
        if (!Object.keys(run.auto).length) {
          run.auto.fireball = { level: 1, cd: 0 };
        }
        tutorial.step = 2;
        tutorial.startedAt = run.elapsed;
        tutorial.stepKills = run.kills;
      }
    } else if (tutorial.step === 2) {
      if (tutorial.spawnedForStep !== 2) {
        tutorial.spawnedForStep = 2;
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5;
          const sx = p.x + Math.cos(a) * 155, sy = p.y + Math.sin(a) * 120;
          game.spawnEnemy(run, i % 2 ? "beetle" : "slime", game.canStand(sx, sy, 14, run.location.tiles) ? { x: sx, y: sy } : { x: p.x + 130, y: p.y });
          run.foes.at(-1).hp = run.foes.at(-1).maxHp = 32;
        }
      }
      if (run.kills >= tutorial.stepKills + 3 || age > 7.5) {
        tutorial.step = 3;
        tutorial.startedAt = run.elapsed;
        run.activeCd = 0;
      }
    } else if (tutorial.step === 3) {
      if (run.activeLeft > 0 || age > 10) {
        finishTutorial(false);
      }
    }
  }

  function dispatch(action, value) {
    if (deathAge !== null && deathAge < deathAnimationTime) return;
    if (ad && !["ad-success", "ad-cancel", "ad-error"].includes(action)) return;
    const fromCodex = screen === "encyclopedia";
    switch (action) {
      case "hero":
        if (!run && ["menu", "hero"].includes(screen) && Object.hasOwn(heroes, value)) {
          selectedHero = value;
          visuals?.preload(value);
          if (value !== "knight") visuals?.preload(value + "Active");
        }
        break;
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
      case "pause-tab":
        if (run?.phase === "pause" && ["build", "stats", "settings"].includes(value)) pauseTab = value;
        break;
      case "sb-unlock-all":
        unlockAll = !unlockAll;
        break;
      case "tutorial-start":
        if (!run && screen === "menu") startTutorial();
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
          readingRunCodex = false;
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
          run.xp = run.nextXp;
          game.advance(run, 0.016, { x: 0, y: 0 }, viewport());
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
          run = game.createRun(meta, difficulty, Math.random, selectedHero, run.location.id);
          run.auto = prevAuto;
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
          run.phase = "pause";
          sandboxOpen = true;
        }
        break;
      case "sb-weather":
        if (run && Object.hasOwn(game.WEATHERS, value)) {
          run.weather = game.WEATHERS[value];
        }
        break;
      case "meta": if (!run) screen = "meta"; break;
      case "encyclopedia":
        if (run?.phase === "pause") readingRunCodex = true;
        else if (!run && screen === "menu") screen = "encyclopedia";
        break;
      case "codex-back": readingRunCodex = false; break;
      case "menu": if (!run || run.claimed || sandboxOpen) menu(); break;
      case "upgrade": {
        if (run || screen !== "meta") break;
        if (value !== "active" && !Object.hasOwn(upgrades, value)) break;
        const limit = value === "active" ? 10 : value === "reroll" ? 5 : 10;
        const level = value === "active" ? activeLevel() : meta.upgrades[value];
        const price = value === "active" ? game.ACTIVE_PRICES[level - 1] : costOf(value);
        if (level >= limit || !price || meta.gold < price) break;
        meta.gold -= price;
        if (value === "active" && selectedHero === "knight") meta.active++;
        else if (value === "active") meta.heroActive[selectedHero]++;
        else meta.upgrades[value]++;
        save();
        break;
      }
      case "pause": if (run?.phase === "playing") run.phase = "pause"; break;
      case "resume": if (run?.phase === "pause") run.phase = "playing"; break;
      case "quit": if (run && ["pause", "death"].includes(run.phase)) game.finish(run, false); break;
      case "card": if (run) game.takeCard(run, Number(value)); break;
      case "reroll": if (run) game.reroll(run); break;
      case "revive": if (run) game.revive(run); break;
      case "chest": if (run) game.closeChest(run); break;
      case "claim":
        if (run?.phase === "result" && !run.claimed) { game.claim(run, meta); save(); }
        break;
      case "ad-reroll": if (run?.phase === "level" && run.adRerolls) ad = "reroll"; break;
      case "ad-revive": if (run?.phase === "death" && run.adRevives) ad = "revive"; break;
      case "ad-gold": if (run?.phase === "result" && !run.claimed) ad = "gold"; break;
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
    if (run?.phase !== "playing") keys.clear();
    renderOverlay(true);
    if (action === "codex-back") panel.querySelector('[data-action="encyclopedia"]')?.focus({ preventScroll: true });
    if (action === "hero") panel.querySelector('[data-action="hero"][aria-pressed="true"]')?.focus({ preventScroll: true });
    if (action === "menu" && fromCodex) panel.querySelector('[data-action="encyclopedia"]')?.focus({ preventScroll: true });
  }

  panel.addEventListener("click", event => {
    const target = event.target.closest("button[data-action]");
    if (target) dispatch(target.dataset.action, target.dataset.value);
  });
  panel.addEventListener("change", event => {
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
    if (event.target.id === "difficulty") difficulty = Math.min(meta.difficulty, Number(event.target.value));
    if (!run && event.target.id === "location" && Object.hasOwn(game.MAPS, event.target.value)) {
      selectedLocation = event.target.value;
      renderOverlay(true);
      panel.querySelector("#location").focus({ preventScroll: true });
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
    if (event.code === "F2" && run && ["playing", "pause"].includes(run.phase)) {
      event.preventDefault();
      dispatch(sandboxOpen ? "sb-resume" : "sandbox-open");
      return;
    }
    if (sandboxOpen && event.code === "Escape") {
      event.preventDefault();
      dispatch("sb-resume");
      return;
    }
    if (readingRunCodex && event.code === "Escape") {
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
    if (!run && screen === "encyclopedia" && event.code === "Escape") {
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
    if (run?.phase === "playing") dispatch("pause");
  });

  function resize() {
    display.width = canvas.clientWidth;
    display.height = canvas.clientHeight;
    display.ratio = Math.min(window.devicePixelRatio || 1, graphics.quality==="low"?1:2);
    // Slightly closer framing keeps forest actors readable without crowding the HUD.
    display.scale = Math.max(.74, Math.min(1.38, (display.height / 685) * graphics.zoom));
    canvas.width = Math.round(display.width * display.ratio);
    canvas.height = Math.round(display.height * display.ratio);
  }

  function viewport(p = run?.player ?? game.MAPS[selectedLocation].spawn) {
    const width = display.width / display.scale;
    const height = display.height / display.scale;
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
    if(effect.text && !graphics.numbers && /^[+-]?\d/.test(effect.text)) return;
    const dim=graphics.reduced && !effect.text && !effect.artZone && !effect.artDeath;
    ctx.globalAlpha = Math.min(1, effect.ttl / effect.max * 1.5)*(dim?.52:1);
    if (effect.text) {
      ctx.save();
      ctx.strokeStyle="#241d35";
      ctx.lineWidth=3;
      ctx.lineJoin="round";
      const progress=1-effect.ttl/effect.max;
      const color=effect.crit?"#ffdc62":effect.text.startsWith("-")?"#ff7365":effect.text.startsWith("+")?"#80ffad":effect.color;
      text(effect.text,effect.x,effect.y-24-Math.sqrt(progress)*32,color,effect.crit?21:15,"center",true);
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
    const actors = [...run.foes, p];
    if (run.summon) actors.push(run.summon);
    const visible=(item,margin)=>item.x>=view.x-margin && item.x<=view.x+view.width+margin &&
      item.y>=view.y-margin && item.y<=view.y+view.height+margin;
    const queue=[];
    for(const actor of actors) {
      if(actor!==p && !visible(actor,actor.radius*5+42)) continue;
      const pose=actor===p?anchor:visuals?.renderPosition(actor,run.elapsed,presentation.dt);
      queue.push({actor,pose,depth:pose?.y??actor.y});
    }
    const threats=run.foes.filter(foe=>foe.kind==="final" || foe.kind==="mini" || Math.hypot(foe.x-anchor.x,foe.y-anchor.y)<64);
    const visProps = visuals?.visibleProps(run.location,view)??[];
    for(const prop of visProps) {
      visuals.fadeProp(prop,anchor,presentation.dt,run.warnings,threats);
      queue.push({prop,depth:prop.depth});
    }
    shaders?.updateMicroAnimations(run, anchor, presentation.dt, graphics.quality);
    for(const item of run.pickups) if(visible(item,40)) queue.push({item,depth:item.y});
    for(const chest of run.chests) if(visible(chest,64)) queue.push({chest,depth:chest.y});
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
    if(graphics.reduced) ctx.globalAlpha=.52;
    for (const field of run.pantheonFields) visuals?.pantheonPresence(ctx, field, anchor, run.elapsed);
    ctx.restore();
    for (const effect of run.flashes) {
      if (effect.ground) drawFlash(effect, anchor);
    }
    if (p.hp > 0) visuals?.pickupAuras(ctx, run, anchor);
    if (run.activeLeft) visuals?.bastion(ctx, anchor, "back", run.elapsed);
    for (const {actor:enemy,pose,prop,item,chest} of queue.sort((a,b)=>a.depth-b.depth)) {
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
        if (p.shield > 0 && !run.activeLeft && p.hp > 0) {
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
    if (run.activeLeft && !visuals?.bastion(ctx, anchor, "front", run.elapsed)) {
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
    return visProps;
  }

  function hud() {
    hudRenderer?.render({
      ctx, display, run, game, tutorial, heroes, uiAtlases,
      circle, text, clock, hudIcon,
    });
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
    const { width, height, ratio, scale } = display;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#151b17";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-view.x, -view.y);
    if(graphics.shake && run) {
      const impact=run.flashes.find(e=>e.artZone && e.radius>=70);
      if(impact) ctx.translate(0,Math.sin(run.elapsed*93)*2*impact.ttl/impact.max);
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
    // The simulation remains deterministic while the presentation recovers smoothly.
    accumulator = Math.min(accumulator, FIXED_STEP * 6);
    const view = viewport();
    while (accumulator >= FIXED_STEP) {
      accumulator -= FIXED_STEP;
      if (!run || run.phase !== "playing" || ad) continue;
      const down = (...list) => list.some(code => keys.has(code));
      game.advance(run, FIXED_STEP, {
        x: Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft")),
        y: Number(down("KeyS", "ArrowDown")) - Number(down("KeyW", "ArrowUp")),
      }, view);
      if (tutorial) updateTutorial(FIXED_STEP);
      if (sandboxGodMode && run.player) {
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
    const chest = run?.phase === "chest" ? panel.querySelector(".chest-preview") : null;
    if (chest) visuals?.chestPanel(chest, run.reward.end, (now - chestShownAt) / 1000);
    const dt = run?.phase === "playing" && !ad ? Math.min(.05, frameDelta) : 0;
    const player = run && visuals?.renderPosition(run.player, run.elapsed, deathAge === null ? dt : Math.min(.05, frameDelta));
    render(viewport(player || undefined), { player, dt });
    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resize);
  resize();
  renderOverlay();
  requestAnimationFrame(tick);
})();

