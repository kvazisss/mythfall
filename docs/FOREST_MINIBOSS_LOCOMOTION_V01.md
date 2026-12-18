# Зачарованный лес · Мини-боссы

[Контрольный лист](../assets/previews/forest_miniboss_locomotion_contact_v01.png) · [Боевые листы v02](FOREST_MINIBOSS_COMBAT_V01.md)

| Мини-босс | Художественное решение v01 | Экспорт |
|---|---|---|
| Король слизней | Бирюзовая желеобразная форма и золотая корона с зелёной вставкой. Деформация тела и подпрыгивание взяты из цикла обычного слизня. Корона следует за верхним краем тела. | [PNG](../public/assets/atlases/forest_boss_slime_king_locomotion_v01.png) · [JSON](../public/assets/atlases/forest_boss_slime_king_locomotion_v01.json) |
| Альфа-волк | Тёмная шерсть и широкая серебристая грива. Использован шаг обычного волка, силуэт расширен в плечах и шее. | [PNG](../public/assets/atlases/forest_boss_alpha_wolf_locomotion_v01.png) · [JSON](../public/assets/atlases/forest_boss_alpha_wolf_locomotion_v01.json) |
| Грибной колосс | Широкая бордовая шляпка с янтарными пятнами, короткие массивные ноги и тяжёлые кулаки. Для покоя и шага использованы отдельные позы из [одного исходного листа](../assets/source/enemies/forest/forest_mushroom_colossus_poses_v01.png). | [PNG](../public/assets/atlases/forest_boss_mushroom_colossus_locomotion_v01.png) · [JSON](../public/assets/atlases/forest_boss_mushroom_colossus_locomotion_v01.json) |

У каждого мини-босса восемь зацикленных клипов в N/E/S/W. Покой занимает четыре кадра, движение шесть. Западные кадры основаны на отражении восточных поз. Опорная точка (128, 216) в прозрачной ячейке 256×256. Шаг сетки 260.

Кадры Короля слизней и Альфа-волка собраны из существующих атласов с локальной перекраской и дорисовкой. Для Колосса потребовалась одна генерация исходного листа. Частота кадров относится к графике. Эти циклы также входят в боевые листы v02. Графика в прототипе прежняя.

```powershell
./tools/build-forest-miniboss-locomotion.ps1
node tools/validate-assets.mjs
```
