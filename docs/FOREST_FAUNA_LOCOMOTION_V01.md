# Зачарованный лес · Кабан и жук

[Контрольный лист](../assets/previews/forest_fauna_locomotion_contact_v01.png) · [Общий исходник](../assets/source/enemies/forest/forest_fauna_duo_poses_v01.png) · [Боевые листы v02](FOREST_FAUNA_COMBAT_V01.md)

| Враг | Художественное решение v01 | Экспорт |
|---|---|---|
| Кабан | Приземистый рыже-бурый силуэт, тёмная щетина, светлые клыки. Тяжёлый цикл ходьбы с двумя метками `footstep`. | [PNG](../public/assets/atlases/forest_enemy_boar_locomotion_v01.png) · [JSON](../public/assets/atlases/forest_enemy_boar_locomotion_v01.json) |
| Жук | Небольшой силуэт с шестью лапами, бордовым панцирем и медной полосой. Короткий частый шаг и покачивание корпуса. | [PNG](../public/assets/atlases/forest_enemy_beetle_locomotion_v01.png) · [JSON](../public/assets/atlases/forest_enemy_beetle_locomotion_v01.json) |

У каждого врага восемь зацикленных клипов в N/E/S/W. Покой занимает четыре кадра, движение шесть. Западные позы получены отражением восточных. Прозрачная ячейка 128×128, шаг сетки 132, опорная точка (64, 108).

Для обоих врагов за один запуск подготовлены исходные позы покоя и шага в трёх ракурсах. Циклы собраны локально из этих поз. Частота кадров задаёт темп рисунка. Боевые листы v02 содержат те же циклы движения и отдельные клипы атаки, реакции на урон и гибели.

```powershell
./tools/build-forest-fauna-locomotion.ps1
node tools/validate-assets.mjs
```
