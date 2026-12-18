# Зачарованный лес · Боевые листы Древнего энта

[Контрольный лист](../assets/previews/forest_ent_combat_contact_v01.png) · [Индекс атласов и клипов](../public/assets/atlases/forest_boss_ancient_ent_combat_v01.json)

| Действие | Спрайты Энта | Эффекты | Предупреждение |
|---|---|---|---|
| Корни | [PNG](../public/assets/atlases/forest_boss_ancient_ent_roots_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_roots_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_1_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_1_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_1_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_1_telegraph_v01.json) |
| Удар руками | [PNG](../public/assets/atlases/forest_boss_ancient_ent_arm_slam_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_arm_slam_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_2_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_2_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_2_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_2_telegraph_v01.json) |
| Деревянные шипы | [PNG](../public/assets/atlases/forest_boss_ancient_ent_wood_spikes_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_wood_spikes_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_3_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_3_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_3_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_3_telegraph_v01.json) |
| Падение ветвей | [PNG](../public/assets/atlases/forest_boss_ancient_ent_falling_branches_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_falling_branches_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_4_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_4_v01.json) | [PNG](../public/assets/atlases/forest_boss_ancient_ent_attack_4_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_attack_4_telegraph_v01.json) |
| Получение урона и гибель | [PNG](../public/assets/atlases/forest_boss_ancient_ent_reactions_v01.png) · [JSON](../public/assets/atlases/forest_boss_ancient_ent_reactions_v01.json) |  |  |

У каждой атаки три клипа в каждом направлении N/E/S/W. Подготовка и действие занимают по шесть кадров, возврат к нейтральной позе четыре. Реакция на урон занимает четыре кадра, гибель восемь. Всего у персонажа 352 кадра в шести атласах, включая 48 ранее подготовленных кадров покоя и ходьбы. Опора Энта (256, 432) в ячейке 512×512. Страницы атак 4096×4096, со свободным прозрачным краем внутри каждой ячейки. Опора эффектов (128, 128), ячейка 256×256.

## Привязка атак

- **Корни.** `roots_warn` включает полосу вдоль выбранного пути. `roots_release` скрывает её и запускает вырастание корней. Удержание и распад привязаны к тем же точкам и направлению пути. Границы и ширина полосы записаны в JSON.
- **Удар руками.** `arm_slam_warn` ставит круг на выбранную точку удара. `arm_arc_start` включает след взмаха. На `arm_slam_impact` предупреждение гаснет, появляются вспышка и пыль.
- **Деревянные шипы.** `wood_spikes_warn` ставит круг с треугольником в каждую выбранную точку. `wood_spikes_release` запускает вырастание шипов. При завершении эффекта шипы оседают и разлетаются щепки.
- **Падение ветвей.** `falling_branches_warn` ставит круг с крестом в обозначенных точках падения. `falling_branches_release` запускает графику ветви и тени. В момент подтверждённого падения событие `branch_visual_impact` завершает эти клипы и включает удар и пыль.

Наземные предупреждения имеют фазы появления, пульсации и разрешения. Геометрия предупреждений при импорте приводится к фактической области атаки. Метки задают графическую синхронизацию, длительность и результат атаки определяются боевыми правилами. Индекс указывает страницу для каждого клипа. `despawn_ready` стоит в финальном кадре гибели. Ассеты в прототип не подключены.

Корни, шипы и ветвь дорисованы под палитру Энта. Для пыли, вспышек, щепок и контуров использованы уже имеющиеся текстуры Kenney Particle Pack. [Текст лицензии CC0](../assets/source/vfx/forest/kenney/LICENSE-particle-pack.txt) · [Источник](https://kenney.nl/assets/particle-pack).

```powershell
./tools/build-forest-ent-combat.ps1
./tools/build-forest-ent-effects.ps1
./tools/build-forest-ent-combat-preview.ps1
node tools/validate-assets.mjs
```
