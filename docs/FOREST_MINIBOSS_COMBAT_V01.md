# Зачарованный лес · Боевые листы мини-боссов

[Контрольный лист](../assets/previews/forest_miniboss_combat_contact_v01.png) · [Исходники покоя и движения](FOREST_MINIBOSS_LOCOMOTION_V01.md)

| Мини-босс | Спрайты v02 | Эффекты атаки | Предупреждение на земле |
|---|---|---|---|
| Король слизней | [PNG](../public/assets/atlases/forest_boss_slime_king_v02.png) · [JSON](../public/assets/atlases/forest_boss_slime_king_v02.json) | [PNG](../public/assets/atlases/forest_boss_slime_king_attack_set_v01.png) · [JSON](../public/assets/atlases/forest_boss_slime_king_attack_set_v01.json) | [PNG](../public/assets/atlases/forest_boss_slime_king_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_slime_king_telegraph_v01.json) |
| Альфа-волк | [PNG](../public/assets/atlases/forest_boss_alpha_wolf_v02.png) · [JSON](../public/assets/atlases/forest_boss_alpha_wolf_v02.json) | [PNG](../public/assets/atlases/forest_boss_alpha_wolf_attack_set_v01.png) · [JSON](../public/assets/atlases/forest_boss_alpha_wolf_attack_set_v01.json) | [PNG](../public/assets/atlases/forest_boss_alpha_wolf_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_alpha_wolf_telegraph_v01.json) |
| Грибной колосс | [PNG](../public/assets/atlases/forest_boss_mushroom_colossus_v02.png) · [JSON](../public/assets/atlases/forest_boss_mushroom_colossus_v02.json) | [PNG](../public/assets/atlases/forest_boss_mushroom_colossus_attack_set_v01.png) · [JSON](../public/assets/atlases/forest_boss_mushroom_colossus_attack_set_v01.json) | [PNG](../public/assets/atlases/forest_boss_mushroom_colossus_telegraph_v01.png) · [JSON](../public/assets/atlases/forest_boss_mushroom_colossus_telegraph_v01.json) |

У каждого мини-босса 168 кадров в N/E/S/W. Кадры покоя и движения перенесены из v01 пиксель в пиксель. Добавлены подготовка, действие, восстановление, получение урона и гибель. Опора персонажей (128, 216), эффектов (128, 128). Ячейки 256×256, шаг сетки 260.

## Привязка анимаций и эффектов

- **Король слизней.** На `windup_start` в выбранной точке приземления появляется круг. `takeoff` включает воздушные частицы. `landing` завершает предупреждение и запускает всплеск и расходящуюся волну. Кадр приземления показывает сжатие тела, после которого слизень восстанавливает форму.
- **Альфа-волк.** На `windup_start` появляется полоса будущего рывка. `dash_start` скрывает её и включает след. Последняя поза может удерживаться до `brake_start`, который прекращает выпуск следа и включает пыль в точке торможения. Вспышка `swipe` предназначена для подтверждённого контакта во время рывка. В листе она обозначена отдельным графическим событием `dash_contact_visual`.
- **Грибной колосс.** `windup_start` показывает предупреждение в каждой выбранной области. `spore_release` завершает предупреждение и запускает выброс из-под шляпки. Облако повторяется между `cloud_visual_start` и `cloud_visual_end`, затем рассеивается. Точки крепления у шляпки записаны для четырёх направлений.

Клип `attack` использует те же кадры и метки, что и именной клип атаки. Для действия проигрывается один из них. `despawn_ready` стоит в финальном кадре гибели. Радиус кругов и длина линии приводятся к действующим параметрам способности. Частота кадров, положение меток и вид эффектов относятся к графике. Прототип продолжает работать со своей графикой.

Эффекты собраны из текстур Kenney Particle Pack, которые уже есть в проекте. [Текст лицензии CC0](../assets/source/vfx/forest/kenney/LICENSE-particle-pack.txt) · [Источник](https://kenney.nl/assets/particle-pack).

```powershell
./tools/build-forest-miniboss-combat.ps1
node tools/validate-assets.mjs
```
