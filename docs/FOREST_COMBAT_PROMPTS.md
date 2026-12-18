# Промпты лесного боевого пакета v01

Режим — встроенный image_gen. Ниже записаны промпты исходных листов поз и VFX.

## sword

Исходник `assets/source/vfx/knight/knight_sword_sweep_poses_v01.png`. Референсы `references/approved_camera_direction.png`, `assets/processed/heroes/knight/hero_knight_v01.png`.

```text
Use case: stylized-concept. MYTHFALL transparency production sprite sheet, strictly 3 columns by 2 rows on a wide canvas, six isolated horizontal sword swipe energy crescents, same arc center and orientation in every cell: bright rising crescent sits BELOW the invisible hero origin, appears like a shallow upward-opening smile in image coordinates, convex outer edge toward the bottom edge of each cell, good broad 120-degree slash. Camera orthographic top-down, crisp smooth white core and short glacial blue edges, flat stylized original cartoon light. No warrior or weapon. Exact frame order: row 1 left small fast thin pale line at the left half, center a growing middle-wide arc, right broad brightest swipe with clean pointed edges. Row 2 left equally broad swipe with blade core fading, center narrow fading blue crescent, right faint thin blue trace. All six isolated within their own equal cells, big completely transparent margins. First image combat reference for color and graphic language, second is knight sprite style only. No circle, labels, outlines outside effect, ground, detached stars, or smoky clouds; no text. Real alpha background. Group peak frame as one clean crescent with mostly empty area above its center.
```

## bastion

Исходник `assets/source/vfx/knight/knight_bastion_poses_v01.png`. Референсы `assets/processed/heroes/knight/hero_knight_v01.png`, `references/approved_forest_map.png`.

```text
Use case: stylized-concept. Original MYTHFALL protection VFX production source sheet, 3 columns by 2 rows, 6 separate isolated pure transparent RGBA sprites with large blank gutters. Orthographic overhead three-quarter shield for steel-blue and gold knight. Every cell contains only airy warm gold/ivory protective ward: a grounded shallow elliptical rim, clean upward-curving shield filaments making an open cage around the side edges. Keep the ENTIRE central body region almost entirely empty/transparent so a tiny knight placed inside is clearly visible. No solid panel, no shield badge, no figure, no UI, no floor, no shadow. Soft restrained colors, readable at a 40–60px cast size and visually distinct from red enemy warnings. Exact order: TOP LEFT short split open arc segments coalescing; TOP CENTER rim rapidly appears and two small side filaments rise; TOP RIGHT complete stable ellipse and two thin shield side arcs. BOTTOM LEFT complete stable ellipse with highlight shifted clockwise; BOTTOM CENTER complete stable ellipse slightly dimmer on edges; BOTTOM RIGHT rim fragments and fades out cleanly. Maintain same optical center and approximate aspect ratio throughout except first and last may have breaks. Transparent outside effects and empty central interior. Paint clean flat vector-like warm gold energy, no smoke, no letters, no watermark, no characters, no glare blob.
```

## wolf

Исходник `assets/source/enemies/forest/forest_wolf_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/processed/enemies/forest/forest_enemy_slime_v01.png`.

```text
Use case: stylized-concept. Wide top-down 3 columns × 3 rows production sheet for a single original MYTHFALL forest wolf enemy, clean flat cartoon shape and restrained outline. Same lean quadruped identity throughout: cool blue-gray back, ash muzzle, muted cream chest fur, charcoal feet, small amber eyes, long low bushy tail, never upright. Game-sheet camera consistent with the references, raised top-down orthographic showing back and feet and no tilted horizon. Rows: TOP all three views facing SOUTH toward viewer; MIDDLE all three profiles facing RIGHT/EAST with muzzle on right and tail on left; BOTTOM all three views facing NORTH away from viewer with back and tail visible and no eyes. Columns per row: first neutral alert stationary, second running stride with near front leg forward and far hind leg trailing, third opposite running stride with far front leg forward and near hind leg trailing. Preserve scale and proportions. Feet near same baseline in each cell. Exactly nine non-overlapping poses with generous padding; each occupies max 70% of its cell, no cutting close to cell edges. Isolate on TRUE transparent background. No text, grid, dark halo, ground oval, attack effect, motion lines, environment, props or injury.
```

## golem

Исходник `assets/source/enemies/forest/forest_golem_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/processed/heroes/knight/hero_knight_v01.png`.

```text
Use case: stylized-concept. Wide top-down 3 columns × 3 rows production sheet of one original forest stone golem, a low broad massive cartoon tank made from large blue-gray slate chunks with dark teal toned cracks, symmetrical olive moss on top of both shoulders, pale amber eyes small and deep set, oversized two stone arms and short legs. Simple chunky readable graphite outlines and flat masses, no texture noise, matching original MYTHFALL top-down game palette. Same identity and size in all nine poses. Rows: TOP all faces to SOUTH viewer (front chest visible), MIDDLE all profile to EAST RIGHT (head and front of body point to right), BOTTOM all face NORTH away (broad back visible, no eyes). Columns per row: neutral planted, slow walk left foot and opposite arm forward, slow walk right foot and opposite arm forward; full body in all frames. Steep orthographic overhead camera with gentle tilt so feet visible, neutral top lighting, feet near a consistent baseline. Nine separate bodies each within 70% of its own regular cell width with large transparent gutters. TRUE transparent background. No rock fragments, shadows, background, vignette, frame, text, visual effects or weapon.
```
