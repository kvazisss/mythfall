(function (host) {
  "use strict";

  const CATEGORIES = [
    { id: "all",      name: "Все" },
    { id: "combat",   name: "Бой" },
    { id: "runs",     name: "Забеги" },
    { id: "heroes",   name: "Герои" },
    { id: "pantheon", name: "Пантеон" },
    { id: "wealth",   name: "Богатство" },
    { id: "rare",     name: "★ Редкие" },
  ];

  const RARITY_LABELS = {
    common: "Обычное",
    uncommon: "Необычное",
    rare: "Редкое",
    legendary: "Легендарное",
  };

  const sumUpgrades = m => {
    let total = Object.values(m?.upgrades ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
    for (const hu of Object.values(m?.heroUpgrades ?? {})) {
      total += Object.values(hu ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
    }
    return total;
  };
  const runDamage = r => r ? Math.round(Object.values(r.totals ?? {}).reduce((s, v) => s + v, 0)) : 0;
  const liveKills = (m, r) => (m?.kills ?? 0) + (r && !r.banked ? (r.kills ?? 0) : 0);
  const liveGold = (m, r) => (m?.gold ?? 0) + (r && !r.banked ? Math.floor(r.gold ?? 0) : 0);
  const heroWins = (m, id) => (m?.heroWins?.[id] ?? 0);
  const mapWins = (m, id) => (m?.mapWins?.[id] ?? 0);
  const uniqueAutoGods = r => {
    if (!r || !host.Mythfall?.AUTO) return 0;
    const set = new Set();
    for (const id of Object.keys(r.auto ?? {})) {
      const a = host.Mythfall.AUTO.find(item => item.id === id);
      if (a?.god) set.add(a.god);
    }
    return set.size;
  };
  const maxAutoLevel = r => {
    if (!r) return 0;
    let best = 0;
    for (const st of Object.values(r.auto ?? {})) if (st.level > best) best = st.level;
    return best;
  };
  const totalPassives = r => Object.values(r?.passives ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
  const hasFavGod = r => {
    if (!r || !host.Mythfall?.HEROES || !host.Mythfall?.AUTO) return false;
    const mega = host.Mythfall.HEROES[r.hero]?.megaGod;
    if (!mega) return false;
    return Object.keys(r.auto ?? {}).some(id => host.Mythfall.AUTO.find(a => a.id === id)?.god === mega);
  };
  const maxHeroActive = m => Math.max(m?.active ?? 1, ...Object.values(m?.heroActive ?? {}));
  const distinctHeroWins = m => Object.values(m?.heroWins ?? {}).filter(v => v > 0).length;

  // 60 structured Steam-style achievements across 6 categories (10 per category)
  const CATALOG = [
    // ==================== 1. COMBAT (10) ====================
    { id: "combat_50", cat: "combat", rarity: "common", name: "Первая кровь",
      desc: "Победить 50 врагов за один забег",
      progress: (m, r) => [Math.max(m.records.kills, r?.kills ?? 0), 50],
      check: (m, r) => Math.max(m.records.kills, r?.kills ?? 0) >= 50 },
    { id: "combat_250", cat: "combat", rarity: "common", name: "Опытный боец",
      desc: "Победить 250 врагов за один забег",
      progress: (m, r) => [Math.max(m.records.kills, r?.kills ?? 0), 250],
      check: (m, r) => Math.max(m.records.kills, r?.kills ?? 0) >= 250 },
    { id: "combat_500", cat: "combat", rarity: "uncommon", name: "Косарь чащи",
      desc: "Победить 500 врагов за один забег",
      progress: (m, r) => [Math.max(m.records.kills, r?.kills ?? 0), 500],
      check: (m, r) => Math.max(m.records.kills, r?.kills ?? 0) >= 500 },
    { id: "horde", cat: "combat", rarity: "rare", name: "Гроза орды",
      desc: "Победить 1 000 врагов за один забег",
      progress: (m, r) => [Math.max(m.records.kills, r?.kills ?? 0), 1000],
      check: (m, r) => Math.max(m.records.kills, r?.kills ?? 0) >= 1000 },
    { id: "combat_2500", cat: "combat", rarity: "rare", name: "Неостановимый вал",
      desc: "Победить 2 500 врагов за один забег",
      progress: (m, r) => [Math.max(m.records.kills, r?.kills ?? 0), 2500],
      check: (m, r) => Math.max(m.records.kills, r?.kills ?? 0) >= 2500 },
    { id: "hunter", cat: "combat", rarity: "common", name: "Охотник",
      desc: "Победить 1 000 врагов суммарно",
      progress: (m, r) => [liveKills(m, r), 1000],
      check: (m, r) => liveKills(m, r) >= 1000 },
    { id: "combat_total_5k", cat: "combat", rarity: "uncommon", name: "Ветеран разлома",
      desc: "Победить 5 000 врагов суммарно",
      progress: (m, r) => [liveKills(m, r), 5000],
      check: (m, r) => liveKills(m, r) >= 5000 },
    { id: "combat_total_25k", cat: "combat", rarity: "rare", name: "Бич мифических тварей",
      desc: "Победить 25 000 врагов суммарно",
      progress: (m, r) => [liveKills(m, r), 25000],
      check: (m, r) => liveKills(m, r) >= 25000 },
    { id: "combat_crits_100", cat: "combat", rarity: "uncommon", name: "Точно в цель",
      desc: "Нанести 100 критических ударов за забег",
      progress: (_, r) => [r?.crits ?? 0, 100],
      check: (_, r) => (r?.crits ?? 0) >= 100 },
    { id: "combat_dmg_100k", cat: "combat", rarity: "rare", name: "Сокрушитель",
      desc: "Нанести 100 000 урона за один забег",
      progress: (m, r) => [Math.max(m.records.damage, runDamage(r)), 100000],
      check: (m, r) => Math.max(m.records.damage, runDamage(r)) >= 100000 },

    // ==================== 2. RUNS & TRIALS (10) ====================
    { id: "first", cat: "runs", rarity: "common", name: "Первый шаг",
      desc: "Завершить первый забег",
      progress: m => [m.runs, 1],
      check: m => m.runs >= 1 },
    { id: "runs_10", cat: "runs", rarity: "common", name: "Закалённый путник",
      desc: "Завершить 10 забегов",
      progress: m => [m.runs, 10],
      check: m => m.runs >= 10 },
    { id: "winner", cat: "runs", rarity: "common", name: "Покоритель",
      desc: "Одержать первую победу в забеге",
      progress: m => [m.wins, 1],
      check: (m, r) => m.wins > 0 || !!r?.won },
    { id: "wins_5", cat: "runs", rarity: "uncommon", name: "Чемпион арены",
      desc: "Одержать 5 побед",
      progress: m => [m.wins, 5],
      check: m => m.wins >= 5 },
    { id: "wins_20", cat: "runs", rarity: "rare", name: "Легенда пантеона",
      desc: "Одержать 20 побед",
      progress: m => [m.wins, 20],
      check: m => m.wins >= 20 },
    { id: "diff_2", cat: "runs", rarity: "common", name: "Испытание сложностью",
      desc: "Победить на сложности II или выше",
      check: (_, r) => !!(r?.won && r.difficulty >= 1) },
    { id: "diff_3", cat: "runs", rarity: "uncommon", name: "Героический путь",
      desc: "Победить на сложности III или выше",
      check: (_, r) => !!(r?.won && r.difficulty >= 2) },
    { id: "diff_4", cat: "runs", rarity: "rare", name: "Мифический триумф",
      desc: "Победить на сложности IV или выше",
      check: (_, r) => !!(r?.won && r.difficulty >= 3) },
    { id: "master", cat: "runs", rarity: "legendary", name: "Мастер",
      desc: "Победить на сложности V · Божественная",
      check: (_, r) => !!(r?.won && r.difficulty === 4) },
    { id: "steady", cat: "runs", rarity: "uncommon", name: "Без второго шанса",
      desc: "Победить в забеге без воскрешений",
      check: (_, r) => !!(r?.won && r.revives === 0) },

    // ==================== 3. HEROES (10) ====================
    { id: "hero_win_knight", cat: "heroes", rarity: "common", name: "Щит и меч",
      desc: "Победить за Рыцаря",
      check: (m, r) => heroWins(m, "knight") > 0 || !!(r?.won && r.hero === "knight") },
    { id: "hero_win_archer", cat: "heroes", rarity: "uncommon", name: "Меткий глаз",
      desc: "Победить за Лучника",
      check: (m, r) => heroWins(m, "archer") > 0 || !!(r?.won && r.hero === "archer") },
    { id: "hero_win_mage", cat: "heroes", rarity: "uncommon", name: "Архимаг",
      desc: "Победить за Мага",
      check: (m, r) => heroWins(m, "mage") > 0 || !!(r?.won && r.hero === "mage") },
    { id: "hero_win_druid", cat: "heroes", rarity: "uncommon", name: "Хранитель рощи",
      desc: "Победить за Друида",
      check: (m, r) => heroWins(m, "druid") > 0 || !!(r?.won && r.hero === "druid") },
    { id: "hero_win_berserker", cat: "heroes", rarity: "rare", name: "Кровавая ярость",
      desc: "Победить за Берсерка",
      check: (m, r) => heroWins(m, "berserker") > 0 || !!(r?.won && r.hero === "berserker") },
    { id: "hero_win_assassin", cat: "heroes", rarity: "rare", name: "Клинок из тени",
      desc: "Победить за Ассасина",
      check: (m, r) => heroWins(m, "assassin") > 0 || !!(r?.won && r.hero === "assassin") },
    { id: "hero_win_necromancer", cat: "heroes", rarity: "rare", name: "Повелитель костей",
      desc: "Победить за Некроманта",
      check: (m, r) => heroWins(m, "necromancer") > 0 || !!(r?.won && r.hero === "necromancer") },
    { id: "hero_roster_3", cat: "heroes", rarity: "uncommon", name: "Отряд героев",
      desc: "Одержать победы за 3 разных героев",
      progress: m => [distinctHeroWins(m), 3],
      check: m => distinctHeroWins(m) >= 3 },
    { id: "hero_active_5", cat: "heroes", rarity: "common", name: "Мастер навыка",
      desc: "Прокачать активную способность героя до 5 уровня",
      progress: m => [maxHeroActive(m), 5],
      check: m => maxHeroActive(m) >= 5 },
    { id: "hero_active_10", cat: "heroes", rarity: "rare", name: "Абсолютная техника",
      desc: "Прокачать активную способность героя до 10 уровня",
      progress: m => [maxHeroActive(m), 10],
      check: m => maxHeroActive(m) >= 10 },

    // ==================== 4. PANTHEON & BUILDS (10) ====================
    { id: "pan_first", cat: "pantheon", rarity: "common", name: "Искра благословения",
      desc: "Получить первую автоатаку Пантеона в забеге",
      progress: (_, r) => [Object.keys(r?.auto ?? {}).length, 1],
      check: (_, r) => Object.keys(r?.auto ?? {}).length >= 1 },
    { id: "pan_three", cat: "pantheon", rarity: "common", name: "Тройной союз",
      desc: "Собрать 3 автоатаки Пантеона в одном забеге",
      progress: (_, r) => [Object.keys(r?.auto ?? {}).length, 3],
      check: (_, r) => Object.keys(r?.auto ?? {}).length >= 3 },
    { id: "pan_full6", cat: "pantheon", rarity: "uncommon", name: "Полный арсенал богов",
      desc: "Заполнить все 6 слотов автоатак в одном забеге",
      progress: (_, r) => [Object.keys(r?.auto ?? {}).length, 6],
      check: (_, r) => Object.keys(r?.auto ?? {}).length >= 6 },
    { id: "pan_lv5", cat: "pantheon", rarity: "common", name: "Пробуждение стихии",
      desc: "Улучшить любую автоатаку до 5 уровня за забег",
      progress: (_, r) => [maxAutoLevel(r), 5],
      check: (_, r) => maxAutoLevel(r) >= 5 },
    { id: "pan_lv10", cat: "pantheon", rarity: "rare", name: "Вершина стихии",
      desc: "Улучшить любую автоатаку до 10 уровня за забег",
      progress: (_, r) => [maxAutoLevel(r), 10],
      check: (_, r) => maxAutoLevel(r) >= 10 },
    { id: "pan_weapon_10", cat: "pantheon", rarity: "uncommon", name: "Легендарный клинок",
      desc: "Улучшить основное оружие до 10 уровня за забег",
      progress: (_, r) => [r?.weapon ?? 0, 10],
      check: (_, r) => (r?.weapon ?? 0) >= 10 },
    { id: "pan_gods_3", cat: "pantheon", rarity: "uncommon", name: "Совет трёх богов",
      desc: "Собрать автоатаки 3 разных богов в одном забеге",
      progress: (_, r) => [uniqueAutoGods(r), 3],
      check: (_, r) => uniqueAutoGods(r) >= 3 },
    { id: "pan_gods_4", cat: "pantheon", rarity: "rare", name: "Гармония четырёх стихий",
      desc: "Собрать автоатаки 4 разных богов в одном забеге",
      progress: (_, r) => [uniqueAutoGods(r), 4],
      check: (_, r) => uniqueAutoGods(r) >= 4 },
    { id: "pan_affinity", cat: "pantheon", rarity: "common", name: "Избранник покровителя",
      desc: "Взять автоатаку главного бога (★★ +35%) своего героя",
      check: (_, r) => hasFavGod(r) },
    { id: "pan_passives_10", cat: "pantheon", rarity: "uncommon", name: "Благословенный",
      desc: "Собрать 10 пассивных усилений за один забег",
      progress: (_, r) => [totalPassives(r), 10],
      check: (_, r) => totalPassives(r) >= 10 },

    // ==================== 5. WEALTH, LEVELS & UPGRADES (10) ====================
    { id: "lvl_10", cat: "wealth", rarity: "common", name: "Быстрый рост",
      desc: "Достичь 10 уровня за один забег",
      progress: (m, r) => [Math.max(m.records.level, r?.level ?? 0), 10],
      check: (m, r) => Math.max(m.records.level, r?.level ?? 0) >= 10 },
    { id: "lvl_20", cat: "wealth", rarity: "uncommon", name: "Мастерство боя",
      desc: "Достичь 20 уровня за один забег",
      progress: (m, r) => [Math.max(m.records.level, r?.level ?? 0), 20],
      check: (m, r) => Math.max(m.records.level, r?.level ?? 0) >= 20 },
    { id: "lvl_35", cat: "wealth", rarity: "rare", name: "Вознесение",
      desc: "Достичь 35 уровня за один забег",
      progress: (m, r) => [Math.max(m.records.level, r?.level ?? 0), 35],
      check: (m, r) => Math.max(m.records.level, r?.level ?? 0) >= 35 },
    { id: "gold_run_300", cat: "wealth", rarity: "common", name: "Звонкий мешок",
      desc: "Заработать 300 золота за один забег",
      progress: (m, r) => [Math.max(m.records.gold, Math.floor(r?.endGold || r?.gold || 0)), 300],
      check: (m, r) => Math.max(m.records.gold, Math.floor(r?.endGold || r?.gold || 0)) >= 300 },
    { id: "gold_run_1500", cat: "wealth", rarity: "rare", name: "Золотая лихорадка",
      desc: "Заработать 1 500 золота за один забег",
      progress: (m, r) => [Math.max(m.records.gold, Math.floor(r?.endGold || r?.gold || 0)), 1500],
      check: (m, r) => Math.max(m.records.gold, Math.floor(r?.endGold || r?.gold || 0)) >= 1500 },
    { id: "gold_bank_2k", cat: "wealth", rarity: "common", name: "Казначей",
      desc: "Накопить 2 000 золота в казне",
      progress: (m, r) => [liveGold(m, r), 2000],
      check: (m, r) => liveGold(m, r) >= 2000 },
    { id: "gold_bank_15k", cat: "wealth", rarity: "rare", name: "Золотой барон",
      desc: "Накопить 15 000 золота в казне",
      progress: (m, r) => [liveGold(m, r), 15000],
      check: (m, r) => liveGold(m, r) >= 15000 },
    { id: "upg_5", cat: "wealth", rarity: "common", name: "Первые вложения",
      desc: "Купить 5 постоянных улучшений",
      progress: m => [sumUpgrades(m), 5],
      check: m => sumUpgrades(m) >= 5 },
    { id: "upg_25", cat: "wealth", rarity: "uncommon", name: "Кузница силы",
      desc: "Купить 25 постоянных улучшений",
      progress: m => [sumUpgrades(m), 25],
      check: m => sumUpgrades(m) >= 25 },
    { id: "upg_60", cat: "wealth", rarity: "rare", name: "Совершенный воин",
      desc: "Купить 60 постоянных улучшений",
      progress: m => [sumUpgrades(m), 60],
      check: m => sumUpgrades(m) >= 60 },

    // ==================== 6. RARE & SECRET CHALLENGES (10) ====================
    { id: "rare_fire_win", cat: "rare", rarity: "rare", name: "Огненное крещение",
      desc: "Победить на локации «Раскалённые земли»",
      check: (m, r) => mapWins(m, "fire") > 0 || !!(r?.won && r.location?.id === "fire") },
    { id: "rare_sky_win", cat: "rare", rarity: "rare", name: "Повелитель небес",
      desc: "Победить на локации «Небесные острова»",
      check: (m, r) => mapWins(m, "sky") > 0 || !!(r?.won && r.location?.id === "sky") },
    { id: "rare_storm_win", cat: "rare", rarity: "rare", name: "Рождённый в грозе",
      desc: "Победить в забеге во время грозы",
      check: (_, r) => !!(r?.won && r.weather?.id === "storm") },
    { id: "rare_blizzard_win", cat: "rare", rarity: "rare", name: "Сердце метели",
      desc: "Победить в забеге во время метели",
      check: (_, r) => !!(r?.won && r.weather?.id === "blizzard") },
    { id: "rare_heat_3", cat: "rare", rarity: "rare", name: "Искра накала",
      desc: "Победить с уровнем накала 3 или выше",
      check: (_, r) => !!(r?.won && (r.heat ?? 0) >= 3) },
    { id: "rare_heat_5", cat: "rare", rarity: "legendary", name: "Адское пекло",
      desc: "Победить с максимальным накалом (5/5)",
      check: (_, r) => !!(r?.won && (r.heat ?? 0) >= 5) },
    { id: "rare_untouchable", cat: "rare", rarity: "legendary", hidden: true, name: "Неприкасаемый",
      desc: "Победить в забеге, не получив ни единой единицы урона",
      check: (_, r) => !!(r?.won && (r.incoming ?? 1) === 0) },
    { id: "rare_monogod", cat: "rare", rarity: "rare", hidden: true, name: "Фанатик одной стихии",
      desc: "Победить с 3+ автоатаками, принадлежащими строго одному богу",
      check: (_, r) => !!(r?.won && Object.keys(r.auto ?? {}).length >= 3 && uniqueAutoGods(r) === 1) },
    { id: "rare_dmg_500k", cat: "rare", rarity: "legendary", hidden: true, name: "Катаклизм",
      desc: "Нанести 500 000 урона за один забег",
      progress: (m, r) => [Math.max(m.records.damage, runDamage(r)), 500000],
      check: (m, r) => Math.max(m.records.damage, runDamage(r)) >= 500000 },
    { id: "rare_collector_45", cat: "rare", rarity: "legendary", hidden: true, name: "Хранитель Миффолла",
      desc: "Открыть 45 других достижений",
      progress: m => [Object.keys(m.achievements ?? {}).filter(k => k !== "rare_collector_45").length, 45],
      check: m => Object.keys(m.achievements ?? {}).filter(k => k !== "rare_collector_45").length >= 45 },
  ];

  CATALOG.forEach((a, idx) => {
    a.index = idx;
    a.col = idx % 10;
    a.row = Math.floor(idx / 10);
  });

  host.MythfallAchievements = {
    ATLAS: { image: "ui_achievements_32bit_v01.webp", cols: 10, rows: 6 },
    CATEGORIES,
    RARITY_LABELS,
    CATALOG,
    byId: Object.fromEntries(CATALOG.map(a => [a.id, a])),
  };
  if (typeof module !== "undefined") module.exports = host.MythfallAchievements;
})(typeof globalThis !== "undefined" ? globalThis : window);
