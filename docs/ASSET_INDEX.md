# MYTHFALL · Поимённый список ресурсов

[Производственная ведомость](PRODUCTION_CATALOG.md) · [Машиночитаемые данные](../assets/production_catalog.json) · [Дизайн интерфейсов](UI_DESIGN_SPEC.md)

582 пакета. 560 позиций связаны с исходным манифестом, ещё 22 относятся к общим заготовкам, данным и проверочным сценам. Идентификаторы клипов и состояний пригодны для поиска в машинной ведомости. Пилотная позиция покрывает только указанный пробный объём.

## Общие ресурсы

### Герои (5)

- Рыцарь · `hero_knight` — лист внешности по направлениям, покадровый лист базовых действий, листы оружия и активки, pivot и события, тень
- Лучник · `hero_archer` — лист внешности по направлениям, покадровый лист базовых действий, листы оружия и активки, pivot и события, тень
- Маг · `hero_mage` — лист внешности по направлениям, покадровый лист базовых действий, листы оружия и активки, pivot и события, тень
- Друид · `hero_druid` — лист внешности по направлениям, покадровый лист базовых действий, листы оружия и активки, pivot и события, тень
- Рыцарь · калибровочная поза · `hero_knight_calibration` · пилот — одна поза, экспорт с pivot

### Призывы (5)

- Феникс · `summon_phoenix`
- Водный элементаль · `summon_water_elemental`
- Малый голем · `summon_lesser_golem`
- Воздушный дух · `summon_air_spirit`
- Энт друида · `summon_druid_ent`

### Портреты (8)

- Рыцарь · портрет · `hero_knight_portrait`
- Лучник · портрет · `hero_archer_portrait`
- Маг · портрет · `hero_mage_portrait`
- Друид · портрет · `hero_druid_portrait`
- Игнис · портрет · `god_ignis_portrait`
- Нерея · портрет · `god_nerea_portrait`
- Терра · портрет · `god_terra_portrait`
- Зефир · портрет · `god_zephyr_portrait`

### Иконки (82)

- Рыцарь · врождённая пассивка · `hero_knight_innate_icon`
- Меч · иконка · `hero_knight_weapon_icon`
- Бастион · иконка · `hero_knight_active_icon`
- Лучник · врождённая пассивка · `hero_archer_innate_icon`
- Лук · иконка · `hero_archer_weapon_icon`
- Дождь стрел · иконка · `hero_archer_active_icon`
- Маг · врождённая пассивка · `hero_mage_innate_icon`
- Посох · иконка · `hero_mage_weapon_icon`
- Метеорит · иконка · `hero_mage_active_icon`
- Друид · врождённая пассивка · `hero_druid_innate_icon`
- Тотем · иконка · `hero_druid_weapon_icon`
- Призыв энта · иконка · `hero_druid_active_icon`
- Игнис · эмблема · `god_ignis_emblem`
- Огненный шар · иконка · `ignis_fireball_icon`
- Кольцо огня · иконка · `ignis_fire_ring_icon`
- Метеоритный дождь · иконка · `ignis_meteor_shower_icon`
- Огненные клинки · иконка · `ignis_fire_blades_icon`
- Феникс · иконка · `ignis_phoenix_icon`
- Огненный след · иконка · `ignis_fire_trail_icon`
- Вулкан · иконка · `ignis_volcano_icon`
- Огненное дыхание · иконка · `ignis_fire_breath_icon`
- Нерея · эмблема · `god_nerea_emblem`
- Водяная сфера · иконка · `nerea_water_orb_icon`
- Приливная волна · иконка · `nerea_tidal_wave_icon`
- Водоворот · иконка · `nerea_whirlpool_icon`
- Орбитальные капли · иконка · `nerea_orbital_drops_icon`
- Водный элементаль · иконка · `nerea_water_elemental_icon`
- Гейзер · иконка · `nerea_geyser_icon`
- Водяной хлыст · иконка · `nerea_water_whip_icon`
- Исцеляющий дождь · иконка · `nerea_healing_rain_icon`
- Терра · эмблема · `god_terra_emblem`
- Каменная глыба · иконка · `terra_boulder_icon`
- Землетрясение · иконка · `terra_earthquake_icon`
- Каменные шипы · иконка · `terra_stone_spikes_icon`
- Орбитальные булыжники · иконка · `terra_orbital_stones_icon`
- Малый голем · иконка · `terra_lesser_golem_icon`
- Каменный град · иконка · `terra_stone_hail_icon`
- Ударная волна · иконка · `terra_shockwave_icon`
- Каменный молот · иконка · `terra_stone_hammer_icon`
- Зефир · эмблема · `god_zephyr_emblem`
- Фрост · эмблема · `god_frost_emblem`
- Вольт · эмблема · `god_volt_emblem`
- Соларис · эмблема · `god_solaris_emblem`
- Нокс · эмблема · `god_nox_emblem`
- Воздушный клинок · иконка · `zephyr_air_blade_icon`
- Торнадо · иконка · `zephyr_tornado_icon`
- Порыв ветра · иконка · `zephyr_wind_gust_icon`
- Орбитальные перья · иконка · `zephyr_orbital_feathers_icon`
- Воздушный дух · иконка · `zephyr_air_spirit_icon`
- Вихревой след · иконка · `zephyr_vortex_trail_icon`
- Воздушный залп · иконка · `zephyr_air_volley_icon`
- Режущая буря · иконка · `zephyr_cutting_storm_icon`
- Урон · `stat_damage`
- Скорость атаки · `stat_attack_speed`
- Шанс крита · `stat_crit_chance`
- Урон крита · `stat_crit_damage`
- Снаряды · `stat_projectiles`
- Пробитие · `stat_pierce`
- Перезарядка · `stat_cooldown`
- Радиус · `stat_area`
- Длительность · `stat_duration`
- Скорость снарядов · `stat_projectile_speed`
- HP · `stat_hp`
- Регенерация · `stat_regeneration`
- Броня · `stat_armor`
- Уклонение · `stat_dodge`
- Вампиризм · `stat_lifesteal`
- Движение · `stat_movement`
- Удача · `stat_luck`
- Опыт · `stat_xp`
- Магнетизм · `stat_magnetism`
- Золото · `stat_greed`
- Рикошет · `passive_ricochet`
- Взрыв при убийстве · `passive_kill_blast`
- Лечение при крите · `passive_crit_heal`
- Урон замороженным · `passive_frozen_damage`
- Усиление призывов · `passive_summon_damage`
- Отталкивание · `passive_knockback`
- Урон элите · `passive_elite_damage`
- Урон боссам · `passive_boss_damage`
- Бонус при низком HP · `passive_low_hp_damage`
- Периодический щит · `passive_periodic_shield`

### Эффекты (62)

- Меч · эффекты · `hero_knight_weapon_vfx` — windup, sword arc, blade trail, hit
- Бастион · эффекты · `hero_knight_active_vfx` — start, barrier loop, expiry
- Лук · эффекты · `hero_archer_weapon_vfx` — draw, release, arrow, trail, hit
- Дождь стрел · эффекты · `hero_archer_active_vfx` — friendly area, arrow fall, impact, fade
- Посох · эффекты · `hero_mage_weapon_vfx` — charge, energy orb, trail, small explosion
- Метеорит · эффекты · `hero_mage_active_vfx` — friendly area, meteor path, impact, decay
- Тотем · эффекты · `hero_druid_weapon_vfx` — totem charge, nature orb, homing trail, hit
- Призыв энта · эффекты · `hero_druid_active_vfx` — summon mark, summon appear, ent hit, expire
- Огненный шар · эффекты · `ignis_fireball_vfx` — charge, projectile, trail, explosion, embers
- Кольцо огня · эффекты · `ignis_fire_ring_vfx` — ignite, ring pulse, flame loop, fade
- Метеоритный дождь · эффекты · `ignis_meteor_shower_vfx` — area mark, meteor fall, meteor trail, impact, embers
- Огненные клинки · эффекты · `ignis_fire_blades_vfx` — appear, orbit loop, pass trail, hit, fade
- Феникс · эффекты · `ignis_phoenix_vfx` — summon, burst, flight trail, hit, expire
- Огненный след · эффекты · `ignis_fire_trail_vfx` — emit, trail loop, hot spot, fade
- Вулкан · эффекты · `ignis_volcano_vfx` — area mark, ground crack, eruption, embers, fade
- Огненное дыхание · эффекты · `ignis_fire_breath_vfx` — windup, cone flame, cone loop, embers, fade
- Водяная сфера · эффекты · `nerea_water_orb_vfx` — appear, projectile, ripple trail, splash
- Приливная волна · эффекты · `nerea_tidal_wave_vfx` — crest, wave travel, foam, hit, fade
- Водоворот · эффекты · `nerea_whirlpool_vfx` — area mark, spiral loop, foam, hit, fade
- Орбитальные капли · эффекты · `nerea_orbital_drops_vfx` — appear, orbit loop, droplet trail, splash, fade
- Водный элементаль · эффекты · `nerea_water_elemental_vfx` — summon, splash, attack splash, expire
- Гейзер · эффекты · `nerea_geyser_vfx` — area mark, water column, splash, foam, decay
- Водяной хлыст · эффекты · `nerea_water_whip_vfx` — windup, lash, trail, splash
- Исцеляющий дождь · эффекты · `nerea_healing_rain_vfx` — cloud form, rain loop, enemy hit, healing marker, fade
- Каменная глыба · эффекты · `terra_boulder_vfx` — lift, projectile, dust trail, impact, fragments
- Землетрясение · эффекты · `terra_earthquake_vfx` — area mark, ground crack, pulse, dust, fade
- Каменные шипы · эффекты · `terra_stone_spikes_vfx` — area mark, rise, spike hold, fragments
- Орбитальные булыжники · эффекты · `terra_orbital_stones_vfx` — appear, orbit loop, scrape trail, impact, fade
- Малый голем · эффекты · `terra_lesser_golem_vfx` — summon, stone rise, hit, dust, expire
- Каменный град · эффекты · `terra_stone_hail_vfx` — area mark, stone fall, impact, dust, fade
- Ударная волна · эффекты · `terra_shockwave_vfx` — origin pulse, travelling front, hit, ground decay
- Каменный молот · эффекты · `terra_stone_hammer_vfx` — windup, hammer arc, impact, dust
- Воздушный клинок · эффекты · `zephyr_air_blade_vfx` — charge, projectile, wind trail, slice hit
- Торнадо · эффекты · `zephyr_tornado_vfx` — form, funnel loop, debris, hit, fade
- Порыв ветра · эффекты · `zephyr_wind_gust_vfx` — windup, travelling gust, tip trail, push marker
- Орбитальные перья · эффекты · `zephyr_orbital_feathers_vfx` — appear, orbit loop, feather trail, hit, fade
- Воздушный дух · эффекты · `zephyr_air_spirit_vfx` — summon, wind ring, attack trail, expire
- Вихревой след · эффекты · `zephyr_vortex_trail_vfx` — emit, trail loop, vortex hit, fade
- Воздушный залп · эффекты · `zephyr_air_volley_vfx` — prepare, volley, projectile, wind trail, hit
- Режущая буря · эффекты · `zephyr_cutting_storm_vfx` — area mark, wind field loop, cut flash, fade
- Предупреждение круг · `vfx_warning_circle` — start, fill, hold, resolve
- Предупреждение сектор · `vfx_warning_sector` — start, fill, hold, resolve
- Предупреждение полоса · `vfx_warning_line` — start, fill, hold, resolve
- Предупреждение вдоль маршрута · `vfx_warning_path` — start, fill, hold, resolve
- Оформление цифр урона · `vfx_damage_text` — normal, crit, incoming, healing
- Вспышка попадания · `vfx_hit_flash` — contact, resolve
- Рассеивание при смерти · `vfx_death` — start, dissolve, end
- Свечение редкого предмета · `vfx_pickup_glint` — light loop, fade
- Открытие сундука · `vfx_chest_open` — opening, flash, reveal
- Новый уровень · `vfx_level_up` — start, pulse, fade
- Возрождение · `vfx_revive` — start, shield window, transition
- Горение · `vfx_burn` — ignite, burn loop, extinguish
- Замедление · `vfx_slow` — apply, slow loop, end
- Оглушение · `vfx_stun` — apply, stun loop, end
- Лечение · `vfx_heal` — apply, pulse, end
- Защита · `vfx_shield` — start, barrier loop, impact, end
- Заморозка · `vfx_freeze` — apply, frozen hold, shatter or release
- Контактная тень · `vfx_foot_shadow` — contact
- Предупреждение кольцом · `production_vfx_warning_ring` — наружный и внутренний радиус, подготовка, активный интервал, снятие
- Многоточечное предупреждение · `production_vfx_warning_multi` — комбинация зон, метки задержки, исчезновение каждой зоны
- Наблюдаемые эффекты механических пассивок · `production_vfx_mechanical` — рикошет, взрыв при убийстве, лечение при крите, отталкивание, щит
- Эффекты действия дропов · `production_pickup_action_vfx` — подтягивание XP, лечение, заморозка, бомба, скорость, ярость

### Подбираемые предметы (14)

- XP 1 · `pickup_xp_green`
- XP 5 · `pickup_xp_blue`
- XP 25 · `pickup_xp_purple`
- XP 100 · `pickup_xp_red`
- XP 500 · `pickup_xp_gold`
- Монета · `pickup_coin`
- Сердце · `pickup_heart`
- Магнит · `pickup_magnet`
- Песочные часы · `pickup_hourglass`
- Бомба · `pickup_bomb`
- Сапоги · `pickup_boots`
- Ярость · `pickup_rage`
- Сундук мини-босса · `pickup_chest_mini`
- Сундук босса · `pickup_chest_final`

### Экраны (14)

- Главное меню · `screen_main` — first run, saved progress, storage unavailable
- Выбор класса · `screen_hero` — available, selected, locked, unlock condition, newly unlocked
- Выбор локации · `screen_location` — available, selected, locked, completed, newly unlocked
- Выбор сложности · `screen_difficulty` — available, selected, locked, completed
- Глобальные улучшения · `screen_meta` — available, insufficient gold, max level, purchase success
- Прокачка активки · `screen_active` — hero locked, available, insufficient gold, max level, purchase success
- Три карточки и Reroll · `screen_level` — new autoattack, upgrade autoattack, upgrade weapon, stat passive, mechanical passive, passive tiers, keyboard focus, reroll available, reroll empty, rewarded available, rewarded unavailable, queued level
- Открытие сундука · `screen_chest` — miniboss, final, closed, opening, reward, continuation
- Смерть, воскрешение и реклама · `screen_death` — free available, free used, rewarded available, rewarded unavailable, exhausted, processing, success, cancelled, error
- Итоги забега · `screen_result` — win, loss, unlocked, reward available, reward processing, reward claimed, reward cancelled, reward error, save ok, save unavailable
- Пауза и билд · `screen_pause` — build, empty slot, occupied slot, long passive list, damage empty, damage present, quit confirmation
- Статистика и достижения · `screen_stats` — empty, progress, completed, newly unlocked
- Настройки · `screen_settings` — damage numbers toggle, camera shake toggle, effects mode, main origin, pause origin
- Боевой HUD и внутримировые индикаторы · `production_hud` — run, paused view, level overlay, chest overlay, boss alive, active ready, active running, active cooldown, reduced effects

### Компоненты UI (37)

- Полоса HP · `ui_hp_bar` — normal, low, changing maximum
- Полоса XP · `ui_xp_bar` — empty, progress, full
- Секундомер · `ui_timer` — running, frozen
- Полоса финального босса · `ui_boss_hp` — hidden, shown, damaged, depleted
- Полоса элиты и мини-боссов · `ui_enemy_hp` — hidden, elite, miniboss, damaged
- Значок убийств · `ui_kill_icon`
- Значок золота · `ui_coin_icon`
- Рамка активки и маска CD · `ui_active_cd` — ready, active, cooldown
- Основа радара · `ui_radar_base`
- Игрок · белый · `ui_radar_player`
- Обычный моб · зелёный · `ui_radar_mob`
- Элита · фиолетовый · `ui_radar_elite`
- Мини-босс · оранжевый · `ui_radar_mini`
- Босс · красный · `ui_radar_boss`
- Сундук · золотой · `ui_radar_chest`
- Состояния кнопок · `ui_button` — normal, hover, pressed, focus, disabled, busy
- Карточка способности · `ui_card_base` — normal, hover, focus, selected, disabled
- Значок Reroll · `ui_reroll` — free available, free empty, rewarded available, rewarded unavailable
- Закрытый контент · `ui_lock` — locked, unlock condition
- Рамка панели · `ui_panel`
- Переключатель · `ui_toggle` — off, on, focus, disabled
- Метки сложностей I–V · `ui_difficulty` — available, selected, locked, completed
- Метка достижения · `ui_achievement` — locked, progress, completed
- Добровольная реклама · `ui_rewarded` — ready, loading, success, cancelled, error, exhausted
- Воскрешение · `ui_revive` — free ready, free spent, rewarded ready, exhausted
- Фокус клавиатуры · `ui_focus` — keyboard visible
- T1 серый · `ui_rarity_t1`
- T2 зелёный · `ui_rarity_t2`
- T3 синий · `ui_rarity_t3`
- T4 фиолетовый · `ui_rarity_t4`
- T5 оранжевый · `ui_rarity_t5`
- T6 красный · `ui_rarity_t6`
- T7 радужный · `ui_rarity_t7`
- Идентика и типографика · `production_ui_identity` — логотип, семейство с кириллицей, табличные цифры, стили текста, палитра и отступы
- Общие контролы и панели · `production_ui_controls` — кнопки, пустой/полный слот, подсказка, скролл, занятость, фокус
- Общие уведомления и оверлеи · `production_ui_feedback` — подтверждение выхода, покупка, открытие, сохранение недоступно, добровольная реклама
- Анимации UI · `production_ui_motion` — появление оверлея, обновление карточек, раскрытие сундука, уровень, покупка или открытие, итог, сокращённый режим

### Служебные данные (5)

- Локализация · `production_ui_localization` — ключи UI, описания карт и условий, шаблоны чисел и падежей, проверка длинной строки
- Пакеты атласов и метаданные импорта · `production_atlas_contract` — рамки кадров, pivot, события, зазоры плиток, направления, клипы, версии схемы
- Данные для интерфейса · `production_view_data` — снимок забега, метапрогресс, настройки, ключи локализации, метки событий боя и наград
- Состояния тестового адаптера рекламы · `production_ad_states` — доступен, ожидание, успех, отмена, ошибка, исчерпан, награда уже выдана
- Точки возможной звуковой синхронизации · `production_audio_cues` — шаг, атака, попадание, предупреждение босса, подбор, UI, итог, фон биома

## Зачарованный лес

### Обычные враги (11)

- Зелёный слизень · `forest_enemy_slime`
- Волк · `forest_enemy_wolf`
- Каменный голем · `forest_enemy_golem`
- Гриб-стрелок · `forest_enemy_mushroom`
- Взрывной гриб · `forest_enemy_blast_mushroom`
- Лесная ведьма · `forest_enemy_witch`
- Дух леса · `forest_enemy_spirit`
- Заражённая фея · `forest_enemy_fairy`
- Кабан · `forest_enemy_boar`
- Жук · `forest_enemy_beetle`
- Слизень · пробный цикл idle · `forest_slime_idle` · пилот — четыре кадра idle S, тайминг и pivot

### Мини-боссы (3)

- Король слизней · `forest_boss_slime_king`
- Альфа-волк · `forest_boss_alpha_wolf`
- Грибной колосс · `forest_boss_mushroom_colossus`

### Финальные боссы (1)

- Древний энт · `forest_boss_ancient_ent` — roots, arm slam, wood spikes, falling branches

### Эффекты (28)

- Локальное свечение · `forest_vfx_ambient` — emissive mask, glow loop, low effects
- Движение поверхности · `forest_vfx_liquid_motion` — loop, coast or edge motion, local impact
- Атмосферные частицы · `forest_vfx_air` — ambient loop, variant, low effects
- Обозначение элиты · `forest_vfx_elite` — outline, idle pulse, hit marker
- Зелёный слизень · эффект атаки · `forest_enemy_slime_vfx` — contact, hit
- Волк · эффект атаки · `forest_enemy_wolf_vfx` — acceleration trail, contact
- Каменный голем · эффект атаки · `forest_enemy_golem_vfx` — windup, impact, dust or fragments
- Гриб-стрелок · эффект атаки · `forest_enemy_mushroom_vfx` — charge, projectile, trail, impact
- Взрывной гриб · эффект атаки · `forest_enemy_blast_mushroom_vfx` — ground warning, burst, decay
- Лесная ведьма · эффект атаки · `forest_enemy_witch_vfx` — cast, summon ground, spawn burst
- Дух леса · эффект атаки · `forest_enemy_spirit_vfx` — cast, aura loop, recipient marker, decay
- Заражённая фея · эффект атаки · `forest_enemy_fairy_vfx` — cast, healing transfer, recipient pulse
- Кабан · эффект атаки · `forest_enemy_boar_vfx` — line warning, dash trail, impact
- Жук · эффект атаки · `forest_enemy_beetle_vfx` — contact, quick death
- Король слизней · набор атак · `forest_boss_slime_king_attack_set` — jump trail, landing burst, ripple
- Король слизней · предупреждения · `forest_boss_slime_king_telegraph` — start, fill or pulse, resolve
- Альфа-волк · набор атак · `forest_boss_alpha_wolf_attack_set` — dash trail, swipe, impact
- Альфа-волк · предупреждения · `forest_boss_alpha_wolf_telegraph` — start, fill or pulse, resolve
- Грибной колосс · набор атак · `forest_boss_mushroom_colossus_attack_set` — emit, spore cloud loop, fade
- Грибной колосс · предупреждения · `forest_boss_mushroom_colossus_telegraph` — start, fill or pulse, resolve
- Корни · эффект · `forest_boss_ancient_ent_attack_1` — roots rise, roots hold, roots decay
- Корни · предупреждение · `forest_boss_ancient_ent_attack_1_telegraph` — start, fill or pulse, resolve
- Удар руками · эффект · `forest_boss_ancient_ent_attack_2` — arm arc, ground impact, dust
- Удар руками · предупреждение · `forest_boss_ancient_ent_attack_2_telegraph` — start, fill or pulse, resolve
- Деревянные шипы · эффект · `forest_boss_ancient_ent_attack_3` — spikes rise, spikes hold, fragments
- Деревянные шипы · предупреждение · `forest_boss_ancient_ent_attack_3_telegraph` — start, fill or pulse, resolve
- Падение ветвей · эффект · `forest_boss_ancient_ent_attack_4` — fall shadow, branch fall, branch impact
- Падение ветвей · предупреждение · `forest_boss_ancient_ent_attack_4_telegraph` — start, fill or pulse, resolve

### Компоненты UI (1)

- Зачарованный лес · обложка локации · `forest_location_card`

### Концепты (1)

- Обзор карты · Зачарованный лес · `forest_concept`

### Карты (1)

- Модульная карта · Зачарованный лес · `forest_layout`

### Геометрия (1)

- Геометрия · Зачарованный лес · `forest_collision`

### Текстуры и тайлы (19)

- Лесная подстилка · `forest_tile_forest_floor`
- Светлая вариация грунта · `forest_tile_floor_light`
- Тёмная вариация грунта · `forest_tile_floor_dark`
- Проходимая тропа · `forest_tile_path`
- Вариация тропы · `forest_tile_path_variant`
- Прямой край тропы · `forest_tile_path_edge`
- Внешний угол тропы · `forest_tile_path_outer`
- Внутренний угол тропы · `forest_tile_path_inner`
- Т-стык тропы · `forest_tile_path_join_t`
- Крестообразный стык · `forest_tile_path_join_x`
- Граница препятствия · `forest_tile_barrier_edge`
- Внутренний угол границы · `forest_tile_barrier_inner`
- Внешний угол границы · `forest_tile_barrier_outer`
- Основа непроходимой среды · `forest_tile_liquid`
- Край непроходимой среды · `forest_tile_liquid_edge`
- Внешний угол среды · `forest_tile_liquid_outer`
- Внутренний угол среды · `forest_tile_liquid_inner`
- Лес · атлас переходов трава—земля · `forest_ground_transitions` · пилот
- Текстурные слои и накладки · `forest_production_surface_layers` — материал и кромки, маска препятствия, маски теней и света, слои перед/за героем, сопряжение моста по локации, декали

### Объекты (25)

- Округлый дуб · `forest_prop_oak`
- Массив крон · `forest_prop_canopy`
- Магическое дерево · `forest_prop_rune_tree`
- Лиловое дерево · `forest_prop_purple_tree`
- Куст · `forest_prop_shrub`
- Замшелая скала · `forest_prop_rock`
- Край утёса · `forest_prop_cliff`
- Водопад · `forest_prop_waterfall`
- Береговой валун · `forest_prop_bank_rock`
- Руинная арка · `forest_prop_arch`
- Домик · `forest_prop_cottage` — локальная эмиссия
- Декоративный портал · `forest_prop_portal` — локальная эмиссия
- Деревянный мост · `forest_prop_bridge`
- Руинная колонна · `forest_prop_pillar`
- Ограда · `forest_prop_fence`
- Каменный постамент · `forest_prop_plinth`
- Голубой кластер · `forest_prop_crystal_cyan` — локальная эмиссия
- Лиловый кластер · `forest_prop_crystal_violet` — локальная эмиссия
- Декоративные грибы · `forest_prop_mushrooms`
- Цветы · `forest_prop_flowers`
- Пучок травы · `forest_prop_grass_tuft`
- Каменная россыпь · `forest_prop_pebbles`
- Фонарь · `forest_prop_lantern` — локальная эмиссия
- Факел · `forest_prop_torch` — локальная эмиссия
- Кувшинки · `forest_prop_lilies`

### Контрольные сцены (2)

- Лес · проба масштаба · `forest_preview` · пилот
- Контрольная выкладка и прогон карты · `forest_production_layout_qa` — переходы 3×3, орда, крупный босс в проходе, два направления обхода, границы спавна, контроль камеры

## Раскалённые земли

### Обычные враги (10)

- Лавовый слизень · `fire_enemy_slime`
- Огненная саламандра · `fire_enemy_salamander`
- Базальтовый голем · `fire_enemy_golem`
- Огненный бес · `fire_enemy_imp`
- Взрывная магма · `fire_enemy_magma`
- Шаман пепла · `fire_enemy_shaman`
- Дух жара · `fire_enemy_spirit`
- Жар-птица · `fire_enemy_firebird`
- Огненный кабан · `fire_enemy_boar`
- Угольный жук · `fire_enemy_beetle`

### Мини-боссы (3)

- Король магмы · `fire_boss_magma_king`
- Пламенный зверь · `fire_boss_flame_beast`
- Обсидиановый страж · `fire_boss_obsidian_guardian`

### Финальные боссы (1)

- Огненный титан · `fire_boss_fire_titan` — fist slam, fire rings, volcano bursts, fire projectiles

### Эффекты (28)

- Локальное свечение · `fire_vfx_ambient` — emissive mask, glow loop, low effects
- Движение поверхности · `fire_vfx_liquid_motion` — loop, coast or edge motion, local impact
- Атмосферные частицы · `fire_vfx_air` — ambient loop, variant, low effects
- Обозначение элиты · `fire_vfx_elite` — outline, idle pulse, hit marker
- Лавовый слизень · эффект атаки · `fire_enemy_slime_vfx` — contact, hit
- Огненная саламандра · эффект атаки · `fire_enemy_salamander_vfx` — acceleration trail, contact
- Базальтовый голем · эффект атаки · `fire_enemy_golem_vfx` — windup, impact, dust or fragments
- Огненный бес · эффект атаки · `fire_enemy_imp_vfx` — charge, projectile, trail, impact
- Взрывная магма · эффект атаки · `fire_enemy_magma_vfx` — ground warning, burst, decay
- Шаман пепла · эффект атаки · `fire_enemy_shaman_vfx` — cast, summon ground, spawn burst
- Дух жара · эффект атаки · `fire_enemy_spirit_vfx` — cast, aura loop, recipient marker, decay
- Жар-птица · эффект атаки · `fire_enemy_firebird_vfx` — cast, healing transfer, recipient pulse
- Огненный кабан · эффект атаки · `fire_enemy_boar_vfx` — line warning, dash trail, impact
- Угольный жук · эффект атаки · `fire_enemy_beetle_vfx` — contact, quick death
- Король магмы · набор атак · `fire_boss_magma_king_attack_set` — windup, release or impact, decay
- Король магмы · предупреждения · `fire_boss_magma_king_telegraph` — start, fill or pulse, resolve
- Пламенный зверь · набор атак · `fire_boss_flame_beast_attack_set` — windup, release or impact, decay
- Пламенный зверь · предупреждения · `fire_boss_flame_beast_telegraph` — start, fill or pulse, resolve
- Обсидиановый страж · набор атак · `fire_boss_obsidian_guardian_attack_set` — windup, release or impact, decay
- Обсидиановый страж · предупреждения · `fire_boss_obsidian_guardian_telegraph` — start, fill or pulse, resolve
- Удар кулаком · эффект · `fire_boss_fire_titan_attack_1` — fist arc, hot impact, embers
- Удар кулаком · предупреждение · `fire_boss_fire_titan_attack_1_telegraph` — start, fill or pulse, resolve
- Огненные кольца · эффект · `fire_boss_fire_titan_attack_2` — ring birth, expanding flame, embers
- Огненные кольца · предупреждение · `fire_boss_fire_titan_attack_2_telegraph` — start, fill or pulse, resolve
- Вулканические выбросы · эффект · `fire_boss_fire_titan_attack_3` — crack, eruption, ash decay
- Вулканические выбросы · предупреждение · `fire_boss_fire_titan_attack_3_telegraph` — start, fill or pulse, resolve
- Огненные снаряды · эффект · `fire_boss_fire_titan_attack_4` — charge, projectile, fire trail, burst
- Огненные снаряды · предупреждение · `fire_boss_fire_titan_attack_4_telegraph` — start, fill or pulse, resolve

### Компоненты UI (1)

- Раскалённые земли · обложка локации · `fire_location_card`

### Концепты (1)

- Обзор карты · Раскалённые земли · `fire_concept`

### Карты (1)

- Модульная карта · Раскалённые земли · `fire_layout`

### Геометрия (1)

- Геометрия · Раскалённые земли · `fire_collision`

### Текстуры и тайлы (18)

- Пепельная почва · `fire_tile_ash`
- Светлая вариация грунта · `fire_tile_floor_light`
- Тёмная вариация грунта · `fire_tile_floor_dark`
- Проходимая тропа · `fire_tile_path`
- Вариация тропы · `fire_tile_path_variant`
- Прямой край тропы · `fire_tile_path_edge`
- Внешний угол тропы · `fire_tile_path_outer`
- Внутренний угол тропы · `fire_tile_path_inner`
- Т-стык тропы · `fire_tile_path_join_t`
- Крестообразный стык · `fire_tile_path_join_x`
- Граница препятствия · `fire_tile_barrier_edge`
- Внутренний угол границы · `fire_tile_barrier_inner`
- Внешний угол границы · `fire_tile_barrier_outer`
- Основа непроходимой среды · `fire_tile_liquid`
- Край непроходимой среды · `fire_tile_liquid_edge`
- Внешний угол среды · `fire_tile_liquid_outer`
- Внутренний угол среды · `fire_tile_liquid_inner`
- Текстурные слои и накладки · `fire_production_surface_layers` — материал и кромки, маска препятствия, маски теней и света, слои перед/за героем, сопряжение моста по локации, декали

### Объекты (22)

- Базальтовый массив · `fire_prop_basalt`
- Базальтовая колонна · `fire_prop_column`
- Обсидиановая скала · `fire_prop_obsidian`
- Застывшая лава · `fire_prop_lava_rock`
- Обугленное дерево · `fire_prop_burnt_tree`
- Край уступа · `fire_prop_cliff`
- Лавопад · `fire_prop_lavafall`
- Трещины с жаром · `fire_prop_vents` — локальная эмиссия
- Кузница · `fire_prop_forge` — локальная эмиссия
- Кузнечная труба · `fire_prop_chimney`
- Базальтовая арка · `fire_prop_arch`
- Каменный мост · `fire_prop_bridge`
- Каменная стенка · `fire_prop_wall`
- Алтарный постамент · `fire_prop_plinth`
- Искры · `fire_prop_cinders`
- Угли · `fire_prop_embers`
- Куски руды · `fire_prop_ore`
- Щипцы · `fire_prop_tongs`
- Наковальня · `fire_prop_anvil`
- Жаровня · `fire_prop_brazier` — локальная эмиссия
- Каменная россыпь · `fire_prop_rubble`
- Огненный кристалл · `fire_prop_crystal` — локальная эмиссия

### Контрольные сцены (1)

- Контрольная выкладка и прогон карты · `fire_production_layout_qa` — переходы 3×3, орда, крупный босс в проходе, два направления обхода, границы спавна, контроль камеры

## Затерянное царство

### Обычные враги (10)

- Коралловый краб · `water_enemy_crab`
- Морской змей · `water_enemy_serpent`
- Панцирный голем · `water_enemy_golem`
- Рыба-стрелок · `water_enemy_fish`
- Взрывная медуза · `water_enemy_jellyfish`
- Морская ведьма · `water_enemy_witch`
- Дух прилива · `water_enemy_spirit`
- Жемчужная фея · `water_enemy_fairy`
- Акулий воин · `water_enemy_shark`
- Мелкие крабики · `water_enemy_tiny_crabs`

### Мини-боссы (3)

- Король крабов · `water_boss_crab_king`
- Морской змей-альфа · `water_boss_alpha_serpent`
- Коралловый страж · `water_boss_coral_guardian`

### Финальные боссы (1)

- Кракен · `water_boss_kraken` — tentacle slams, waves, water projectiles, vortices

### Эффекты (28)

- Локальное свечение · `water_vfx_ambient` — emissive mask, glow loop, low effects
- Движение поверхности · `water_vfx_liquid_motion` — loop, coast or edge motion, local impact
- Атмосферные частицы · `water_vfx_air` — ambient loop, variant, low effects
- Обозначение элиты · `water_vfx_elite` — outline, idle pulse, hit marker
- Коралловый краб · эффект атаки · `water_enemy_crab_vfx` — contact, hit
- Морской змей · эффект атаки · `water_enemy_serpent_vfx` — acceleration trail, contact
- Панцирный голем · эффект атаки · `water_enemy_golem_vfx` — windup, impact, dust or fragments
- Рыба-стрелок · эффект атаки · `water_enemy_fish_vfx` — charge, projectile, trail, impact
- Взрывная медуза · эффект атаки · `water_enemy_jellyfish_vfx` — ground warning, burst, decay
- Морская ведьма · эффект атаки · `water_enemy_witch_vfx` — cast, summon ground, spawn burst
- Дух прилива · эффект атаки · `water_enemy_spirit_vfx` — cast, aura loop, recipient marker, decay
- Жемчужная фея · эффект атаки · `water_enemy_fairy_vfx` — cast, healing transfer, recipient pulse
- Акулий воин · эффект атаки · `water_enemy_shark_vfx` — line warning, dash trail, impact
- Мелкие крабики · эффект атаки · `water_enemy_tiny_crabs_vfx` — contact, quick death
- Король крабов · набор атак · `water_boss_crab_king_attack_set` — windup, release or impact, decay
- Король крабов · предупреждения · `water_boss_crab_king_telegraph` — start, fill or pulse, resolve
- Морской змей-альфа · набор атак · `water_boss_alpha_serpent_attack_set` — windup, release or impact, decay
- Морской змей-альфа · предупреждения · `water_boss_alpha_serpent_telegraph` — start, fill or pulse, resolve
- Коралловый страж · набор атак · `water_boss_coral_guardian_attack_set` — windup, release or impact, decay
- Коралловый страж · предупреждения · `water_boss_coral_guardian_telegraph` — start, fill or pulse, resolve
- Удары щупальцами · эффект · `water_boss_kraken_attack_1` — tentacle swing, splash, foam
- Удары щупальцами · предупреждение · `water_boss_kraken_attack_1_telegraph` — start, fill or pulse, resolve
- Волны · эффект · `water_boss_kraken_attack_2` — crest, travelling wave, foam
- Волны · предупреждение · `water_boss_kraken_attack_2_telegraph` — start, fill or pulse, resolve
- Водяные снаряды · эффект · `water_boss_kraken_attack_3` — charge, projectile, water trail, splash
- Водяные снаряды · предупреждение · `water_boss_kraken_attack_3_telegraph` — start, fill or pulse, resolve
- Вихри · эффект · `water_boss_kraken_attack_4` — spiral start, spiral loop, foam decay
- Вихри · предупреждение · `water_boss_kraken_attack_4_telegraph` — start, fill or pulse, resolve

### Компоненты UI (1)

- Затерянное царство · обложка локации · `water_location_card`

### Концепты (1)

- Обзор карты · Затерянное царство · `water_concept`

### Карты (1)

- Модульная карта · Затерянное царство · `water_layout`

### Геометрия (1)

- Геометрия · Затерянное царство · `water_collision`

### Текстуры и тайлы (18)

- Сухой плитняк · `water_tile_dry_platform`
- Светлая вариация грунта · `water_tile_floor_light`
- Тёмная вариация грунта · `water_tile_floor_dark`
- Проходимая тропа · `water_tile_path`
- Вариация тропы · `water_tile_path_variant`
- Прямой край тропы · `water_tile_path_edge`
- Внешний угол тропы · `water_tile_path_outer`
- Внутренний угол тропы · `water_tile_path_inner`
- Т-стык тропы · `water_tile_path_join_t`
- Крестообразный стык · `water_tile_path_join_x`
- Граница препятствия · `water_tile_barrier_edge`
- Внутренний угол границы · `water_tile_barrier_inner`
- Внешний угол границы · `water_tile_barrier_outer`
- Основа непроходимой среды · `water_tile_liquid`
- Край непроходимой среды · `water_tile_liquid_edge`
- Внешний угол среды · `water_tile_liquid_outer`
- Внутренний угол среды · `water_tile_liquid_inner`
- Текстурные слои и накладки · `water_production_surface_layers` — материал и кромки, маска препятствия, маски теней и света, слои перед/за героем, сопряжение моста по локации, декали

### Объекты (22)

- Ветвистый коралл · `water_prop_coral_red`
- Голубой коралл · `water_prop_coral_blue`
- Водоросли · `water_prop_seaweed`
- Крупная раковина · `water_prop_shell_big`
- Риф · `water_prop_reef`
- Край платформы · `water_prop_cliff`
- Морская скала · `water_prop_rock`
- Тёмная заводь · `water_prop_pool`
- Руинная арка · `water_prop_arch`
- Мост · `water_prop_bridge`
- Затопленная колонна · `water_prop_pillar`
- Ступени · `water_prop_stairs`
- Балюстрада · `water_prop_balustrade`
- Постамент · `water_prop_plinth`
- Малая раковина · `water_prop_shell`
- Жемчуг · `water_prop_pearls`
- Мелкие кораллы · `water_prop_coral_small`
- Пузырьки · `water_prop_bubbles`
- Пена · `water_prop_foam`
- Обломки плит · `water_prop_rubble`
- Морской фонарь · `water_prop_lantern` — локальная эмиссия
- Голубой кристалл · `water_prop_crystal` — локальная эмиссия

### Контрольные сцены (1)

- Контрольная выкладка и прогон карты · `water_production_layout_qa` — переходы 3×3, орда, крупный босс в проходе, два направления обхода, границы спавна, контроль камеры

## Ледяные вершины

### Обычные враги (10)

- Снежный слизень · `ice_enemy_slime`
- Ледяной волк · `ice_enemy_wolf`
- Ледяной голем · `ice_enemy_golem`
- Снежный маг · `ice_enemy_mage`
- Взрывной кристалл · `ice_enemy_crystal`
- Морозная ведьма · `ice_enemy_witch`
- Дух метели · `ice_enemy_spirit`
- Снежная фея · `ice_enemy_fairy`
- Ледяной кабан · `ice_enemy_boar`
- Снежный жук · `ice_enemy_beetle`

### Мини-боссы (3)

- Король снежных слизней · `ice_boss_slime_king`
- Белый волк · `ice_boss_white_wolf`
- Хрустальный колосс · `ice_boss_crystal_colossus`

### Финальные боссы (1)

- Морозный великан · `ice_boss_frost_giant` — club slam, ice spikes, blizzard, falling blocks

### Эффекты (28)

- Локальное свечение · `ice_vfx_ambient` — emissive mask, glow loop, low effects
- Движение поверхности · `ice_vfx_liquid_motion` — loop, coast or edge motion, local impact
- Атмосферные частицы · `ice_vfx_air` — ambient loop, variant, low effects
- Обозначение элиты · `ice_vfx_elite` — outline, idle pulse, hit marker
- Снежный слизень · эффект атаки · `ice_enemy_slime_vfx` — contact, hit
- Ледяной волк · эффект атаки · `ice_enemy_wolf_vfx` — acceleration trail, contact
- Ледяной голем · эффект атаки · `ice_enemy_golem_vfx` — windup, impact, dust or fragments
- Снежный маг · эффект атаки · `ice_enemy_mage_vfx` — charge, projectile, trail, impact
- Взрывной кристалл · эффект атаки · `ice_enemy_crystal_vfx` — ground warning, burst, decay
- Морозная ведьма · эффект атаки · `ice_enemy_witch_vfx` — cast, summon ground, spawn burst
- Дух метели · эффект атаки · `ice_enemy_spirit_vfx` — cast, aura loop, recipient marker, decay
- Снежная фея · эффект атаки · `ice_enemy_fairy_vfx` — cast, healing transfer, recipient pulse
- Ледяной кабан · эффект атаки · `ice_enemy_boar_vfx` — line warning, dash trail, impact
- Снежный жук · эффект атаки · `ice_enemy_beetle_vfx` — contact, quick death
- Король снежных слизней · набор атак · `ice_boss_slime_king_attack_set` — windup, release or impact, decay
- Король снежных слизней · предупреждения · `ice_boss_slime_king_telegraph` — start, fill or pulse, resolve
- Белый волк · набор атак · `ice_boss_white_wolf_attack_set` — windup, release or impact, decay
- Белый волк · предупреждения · `ice_boss_white_wolf_telegraph` — start, fill or pulse, resolve
- Хрустальный колосс · набор атак · `ice_boss_crystal_colossus_attack_set` — windup, release or impact, decay
- Хрустальный колосс · предупреждения · `ice_boss_crystal_colossus_telegraph` — start, fill or pulse, resolve
- Удар дубиной · эффект · `ice_boss_frost_giant_attack_1` — club arc, snow impact, fragments
- Удар дубиной · предупреждение · `ice_boss_frost_giant_attack_1_telegraph` — start, fill or pulse, resolve
- Ледяные шипы · эффект · `ice_boss_frost_giant_attack_2` — spike rise, ice hold, fragments
- Ледяные шипы · предупреждение · `ice_boss_frost_giant_attack_2_telegraph` — start, fill or pulse, resolve
- Метель · эффект · `ice_boss_frost_giant_attack_3` — snow start, blizzard loop, fade
- Метель · предупреждение · `ice_boss_frost_giant_attack_3_telegraph` — start, fill or pulse, resolve
- Падающие глыбы · эффект · `ice_boss_frost_giant_attack_4` — fall shadow, block fall, frost impact
- Падающие глыбы · предупреждение · `ice_boss_frost_giant_attack_4_telegraph` — start, fill or pulse, resolve

### Компоненты UI (1)

- Ледяные вершины · обложка локации · `ice_location_card`

### Концепты (1)

- Обзор карты · Ледяные вершины · `ice_concept`

### Карты (1)

- Модульная карта · Ледяные вершины · `ice_layout`

### Геометрия (1)

- Геометрия · Ледяные вершины · `ice_collision`

### Текстуры и тайлы (18)

- Утрамбованный снег · `ice_tile_snow`
- Светлая вариация грунта · `ice_tile_floor_light`
- Тёмная вариация грунта · `ice_tile_floor_dark`
- Проходимая тропа · `ice_tile_path`
- Вариация тропы · `ice_tile_path_variant`
- Прямой край тропы · `ice_tile_path_edge`
- Внешний угол тропы · `ice_tile_path_outer`
- Внутренний угол тропы · `ice_tile_path_inner`
- Т-стык тропы · `ice_tile_path_join_t`
- Крестообразный стык · `ice_tile_path_join_x`
- Граница препятствия · `ice_tile_barrier_edge`
- Внутренний угол границы · `ice_tile_barrier_inner`
- Внешний угол границы · `ice_tile_barrier_outer`
- Основа непроходимой среды · `ice_tile_liquid`
- Край непроходимой среды · `ice_tile_liquid_edge`
- Внешний угол среды · `ice_tile_liquid_outer`
- Внутренний угол среды · `ice_tile_liquid_inner`
- Текстурные слои и накладки · `ice_production_surface_layers` — материал и кромки, маска препятствия, маски теней и света, слои перед/за героем, сопряжение моста по локации, декали

### Объекты (22)

- Ледяной массив · `ice_prop_ice_wall`
- Снежная ель · `ice_prop_fir`
- Обрыв · `ice_prop_cliff`
- Заснеженный валун · `ice_prop_boulder`
- Ледяная глыба · `ice_prop_iceberg`
- Сугроб · `ice_prop_drift`
- Замёрзший водопад · `ice_prop_frozen_falls`
- Кристальный гребень · `ice_prop_ridge`
- Хижина · `ice_prop_hut` — локальная эмиссия
- Ледяная арка · `ice_prop_arch`
- Мост · `ice_prop_bridge`
- Деревянная ограда · `ice_prop_fence`
- Мерзлая колонна · `ice_prop_pillar`
- Снежный постамент · `ice_prop_plinth`
- Сосульки · `ice_prop_icicles`
- Снежная пыль · `ice_prop_snow_puff`
- Ледяной кристалл · `ice_prop_crystal` — локальная эмиссия
- Тёплый фонарь · `ice_prop_lantern` — локальная эмиссия
- Мёрзлая трава · `ice_prop_scrub`
- Трещины · `ice_prop_cracks`
- Мелкие камни · `ice_prop_stones`
- Декоративный столбик · `ice_prop_signpost`

### Контрольные сцены (1)

- Контрольная выкладка и прогон карты · `ice_production_layout_qa` — переходы 3×3, орда, крупный босс в проходе, два направления обхода, границы спавна, контроль камеры
