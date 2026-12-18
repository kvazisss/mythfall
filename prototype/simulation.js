(function (host) {
  "use strict";

  const TILE = 48;
  const COLS = 60;
  const ROWS = 42;
  const WORLD = { width: COLS * TILE, height: ROWS * TILE };
  const STAGES = [
    { name: "I · Обычная",      time: 300, minis: 2, gold: 1,   hpMult: 1.00, dmgMult: 1.00, spawnMult: 1.00 },
    { name: "II · Сложная",     time: 450, minis: 3, gold: 1.5, hpMult: 1.45, dmgMult: 1.25, spawnMult: 1.14 },
    { name: "III · Героическая",time: 600, minis: 4, gold: 2,   hpMult: 1.95, dmgMult: 1.50, spawnMult: 1.28 },
    { name: "IV · Мифическая",  time: 750, minis: 5, gold: 3,   hpMult: 2.55, dmgMult: 1.80, spawnMult: 1.42 },
    { name: "V · Божественная", time: 900, minis: 6, gold: 5,   hpMult: 3.30, dmgMult: 2.15, spawnMult: 1.58 },
  ];
  const WEATHERS = {
    clear:    { id: "clear",    name: "Ясно",          icon: "☀", windX: 0,   windY: 0,  visibility: 1.00, desc: "Без погодных помех" },
    storm:    { id: "storm",    name: "Гроза",         icon: "⛈", windX: 0,   windY: 0,  visibility: 0.54, desc: "Плохая видимость и молнии" },
    blizzard: { id: "blizzard", name: "Метель",        icon: "❄", windX: 36,  windY: 12, visibility: 0.72, desc: "Ветер сносит героя в сторону" },
    ash:      { id: "ash",      name: "Пепельная буря",icon: "🌋", windX: -26, windY: 10, visibility: 0.68, desc: "Пепел и встречный ветер" },
  };
  function pickWeather(mapId, difficulty, heat = 0) {
    if (difficulty === 0 && heat < 2) return WEATHERS.clear;
    if (mapId === "fire") return difficulty >= 3 || heat >= 4 ? WEATHERS.blizzard : WEATHERS.ash;
    if (difficulty >= 2 || heat >= 3) return WEATHERS.blizzard;
    return WEATHERS.storm;
  }
  const BIOME_MODS = {
    forest: { hp: 1.00, speed: 1.00, gold: 1.00, xp: 1.00, label: "Баланс" },
    fire:   { hp: 1.18, speed: 1.08, gold: 1.25, xp: 1.05, label: "Враги +18% HP · Золото +25%" },
    sky:    { hp: 1.10, speed: 1.12, gold: 1.20, xp: 1.15, label: "Быстрые враги · Опыт +15%" },
  };
  const WAVES = [
    { name: "Разведчики",  pool: ["slime", "beetle"],                                           cadence: 1.02, batch: 2, eliteChance: .00 },
    { name: "Охотники",    pool: ["wolf", "golem", "beetle", "boar"],                           cadence: .82,  batch: 2, eliteChance: .09 },
    { name: "Обстрел",     pool: ["shooter", "bomb", "boar", "wolf"],                           cadence: .66,  batch: 3, eliteChance: .12 },
    { name: "Ковен чащи",  pool: ["witch", "spirit", "fairy", "golem", "shooter"],              cadence: .52,  batch: 3, eliteChance: .15 },
    { name: "Натиск орды", pool: ["slime","wolf","golem","shooter","bomb","witch","spirit","fairy","boar","beetle"], cadence: .38, batch: 4, eliteChance: .19 },
  ];
  const ACTIVE_TIME = [3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4, 4.7, 5];
  const ACTIVE_CD = [36, 35.5, 35, 34.5, 34, 33.5, 33, 32, 31, 30];
  const ACTIVE_PRICES = [200, 400, 600, 1000, 1500, 2200, 3200, 4500, 6000];
  const META_PRICES = [100, 200, 350, 550, 800, 1200, 1800, 2600, 3800, 5500];
  const HEROES = {
    knight: { name: "Рыцарь", weapon: "Меч", icon: "sword", active: "Бастион", activeIcon: "bastion", hp: 150, armor: 10,
      speed: 1, haste: 1, damage: 1, reach: 104, power: 43, interval: .79,
      passive: "+20% эффективности брони" },
    archer: { name: "Лучник", weapon: "Лук", icon: "hero_archer_weapon_icon", active: "Дождь стрел", activeIcon: "hero_archer_active_icon",
      hp: 80, armor: 0, speed: 1.15 / .95, haste: 1.10, damage: 1, cd: 28, reach: 455, power: 32, interval: .74,
      projectileSpeed: 520, activeRadius: 100, activePower: 34,
      release: .25, passive: "+1 пробитие" },
    mage: { name: "Маг", weapon: "Посох", icon: "hero_mage_weapon_icon", active: "Метеорит", activeIcon: "hero_mage_active_icon",
      hp: 75, armor: 0, speed: 1 / .95, haste: .90, damage: 1.2, cd: 34, reach: 325, power: 48, interval: 1.12,
      projectileSpeed: 380, splashRadius: 64, activeRadius: 132, activePower: 182,
      release: 2 / 12, passive: "+15% стихийного урона" },
    druid: { name: "Друид", weapon: "Тотем", icon: "hero_druid_weapon_icon", active: "Призыв энта", activeIcon: "hero_druid_active_icon",
      hp: 100, armor: 3, speed: 1 / .95, haste: 1, damage: 1, cd: 40, reach: 345, power: 30, interval: 1,
      projectileSpeed: 345, summonDuration: 12, summonPower: 42, activeRadius: 100,
      release: 2 / 12, passive: "+25% урона призывов" },
  };
  const AUTO = [
    { id: "fireball", name: "Огненный шар", god: "Игнис", target: "near", damage: 26, interval: 1.7, area: 78, reach: 360,
      color: "#ffa057", burnDamage: 4, detail: "Взрывается у ближайшего врага и поджигает всех задетых на 1,2 с." },
    { id: "ring", name: "Кольцо огня", god: "Игнис", target: "self", damage: 10, interval: 2.2, area: 134, reach: 134,
      color: "#ff9141", detail: "Оставляет на месте героя огненную зону. Наносит урон трижды за 1 с." },
    { id: "sphere", name: "Водяная сфера", god: "Нерея", target: "near", damage: 26, interval: 1.3, area: 54, reach: 290,
      color: "#76caff", attackSlow: 1.5, detail: "Бьёт по ближайшему врагу и соседям. Замедляет подготовку их атак на 40% на 1,5 с." },
    { id: "whirlpool", name: "Водоворот", god: "Нерея", target: "group", damage: 31, interval: 2.8, area: 109, reach: 355,
      color: "#69d8ed", moveSlow: 1.6, detail: "Накрывает плотную группу. Задетые враги движутся на 45% медленнее в течение 1,6 с." },
    { id: "boulder", name: "Каменная глыба", god: "Терра", target: "strong", damage: 51, interval: 2.4, area: 58, reach: 310,
      color: "#e3b888", stun: .48, detail: "Бьёт по врагу с наибольшим текущим HP и оглушает его и соседей." },
    { id: "quake", name: "Землетрясение", god: "Терра", target: "self", damage: 33, interval: 3.1, area: 158, reach: 158,
      color: "#e4bd8b", stun: .72, detail: "Наносит урон и оглушает врагов вокруг героя. Боссы оглушаются ненадолго." },
    { id: "blade", name: "Воздушный клинок", god: "Зефир", target: "near", damage: 23, interval: 1.1, area: 43, reach: 330,
      color: "#ddffe1", push: 52, detail: "Бьёт по ближайшему врагу и соседям, отталкивая их от героя." },
    { id: "tornado", name: "Торнадо", god: "Зефир", target: "group", damage: 40, interval: 3.6, area: 124, reach: 330,
      color: "#bdedd9", push: 85, detail: "Бьёт по плотной группе и разбрасывает врагов от центра. Боссы устойчивы к толчку." },
    { id: "ignis_meteor_shower_icon", name: "Метеоритный дождь", god: "Игнис", target: "group", damage: 18, interval: 4.2, area: 94, reach: 350,
      delay: .45, pulses: 3, period: .28, fx: "meteor", detail: "После предупреждения три метеорита подряд падают на плотную группу." },
    { id: "ignis_fire_blades_icon", name: "Огненные клинки", god: "Игнис", target: "self", shape: "orbit", damage: 13, interval: 2.9, area: 116, reach: 116,
      pulses: 3, period: .32, burnDamage: 2, fx: "slash", detail: "Три клинка вращаются вокруг героя, трижды поражают врагов на орбите и поджигают их." },
    { id: "ignis_phoenix_icon", name: "Феникс", god: "Игнис", target: "summon", damage: 18, interval: 5.2, area: 64, reach: 320,
      pulses: 3, period: .85, burnDamage: 3, fx: "fire", detail: "На 2,55 с призывает Феникса. Тот трижды атакует ближайших к себе врагов и поджигает их." },
    { id: "ignis_fire_trail_icon", name: "Огненный след", god: "Игнис", target: "trail", damage: 12, interval: 1.65, area: 65, reach: 100,
      pulses: 3, period: .42, fx: "fire", detail: "При движении оставляет за героем горящий участок, который наносит урон трижды." },
    { id: "ignis_volcano_icon", name: "Вулкан", god: "Игнис", target: "random", damage: 15, interval: 3.9, area: 87, reach: 340,
      delay: .28, pulses: 3, period: .46, burnDamage: 3, fx: "fire", detail: "У случайного врага трижды извергается вулкан и поджигает задетых." },
    { id: "ignis_fire_breath_icon", name: "Огненное дыхание", god: "Игнис", target: "near", shape: "cone", width: .56, damage: 34, interval: 2.45, area: 170, reach: 170,
      burnDamage: 4, fx: "fire", detail: "Обдаёт конусом огня в сторону ближайшего врага и поджигает задетых." },
    { id: "nerea_tidal_wave_icon", name: "Приливная волна", god: "Нерея", target: "near", shape: "line", width: 58, damage: 30, interval: 2.6, area: 240, reach: 240,
      moveSlow: 1.4, fx: "water", detail: "Прокатывает широкую волну в сторону ближайшего врага и замедляет движение всех задетых." },
    { id: "nerea_orbital_drops_icon", name: "Орбитальные капли", god: "Нерея", target: "self", shape: "orbit", damage: 11, interval: 2.5, area: 115, reach: 115,
      pulses: 3, period: .32, attackSlow: 1.4, fx: "water", detail: "Три капли вращаются вокруг героя, трижды поражают врагов на орбите и замедляют их атаки." },
    { id: "nerea_water_elemental_icon", name: "Водный элементаль", god: "Нерея", target: "summon", damage: 18, interval: 5.2, area: 60, reach: 275,
      pulses: 3, period: .85, moveSlow: 1.2, fx: "water", detail: "На 2,55 с призывает элементаля. Тот трижды атакует ближайших к себе врагов и замедляет их." },
    { id: "nerea_geyser_icon", name: "Гейзер", god: "Нерея", target: "group", damage: 32, interval: 3.2, area: 77, reach: 350,
      delay: .45, attackSlow: 2, fx: "geyser", detail: "После предупреждения бьёт фонтаном под плотной группой и замедляет её атаки." },
    { id: "nerea_water_whip_icon", name: "Водяной хлыст", god: "Нерея", target: "strong", shape: "line", width: 27, damage: 38, interval: 2.25, area: 232, reach: 232,
      attackSlow: 1.65, fx: "water", detail: "Бьёт узкой полосой к врагу с наибольшим текущим HP и замедляет атаки всех задетых." },
    { id: "nerea_healing_rain_icon", name: "Исцеляющий дождь", god: "Нерея", target: "self", damage: 10, interval: 5.2, area: 130, reach: 130,
      pulses: 3, period: .5, heal: 2, fx: "rain", detail: "Трижды бьёт по области вокруг точки применения. Каждый дождевой удар по врагам восстанавливает герою до 2 HP." },
    { id: "terra_stone_spikes_icon", name: "Каменные шипы", god: "Терра", target: "near", shape: "line", width: 39, damage: 35, interval: 2.85, area: 194, reach: 194,
      delay: .22, stun: .44, fx: "spikes", detail: "После короткой задержки поднимает линию шипов к ближайшему врагу и оглушает задетых." },
    { id: "terra_orbital_stones_icon", name: "Орбитальные булыжники", god: "Терра", target: "self", shape: "orbit", damage: 14, interval: 3.1, area: 121, reach: 121,
      pulses: 3, period: .32, stun: .20, fx: "stone", detail: "Три камня вращаются вокруг героя. Трижды бьют по врагам на орбите и ненадолго оглушают их." },
    { id: "terra_lesser_golem_icon", name: "Малый голем", god: "Терра", target: "summon", damage: 24, interval: 5.45, area: 70, reach: 128,
      pulses: 3, period: .85, stun: .34, fx: "stone", detail: "На 2,55 с призывает голема. Тот трижды бьёт ближайших к себе врагов и оглушает их." },
    { id: "terra_stone_hail_icon", name: "Каменный град", god: "Терра", target: "group", damage: 20, interval: 3.8, area: 105, reach: 335,
      delay: .38, pulses: 2, period: .4, stun: .28, fx: "stone", detail: "После предупреждения дважды обрушивает камни на плотную группу и ненадолго оглушает её." },
    { id: "terra_shockwave_icon", name: "Ударная волна", god: "Терра", target: "self", shape: "wave", damage: 35, interval: 3.45, area: 188, reach: 188,
      pulses: 3, period: .17, stun: .45, fx: "stone", detail: "От героя расходится волна, которая задевает каждого врага на пути один раз и оглушает его." },
    { id: "terra_stone_hammer_icon", name: "Каменный молот", god: "Терра", target: "strong", damage: 65, interval: 3.5, area: 49, reach: 300,
      delay: .32, stun: .85, fx: "hammer", detail: "После короткой задержки тяжело бьёт по месту, где стоял враг с наибольшим текущим HP, и оглушает задетых." },
    { id: "zephyr_wind_gust_icon", name: "Порыв ветра", god: "Зефир", target: "near", shape: "cone", width: .69, damage: 25, interval: 2.4, area: 174, reach: 174,
      push: 98, pushFromHero: true, fx: "wind", detail: "Толкает врагов в широком конусе в сторону ближайшей цели, расчищая проход." },
    { id: "zephyr_orbital_feathers_icon", name: "Орбитальные перья", god: "Зефир", target: "self", shape: "orbit", damage: 11, interval: 2.7, area: 116, reach: 116,
      pulses: 3, period: .32, push: 26, pushFromHero: true, fx: "slash", detail: "Три пера вращаются вокруг героя, трижды бьют по врагам на орбите и отталкивают их." },
    { id: "zephyr_air_spirit_icon", name: "Воздушный дух", god: "Зефир", target: "summon", damage: 17, interval: 5.1, area: 69, reach: 315,
      pulses: 3, period: .85, push: 55, fx: "wind", detail: "На 2,55 с призывает духа. Тот трижды атакует ближайших к себе врагов, разбрасывая их." },
    { id: "zephyr_vortex_trail_icon", name: "Вихревой след", god: "Зефир", target: "trail", damage: 10, interval: 2.25, area: 74, reach: 115,
      pulses: 3, period: .38, push: 42, fx: "wind", detail: "При движении оставляет за героем вихрь. Он трижды наносит урон и отталкивает преследователей." },
    { id: "zephyr_air_volley_icon", name: "Воздушный залп", god: "Зефир", target: "near", shape: "volley", width: 17, damage: 31, interval: 2.1, area: 260, reach: 260,
      push: 42, pushFromHero: true, fx: "slash", detail: "Выпускает веером три воздушных лезвия. Залп поражает каждого врага один раз и отталкивает его." },
    { id: "zephyr_cutting_storm_icon", name: "Режущая буря", god: "Зефир", target: "group", damage: 15, interval: 4.1, area: 112, reach: 355,
      pulses: 3, period: .43, push: 40, fx: "wind", detail: "Создаёт в плотной группе бурю, которая трижды режет и отталкивает врагов от центра." },
  ];
  const PASSIVES = [
    { id: "damage", icon: "stat_damage", name: "Урон", amount: .10, label: "к урону", percent: true },
    { id: "speed", icon: "stat_movement", name: "Скорость движения", amount: .05, label: "к скорости", percent: true },
    { id: "haste", icon: "stat_attack_speed", name: "Скорость атаки", amount: .08, label: "к скорости атаки", percent: true },
    { id: "maxHp", icon: "stat_hp", name: "Здоровье", amount: 14, label: "к максимуму и текущему HP" },
    { id: "magnet", icon: "stat_magnetism", name: "Магнетизм", amount: 18, label: "к радиусу сбора" },
    { id: "armor", icon: "stat_armor", name: "Броня", amount: 2, label: "к броне" },
    { id: "critChance", icon: "stat_crit_chance", name: "Шанс крита", amount: .025, unit: " п.п.", label: "к шансу критического удара" },
    { id: "critDamage", icon: "stat_crit_damage", name: "Урон крита", amount: .15, unit: " п.п.", label: "к множителю критического урона" },
    { id: "projectiles", icon: "stat_projectiles", name: "Снаряды", amount: 1, integer: true, ranged: true, label: "снарядов основного оружия" },
    { id: "pierce", icon: "stat_pierce", name: "Пробитие", amount: 1, integer: true, ranged: true, label: "пробития основного оружия" },
    { id: "cdBoost", icon: "stat_cooldown", name: "Перезарядка", amount: .025, unit: " п.п.", runStat: true, label: "к сокращению перезарядки активки" },
    { id: "area", icon: "stat_area", name: "Радиус", amount: .05, label: "к размеру атак и областей", percent: true },
    { id: "duration", icon: "stat_duration", name: "Длительность", amount: .08, label: "к длительности призывов, контроля и Бастиона", percent: true },
    { id: "projectileSpeed", icon: "stat_projectile_speed", name: "Скорость снарядов", amount: .10, ranged: true, label: "к скорости снарядов основного оружия", percent: true },
    { id: "regen", icon: "stat_regeneration", name: "Регенерация", amount: .35, label: "HP в секунду" },
    { id: "dodge", icon: "stat_dodge", name: "Уклонение", amount: .02, unit: " п.п.", label: "к шансу уклонения" },
    { id: "lifesteal", icon: "stat_lifesteal", name: "Вампиризм", amount: .006, label: "нанесённого урона восстанавливается как HP", percent: true },
    { id: "luck", icon: "stat_luck", name: "Удача", amount: .12, runStat: true, label: "к удаче при выборе редкости пассивок", percent: true },
    { id: "xpBoost", icon: "stat_xp", name: "Опыт", amount: .08, runStat: true, label: "к получаемому XP", percent: true },
    { id: "goldBoost", icon: "stat_greed", name: "Золото", amount: .10, runStat: true, label: "к итоговому золоту", percent: true },
  ];
  const MECHANICAL = [
    { id: "execute", icon: "passive_boss_damage", name: "Охотник на боссов", amount: 0.09, label: "урона по боссам", percent: true },
    { id: "first_hit", name: "Первый удар", amount: 0.12, label: "урона по целям с полным HP", percent: true },
    { id: "ricochet", icon: "passive_ricochet", name: "Рикошет", amount: .075, unit: " п.п.", ranged: true, label: "к шансу одного рикошета снаряда при попадании" },
    { id: "killBlast", icon: "passive_kill_blast", name: "Взрыв при убийстве", amount: .04, unit: " п.п.", label: "к шансу взрыва на месте убитого врага" },
    { id: "critHeal", icon: "passive_crit_heal", name: "Лечение при крите", amount: .65, label: "HP при критическом попадании" },
    { id: "frozenDamage", icon: "passive_frozen_damage", name: "Урон замороженным", amount: .15, label: "урона по врагам, замороженным песочными часами", percent: true },
    { id: "summonDamage", icon: "passive_summon_damage", name: "Усиление призывов", amount: .12, label: "к урону призванных существ", percent: true },
    { id: "knockback", icon: "passive_knockback", name: "Отталкивание", amount: 4, label: "ед. отталкивания при нанесении урона" },
    { id: "eliteDamage", icon: "passive_elite_damage", name: "Урон элите", amount: .13, label: "урона по элитным врагам", percent: true },
    { id: "lowHpDamage", icon: "passive_low_hp_damage", name: "Бонус при низком HP", amount: .12, label: "урона при 35% здоровья и ниже", percent: true },
    { id: "periodicShield", icon: "passive_periodic_shield", name: "Периодический щит", amount: 5, label: "к запасу щита, который обновляется каждые 14 с" },
  ];
  const PASSIVE_CATALOG = [...PASSIVES, ...MECHANICAL];
  const PASSIVE_CAPS = { critChance: .95, dodge: .65, cdBoost: .65, ricochet: 1, killBlast: 1,
    projectiles: 5, pierce: 8, area: 1, duration: 1, projectileSpeed: 1.5, lifesteal: .25, knockback: 60 };
  const PASSIVE_DEFAULTS = Object.fromEntries(PASSIVE_CATALOG.filter(item => !item.runStat).map(item => [item.id, 0]));
  const SHIELD_PERIOD = 14;
  const PICKUP_DROPS = [
    { kind: "heart", chance: .017, value: .15 },
    { kind: "hourglass", chance: .010, value: 5 },
    { kind: "magnet", name: "Магнит", chance: .008 },
    { kind: "bomb", name: "Бомба", chance: .006, value: 80 },
    { kind: "boots", name: "Сапоги", chance: .009, duration: 10, multiplier: 1.5 },
    { kind: "rage", name: "Ярость", chance: .009, duration: 10, multiplier: 2 },
  ];
  const PICKUPS = Object.fromEntries(PICKUP_DROPS.map(drop => [drop.kind, drop]));
  const PICKUP_WEIGHTS = PICKUP_DROPS.map(drop => drop.chance);
  PICKUP_WEIGHTS.push(1 - PICKUP_WEIGHTS.reduce((sum, chance) => sum + chance, 0));
  const TIERS = [
    ["Обычная", 1, "#bfc5bf"], ["Необычная", 1.5, "#80ba86"], ["Редкая", 2, "#7caee1"],
    ["Эпическая", 3, "#b48ada"], ["Легендарная", 4, "#e5aa5e"], ["Мифическая", 6, "#e77e83"],
    ["Божественная", 10, "#e0b0e8"],
  ];
  const RARITIES = {
    level: [45, 30, 15, 7, 2.5, 0.45, 0.05],
    mini: [0, 35, 30, 20, 10, 4, 1],
    final: [0, 0, 0, 0, 60, 30, 10],
  };
  const FOES = {
    slime: { name: "Слизень", radius: 11, hp: 36, speed: 73, damage: 14, xp: 1 },
    wolf: { name: "Волк", radius: 10, hp: 39, speed: 120, damage: 17, xp: 1 },
    golem: { name: "Голем", radius: 17, hp: 110, speed: 54, damage: 24, xp: 5 },
    shooter: { name: "Гриб-стрелок", radius: 12, hp: 51, speed: 65, damage: 16, xp: 5 },
    bomb: { name: "Взрывной гриб", radius: 12, hp: 47, speed: 92, damage: 28, xp: 5 },
    witch: { name: "Лесная ведьма", radius: 13, hp: 88, speed: 62, damage: 22, xp: 5 },
    spirit: { name: "Дух леса", radius: 12, hp: 79, speed: 85, damage: 16, xp: 5 },
    fairy: { name: "Заражённая фея", radius: 11, hp: 69, speed: 78, damage: 15, xp: 5 },
    boar: { name: "Кабан", radius: 15, hp: 91, speed: 89, damage: 23, xp: 5 },
    beetle: { name: "Жук", radius: 8, hp: 26, speed: 105, damage: 11, xp: 1 },
    king: { name: "Король слизней", radius: 31, hp: 760, speed: 70, damage: 32, xp: 25, kind: "mini" },
    alpha: { name: "Альфа-волк", radius: 28, hp: 980, speed: 102, damage: 35, xp: 25, kind: "mini" },
    colossus: { name: "Грибной колосс", radius: 33, hp: 1280, speed: 62, damage: 39, xp: 25, kind: "mini" },
    ent: { name: "Древний энт", radius: 46, hp: 3400, speed: 56, damage: 44, xp: 25, kind: "final" },
  };
  const POOLS = WAVES.map(w => w.pool);
  const SPAWN = { x: 30.5 * TILE, y: 21.5 * TILE };
  const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const title = id => AUTO.find(attack => attack.id === id).name;
  const xpAt = level => Math.round(6 + level * 2.8 + Math.pow(level - 1, 1.38));
  function runProgress(run) {
    const timePart = run.elapsed / Math.max(1, run.stage.time);
    const killBonus = Math.min(.22, run.kills / Math.max(60, run.stage.time * 1.15));
    return Math.min(1, timePart + killBonus);
  }
  const forestClearings = [
    [10, 9, 6.7, 4.8], [29, 7, 4.0, 3.2], [48, 10, 7.1, 4.9],
    [8, 21, 4.6, 4.0], [30, 21, 7.6, 6.3], [51, 22, 4.8, 4.1],
    [11, 33, 6.2, 4.7], [30, 34, 4.7, 3.5], [48, 32, 7.0, 5.0],
  ];
  // Start, end, bend, walkable half-width in cells, visible tread in world pixels.
  const forestRoutes = [
    [0, 1, [20, 7], 3.1, 102], [1, 2, [38, 12], 2.8, 84],
    [0, 3, [15, 17], 2.9, 90], [1, 4, [25, 16], 3.2, 108],
    [2, 5, [43, 16], 3.1, 97], [3, 4, [19, 26], 3.4, 119],
    [4, 5, [40, 16], 3.2, 110], [3, 6, [5, 28], 3.0, 96],
    [4, 7, [34, 29], 3.0, 105], [5, 8, [43, 26], 3.2, 93],
    [6, 7, [21, 39], 3.0, 92], [7, 8, [39, 28], 3.1, 105],
    [1, 3, [19, 19], 2.7, 72], [4, 6, [22, 29], 2.9, 86],
  ].map(([from, to, [cx, cy], clearance, tread]) => {
    const [x0, y0] = forestClearings[from], [x1, y1] = forestClearings[to];
    const points = Array.from({ length: 45 }, (_, n) => {
      const t = n / 44, u = 1 - t;
      return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
    });
    return { from, to, points, clearance, tread };
  });
  const forestLandmarks = [
    { col: 10, row: 4, id: "pilot", index: "forest_prop_cottage", scale: .80 },
    { col: 28, row: 3, id: "pilot", index: "forest_prop_arch", scale: .67 },
    { col: 48, row: 5, id: "pilot", index: "forest_prop_arch", scale: .78 },
    { col: 54, row: 6, id: "pilot", index: "forest_prop_crystal_cyan", scale: .60 },
    { col: 27, row: 15, id: "pilot", index: "forest_prop_crystal_cyan", scale: .76 },
    { col: 15, row: 28, id: "runeTree", index: 0, scale: .90 },
    { col: 43, row: 28, id: "runeTree", index: 0, scale: .69 },
    { col: 52, row: 27, id: "pilot", index: "forest_prop_cottage", scale: .65 },
    { col: 56, row: 31, id: "pilot", index: "forest_prop_crystal_cyan", scale: .65 },
  ];
  const forestPond = { x: 6.3, y: 33.4, rx: 2.8, ry: 2.6 };
  const waterTiles = Uint8Array.from({ length: COLS * ROWS }, (_, index) =>
    ((index % COLS - forestPond.x) / forestPond.rx) ** 2 + ((Math.floor(index / COLS) - forestPond.y) / forestPond.ry) ** 2 <= 1);
  const tiles = buildArena(forestClearings, forestRoutes, waterTiles);
  const skyTerraces = [
    [[30, 33, 7.7, 4.1], [30, 36, 4.6, 3.2]],
    [[12, 21, 8.6, 7.3], [9, 14, 5.2, 4.1]],
    [[30, 8, 6.7, 4.4]],
    [[48, 21, 8.6, 7.3], [51, 14, 5.2, 4.1]],
  ];
  const skyBridges = [
    [0, 1, 21, 33], [1, 2, 19, 10], [2, 3, 43, 10], [3, 0, 39, 33],
  ].map(([from, to, bx, by]) => {
    const [x0, y0] = skyTerraces[from][0], [x1, y1] = skyTerraces[to][0];
    const points = Array.from({ length: 49 }, (_, i) => {
      const t = i / 48, u = 1 - t;
      return [u * u * x0 + 2 * t * u * bx + t * t * x1, u * u * y0 + 2 * t * u * by + t * t * y1];
    });
    return { from, to, points, clearance: 2.35 };
  });
  const skyIslands = skyTerraces.map(terrace => buildArena(terrace));
  const skyGround = Uint8Array.from(tiles, (_, i) => skyIslands.some(island => island[i]));
  const skyTiles = buildArena(skyTerraces.flat(), skyBridges);
  const skyResolution = 8;
  const skyFineIslands = skyTerraces.map(terrace => buildArena(terrace, [], null, skyResolution));
  const skySurface = {
    tiles: buildArena(skyTerraces.flat(), skyBridges, null, skyResolution),
    islands: skyFineIslands,
    cols: COLS * skyResolution, rows: ROWS * skyResolution, cell: TILE / skyResolution,
  };
  skySurface.ground = Uint8Array.from(skySurface.tiles, (_, i) => skyFineIslands.some(island => island[i]));
  // Navigation stays on coarse cells, but its waypoints must fit inside the finer visible surface.
  // Footprints are in atlas pixels relative to the base, independent of the crown.
  const sceneryTypes = {
    oak: { index:"forest_prop_oak", base:[[0,-7,19]], split:52, wind:1 },
    sunlitCanopy: { base:[[-32,-24,18],[42,-20,18]], split:68, wind:1 },
    deepCanopy: { base:[[-29,-22,18],[45,-22,17]], split:70, wind:1 },
    pines: { base:[[-30,-20,18],[40,-18,17]], split:45, wind:.6 },
    purpleTree: { base:[[0,-25,32]], split:77, wind:.7, light:"#fc9deb" },
    arch: { index:"forest_prop_arch", base:[[-70,-15,24],[70,-15,24]], split:87, light:"#ffcb70" },
    cottage: { index:"forest_prop_cottage", base:[[-50,-29,36],[0,-30,39],[50,-30,35]], split:69, light:"#ffb35a" },
    pillars: { base:[[-52,-27,23],[6,-30,27],[63,-27,19]], split:39 },
    crystal: { base:[[0,-30,38]], split:42, light:"#65f7ff" },
    mossRocks: { base:[[-42,-31,30],[10,-34,36],[60,-23,22]], split:35 },
    lantern: { base:[], split:30, light:"#ffc669" },
    flowerBush: { base:[], split:26, wind:1 },
    fence: { base:[], split:24 },
  };
  const skyProps = [];
  function landmark(type,col,row,scale,decorative=false) {
    const spec=sceneryTypes[type];
    const x=(col+.5)*TILE, y=(row+.5)*TILE;
    const footprint=decorative ? [] : spec.base.map(([dx,dy,r])=>({x:x+dx*scale,y:y+dy*scale,r:r*scale}));
    skyProps.push({ ...spec, type, id:spec.index?"pilot":"forestDetails", index:spec.index??type,
      x,y,scale,footprint,depth:y-12*scale });
  }
  landmark("arch",30,5.75,1.08);
  landmark("arch",30,37.9,1.1);
  landmark("pillars",9.5,12.4,.61);
  landmark("sunlitCanopy",12,13.2,.89);
  landmark("pillars",51,12,.65);
  landmark("sunlitCanopy",48,13,.92);
  landmark("cottage",51.8,25.6,1.12);
  landmark("crystal",54.8,20.8,.57);
  landmark("oak",26.75,30.88,.89);
  landmark("oak",34.5,35.6,1.01);
  landmark("oak",43,21.5,1.13);
  landmark("oak",7.5,23,1.05);
  landmark("lantern",26.5,32.9,.32);
  landmark("lantern",33.5,32.9,.32);
  landmark("purpleTree",29.5,22,1.65,true);
  landmark("pillars",25.9,21.7,.55,true);
  landmark("pillars",33.2,21.7,.55,true);
  // Backdrops flank the lanes. Keep the four terrace centres and bridge axes open.
  landmark("deepCanopy",28.3,30.7,.71);
  landmark("sunlitCanopy",32.7,30.8,.66);
  landmark("mossRocks",23.9,34,.5);
  landmark("pillars",26.6,36.3,.52);
  landmark("crystal",27.5,37.1,.42);
  landmark("pines",32.6,37.25,.68);
  landmark("mossRocks",35.9,34.4,.51);
  landmark("deepCanopy",50.6,14,.86);
  landmark("oak",53.3,15.2,.92);
  landmark("mossRocks",55.3,18.9,.56);
  landmark("pines",54.55,23.75,.65);
  landmark("fence",50,25.9,.35);
  landmark("flowerBush",53.5,25.4,.41);
  landmark("pillars",41.5,23,.55);
  landmark("mossRocks",42.55,24.25,.44);
  landmark("lantern",48.6,19.5,.35);
  landmark("deepCanopy",8,15.1,.82);
  landmark("pines",5.5,18.8,.76);
  landmark("crystal",5.3,21.4,.65);
  landmark("mossRocks",10.9,27.05,.53);
  landmark("pillars",18.1,23.6,.68);
  landmark("sunlitCanopy",17.1,20,.89);
  landmark("lantern",11.6,19,.35);
  landmark("oak",26.7,6.6,.95);
  landmark("sunlitCanopy",33.4,6.8,.93);
  landmark("pillars",25.55,7.55,.47);
  landmark("mossRocks",35.1,7.5,.46);
  landmark("crystal",32.6,11.05,.5);
  landmark("pines",27.8,11.1,.68);
  landmark("flowerBush",27.4,22.72,.39,true);
  landmark("flowerBush",32,22.8,.34,true);
  // Rasterize once for movement, flow fields and spawns. Keep the terrain underneath.
  skySurface.bodies=skySurface.tiles.slice();
  const {cell,cols}=skySurface;
  for (const prop of skyProps) for (const {x,y,r} of prop.footprint) {
    for(let row=Math.floor((y-r)/cell);row<=(y+r)/cell;row++) {
      for(let col=Math.floor((x-r)/cell);col<=(x+r)/cell;col++) {
        if(Math.hypot((col+.5)*cell-x,(row+.5)*cell-y)<=r) skySurface.bodies[row*cols+col]=0;
      }
    }
  }
  for (const [i, open] of skyTiles.entries()) {
    if (!open) continue;
    const { x, y } = tileCenter(i);
    if (!canStand(x, y, 13, skyTiles)) skyTiles[i] = 0;
  }
  // A walkable pocket between rocks may be smaller than a navigation step.
  // Exclude isolated waypoints from spawn lists without sealing off fine-grid movement.
  const skySpawn={x:30.5*TILE,y:33.5*TILE};
  const origin=cellOf(skySpawn.x,skySpawn.y);
  const connectedSky=flowFrom(origin,0,skyTiles);
  for(const [index,distance] of connectedSky.entries()) if(distance<0) skyTiles[index]=0;
  const fireClearings = [
    [15, 21, 9.6, 8.2],
    [45, 21, 9.6, 8.2],
    [30, 8.5, 6.8, 4.8],
    [30, 33.5, 6.8, 4.8],
    [7, 21, 3.6, 3.6],
    [53, 21, 3.6, 3.6],
  ];
  const fireRoutes = [
    [0, 2, [21, 12], 3.3, 114],
    [2, 1, [39, 12], 3.3, 114],
    [1, 3, [39, 30], 3.3, 114],
    [3, 0, [21, 30], 3.3, 114],
    [0, 1, [30, 14], 2.9, 98],
    [0, 1, [30, 28], 2.9, 98],
    [4, 0, [11, 21], 3.0, 96],
    [1, 5, [49, 21], 3.0, 96],
  ].map(([from, to, [cx, cy], clearance, tread]) => {
    const [x0, y0] = fireClearings[from], [x1, y1] = fireClearings[to];
    const points = Array.from({ length: 49 }, (_, n) => {
      const t = n / 48, u = 1 - t;
      return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
    });
    return { from, to, points, clearance, tread };
  });
  const fireCenterBlocked = (resolution = 1) => {
    const cols = COLS * resolution, rows = ROWS * resolution;
    const cx = (30 + .5) * resolution - .5, cy = (21 + .5) * resolution - .5;
    const rx = 4.6 * resolution, ry = 3.8 * resolution;
    return Uint8Array.from({ length: cols * rows }, (_, i) => {
      const x = i % cols, y = Math.floor(i / cols);
      return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 ? 1 : 0;
    });
  };
  const fireTiles = buildArena(fireClearings, fireRoutes, fireCenterBlocked(1));
  const fireSurface = {
    tiles: buildArena(fireClearings, fireRoutes, fireCenterBlocked(skyResolution), skyResolution),
    cols: COLS * skyResolution, rows: ROWS * skyResolution, cell: TILE / skyResolution,
  };
  const firePropSpecs = {
    forge: { base: [[-48, -26, 36], [8, -28, 40], [52, -24, 30]], split: 74, light: "#ff9b3d" },
    arch: { base: [[-66, -16, 24], [66, -16, 24]], split: 86, light: "#ffd26b" },
    crystalCluster: { base: [[-36, -24, 36], [36, -24, 36], [0, -34, 42]], split: 66, light: "#ffaa33" },
    basaltSpire: { base: [[-26, -22, 26], [26, -22, 26]], split: 58, light: "#ff782b" },
    brazier: { base: [[0, -10, 14]], split: 46, light: "#ffaa44" },
    charredTree: { base: [[0, -14, 20]], split: 58, wind: .45, light: "#ff7426" },
    bannerPillar: { base: [[0, -18, 22]], split: 54, wind: .3 },
    fireBush: { base: [], split: 28, wind: .7 },
  };
  const fireProps = [];
  function fireLandmark(type, col, row, scale, decorative = false) {
    const spec = firePropSpecs[type];
    const x = (col + .5) * TILE, y = (row + .5) * TILE;
    const footprint = decorative ? [] : spec.base.map(([dx, dy, r]) => ({ x: x + dx * scale, y: y + dy * scale, r: r * scale }));
    fireProps.push({ ...spec, type, id: "fireDetails", index: type, x, y, scale, footprint, depth: y - 12 * scale });
  }
  // Central magma crystal island (non-playable focal landmark)
  fireLandmark("crystalCluster", 30, 22.1, 1.38, true);
  // Four cardinal portal arches matching fire_concept_map_v01.png
  fireLandmark("arch", 30, 4.4, 1.05);
  fireLandmark("arch", 30, 38.4, 1.05);
  fireLandmark("arch", 4.6, 21.4, .98);
  fireLandmark("arch", 55.4, 21.4, .98);
  // Two ruined volcanic forges grounded on the NW and SE clearing rims
  fireLandmark("forge", 13.8, 15.6, 1.12);
  fireLandmark("forge", 46.8, 28.4, 1.12);
  // Basalt spires with lava cracks flanking the figure-eight loops (keeping clearings wide)
  fireLandmark("basaltSpire", 22.0, 16.6, .74);
  fireLandmark("basaltSpire", 38.0, 16.6, .74);
  fireLandmark("basaltSpire", 22.0, 26.8, .72);
  fireLandmark("basaltSpire", 38.0, 26.8, .72);
  fireLandmark("basaltSpire", 45.2, 14.8, .82);
  fireLandmark("basaltSpire", 14.8, 28.4, .80);
  // Torch braziers lighting the portals and clearings
  fireLandmark("brazier", 26.2, 7.8, .50);
  fireLandmark("brazier", 33.8, 7.8, .50);
  fireLandmark("brazier", 26.2, 34.4, .50);
  fireLandmark("brazier", 33.8, 34.4, .50);
  fireLandmark("brazier", 16.2, 16.2, .48);
  fireLandmark("brazier", 43.8, 27.6, .48);
  // Charred trees, war banners & volcanic red shrubs grounded inside the rim
  fireLandmark("charredTree", 10.6, 16.8, .80);
  fireLandmark("charredTree", 49.4, 16.8, .80);
  fireLandmark("charredTree", 10.8, 26.2, .78);
  fireLandmark("charredTree", 49.2, 26.2, .78);
  fireLandmark("bannerPillar", 24.8, 10.2, .64);
  fireLandmark("bannerPillar", 35.6, 10.2, .64);
  fireLandmark("bannerPillar", 24.8, 32.2, .64);
  fireLandmark("bannerPillar", 35.6, 32.2, .64);
  fireLandmark("fireBush", 18.0, 13.8, .48);
  fireLandmark("fireBush", 42.0, 13.8, .48);
  fireLandmark("fireBush", 18.0, 29.0, .46);
  fireLandmark("fireBush", 42.0, 29.0, .46);
  fireLandmark("fireBush", 8.8, 19.2, .44);
  fireLandmark("fireBush", 51.2, 23.6, .44);

  fireSurface.bodies = fireSurface.tiles.slice();
  for (const prop of fireProps) for (const { x, y, r } of prop.footprint) {
    for (let row = Math.floor((y - r) / cell); row <= (y + r) / cell; row++) {
      for (let col = Math.floor((x - r) / cell); col <= (x + r) / cell; col++) {
        if (Math.hypot((col + .5) * cell - x, (row + .5) * cell - y) <= r) fireSurface.bodies[row * cols + col] = 0;
      }
    }
  }
  for (const [i, open] of fireTiles.entries()) {
    if (!open) continue;
    const { x, y } = tileCenter(i);
    if (!canStand(x, y, 13, fireTiles)) fireTiles[i] = 0;
  }
  const fireSpawn = { x: 15.5 * TILE, y: 21.5 * TILE };
  const fireOrigin = cellOf(fireSpawn.x, fireSpawn.y);
  const connectedFire = flowFrom(fireOrigin, 0, fireTiles);
  for (const [index, d] of connectedFire.entries()) if (d < 0) fireTiles[index] = 0;

  const MAPS = {
    forest: makeLocation("forest", "Зачарованный лес", tiles, SPAWN),
    fire: makeLocation("fire", "Раскалённые земли", fireTiles, fireSpawn),
    sky: makeLocation("sky", "Небесные острова", skyTiles, skySpawn),
  };
  const bossRoutes=flowFrom(origin,46,skyTiles);
  MAPS.sky.bossFloor=MAPS.sky.bossFloor.filter(index=>bossRoutes[index]>=0);
  Object.assign(MAPS.sky, { props: skyProps, terraces: skyTerraces, islands: skyIslands, ground: skyGround, bridges: skyBridges, surface: skySurface });
  const fireBossRoutes = flowFrom(fireOrigin, 46, fireTiles);
  MAPS.fire.bossFloor = MAPS.fire.bossFloor.filter(index => fireBossRoutes[index] >= 0);
  Object.assign(MAPS.fire, { props: fireProps, clearings: fireClearings, routes: fireRoutes, surface: fireSurface });

  function makeLocation(id, name, grid, spawn) {
    const openTiles = [...grid.keys()].filter(index => grid[index]);
    const bossFloor = openTiles.filter(index => {
      const { x, y } = tileCenter(index);
      return canStand(x, y, 48, grid);
    });
    return { id, name, tiles: grid, spawn, openTiles, bossFloor };
  }

  function buildArena(clearings, routes = [], blocked, resolution = 1) {
    // Shared, connected loops with wider chambers at major junctions.
    const cols = COLS * resolution, rows = ROWS * resolution;
    const map = new Uint8Array(cols * rows);
    function clearing(cx, cy, rx, ry) {
      cx = (cx + .5) * resolution - .5;
      cy = (cy + .5) * resolution - .5;
      rx *= resolution;
      ry *= resolution;
      for (let y = Math.max(resolution * 2, Math.floor(cy - ry)); y <= Math.min(rows - 1 - 2 * resolution, cy + ry); y++) {
        for (let x = Math.max(resolution * 2, Math.floor(cx - rx)); x <= Math.min(cols - 1 - 2 * resolution, cx + rx); x++) {
          const index = y * cols + x;
          if (!blocked?.[index] && ((cx - x) / rx) ** 2 + ((cy - y) / ry) ** 2 <= 1) map[index] = 1;
        }
      }
    }
    for (const area of clearings) clearing(...area);
    for (const route of routes) {
      for (const [x, y] of route.points) clearing(x, y, route.clearance, route.clearance);
    }
    return map;
  }

  function cellOf(x, y) {
    return Math.floor(y / TILE) * COLS + Math.floor(x / TILE);
  }

  function tileCenter(index) {
    return { x: (index % COLS + 0.5) * TILE, y: (Math.floor(index / COLS) + 0.5) * TILE };
  }

  function canStand(x, y, radius, grid = tiles) {
    if (x - radius < 0 || y - radius < 0 || x + radius >= WORLD.width || y + radius >= WORLD.height) return false;
    const surface = grid === skyTiles ? skySurface : grid === fireTiles ? fireSurface : null;
    const cells = surface ? (radius ? surface.bodies : surface.tiles) : grid;
    const size = surface?.cell ?? TILE, cols = surface?.cols ?? COLS;
    const minX = Math.floor((x - radius) / size);
    const maxX = Math.floor((x + radius) / size);
    const minY = Math.floor((y - radius) / size);
    const maxY = Math.floor((y + radius) / size);
    if (radius === 0) return !!cells[minY * cols + minX];
    for (let row = minY; row <= maxY; row++) {
      for (let col = minX; col <= maxX; col++) {
        if (cells[row * cols + col]) continue;
        const nx = clamp(x, col * size, (col + 1) * size);
        const ny = clamp(y, row * size, (row + 1) * size);
        if ((x - nx) ** 2 + (y - ny) ** 2 < radius ** 2) return false;
      }
    }
    return true;
  }

  function move(run, body, vx, vy, dt) {
    const x = body.x + vx * dt;
    const y = body.y + vy * dt;
    if (canStand(x, body.y, body.radius, run.location.tiles)) body.x = x;
    if (canStand(body.x, y, body.radius, run.location.tiles)) body.y = y;
  }

  function movePlayer(run, vx, vy, dt) {
    const p = run.player;
    const origin = { x: p.x, y: p.y };
    move(run, p, vx, 0, dt);
    const blocks = start => run.foes.some(enemy => {
      if (enemy.hp <= 0) return false;
      const after = distance(p, enemy);
      return after < p.radius + enemy.radius - 3 && after < distance(start, enemy);
    });
    if (blocks(origin)) p.x = origin.x;
    const mid = { x: p.x, y: p.y };
    move(run, p, 0, vy, dt);
    if (blocks(mid)) p.y = mid.y;
  }

  function flowFrom(start, radius, grid = tiles) {
    const field = new Int16Array(grid.length).fill(-1);
    const queue = [start];
    field[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const index = queue[i];
      for (const [dx, dy] of NEIGHBORS) {
        const col = index % COLS + dx;
        const row = Math.floor(index / COLS) + dy;
        const next = row * COLS + col;
        if (col < 0 || col >= COLS || !grid[next] || field[next] >= 0) continue;
        const center = tileCenter(next);
        if (radius && !canStand(center.x, center.y, radius, grid)) continue;
        field[next] = field[index] + 1;
        queue.push(next);
      }
    }
    return field;
  }

  function profile() {
    return { version: 1, gold: 0, wins: 0, runs: 0, kills: 0, difficulty: 0, active: 1, heroActive: { archer: 1, mage: 1, druid: 1 },
      upgrades: { maxHp: 0, damage: 0, haste: 0, speed: 0, xp: 0, armor: 0, magnet: 0, gold: 0, cooldown: 0, luck: 0, reroll: 0 } };
  }

  function restore(raw) {
    const fresh = profile();
    if (!raw || raw.version !== fresh.version) return fresh;
    const valid = (value, min, max) => Number.isSafeInteger(value) ? clamp(value, min, max) : min;
    for (const key of ["gold", "wins", "runs", "kills"]) fresh[key] = valid(raw[key], 0, Number.MAX_SAFE_INTEGER);
    fresh.difficulty = valid(raw.difficulty, 0, STAGES.length - 1);
    fresh.active = valid(raw.active, 1, 10);
    for (const id of Object.keys(fresh.heroActive)) fresh.heroActive[id] = valid(raw.heroActive?.[id], 1, 10);
    for (const key of Object.keys(fresh.upgrades)) fresh.upgrades[key] = valid(raw.upgrades?.[key], 0, key === "reroll" ? 5 : 10);
    return fresh;
  }

  function createRun(meta, difficulty = 0, rng = Math.random, hero = "knight", map = "forest", heat = 0) {
    if (!Object.hasOwn(HEROES, hero)) hero = "knight";
    const config = HEROES[hero];
    const location = Object.hasOwn(MAPS, map) ? MAPS[map] : MAPS.forest;
    const maxHp = config.hp * (1 + meta.upgrades.maxHp * .05);
    const clampedHeat = clamp(Math.round(heat || 0), 0, 5);
    const weather = pickWeather(location.id, difficulty, clampedHeat);
    return {
      rng, hero, location, stage: STAGES[difficulty], difficulty, heat: clampedHeat, weather,
      elapsed: 0, phase: "playing", nextSpawn: 0, miniCount: 0,
      wave: 1, waveName: WAVES[0].name, nextEvent: 68, eventIndex: 0, banner: null,
      finalSpawned: false, kills: 0, gold: 0, freeRevives: 1, adRevives: 2,
      rerolls: 1 + meta.upgrades.reroll, adRerolls: 3, activeLeft: 0, activeCd: 0, attackCd: 0, bootsUntil: 0, rageUntil: 0,
      foes: [], pickups: [], chests: [], shots: [], friendlyShots: [], heroEffects: [], pantheonFields: [], warnings: [], flashes: [], cards: [], reward: null,
      flow: null, nextFlow: 0, claimed: false, totals: {}, auto: {}, passives: {}, weapon: 1, level: 1, xp: 0, goal: xpAt(1), combatHealing: 0,
      activeLevel: hero === "knight" ? meta.active : meta.heroActive?.[hero] ?? 1,
      xpBoost: meta.upgrades.xp * .03 + ((BIOME_MODS[location.id]?.xp ?? 1) - 1),
      goldBoost: meta.upgrades.gold * .05 + ((BIOME_MODS[location.id]?.gold ?? 1) - 1) + clampedHeat * .20,
      cdBoost: meta.upgrades.cooldown * .01, luck: meta.upgrades.luck * .05, endGold: 0,
      player: { ...PASSIVE_DEFAULTS, ...location.spawn, radius: 13, hp: maxHp, maxHp, shield: 0, guard: 0, damage: meta.upgrades.damage * .03,
        speed: meta.upgrades.speed * .02, haste: meta.upgrades.haste * .02, armor: config.armor + meta.upgrades.armor,
        magnet: 64 * (1 + .05 * meta.upgrades.magnet), execute: 0, first_hit: 0 },
    };
  }

  function weighted(rng, weights) {
    let pick = rng() * weights.reduce((sum, weight) => sum + weight, 0);
    for (let i = 0; i < weights.length; i++) {
      pick -= weights[i];
      if (pick < 0) return i;
    }
    return weights.findLastIndex(weight => weight > 0);
  }

  function choose(run, items) {
    return items[Math.floor(run.rng() * items.length)];
  }

  function passiveRoom(run, item) {
    const stats = item.runStat ? run : run.player;
    return (PASSIVE_CAPS[item.id] ?? Infinity) - stats[item.id];
  }

  function passivePool(run, items) {
    return items.filter(item => (!item.ranged || run.hero !== "knight") && passiveRoom(run, item) > 1e-8)
      .map(item => ({ ...item, type: "passive" }));
  }

  function passiveValue(item) {
    const unit = item.unit ?? (item.percent ? "%" : "");
    const amount = Number((item.amount * (unit ? 100 : 1)).toFixed(2));
    return "+" + amount + unit;
  }

  function rewardOptions(run, context, count) {
    const owned = Object.keys(run.auto);
    const pools = [
      owned.length < 6 ? AUTO.filter(a => !run.auto[a.id]).map(a => ({ id: a.id, type: "auto", name: a.name, detail: a.detail })) : [],
      owned.filter(id => run.auto[id].level < 10).map(id => ({
        id, type: "auto", name: title(id), detail: "Уровень " + (run.auto[id].level + 1) + " · +18% базового урона",
      })),
      run.weapon < 10 ? [{ id: HEROES[run.hero].icon, type: "weapon", name: HEROES[run.hero].weapon,
        detail: "Уровень " + (run.weapon + 1) + " · +18% базового урона" }] : [],
      passivePool(run, PASSIVES),
      passivePool(run, MECHANICAL),
    ];
    const weights = [25, 25, 15, 25, 10];
    const rewards = [];
    while (rewards.length < count) {
      const group = weighted(run.rng, weights.map((weight, i) => pools[i].length ? weight : 0));
      const pool = pools[group];
      const item = choose(run, pool);
      pool.splice(pool.indexOf(item), 1);
      const option = { ...item };
      if (item.type === "passive") {
        const rarity = RARITIES[context].map((weight, i) => weight * (1 + i * run.luck * .2));
        const [name, strength, color] = TIERS[weighted(run.rng, rarity)];
        const scaled = item.amount * strength;
        option.amount = Math.min(item.integer ? Math.floor(scaled) : scaled, passiveRoom(run, item));
        option.tier = name;
        option.color = color;
        option.detail = name + " · " + passiveValue(option) + " " + item.label;
      }
      rewards.push(option);
    }
    return rewards;
  }

  function applyReward(run, reward) {
    if (reward.type === "weapon") run.weapon++;
    if (reward.type === "auto") {
      const item = run.auto[reward.id] ??= { level: 0, cd: 0 };
      item.level++;
    }
    if (reward.type === "passive") {
      const stat = reward.runStat ? run : run.player;
      const amount = Math.min(reward.amount, passiveRoom(run, reward));
      stat[reward.id] += amount;
      const passive = run.passives[reward.id] ??= {
        name: reward.name, amount: 0, label: reward.label, percent: reward.percent, unit: reward.unit,
      };
      passive.amount += amount;
      if (reward.id === "maxHp") run.player.hp += amount;
      if (reward.id === "periodicShield") {
        run.player.guard += amount;
        run.nextGuard ??= run.elapsed + SHIELD_PERIOD;
      }
    }
  }

  function levelCheck(run) {
    if (run.xp < run.goal) return false;
    run.xp -= run.goal;
    run.level++;
    run.goal = xpAt(run.level);
    run.cards = rewardOptions(run, "level", 3);
    run.phase = "level";
    return true;
  }

  function takeCard(run, index) {
    if (run.phase !== "level" || !run.cards[index]) return false;
    applyReward(run, run.cards[index]);
    run.cards = [];
    run.phase = "playing";
    levelCheck(run);
    return true;
  }

  function reroll(run, paid = false) {
    const key = paid ? "adRerolls" : "rerolls";
    if (run.phase !== "level" || run[key] <= 0) return false;
    run[key]--;
    run.cards = rewardOptions(run, "level", 3);
    return true;
  }

  function spawnAt(run, view, big) {
    const field = big ? run.flow?.big : run.flow?.normal;
    const list = big ? run.location.bossFloor : run.location.openTiles;
    const margin = 30;
    function suitable(index) {
      const spot = tileCenter(index);
      return (!field || field[index] >= 0) &&
        (spot.x < view.x - margin || spot.x > view.x + view.width + margin ||
         spot.y < view.y - margin || spot.y > view.y + view.height + margin);
    }
    for (let i = 0; i < 36; i++) {
      const index = choose(run, list);
      if (suitable(index)) return tileCenter(index);
    }
    const hidden = list.find(suitable);
    if (hidden !== undefined) return tileCenter(hidden);
    if (!big) return null;
    // Boss fallback when the viewport covers all reachable off-screen floor.
    const far = list.reduce((best, index) => {
      if (field && field[index] < 0) return best;
      return best === -1 || distance(tileCenter(index), run.player) > distance(tileCenter(best), run.player) ? index : best;
    }, -1);
    return far === -1 ? null : tileCenter(far);
  }

  function setBanner(run, text, sub = "", color = "#ffe28a", duration = 2.9) {
    run.banner = { text, sub, color, started: run.elapsed, until: run.elapsed + duration };
  }

  function spawnEnemy(run, type, spot, elite = false) {
    const base = FOES[type];
    const progress = runProgress(run);
    const bm = BIOME_MODS[run.location?.id] ?? BIOME_MODS.forest;
    const stageHp = (run.stage.hpMult ?? (1 + run.difficulty * .42)) * (1 + (run.heat ?? 0) * .20);
    const stageDmg = (run.stage.dmgMult ?? (1 + run.difficulty * .22)) * (1 + (run.heat ?? 0) * .16);
    // Pantheon-tuned scaling: mobs scale sharply across Waves 1-5 so 6-slot Pantheon builds stay tense!
    const waveScale = base.kind ? (1 + progress * .25) : (1 + progress * 1.48);
    const size = elite ? 1.45 : 1;
    const maxHp = Math.round(base.hp * stageHp * bm.hp * waveScale * (elite ? 3.1 : 1));
    run.foes.push({ ...base, ...spot, type, maxHp, hp: maxHp, radius: base.radius * size,
      speed: base.speed * bm.speed * (1 + progress * .14) * (elite ? 1.08 : 1),
      damage: Math.round(base.damage * stageDmg * (1 + progress * .35) * (elite ? 1.45 : 1)),
      kind: base.kind ?? (elite ? "elite" : "mob"), timer: 1.4 + run.rng() * 1.4, pattern: 0, hit: 0 });
  }

  function triggerWaveEvent(run, view) {
    const kind = run.eventIndex++ % 3;
    if (kind === 0) {
      setBanner(run, "НАТИСК ОРДЫ", "Быстрая волна окружает арену", "#ff9454");
      const pack = run.wave >= 3 ? ["wolf", "boar", "beetle"] : ["wolf", "beetle"];
      const count = Math.min(10, 5 + run.wave + run.difficulty);
      for (let i = 0; i < count && run.foes.length < 210; i++) {
        const spot = spawnAt(run, view, false);
        if (spot) spawnEnemy(run, choose(run, pack), spot, false);
      }
    } else if (kind === 1) {
      setBanner(run, "ОХОТА ЭЛИТЫ", "Отряд элитных врагов вышел на след", "#d685ff");
      const elites = run.wave >= 4 ? ["golem", "witch", "boar"] : ["golem", "wolf", "shooter"];
      for (let i = 0; i < 2 && run.foes.length < 210; i++) {
        const spot = spawnAt(run, view, false);
        if (spot) spawnEnemy(run, choose(run, elites), spot, true);
      }
    } else {
      const isFire = run.location?.id === "fire";
      setBanner(run, isFire ? "ВУЛКАНИЧЕСКИЙ ВЫБРОС" : "ДАРЫ АРЕНЫ", isFire ? "Уклоняйся от разломов лавы" : "Усиление появилось неподалёку", isFire ? "#ff6842" : "#7df7c4");
      if (isFire) {
        for (let i = 0; i < 3; i++) {
          const a = run.rng() * Math.PI * 2, d = 55 + run.rng() * 110;
          telegraph(run, run.player.x + Math.cos(a) * d, run.player.y + Math.sin(a) * d, 58, 1.25 + i * .2, 26 * (run.stage.dmgMult ?? 1), "Лава");
        }
      }
      const bonusKind = choose(run, ["rage", "boots", "magnet", "heart"]);
      const drop = PICKUPS[bonusKind];
      const a = run.rng() * Math.PI * 2;
      const px = run.player.x + Math.cos(a) * 110, py = run.player.y + Math.sin(a) * 110;
      if (canStand(px, py, 14, run.location.tiles)) {
        run.pickups.push({ x: px, y: py, kind: bonusKind, value: drop?.value ?? 1 });
      }
    }
  }

  function schedule(run, view) {
    const progress = runProgress(run);
    const waveIdx = Math.min(WAVES.length - 1, Math.floor(progress * WAVES.length));
    if (waveIdx + 1 > run.wave && !run.finalSpawned) {
      run.wave = waveIdx + 1;
      run.waveName = WAVES[waveIdx].name;
      if (run.nextSpawn < Infinity) {
        setBanner(run, "ВОЛНА " + run.wave + " · " + run.waveName.toUpperCase(), "Враги усиливаются", "#ffe28a");
      }
    }
    if (!run.finalSpawned && run.elapsed >= run.stage.time) {
      const spot = spawnAt(run, view, true);
      if (spot) {
        spawnEnemy(run, "ent", spot);
        run.finalSpawned = true;
        setBanner(run, "ФИНАЛЬНЫЙ БОСС", "Древний энт вышел на арену", "#ff5c5c", 3.6);
      }
      return;
    }
    if (run.finalSpawned) return;
    const miniAt = run.stage.time * (run.miniCount + 1) / (run.stage.minis + 1);
    if (run.miniCount < run.stage.minis && run.elapsed >= miniAt) {
      const spot = spawnAt(run, view, true);
      if (spot) {
        const miniType = ["king", "alpha", "colossus"][run.miniCount % 3];
        spawnEnemy(run, miniType, spot);
        const repeat = Math.floor(run.miniCount / 3);
        const enemy = run.foes.at(-1);
        enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * (1 + repeat * .42));
        run.miniCount++;
        if (run.nextSpawn < Infinity) {
          setBanner(run, "МИНИ-БОСС · " + FOES[miniType].name.toUpperCase(), "Победи ради сундука", "#ffaa44", 3.2);
        }
      }
    }
    if (run.nextSpawn < Infinity && run.elapsed >= run.nextEvent) {
      run.nextEvent = run.elapsed + Math.max(48, 70 - run.difficulty * 4);
      triggerWaveEvent(run, view);
    }
    if (run.elapsed >= run.nextSpawn) {
      const w = WAVES[waveIdx];
      const spawnMult = run.stage.spawnMult ?? 1;
      run.nextSpawn = run.elapsed + Math.max(.20, w.cadence / spawnMult);
      const batch = w.batch + (run.difficulty >= 2 ? 1 : 0);
      const eliteChance = w.eliteChance + run.difficulty * .02;
      for (let i = 0; i < batch && run.foes.length < 210; i++) {
        const spot = spawnAt(run, view, false);
        if (spot) spawnEnemy(run, choose(run, w.pool), spot, w.eliteChance > 0 && run.rng() < eliteChance);
      }
    }
  }

  function updateFlow(run) {
    const { tiles: grid, bossFloor } = run.location;
    const cell = cellOf(run.player.x, run.player.y);
    if (run.elapsed < run.nextFlow && run.flow) return;
    if (run.flow?.cell !== cell) {
      const nearestWaypoint=list=>list.reduce((best,index)=>
        distance(tileCenter(index),run.player)<distance(tileCenter(best),run.player)?index:best,list[0]);
      const start=grid[cell]?cell:nearestWaypoint(run.location.openTiles);
      let bigCell = cell;
      const center = tileCenter(cell);
      if (!canStand(center.x,center.y,46,grid) || (grid===skyTiles && bossRoutes[cell]<0)) {
        bigCell=nearestWaypoint(bossFloor);
      }
      run.flow = {cell,normal:flowFrom(start,0,grid),big:flowFrom(bigCell,46,grid)};
    }
    run.nextFlow = run.elapsed + .23;
  }

  function shortPath(run, enemy, player) {
    const d = distance(enemy, player);
    if (d > 180) return false;
    const steps = Math.ceil(d / 20);
    for (let i = 1; i < steps; i++) {
      if (!canStand(enemy.x + (player.x - enemy.x) * i / steps, enemy.y + (player.y - enemy.y) * i / steps,
        enemy.radius, run.location.tiles)) return false;
    }
    return true;
  }

  function direction(enemy, run) {
    const p = run.player;
    if (shortPath(run, enemy, p)) return p;
    const index = cellOf(enemy.x, enemy.y);
    const field = enemy.radius >= 26 ? run.flow.big : run.flow.normal;
    let next = index;
    let best = field[index] >= 0 ? field[index] : Infinity;
    for (const [dx, dy] of NEIGHBORS) {
      const candidate = index + dy * COLS + dx;
      const center = tileCenter(candidate);
      const value = field[candidate];
      if (value >= 0 && value < best && canStand(center.x, center.y, enemy.radius, run.location.tiles)) {
        best = value;
        next = candidate;
      }
    }
    if (next !== index) {
      const center = tileCenter(index);
      const target = tileCenter(next);
      if (next % COLS !== index % COLS && Math.abs(center.y - enemy.y) > 4) return { x: enemy.x, y: center.y };
      if (next % COLS === index % COLS && Math.abs(center.x - enemy.x) > 4) return { x: center.x, y: enemy.y };
      return target;
    }
    return enemy.radius >= 26 ? tileCenter(index) : p;
  }

  function flash(run, x, y, radius, color, ttl = .18) {
    run.flashes.push({ x, y, radius, color, ttl, max: ttl });
  }

  function healPlayer(run, amount) {
    const p = run.player;
    const value = Math.min(p.maxHp - p.hp, amount);
    if (value <= 0) return;
    p.hp += value;
    flash(run, p.x, p.y, 0, "#9be9a1", .55);
    run.flashes.at(-1).text = "+" + Number(value.toFixed(2));
  }

  function damagePlayer(run, amount, from) {
    const p = run.player;
    if (p.shield > 0 || run.activeLeft > 0 || run.phase !== "playing") return;
    if (p.dodge && run.rng() < p.dodge) {
      p.shield = .5;
      flash(run, p.x, p.y - p.radius, 0, "#cad5da", .45);
      run.flashes.at(-1).text = "Уклонение";
      return;
    }
    let received = Math.max(1, Math.round(amount * 100 / (100 + (run.hero === "knight" ? 1.2 : 1) * p.armor)));
    const absorbed = Math.min(received, p.guard);
    p.guard -= absorbed;
    received -= absorbed;
    if (!received) {
      p.shield = .5;
      flash(run, p.x, p.y - p.radius, 0, "#9cd6ee", .45);
      run.flashes.at(-1).text = "Блок";
      return;
    }
    p.hp = Math.max(0, p.hp - received);
    p.shield = .5;
    p.hitAt = run.elapsed;
    p.lastDamage = received;
    flash(run, p.x, p.y, 24, "#f38b86");
    run.flashes.at(-1).text = "-" + received;
    if (from) {
      const d = distance(from, p) || 1;
      move(run, p, (p.x - from.x) / d * 17, (p.y - from.y) / d * 17, 1);
    }
    if (p.hp <= 0) {
      p.deathAt = run.elapsed;
      if (run.freeRevives || run.adRevives) run.phase = "death";
      else finish(run, false);
    }
  }

  function controlResistance(enemy) {
    return enemy.kind === "final" ? .2 : enemy.kind === "mini" ? .4 : enemy.kind === "elite" ? .7 : 1;
  }

  function pushEnemy(enemy, origin, distance, fallback = 0) {
    const dx = enemy.x - origin.x, dy = enemy.y - origin.y;
    const angle = Math.hypot(dx, dy) > .01 ? Math.atan2(dy, dx) : fallback;
    const force = distance * controlResistance(enemy) / .2;
    enemy.push = { vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, left: .2 };
  }

  function hurt(run, enemy, damage, source, elemental = false, directedPush = false) {
    if (enemy.hp <= 0) return;
    const p = run.player;
    // Pantheon elemental status synergies (parameter/condition interactions, no evolutions)
    const isBurning = enemy.burnUntil > run.elapsed;
    const isSlowed = enemy.moveSlowUntil > run.elapsed || enemy.attackSlowUntil > run.elapsed;
    const isStunned = enemy.stunUntil > run.elapsed;
    const bonus = 1 + (enemy.kind === "mini" || enemy.kind === "final" ? p.execute : 0)
      + (enemy.hp === enemy.maxHp ? p.first_hit : 0) + (enemy.kind === "elite" ? p.eliteDamage : 0)
      + (enemy.frozenUntil > run.elapsed ? p.frozenDamage : 0)
      + (p.hp <= p.maxHp * .35 ? p.lowHpDamage : 0)
      + (isBurning ? .10 : 0)
      + (isStunned ? .20 : 0);
    const crit = run.rng() < .05 + p.critChance + (isSlowed ? .12 : 0);
    const amount = Math.round(damage * HEROES[run.hero].damage * (1 + p.damage) * bonus *
      (elemental && run.hero === "mage" ? 1.15 : 1) * (crit ? 1.65 + p.critDamage : 1));
    const dealt = Math.min(enemy.hp, amount);
    run.totals[source] = (run.totals[source] || 0) + Math.min(Math.ceil(enemy.hp), amount);
    enemy.hp -= amount;
    enemy.hit = .12;
    if (enemy.hp > 0 && p.knockback && !directedPush) pushEnemy(enemy, p, p.knockback);
    run.combatHealing += dealt * p.lifesteal + (crit ? p.critHeal : 0);
    flash(run, enemy.x, enemy.y - enemy.radius, 0, crit ? "#f3cd71" : "#eeeae0", .48);
    run.flashes.at(-1).text = amount.toString();
    run.flashes.at(-1).crit = crit;
  }

  function nearest(run, center, reach, accept = () => true) {
    let target = null;
    let limit = reach;
    for (const enemy of run.foes) {
      if (enemy.hp <= 0) continue;
      const d = distance(enemy, center) - enemy.radius;
      if (d < limit && accept(enemy)) { target = enemy; limit = d; }
    }
    return target;
  }

  function clearShot(run, from, to) {
    const steps = Math.ceil(distance(from, to) / 18);
    for (let i = 1; i < steps; i++) {
      const progress = i / steps;
      if (!canStand(from.x + (to.x - from.x) * progress, from.y + (to.y - from.y) * progress, 3, run.location.tiles)) return false;
    }
    return true;
  }

  function rangedAttack(run) {
    const hero = HEROES[run.hero];
    const p = run.player;
    if (run.pendingShot && run.elapsed >= run.pendingShot.at) {
      const { target, angle } = run.pendingShot;
      const speed = hero.projectileSpeed * (1 + p.projectileSpeed);
      for (let i = 0; i <= p.projectiles; i++) {
        const spread = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * .14;
        run.friendlyShots.push({
          x: p.x, y: p.y, angle: angle + spread, speed, target, type: run.hero, ttl: hero.reach / speed,
          damage: hero.power * (1 + .18 * (run.weapon - 1)), pierced: new Set(),
          remaining: 1 + p.pierce + (run.hero === "archer" ? 1 : 0),
        });
      }
      run.pendingShot = null;
    }
    if (run.attackCd > 0 || run.pendingShot || p.heroCue?.action === "active" && run.elapsed - p.heroCue.started < .5) return;
    const target = nearest(run, p, hero.reach, foe => clearShot(run, p, foe));
    if (!target) return;
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    p.heroCue = { action: "attack", started: run.elapsed, angle };
    run.pendingShot = { at: run.elapsed + hero.release, target, angle };
    run.attackCd = Math.max(.45, hero.interval / (hero.haste * (1 + p.haste)));
  }

  function advanceFriendlyShots(run, dt) {
    const hero = HEROES[run.hero];
    const p = run.player;
    for (const shot of run.friendlyShots) {
      if (shot.type === "druid") {
        const target = shot.target?.hp > 0 && !shot.pierced.has(shot.target) ? shot.target :
          nearest(run, shot, 250, foe => !shot.pierced.has(foe));
        if (target) shot.angle = Math.atan2(target.y - shot.y, target.x - shot.x);
      }
      shot.x += Math.cos(shot.angle) * shot.speed * dt;
      shot.y += Math.sin(shot.angle) * shot.speed * dt;
      shot.ttl -= dt;
      if (!canStand(shot.x, shot.y, 3, run.location.tiles)) shot.ttl = 0;
      if (shot.ttl <= 0) continue;
      const primary = run.foes.find(foe => foe.hp > 0 && !shot.pierced.has(foe) && distance(shot, foe) < foe.radius + 5);
      if (!primary) continue;
      if (shot.type === "mage") {
        const radius = hero.splashRadius * (1 + p.area);
        for (const foe of run.foes) {
          if (distance(shot, foe) <= radius + foe.radius) hurt(run, foe, shot.damage, hero.weapon, true);
        }
        flash(run, shot.x, shot.y, radius, "#d4a3ff", .24);
        run.flashes.at(-1).impactFx = "mage";
      } else {
        hurt(run, primary, shot.damage, hero.weapon, shot.type === "druid");
        flash(run, shot.x, shot.y, 18, shot.type === "druid" ? "#8bf299" : "#ffe28a", .16);
        Object.assign(run.flashes.at(-1), { impactFx: shot.type, angle: shot.angle });
      }
      shot.pierced.add(primary);
      if (!shot.bounced && p.ricochet && run.rng() < p.ricochet) {
        const bounce = nearest(run, shot, 175, foe => !shot.pierced.has(foe) && clearShot(run, shot, foe));
        if (bounce) {
          flash(run, shot.x, shot.y, 24, "#ffe47a", .18);
          Object.assign(run.flashes.at(-1), { impactFx: "ricochet", toX: bounce.x, toY: bounce.y });
          shot.bounced = true;
          shot.target = bounce;
          shot.angle = Math.atan2(bounce.y - shot.y, bounce.x - shot.x);
          shot.ttl = Math.max(shot.ttl, (distance(shot, bounce) + 10) / shot.speed);
          shot.remaining++;
        }
      }
      if (--shot.remaining <= 0) shot.ttl = 0;
    }
    run.friendlyShots = run.friendlyShots.filter(shot => shot.ttl > 0);
  }

  function activeTarget(run, radius) {
    const candidates = run.foes.filter(foe => foe.hp > 0 && distance(foe, run.player) < 450);
    let best = run.player, bestScore = 0;
    for (const candidate of candidates) {
      const score = candidates.filter(other => distance(other, candidate) < radius).length;
      if (score > bestScore || score === bestScore && distance(run.player, candidate) < distance(run.player, best)) {
        best = candidate;
        bestScore = score;
      }
    }
    return best;
  }

  const ACTIVE_PHASE = 6 / 14;
  function advanceHeroEffects(run, dt) {
    const config = HEROES[run.hero];
    const power = 1 + .12 * (run.activeLevel - 1);
    for (const effect of run.heroEffects) {
      if (effect.type === "entHit" || effect.type === "entExpire") continue;
      const age = run.elapsed - effect.started;
      if (effect.type === "druid" && !effect.triggered && age >= ACTIVE_PHASE + 2 / 14) {
        effect.triggered = true;
        const p = run.player;
        const spot = canStand(effect.x, effect.y, 17, run.location.tiles) ? effect : p;
        run.summon = { x: spot.x, y: spot.y, radius: 17,
          expires: run.elapsed + (config.summonDuration + (run.activeLevel - 1) * .5) * (1 + run.player.duration), nextAttack: 0 };
      }
      if (effect.type === "druid" || age < 2 * ACTIVE_PHASE) continue;
      const hits = effect.type === "archer" ? 3 : 1;
      while (effect.hits < hits && age >= 2 * ACTIVE_PHASE + effect.hits * .11) {
        effect.hits++;
        for (const foe of run.foes) {
          if (distance(effect, foe) <= effect.radius + foe.radius) hurt(run, foe, config.activePower * power, config.active, true);
        }
      }
    }
    run.heroEffects = run.heroEffects.filter(effect => run.elapsed - effect.started < 4 * ACTIVE_PHASE);
    const summon = run.summon;
    if (!summon) return;
    if (run.elapsed >= summon.expires) {
      run.heroEffects.push({ type: "entExpire", x: summon.x, y: summon.y, radius: 64, started: run.elapsed - 3 * ACTIVE_PHASE });
      run.summon = null;
      return;
    }
    const target = nearest(run, summon, 330);
    const goal = target ?? run.player;
    const d = distance(summon, goal);
    if (d > (target ? 52 : 68)) {
      const speed = 140;
      move(run, summon, (goal.x - summon.x) / d * speed, (goal.y - summon.y) / d * speed, dt);
    }
    if (target && d <= 65 && run.elapsed >= summon.nextAttack) {
      summon.nextAttack = run.elapsed + 1.05;
      summon.artCue = { action: "attack", started: run.elapsed, angle: Math.atan2(target.y - summon.y, target.x - summon.x) };
      summon.impactAt = run.elapsed + 1 / 7;
    }
    if (summon.impactAt !== undefined && run.elapsed >= summon.impactAt) {
      delete summon.impactAt;
      const radius = 72 * (1 + run.player.area);
      for (const foe of run.foes) {
        if (distance(foe, summon) <= radius + foe.radius) {
          hurt(run, foe, config.summonPower * (1.25 + run.player.summonDamage) * power, config.active);
        }
      }
      run.heroEffects.push({ type: "entHit", x: summon.x, y: summon.y, radius, started: run.elapsed - 2 * ACTIVE_PHASE });
    }
  }

  const PANTHEON_COLORS = { Игнис: "#ff9141", Нерея: "#76caff", Терра: "#e4bd8b", Зефир: "#ddffe1" };
  const PANTHEON_FLASH_DURATION = {
    fireball: .42, ring: 1.15, ignis_meteor_shower_icon: .27, ignis_fire_blades_icon: .27,
    ignis_phoenix_icon: .48, ignis_fire_trail_icon: .44, ignis_volcano_icon: .45, ignis_fire_breath_icon: .50,
    nerea_orbital_drops_icon: .30, nerea_healing_rain_icon: .49, terra_orbital_stones_icon: .30,
    terra_stone_hail_icon: .38, terra_shockwave_icon: .19, zephyr_orbital_feathers_icon: .30,
    zephyr_vortex_trail_icon: .40, zephyr_cutting_storm_icon: .42,
  };
  const GROUND_PANTHEON_EFFECTS = new Set([
    "ring", "ignis_fire_trail_icon", "whirlpool", "quake", "terra_shockwave_icon", "zephyr_vortex_trail_icon",
  ]);
  const VOLLEY_ANGLES = [-.25, 0, .25];
  const ORBIT_HIT = 36;

  function pantheonOrbit(center, area, angle) {
    return [0, 1, 2].map(i => {
      const direction = angle + i * Math.PI * 2 / 3;
      return { x: center.x + Math.cos(direction) * (area - ORBIT_HIT), y: center.y + Math.sin(direction) * (area - ORBIT_HIT) };
    });
  }

  function inPantheonArea(enemy, attack, center, facing, area, points, inner) {
    const d = distance(enemy, center);
    if (d > area + enemy.radius) return false;
    if (attack.shape === "orbit") return points.some(point => distance(enemy, point) <= ORBIT_HIT + enemy.radius);
    if (attack.shape === "wave") return d + enemy.radius >= inner;
    if (!attack.shape) return true;
    const angle = Math.atan2(enemy.y - center.y, enemy.x - center.x) - facing;
    if (attack.shape === "cone") return d <= enemy.radius ||
      Math.cos(angle) >= Math.cos(attack.width + Math.asin(enemy.radius / d));
    const angles = attack.shape === "volley" ? VOLLEY_ANGLES : [0];
    return angles.some(offset => Math.cos(angle - offset) * d >= -enemy.radius &&
      Math.abs(Math.sin(angle - offset) * d) <= attack.width + enemy.radius);
  }

  function hitPantheon(run, attack, center, damage, facing, area, points, field) {
    const now = run.elapsed;
    let hit = false;
    for (const enemy of run.foes) {
      if (enemy.hp <= 0 || field.hit?.has(enemy) ||
          !inPantheonArea(enemy, attack, center, facing, area, points, field.inner)) continue;
      field.hit?.add(enemy);
      hit = true;
      hurt(run, enemy, damage, attack.name, true, !!attack.push);
      if (enemy.hp <= 0) continue;
      const resistance = controlResistance(enemy) * (1 + run.player.duration);
      if (attack.burnDamage) {
        const power = attack.burnDamage * damage / attack.damage;
        if (!enemy.burn || enemy.burn.power <= power) {
          const next = enemy.burn?.next ?? now + .4;
          enemy.burn = { power, next, ticks: 3, source: attack.name };
        }
      }
      if (attack.attackSlow) enemy.attackSlowUntil = Math.max(enemy.attackSlowUntil ?? 0, now + attack.attackSlow * resistance);
      if (attack.moveSlow) enemy.moveSlowUntil = Math.max(enemy.moveSlowUntil ?? 0, now + attack.moveSlow * resistance);
      if (attack.stun) enemy.stunUntil = Math.max(enemy.stunUntil ?? 0, now + attack.stun * resistance);
      if (attack.push) {
        const origin = attack.pushFromHero || attack.id === "blade" ? run.player : center;
        pushEnemy(enemy, origin, attack.push + run.player.knockback, facing);
      }
    }
    if (hit && attack.heal) healPlayer(run, attack.heal);
  }

  function pantheonFlash(run, field, center, area, facing, points, duration, prepare = false) {
    const { attack } = field;
    flash(run, center.x, center.y, area, attack.color ?? PANTHEON_COLORS[attack.god], duration);
    Object.assign(run.flashes.at(-1), { pantheon: attack.id, fx: attack.fx, form: attack.shape,
      width: attack.width, facing, points, prepare, pulse: field.done,
      ground: prepare || GROUND_PANTHEON_EFFECTS.has(attack.id) });
  }

  function releasePantheon(run, field) {
    const { attack, facing, damage } = field;
    let center = field;
    if (attack.target === "summon") center = nearest(run, field, attack.reach, foe => clearShot(run, field, foe));
    if (attack.shape === "orbit") center = run.player;
    if (!center) return;
    const area = attack.shape === "wave" ? attack.area * (field.done + 1) / attack.pulses : attack.area;
    const points = attack.shape === "orbit" ? pantheonOrbit(center, area, facing + (run.elapsed - field.started) * 5) : null;
    hitPantheon(run, attack, center, damage, facing, area, points, field);
    if (attack.shape === "wave") field.inner = area;
    if (attack.id !== "ring" || field.done === 0) {
      pantheonFlash(run, field, center, area, facing, points, PANTHEON_FLASH_DURATION[attack.id] ?? .55);
    }
  }

  function advancePantheon(run) {
    for (const enemy of run.foes) {
      const burn = enemy.burn;
      while (enemy.hp > 0 && burn?.ticks > 0 && run.elapsed >= burn.next) {
        hurt(run, enemy, burn.power, burn.source, true);
        burn.next += .4;
        if (--burn.ticks === 0) delete enemy.burn;
      }
    }
    for (const field of run.pantheonFields) {
      while (field.done < field.pulses && run.elapsed >= field.next) {
        releasePantheon(run, field);
        field.done++;
        field.next += field.attack.period ?? .5;
      }
    }
    if (run.pantheonFields.length) {
      run.pantheonFields = run.pantheonFields.filter(field => field.done < field.pulses || run.elapsed < field.expires);
    }
  }

  function cast(run, dt, previous) {
    const p = run.player;
    const attackTime = dt * (run.rageUntil > run.elapsed ? PICKUPS.rage.multiplier : 1);
    run.attackCd -= attackTime;
    if (run.hero !== "knight") {
      rangedAttack(run);
    } else if (run.attackCd <= 0) {
      const hero = HEROES.knight;
      const reach = hero.reach * (1 + p.area);
      const radius = (hero.reach + 4) * (1 + p.area);
      const target = nearest(run, p, reach);
      if (target) {
        const facing = Math.atan2(target.y - p.y, target.x - p.x);
        for (const enemy of run.foes) {
          if (distance(p, enemy) > radius + enemy.radius) continue;
          const angle = Math.atan2(enemy.y - p.y, enemy.x - p.x) - facing;
          if (Math.cos(angle) >= .02) hurt(run, enemy, hero.power * (1 + .18 * (run.weapon - 1)), hero.weapon);
        }
        flash(run, p.x, p.y, radius, "#e6e9c2", .16);
        run.flashes.at(-1).arc = facing;
        run.attackCd = Math.max(.18, hero.interval / (1 + p.haste));
      }
    }
    for (const base of AUTO) {
      const item = run.auto[base.id];
      if (!item) continue;
      item.cd -= attackTime;
      if (item.cd > 0) continue;
      const scale = 1 + p.area;
      const attack = p.area ? { ...base, area: base.area * scale,
        reach: base.reach * ((base.shape || base.target === "self") ? scale : 1),
        width: base.width && base.width * (base.shape === "cone" ? 1 : scale) } : base;
      const trail = attack.target === "trail";
      if (trail && distance(p, previous) < .01) continue;
      const target = trail ? previous : nearest(run, p, attack.reach, foe => attack.target !== "summon" || clearShot(run, p, foe));
      if (!target) continue;
      let center = target;
      if (attack.target === "strong") {
        for (const enemy of run.foes) {
          if (enemy.hp > center.hp && distance(enemy, p) - enemy.radius < attack.reach) center = enemy;
        }
      }
      if (attack.target === "group") {
        let best = 0;
        for (const enemy of run.foes.filter(e => e.hp > 0 && distance(e, p) < attack.reach).slice(0, 35)) {
          const count = run.foes.filter(e => e.hp > 0 && distance(e, enemy) < attack.area).length;
          if (count > best) { center = enemy; best = count; }
        }
      }
      if (attack.target === "random") {
        center = choose(run, run.foes.filter(foe => foe.hp > 0 && distance(foe, p) - foe.radius < attack.reach));
      }
      const facing = Math.atan2(center.y - p.y, center.x - p.x);
      if (trail) {
        center = { ...previous, radius: 3 };
        move(run, center, Math.cos(facing) * 28, Math.sin(facing) * 28, 1);
      }
      if (attack.shape || attack.target === "self" || attack.target === "summon") center = p;
      const summon = attack.target === "summon";
      const summonPower = summon ? 1 + p.summonDamage + (run.hero === "druid" ? .25 : 0) : 1;
      const damage = attack.damage * (1 + .18 * (item.level - 1)) * summonPower;
      const started = run.elapsed;
      const pulses = summon ? Math.floor(attack.pulses * (1 + p.duration) + 1e-8) : attack.pulses ?? (attack.id === "ring" ? 3 : 1);
      const field = { x: center.x, y: center.y, attack, facing, started, damage, done: 0, pulses, inner: 0,
        next: started + (attack.delay ?? 0), expires: summon ? started + attack.period * attack.pulses * (1 + p.duration) : 0 };
      if (attack.shape === "wave") field.hit = new Set();
      if (attack.delay) pantheonFlash(run, field, center, attack.area, facing, null, attack.delay, true);
      else {
        releasePantheon(run, field);
        field.done++;
        field.next += attack.period ?? .5;
      }
      if (field.done < pulses || summon) run.pantheonFields.push(field);
      item.cd = Math.max(.24, attack.interval / (1 + p.haste));
    }
  }

  function telegraph(run, x, y, radius, duration, damage, label) {
    run.warnings.push({ x, y, radius, ttl: duration, max: duration, damage, label });
  }

  function pose(run, enemy, action) {
    enemy.artCue = { action, started: run.elapsed, angle: Math.atan2(run.player.y - enemy.y, run.player.x - enemy.x) };
  }

  function bossAttack(run, enemy) {
    const p = run.player;
    const attack = enemy.pattern++;
    const warn = (x, y, radius, ttl, label) => {
      telegraph(run, x, y, radius, ttl, enemy.damage * 1.2, label);
      run.warnings.at(-1).artAngle = enemy.artCue.angle;
      run.warnings.at(-1).artOwner = enemy;
    };
    pose(run, enemy, enemy.kind === "final" ? ["roots", "arm_slam", "wood_spikes", "falling_branches"][attack % 4] :
      { king: "jump_aoe", alpha: "dash", colossus: "spores" }[enemy.type]);
    if (enemy.kind === "final") {
      if (attack % 4 === 0) {
        const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
        for (let i = 1; i <= 4; i++) warn(enemy.x + Math.cos(angle) * i * 55, enemy.y + Math.sin(angle) * i * 55, 39, 1, "Корни");
      } else if (attack % 4 === 1) {
        warn(enemy.x, enemy.y, 120, 1.05, "Удар руками");
      } else if (attack % 4 === 2) {
        warn(p.x, p.y, 66, .85, "Шипы");
        warn(p.x - 82, p.y + 44, 44, 1.1, "Шипы");
        warn(p.x + 82, p.y - 44, 44, 1.1, "Шипы");
      } else {
        for (let i = 0; i < 4; i++) warn(p.x + (run.rng() - .5) * 230, p.y + (run.rng() - .5) * 170, 56, 1.05 + i * .15, "Ветки");
      }
    } else if (enemy.type === "alpha") {
      const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      for (let i = 1; i < 4; i++) warn(enemy.x + Math.cos(angle) * i * 46, enemy.y + Math.sin(angle) * i * 46, 34, .68, "Рывок");
      run.warnings.at(-1).leap = enemy;
    } else if (enemy.type === "king") {
      warn(p.x, p.y, 81, .95, "Прыжок");
      run.warnings.at(-1).leap = enemy;
    } else {
      for (const offset of [-70, 0, 70]) warn(p.x + offset, p.y + offset * .5, 44, .9, "Споры");
    }
  }

  function enemies(run, dt) {
    const p = run.player;
    const spacing = new Map();
    for (const enemy of run.foes) {
      if (enemy.hp <= 0) continue;
      enemy.hit = Math.max(0, enemy.hit - dt);
      const stunned = enemy.stunUntil > run.elapsed || enemy.frozenUntil > run.elapsed;
      const pushing = enemy.push?.left > 0;
      if (pushing) {
        const push = enemy.push;
        const step = Math.min(dt, push.left);
        move(run, enemy, push.vx, push.vy, step);
        if ((push.left -= step) <= 0) delete enemy.push;
      }
      if (stunned && !enemy.armed) continue;
      const bossEnraged = (enemy.kind === "mini" || enemy.kind === "final") && enemy.hp < enemy.maxHp * .5;
      enemy.timer -= dt * (!enemy.armed && enemy.attackSlowUntil > run.elapsed ? .6 : 1) * (bossEnraged ? 1.25 : 1);
      const d = distance(enemy, p);
      const target = direction(enemy, run);
      const vector = Math.hypot(target.x - enemy.x, target.y - enemy.y) || 1;
      const ranged = enemy.type === "shooter";
      const speed = enemy.speed * (enemy.type === "boar" && d < 170 ? 1.55 : 1) * (enemy.moveSlowUntil > run.elapsed ? .55 : 1);
      if (!stunned && !pushing && !(ranged && d < 185 && shortPath(run, enemy, p))) {
        const factor = enemy.radius + p.radius > d ? .15 : 1;
        move(run, enemy, (target.x - enemy.x) / vector * speed * factor, (target.y - enemy.y) / vector * speed * factor, dt);
      }
      const col = Math.floor(enemy.x / 48);
      const row = Math.floor(enemy.y / 48);
      for (const dx of [-1, 0, 1]) {
        for (const dy of [-1, 0, 1]) {
          for (const other of spacing.get((row + dy) * COLS + col + dx) ?? []) {
            const overlap = enemy.radius + other.radius - distance(enemy, other);
            if (overlap <= 0) continue;
            const angle = Math.atan2(enemy.y - other.y, enemy.x - other.x);
            move(run, enemy, Math.cos(angle) * overlap * .55, Math.sin(angle) * overlap * .55, 1);
          }
        }
      }
      const cell = row * COLS + col;
      if (!spacing.has(cell)) spacing.set(cell, []);
      spacing.get(cell).push(enemy);

      if (!stunned && distance(enemy, p) < enemy.radius + p.radius + 1) damagePlayer(run, enemy.damage, enemy);
      if (run.phase !== "playing") return;
      if (enemy.timer > 0) continue;
      if ((enemy.kind === "mini" || enemy.kind === "final") && d < 330) {
        bossAttack(run, enemy);
        enemy.timer = enemy.kind === "final" ? 2.65 : 3.45;
      } else if (ranged && d < 205) {
        const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
        run.shots.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * 235, vy: Math.sin(angle) * 235, ttl: 2, damage: enemy.damage });
        pose(run, enemy, "release");
        enemy.timer = 1.9;
      } else if (enemy.type === "bomb" && d <= 85 && !enemy.armed) {
        enemy.armed = true;
        telegraph(run, enemy.x, enemy.y, 66, .65, enemy.damage, "Взрыв");
        pose(run, enemy, "arm");
        run.warnings.at(-1).artOwner = enemy;
        enemy.speed *= .12;
        enemy.timer = .65;
      } else if (enemy.type === "bomb" && enemy.armed) {
        enemy.hp = 0;
        enemy.selfDestruct = true;
      } else if (enemy.type === "witch" && d < 220 && !run.finalSpawned && run.foes.length < 190) {
        spawnEnemy(run, "beetle", { x: enemy.x, y: enemy.y });
        pose(run, enemy, "summon");
        flash(run, enemy.x, enemy.y, 28, "#dec090", .38);
        run.flashes.at(-1).artSprite = "summon";
        enemy.timer = 7;
      } else if ((enemy.type === "fairy" || enemy.type === "spirit") && d < 270) {
        for (const other of run.foes) {
          if (other !== enemy && other.hp > 0 && distance(other, enemy) < 70) {
            if (enemy.type === "fairy") other.hp = Math.min(other.maxHp, other.hp + 10);
            else other.timer -= .22;
            flash(run, other.x, other.y, 17, "#b1d5a5", .28);
            run.flashes.at(-1).artSprite = enemy.type === "fairy" ? "heal" : "empower";
          }
        }
        pose(run, enemy, "attack");
        enemy.timer = 3.2;
      }
    }
  }

  function removeDead(run, allowBlasts = true) {
    const blasts = [];
    run.foes = run.foes.filter(enemy => {
      if (enemy.hp > 0) return true;
      flash(run, enemy.x, enemy.y, enemy.radius, "#9dba95", .65);
      run.flashes.at(-1).artDeath = enemy;
      if (enemy.selfDestruct) return false;
      run.kills++;
      run.gold += { mob: .1, elite: 5, mini: 25, final: 150 }[enemy.kind];
      if (enemy.kind === "mini" || enemy.kind === "final") {
        run.chests.push({ x: enemy.x, y: enemy.y, kind: enemy.kind });
      }
      run.pickups.push({ x: enemy.x, y: enemy.y, kind: "xp", value: enemy.xp });
      if (run.rng() < .055) run.pickups.push({ x: enemy.x + 8, y: enemy.y, kind: "gold", value: 1 });
      const drop = PICKUP_DROPS[weighted(run.rng, PICKUP_WEIGHTS)];
      if (drop) run.pickups.push({ x: enemy.x - 8, y: enemy.y, kind: drop.kind, value: drop.value });
      if (allowBlasts && run.player.killBlast && run.rng() < run.player.killBlast) blasts.push(enemy);
      return false;
    });
    if (!blasts.length) return;
    const radius = 72 * (1 + run.player.area);
    for (const center of blasts) {
      flash(run, center.x, center.y, radius, "#f5b177", .45);
      Object.assign(run.flashes.at(-1), { pantheon: "killBlast", fx: "fire", facing: 0 });
      for (const enemy of run.foes) {
        if (distance(enemy, center) <= radius + enemy.radius) hurt(run, enemy, 26, "Взрыв при убийстве");
      }
    }
    removeDead(run, false);
  }

  function hazards(run, dt) {
    for (const shot of run.shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.ttl -= dt;
      if (!canStand(shot.x, shot.y, 3, run.location.tiles)) shot.ttl = 0;
      if (shot.ttl > 0 && distance(shot, run.player) < run.player.radius + 4) {
        damagePlayer(run, shot.damage, shot);
        shot.ttl = 0;
      }
    }
    run.shots = run.shots.filter(shot => shot.ttl > 0);
    for (const zone of run.warnings) {
      zone.ttl -= dt;
      if (zone.ttl > 0) continue;
      if (zone.leap?.hp > 0) {
        const foe = zone.leap;
        const steps = Math.max(1, Math.ceil(distance(zone, foe) / 15));
        const dx = (zone.x - foe.x) / steps;
        const dy = (zone.y - foe.y) / steps;
        for (let i = 0; i < steps; i++) move(run, foe, dx, dy, 1);
      }
      flash(run, zone.x, zone.y, zone.radius, "#f68472", .24);
      run.flashes.at(-1).artZone = zone;
      if (zone.artOwner?.artCue && zone.artOwner.artCue.released === undefined) zone.artOwner.artCue.released = run.elapsed;
      if (distance(zone, run.player) < zone.radius + run.player.radius) damagePlayer(run, zone.damage, zone);
    }
    run.warnings = run.warnings.filter(zone => zone.ttl > 0);
  }

  function grantPickup(run, item) {
    const p = run.player;
    const targets = [];
    switch (item.kind) {
      case "xp": run.xp += item.value * (1 + run.xpBoost); return;
      case "gold": run.gold += item.value; return;
      case "heart":
        healPlayer(run, p.maxHp * item.value);
        flash(run, p.x, p.y, 28, "#ff7d91", .42);
        Object.assign(run.flashes.at(-1), { pickupFx: "heart", targets: [] });
        return;
      case "hourglass":
        for (const foe of run.foes) {
          const until = run.elapsed + item.value * controlResistance(foe) * (1 + p.duration);
          foe.frozenUntil = Math.max(foe.frozenUntil ?? 0, until);
        }
        flash(run, p.x, p.y, 440, "#9ce3ff", .48);
        Object.assign(run.flashes.at(-1), { pickupFx: "hourglass", targets: [] });
        return;
      case "magnet": {
        let xp = 0;
        run.pickups = run.pickups.filter(pickup => {
          if (pickup.kind !== "xp") return true;
          xp += pickup.value;
          if (targets.length < 10) targets.push(pickup);
          return false;
        });
        run.xp += xp * (1 + run.xpBoost);
        break;
      }
      case "bomb":
        for (const foe of run.foes) {
          if (foe.kind !== "mob" || foe.hp <= 0) continue;
          if (targets.length < 10 && distance(foe, p) < 400) targets.push({ x: foe.x, y: foe.y });
          hurt(run, foe, PICKUPS.bomb.value, PICKUPS.bomb.name);
        }
        // Keep the explosion out of the pickup scan so newly dropped loot survives.
        removeDead(run, false);
        settleCombatHealing(run);
        break;
      case "boots": run.bootsUntil = run.elapsed + PICKUPS.boots.duration; break;
      case "rage": run.rageUntil = run.elapsed + PICKUPS.rage.duration; break;
      default: return;
    }
    flash(run, item.x, item.y, 0, "#ffe4a3", item.kind === "magnet" ? .66 : .55);
    Object.assign(run.flashes.at(-1), { pickupFx: item.kind, targets });
    flash(run, p.x, p.y - p.radius - 14, 0, "#ffe4a3", .72);
    run.flashes.at(-1).text = PICKUPS[item.kind].name;
  }

  function collect(run, dt) {
    const p = run.player;
    const collected = [];
    run.pickups = run.pickups.filter(item => {
      const d = distance(item, p);
      if (d < p.radius + 10) {
        collected.push(item);
        return false;
      }
      if (d < p.magnet) {
        const step = Math.min(d, dt * 370);
        item.x += (p.x - item.x) / d * step;
        item.y += (p.y - item.y) / d * step;
      }
      return true;
    });
    for (const item of collected) grantPickup(run, item);
    const index = run.chests.findIndex(chest => distance(chest, p) < p.radius + 20);
    if (index >= 0) {
      const [chest] = run.chests.splice(index, 1);
      const [reward] = rewardOptions(run, chest.kind, 1);
      applyReward(run, reward);
      run.reward = { ...reward, end: chest.kind === "final" };
      run.phase = "chest";
    } else {
      levelCheck(run);
    }
  }

  function closeChest(run) {
    if (run.phase !== "chest") return false;
    if (run.reward.end) finish(run, true);
    else {
      run.phase = "playing";
      levelCheck(run);
    }
    return true;
  }

  function activate(run) {
    if (run.phase !== "playing" || run.activeCd > 0) return false;
    const hero = HEROES[run.hero];
    if (run.hero === "knight") {
      run.activeLeft = ACTIVE_TIME[run.activeLevel - 1] * (1 + run.player.duration);
      run.activeCd = ACTIVE_CD[run.activeLevel - 1] * (1 - run.cdBoost);
      return true;
    }
    const radius = hero.activeRadius * (1 + run.player.area);
    const p = run.player;
    const target = run.hero === "druid" ? p : activeTarget(run, radius);
    const angle = target === p ? undefined : Math.atan2(target.y - p.y, target.x - p.x);
    p.heroCue = { action: "active", started: run.elapsed, angle };
    run.pendingShot = null;
    run.heroEffects.push({ type: run.hero, x: target.x, y: target.y, radius,
      hits: 0, started: run.elapsed + (run.hero === "archer" ? .3 : .2) });
    run.activeCd = hero.cd * (1 - run.cdBoost);
    return true;
  }

  function revive(run, paid = false) {
    const key = paid ? "adRevives" : "freeRevives";
    if (run.phase !== "death" || run[key] <= 0) return false;
    run[key]--;
    run.player.hp = run.player.maxHp;
    delete run.player.deathAt;
    delete run.player.hitAt;
    delete run.player.lastDamage;
    delete run.player.heroCue;
    run.pendingShot = null;
    run.player.shield = 3;
    for (const enemy of run.foes) {
      const d = distance(enemy, run.player);
      if (d < 100) {
        const angle = Math.atan2(enemy.y - run.player.y, enemy.x - run.player.x);
        for (let i = 0; i < 9; i++) move(run, enemy, Math.cos(angle) * 8, Math.sin(angle) * 8, 1);
      }
    }
    run.phase = "playing";
    return true;
  }

  function finish(run, won) {
    if (run.phase === "result") return false;
    run.endGold = Math.round((run.gold + run.elapsed / 60 * 20) * run.stage.gold * (1 + run.goldBoost));
    run.won = won;
    run.phase = "result";
    return true;
  }

  function claim(run, meta, doubled = false) {
    if (run.phase !== "result" || run.claimed) return 0;
    run.claimed = true;
    run.paidGold = run.endGold * (doubled ? 2 : 1);
    meta.gold += run.paidGold;
    meta.kills += run.kills;
    meta.runs++;
    if (run.won) {
      meta.wins++;
      if (run.difficulty === meta.difficulty) meta.difficulty = Math.min(STAGES.length - 1, meta.difficulty + 1);
    }
    return run.paidGold;
  }

  function settleCombatHealing(run) {
    if (run.combatHealing <= 0) return;
    healPlayer(run, run.combatHealing);
    run.combatHealing = 0;
  }

  function advance(run, dt, controls, view) {
    if (run.phase !== "playing") return;
    run.elapsed += dt;
    const p = run.player;
    run.activeLeft = Math.max(0, run.activeLeft - dt);
    run.activeCd = Math.max(0, run.activeCd - dt);
    p.shield = Math.max(0, p.shield - dt);
    if (p.regen) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
    if (run.elapsed >= run.nextGuard) {
      p.guard = p.periodicShield;
      run.nextGuard += SHIELD_PERIOD;
    }
    const size = Math.hypot(controls.x, controls.y) || 1;
    const speed = 211 * HEROES[run.hero].speed * (1 + p.speed) *
      (run.bootsUntil > run.elapsed ? PICKUPS.boots.multiplier : 1);
    const previous = { x: p.x, y: p.y };
    const wx = run.weather?.windX ?? 0, wy = run.weather?.windY ?? 0;
    movePlayer(run, controls.x / size * speed + wx, controls.y / size * speed + wy, dt);
    run.flashes = run.flashes.filter(flash => (flash.ttl -= dt) > 0);
    updateFlow(run);
    schedule(run, view);
    advancePantheon(run);
    cast(run, dt, previous);
    advanceFriendlyShots(run, dt);
    advanceHeroEffects(run, dt);
    removeDead(run);
    settleCombatHealing(run);
    enemies(run, dt);
    if (run.phase !== "playing") return;
    hazards(run, dt);
    if (run.phase !== "playing") return;
    collect(run, dt);
  }

  const api = { TILE, COLS, ROWS, WORLD, MAPS, STAGES, WAVES, BIOME_MODS, WEATHERS, pickWeather, runProgress,
    ACTIVE_TIME, ACTIVE_CD, ACTIVE_PRICES, META_PRICES,
    HEROES, AUTO, FOES, TIERS, RARITIES, PICKUP_DROPS, PASSIVES, MECHANICAL, PASSIVE_CATALOG, passiveValue, tiles,
    forestClearings, forestRoutes, forestLandmarks, waterTiles, canStand, tileCenter, flowFrom, profile, restore, createRun, rewardOptions, spawnEnemy,
    takeCard, reroll, closeChest, activate, revive, finish, claim, advance, pantheonOrbit, VOLLEY_ANGLES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else host.Mythfall = api;
})(globalThis);



