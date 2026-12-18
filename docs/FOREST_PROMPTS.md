# Точные промпты лесного пилота

Режим: встроенный image_gen. Референсы переданы как визуальные ориентиры для оригинальных ресурсов.

## environment

Входы: `approved_forest_map.png`. Прозрачный фон.

```text
Use case: stylized-concept. A production source sheet for MYTHFALL, original hand-painted flat cartoon game props. Match the first referenced approved forest map for all visual choices: warm ochre roads, deep teal rounded tree silhouettes, simple warm wood and slate stone, modest local color highlights. Camera steep overhead with a slight south-facing tilt, orthographic, no perspective. On a TRUE TRANSPARENT background, precisely arrange 4 separate full isolated props in a 2 by 2 square grid: top left one large rounded three-tier green oak with short exposed brown trunk, top right a worn gray stone arch with moss, no portal light, bottom left a small warm brown cottage with dark purple roof and amber windows, bottom right a cyan three-shard crystal cluster. Each object entirely contained with big empty gutters and centered in its quadrant. No labels, grid, margins drawn, outlines around cells, ground plane, environmental islands or detached shadows. Crisp simplified shapes readable tiny. This is a new image. Only the reference style and the listed objects inform the output.
```

## ground

Входы: `approved_forest_map.png`. Непрозрачная текстура.

```text
Use case: stylized-concept. Single square seamless tiling diffuse texture for a flat clean cartoon top-down forest clearing in MYTHFALL. Use the approved forest map only for style and mid-green meadow color. Orthographic directly overhead, completely flat matte low-contrast olive grass, base green about #819e43, subtle broad patches of nearby shades and a few very small quiet grass strokes distributed evenly. Seamless across both axes, match colors and textures on opposing edges, homogeneous, no gradients with directional light. No flowers, props, pathways, shadows, forests, frames, edges, borders, text or grid. One texture fills canvas edge to edge.
```

## slime

Входы: `approved_forest_map.png`, `approved_camera_direction.png`. Прозрачный фон.

```text
Use case: stylized-concept. Produce a square 2 by 2 production animation source sheet for the ordinary green slime of original game MYTHFALL. The references give the flat hand-painted forest palette and small on-screen character scale. Same green translucent jelly blob in all four equal quadrants, with two tiny dark eyes, mint crown highlight and dark forest-green base, no teeth or accessories. Consistent overhead three-quarter orthographic view, facing south. At centers x=25/75 percent and base contact 8 percent of full canvas above the bottom of EACH quadrant: TOP LEFT resting shape, TOP RIGHT squash somewhat wider and lower, BOTTOM LEFT stretch upward while still contacting same baseline, BOTTOM RIGHT settle ~resting. Only one shape per cell, generous spacing on all sides. Each body about one-half of its cell width. Identical colors and eyes across frames. No environment, effects, ground, detached shadow, text or printed grid. Truly transparent background. This is an idle breathing loop, no movement translation.
```

## knight

Входы: `approved_forest_map.png`, `approved_camera_direction.png`. Прозрачный фон.

```text
Use case: stylized-concept. One original full-body blue-cloaked knight sprite for MYTHFALL, standing south-east facing at rest, steel armor with gold edging, closed rounded steel helmet, carried sword with a clear single blade, royal-blue cloak visible, compact silhouette comparable to the blue hero in the camera-distance reference. Orthographic 2D overhead three-quarter camera showing crown and frontal armour, restrained flat graphic shading, a small dark outline, readable as a 30px sprite. Approved forest map first reference for hand-painted cartoon palette and environment compatibility; second reference for apparent shape and scale. True transparent background, full body with room all around, no labels, no grid, no ground or shadow, no aura, no other objects.
```

## path

Вход: `approved_forest_map.png`. Непрозрачная текстура.

```text
Use case: stylized-concept. A single square tileable unbroken diffuse texture of warm ochre packed earth, matching the broad honey ochre forest trail in the supplied MYTHFALL approved map. Pure overhead ortho, flat hand-painted vector-like cartoony 2D game floor. Quiet subtle nearby ochre mottling only with rare minute beige compact dirt flecks. Color centered around #d5a24f, room for tiny sprites above. Seamless across both axes, fills the whole square, no visible grass, no props, no stones, no shapes marking path edges, no shadows, no text or borders.
```
