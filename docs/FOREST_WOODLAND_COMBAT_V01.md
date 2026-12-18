# Зачарованный лес · Призыв, усиление и лечение

[Контрольный лист](../assets/previews/forest_woodland_combat_contact_v01.png) · [Исходные позы и циклы движения](FOREST_WOODLAND_LOCOMOTION_V01.md)

| Враг | Боевые спрайты | Эффекты |
|---|---|---|
| Лесная ведьма | [PNG](../public/assets/atlases/forest_enemy_witch_v02.png) · [JSON](../public/assets/atlases/forest_enemy_witch_v02.json) | [PNG](../public/assets/atlases/forest_enemy_witch_vfx_v01.png) · [JSON](../public/assets/atlases/forest_enemy_witch_vfx_v01.json) |
| Дух леса | [PNG](../public/assets/atlases/forest_enemy_spirit_v02.png) · [JSON](../public/assets/atlases/forest_enemy_spirit_v02.json) | [PNG](../public/assets/atlases/forest_enemy_spirit_vfx_v01.png) · [JSON](../public/assets/atlases/forest_enemy_spirit_vfx_v01.json) |
| Заражённая фея | [PNG](../public/assets/atlases/forest_enemy_fairy_v02.png) · [JSON](../public/assets/atlases/forest_enemy_fairy_v02.json) | [PNG](../public/assets/atlases/forest_enemy_fairy_vfx_v01.png) · [JSON](../public/assets/atlases/forest_enemy_fairy_vfx_v01.json) |

У каждого врага 128 кадров. Кадры покоя и движения перенесены из v01 без изменений. Подготовка, действие, реакция на урон и гибель собраны в N/E/S/W из тех же спрайтов. Ведьма оседает под плащом, дух сжимается и тает вверх, фея складывает крылья и опускается. Опора персонажей (64, 108) в ячейке 128×128. Опора эффектов (128, 128) в ячейке 256×256.

## Привязка эффектов

- **Ведьма.** `cast_start` включает сиренево-янтарный свет на конце посоха. `summon` гасит свет и запускает руны на земле в точке призыва. `spawn_burst` добавляет вспышку в момент появления существа. Клип `summon` содержит те же кадры и метку, что и `attack`. Для действия проигрывается один из них.
- **Дух.** `cast_start` включает зелёное свечение. На `empower` начинается цикл ауры. Метка получателя привязана к его позиции и рисуется только при действующем усилении. Когда эффект заканчивается, кольцо рассеивается.
- **Фея.** `cast_start` включает розово-золотой заряд. На `heal_release` стартует летящий световой эффект с поворотом из восточного положения. `heal_applied` завершает перенос и запускает импульс с символом здоровья на цели.

Длительность, цели и результат каждого действия определяются боевыми правилами. Метки атласов синхронизируют графические фазы. Размер видимых колец задаётся при импорте согласно действующим параметрам способности. Прототип продолжает работать со своей графикой.

Эффекты используют имеющиеся в проекте текстуры Kenney Particle Pack. Для новых цветов и фаз маски собраны в кадры локально. [Текст лицензии CC0](../assets/source/vfx/forest/kenney/LICENSE-particle-pack.txt) · [Источник](https://kenney.nl/assets/particle-pack).

```powershell
./tools/build-forest-woodland-combat.ps1
node tools/validate-assets.mjs
```
