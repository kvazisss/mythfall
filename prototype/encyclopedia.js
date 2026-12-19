(() => {
  "use strict";
  const game = globalThis.Mythfall;
  const drops = Object.fromEntries(game.PICKUP_DROPS.map(drop => [drop.kind, drop]));
  const dropSource = kind => " Шанс при убийстве врага — " + (drops[kind].chance * 100).toLocaleString("ru") + "%.";
  const boost = (kind, stat) => "+" + Math.round((drops[kind].multiplier - 1) * 100) + "% к скорости " + stat +
    " на " + drops[kind].duration + " с. Повторный подбор обновляет время." + dropSource(kind);

  const GODS = [
    ["ignis", "Игнис", "Огонь", "Поджигает врагов, оставляет горящие зоны и бьёт взрывами по скоплениям."],
    ["nerea", "Нерея", "Вода", "Замедляет движение и подготовку атак. Исцеляющий дождь восстанавливает здоровье."],
    ["terra", "Терра", "Земля", "Прерывает напор врагов коротким оглушением. Каменный молот нацелен на врага с наибольшим текущим HP."],
    ["zephyr", "Зефир", "Воздух", "Отталкивает врагов. Порыв ветра расчищает путь, Торнадо разбрасывает плотную группу."],
    ["frost", "Фрост", "Лёд · Премиум", "Замедляет и замораживает врагов ледяными копьями, бурями и ледяным големом."],
    ["volt", "Вольт", "Молния · Премиум", "Бьёт цепными разрядами с повышенным шансом критического удара и громовым оглушением."],
    ["solaris", "Соларис", "Свет", "Лечение и щиты. Предварительное условие открытия — локация 10.", true],
    ["nox", "Нокс", "Тьма", "Проклятия и призывы. Предварительное условие открытия — локация 13.", true],
  ];
  const HERO_TRAITS = {
    knight: ["Рубит широким взмахом в сторону ближайшей цели.", "Даёт неуязвимость."],
    archer: ["Стрела пробивает первую цель и может поразить следующую.", "Трижды поражает область в плотном скоплении врагов."],
    mage: ["Энергетический снаряд взрывается при попадании.", "Наносит мощный удар по плотному скоплению врагов."],
    druid: ["Снаряд природной энергии наводится на цель.", "Призывает энта, который преследует врагов и бьёт по области."],
    berserker: ["Широко рубит двумя пылающими топорами вокруг ближайшей цели.", "Удваивает скорость всех атак на 6 сек."],
    assassin: ["Молниеносно режет ближайших врагов двумя кинжалами.", "Мгновенный рывок сквозь толпу с высоким критическим уроном."],
    necromancer: ["Выпускает сгустки душ по прямой к выбранной цели.", "Поднимает 15 временных скелетов-воинов для атаки врагов."],
  };
  const FOE_TRAITS = {
    slime: "Преследует героя и наносит контактный урон.",
    wolf: "Быстро сокращает дистанцию.",
    golem: "Медленный противник с большим запасом здоровья.",
    shooter: "Останавливается в зоне стрельбы и выпускает снаряды.",
    bomb: "Вооружается рядом с героем. Место взрыва отмечается заранее.",
    witch: "Призывает жуков. Призывы прекращаются после появления Древнего энта.",
    spirit: "Ускоряет подготовку атак врагов поблизости.",
    fairy: "Восстанавливает здоровье ближайших врагов.",
    boar: "Ускоряется при сближении с героем.",
    beetle: "Быстро преследует героя и атакует при контакте.",
    king: "Прыгает в отмеченную область и наносит урон при приземлении.",
    alpha: "Обозначает путь рывка и бросается вперёд.",
    colossus: "Выбрасывает споры в несколько отмеченных зон.",
    ent: "Атакует корнями, ударами рук, деревянными шипами и падающими ветвями.",
  };
  const PICKUPS = [
    ["xp_green", "Зелёный кристалл", "1 XP. Выпадает из обычных врагов."],
    ["xp_blue", "Синий кристалл", "5 XP. Выпадает из более крепких врагов."],
    ["xp_purple", "Фиолетовый кристалл", "25 XP. Выпадает из мини-боссов и Древнего энта."],
    ["xp_red", "Красный кристалл", "100 XP. Запланирован для дальнейших забегов.", true],
    ["xp_gold", "Золотой кристалл", "500 XP. Запланирован для дальнейших забегов.", true],
    ["coin", "Монета", "Даёт 1 золото. Может выпасть при убийстве врага."],
    ["heart", "Сердце", "Восстанавливает до 15% максимального HP. Может выпасть при убийстве."],
    ["hourglass", "Песочные часы", "Замораживают обычных врагов на 5 с. На элиту и боссов действуют меньше. Могут выпасть при убийстве."],
    ["magnet", "Магнит", "Мгновенно собирает все выпавшие кристаллы XP на карте." + dropSource("magnet")],
    ["bomb", "Бомба", "Наносит " + drops.bomb.value + " базового урона всем обычным врагам на карте." + dropSource("bomb")],
    ["boots", "Сапоги", boost("boots", "движения")],
    ["rage", "Ярость", boost("rage", "автоатак")],
    ["chest_mini", "Сундук мини-босса", "Выпадает гарантированно. Даёт одну допустимую награду при подборе."],
    ["chest_final", "Сундук Древнего энта", "Выпадает гарантированно. Подберите его, чтобы получить награду и завершить забег победой."],
  ];
  const SYNERGIES = [
    ["Подольше в огне", "ring", "Замедлите приближающуюся толпу Водоворотом, чтобы задетые враги дольше оставались в Кольце огня.",
      "Нерея Игнис", [["attacks", "Водоворот"], ["attacks", "Кольцо огня"]]],
    ["Призывы друида", "hero_druid_active_icon", "Врождённый бонус друида и пассивка «Усиление призывов» складываются. Они действуют на энта, Феникса, Водного элементаля, Малого голема и Воздушного духа.",
      "друид энт феникс дух голем Нерея Игнис Терра Зефир длительность", [["heroes", "Друид"], ["passives", "Усиление призывов"]]],
    ["Лечение от критов", "passive_crit_heal", "Шанс крита помогает чаще запускать лечение при крите. Вампиризм дополнительно восстанавливает здоровье от фактически нанесённого урона.",
      "крит лечение вампиризм", [["passives", "Лечение при крите"], ["passives", "Вампиризм"]]],
    ["Урон по заморозке", "pickup_hourglass", "Песочные часы замораживают врагов и дают окно для пассивки «Урон замороженным». Длительность продлевает это окно.",
      "песочные часы заморозка длительность", [["pickups", "Песочные часы"], ["passives", "Урон замороженным"]]],
    ["Пробить цепочку врагов", "hero_archer_weapon_icon", "Врождённое пробитие лучника складывается с пассивкой «Пробитие». Дополнительные снаряды расширяют залп, а рикошет может перенаправить снаряд к соседней цели.",
      "лучник лук снаряды пробитие рикошет", [["heroes", "Лучник"], ["passives", "Пробитие"], ["passives", "Рикошет"]]],
    ["Взрыв по плотной группе", "hero_mage_active_icon", "Радиус увеличивает взрыв посоха и область Метеорита. Водоворот замедляет врагов, пока они ещё рядом друг с другом.",
      "маг посох метеорит нерея водоворот", [["heroes", "Метеорит"], ["passives", "Радиус"], ["attacks", "Водоворот"]]],
    ["Защита рыцаря", "bastion", "Врождённая пассивка рыцаря усиливает броню, Периодический щит поглощает часть оставшегося урона, а Длительность продлевает Бастион.",
      "рыцарь бастион броня щит", [["heroes", "Рыцарь"], ["passives", "Периодический щит"], ["passives", "Длительность"]]],
    ["Освободить проход", "zephyr_wind_gust_icon", "Отталкивание усиливает толчок Порыва ветра. Землетрясение кратко останавливает врагов, которые подошли вплотную.",
      "Зефир Терра землетрясение порыв ветра", [["attacks", "Порыв ветра"], ["passives", "Отталкивание"], ["attacks", "Землетрясение"]]],
    ["Больше вариантов в карточках", "stat_luck", "Опыт даёт больше повышений уровня, Магнетизм помогает собирать кристаллы, а Удача повышает шанс высоких редкостей у выпавших пассивок.",
      "удача опыт xp магнетизм редкость", [["passives", "Удача"], ["passives", "Опыт"], ["passives", "Магнетизм"]]],
  ];

  const section = (id, label, entries) => ({ id, label, entries });
  const choice = (section, query, label) => ({ section, query, label });
  const normalize = value => String(value ?? "").toLocaleLowerCase("ru").replaceAll("ё", "е");
  const format = value => value.toLocaleString("ru", { maximumFractionDigits: 2 });
  const phases = { mob: "Обычный враг", mini: "Мини-босс", final: "Финальный босс" };

  function rarityTable() {
    const rows = game.TIERS.map(([name, strength, color], i) =>
      '<tr><th scope="row"><span style="color:' + color + '">' + name + '</span></th><td>×' + format(strength) +
      '</td>' + ["level", "mini", "final"].map(source => "<td>" + format(game.RARITIES[source][i]) + "%</td>").join("") + "</tr>").join("");
    return '<div class="codex-table"><table><thead><tr><th scope="col">Редкость</th><th scope="col">Сила</th>' +
      '<th scope="col">Карточка</th><th scope="col">Мини-босс</th><th scope="col">Энт</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  }

  function runEntries(run) {
    const hero = game.HEROES[run.hero];
    return [
      { title: hero.name, portrait: "hero_" + run.hero + "_portrait", meta: run.location.name + " · уровень " + run.level,
        description: hero.passive, link: choice("heroes", hero.name, "Описание героя") },
      { title: hero.weapon, icon: hero.icon, meta: "Оружие · уровень " + run.weapon, description: HERO_TRAITS[run.hero][0] },
      { title: hero.active, icon: hero.activeIcon, meta: "Активка · уровень " + run.activeLevel, description: HERO_TRAITS[run.hero][1] },
      ...game.AUTO.filter(attack => run.auto[attack.id]).map(attack => ({
        title: attack.name, icon: attack.id, meta: attack.god + " · уровень " + run.auto[attack.id].level, description: attack.detail,
      })),
      ...game.PASSIVE_CATALOG.filter(passive => run.passives[passive.id]).map(passive => ({
        title: passive.name, icon: passive.icon ?? passive.id, meta: "Сумма за забег",
        description: game.passiveValue(run.passives[passive.id]) + " " + passive.label,
      })),
    ];
  }

  function catalog(upgrades, run) {
    const pickups = PICKUPS.map(([id, title, description, planned]) => ({
      id, title, description, planned, icon: "pickup_" + id,
      reference: globalThis.MythfallUiArt?.titles["pickup_" + id],
    }));
    return [
      ...(run ? [section("run", "Мой забег", runEntries(run))] : []),
      section("gods", "Пантеон", GODS.map(([id, title, meta, description, planned]) => ({
        title, meta, description, portrait: !planned && "god_" + id + "_portrait", icon: !planned && "god_" + id + "_emblem",
        planned, link: !planned && choice("attacks", title, "Автоатаки · 8"),
      }))),
      section("attacks", "Автоатаки", game.AUTO.map(attack => ({
        title: attack.name, icon: attack.id, meta: attack.god, description: attack.detail,
        facts: "Урон: " + format(attack.damage) + " · каждые " + format(attack.interval) + " сек.",
        reference: GODS.find(([, name]) => name === attack.god)?.[2],
      }))),
      section("passives", "Пассивки", game.PASSIVE_CATALOG.map(passive => ({
        title: passive.name, icon: passive.icon ?? passive.id,
        description: game.passiveValue(passive) + " " + passive.label,
        meta: "Обычная · базовый эффект", facts: passive.ranged ? "Лучник, маг, друид и некромант" : "",
      }))),
      section("pickups", "Предметы", pickups),
      section("synergies", "Сочетания", SYNERGIES.map(([title, icon, description, reference, links]) => ({
        title, icon, description, reference, links: links.map(([category, query]) => choice(category, query, query)),
      }))),
      section("heroes", "Герои", Object.entries(game.HEROES).map(([id, hero]) => ({
        title: hero.name, portrait: "hero_" + id + "_portrait",
        meta: hero.hp + " HP · броня " + hero.armor,
        description: hero.weapon + ". " + HERO_TRAITS[id][0],
        facts: hero.active + ". " + HERO_TRAITS[id][1] + " Перезарядка: " + (hero.cd ?? game.ACTIVE_CD[0]) + " сек. " +
          (id === "knight" ? "Длительность: " + game.ACTIVE_TIME[0] + " сек. " :
            id === "druid" ? "Длительность: " + hero.summonDuration + " сек. " : "") + "Врождённая пассивка: " + hero.passive + ".",
        kit: [hero.icon, hero.activeIcon],
      }))),
      section("bestiary", "Бестиарий", Object.entries(game.FOES).map(([id, foe]) => ({
        title: foe.name, meta: phases[foe.kind ?? "mob"], description: FOE_TRAITS[id],
        facts: "Здоровье: " + foe.hp + " · Опыт: " + foe.xp,
        link: foe.kind && choice("pickups", foe.kind === "mini" ? "Сундук мини-босса" : "Сундук Древнего энта", "Награда"),
      }))),
      section("progression", "Награды и улучшения", [
        { title: "Карточки уровня", icon: "pickup_xp_green", description: "Собирайте XP и выбирайте одну из трёх карточек. В забеге можно взять до шести дополнительных автоатак. Повторы поднимают уровень оружия и автоатак до 10. Числовые пассивки складываются." },
        { title: "Сундуки", icon: "chest", description: "Подбор сундука выдаёт случайное улучшение оружия, автоатаку или пассивку. Базовые правила допустимости наград общие с карточками." },
        { title: "Редкости пассивок", icon: "stat_luck", description: "Таблица показывает базовые шансы редкости, когда наградой уже выбрана пассивка. Удача повышает веса высоких редкостей.", table: rarityTable() },
        { title: "Обновление карточек", icon: "reroll_free", description: "Один бесплатный реролл за забег. До пяти дополнительных можно открыть за золото. Тестовый рекламный адаптер даёт до трёх обновлений." },
        { title: "Золото за забег", icon: "pickup_coin", description: "Зарабатывается за монеты, убийства и время выживания. Сложность и бонус «Золото» увеличивают итог. Потратить золото можно между забегами." },
        { title: "Уровни классовых активок", icon: "bastion", description: "Уникальная активка доступна с начала забега. Её уровень покупается за золото в меню улучшений и сохраняется отдельно для каждого героя." },
        ...Object.entries(upgrades).map(([id, [title, description]]) => ({
          title, description, meta: "За золото между забегами · до " + (id === "reroll" ? 5 : 10) + " покупок",
          icon: id === "reroll" ? "reroll_meta" : game.PASSIVE_CATALOG.find(item => item.id ===
            ({ xp: "xpBoost", gold: "goldBoost", cooldown: "cdBoost" }[id] ?? id))?.icon,
        })),
      ]),
      section("locations", "Локации", [
        { title: "Зачарованный лес", description: "Тропы, развилки и поляны. Древний энт появляется после заданного времени. Откройте его сундук для победы.",
          facts: "Босс через " + game.STAGES.map(stage => format(stage.time / 60)).join(" / ") + " мин по сложности I–V.",
          link: choice("bestiary", "", "Враги леса") },
        { title: "Раскалённые земли", description: "Вулканические тропы, лавовые реки и древние кузни. Древний энт выходит по истечении времени. Откройте его сундук для победы.",
          facts: "Босс через " + game.STAGES.map(stage => format(stage.time / 60)).join(" / ") + " мин по сложности I–V.",
          link: choice("bestiary", "", "Враги") },
        { title: "Затерянное царство", description: "Затопленные руины и мосты. Финальный босс — Кракен.", planned: true },
        { title: "Ледяные вершины", description: "Снежные тропы и ледяные стены. Финальный босс — Морозный великан.", planned: true },
        { title: game.MAPS.sky.name, description: "Четыре парящие террасы образуют кольцо широких мостов. Розовое дерево видно с нескольких маршрутов.",
          facts: "Тестовая карта из главного меню. В забеге используется набор врагов Зачарованного леса." },
      ]),
    ];
  }

  function mount(root, art, upgrades, run) {
    const sections = catalog(upgrades, run);
    const filters = root.querySelector(".codex-filters");
    const search = root.querySelector("#codex-search");
    const results = root.querySelector(".codex-results");
    const count = root.querySelector(".codex-count");
    let active = run ? "run" : "all";
    filters.innerHTML = [{ id: "all", label: "Все" }, ...sections].map(({ id, label }) =>
      '<button type="button" data-codex-filter="' + id + '">' + label + "</button>").join("");

    function render() {
      const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
      const groups = sections.filter(group => active === "all" || group.id === active).map(group => ({
        ...group, entries: group.entries.filter(entry => {
          const index = normalize([group.label, entry.title, entry.meta, entry.description, entry.facts, entry.reference,
            entry.planned ? "запланировано" : ""].join(" "));
          return terms.every(term => index.includes(term));
        }),
      })).filter(group => group.entries.length);
      const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
      count.textContent = total ? "Записей · " + total : "Ничего не найдено";
      for (const button of filters.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.dataset.codexFilter === active));
      }
      results.innerHTML = groups.map(group => '<section class="codex-group"><h2>' + group.label + '</h2><div class="codex-grid">' +
        group.entries.map(entry => '<article class="codex-entry' + (entry.table ? ' codex-entry-wide' : '') + '">' +
          '<header>' + (entry.portrait ? art(entry.portrait, "ui-portrait") : entry.icon ? art(entry.icon) : "") +
          '<div><h3>' + entry.title + '</h3>' + (entry.meta ? '<small>' + entry.meta + '</small>' : "") +
          (entry.planned ? '<small class="codex-planned">Запланировано</small>' : "") + '</div>' +
          (entry.portrait && entry.icon ? art(entry.icon) : "") + '</header><p>' + entry.description + '</p>' +
          (entry.kit ? '<div class="codex-kit">' + entry.kit.map(id => art(id)).join("") + '</div>' : "") +
          (entry.facts ? '<p class="codex-facts">' + entry.facts + '</p>' : "") +
          (entry.table ?? "") +
          (entry.links ?? (entry.link ? [entry.link] : [])).map(link => '<button type="button" class="codex-link" data-codex-filter="' +
            link.section + '" data-codex-query="' + link.query + '">' + link.label + '</button>').join("") + '</article>').join("") +
        '</div></section>').join("") || '<p class="codex-empty">Попробуйте другой запрос или выберите «Все».</p>';
      results.scrollTop = 0;
    }

    root.addEventListener("input", render);
    root.addEventListener("click", event => {
      const button = event.target.closest("[data-codex-filter]");
      if (!button) return;
      active = button.dataset.codexFilter;
      if (button.dataset.codexQuery !== undefined) search.value = button.dataset.codexQuery;
      render();
      if (!button.isConnected) filters.querySelector('[data-codex-filter="' + active + '"]').focus();
    });
    render();
  }

  globalThis.MythfallEncyclopedia = { mount };
})();
