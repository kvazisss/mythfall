# Промпты эффектов волка и голема и исходных поз грибов

Использован встроенный image_gen. Ниже записаны промпты исходных листов поз и VFX.

## wolf_trail

Исходник `assets/source/vfx/forest/forest_wolf_acceleration_trail_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/previews/forest_enemies_contact_v02.png`.

```text
Use case: stylized-concept. A 3 columns by 2 rows wide game VFX production sprite sheet, each of six sprites isolated in equal cells on fully transparent true RGBA. A fast blue-gray wolf has sprinted toward screen RIGHT. Draw ONLY its subtle acceleration wake, no animal: compact tapered near-ground wisps, low contrast blue-gray wind streak and a little muted ochre forest dust close to the right origin, trail tapers to left, crisp flat hand-painted cartoon treatment, pulled out horizontal shape. Six frames in order row-major: initial short wisps, stretching, strongest full-length narrow streak, breakup, thin separating fading wisps, tiny remaining dust specks. Consistent trailing axis, no white bloom, no hard opaque base, no motion lines pointing backward to right. Quiet compared with attacks and incoming telegraphs. All six full isolated marks in own cell with big clean transparent gutters, no text, label, grid lines, ground, wolf or other props.
```

## golem_dust

Исходник `assets/source/vfx/forest/forest_golem_impact_dust_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/previews/forest_enemies_contact_v02.png`.

```text
Use case: stylized-concept. A landscape true transparent RGBA six-frame production sprite sheet, 3 columns × 2 rows, original MYTHFALL stone golem ground slam DUST layer. No character and no stones. Overhead orthographic slightly tilted view like forest sprites. Low to ground broad dust puffs in restrained warm ochre and smoky slate olive; strongest frame a circular low burst with broken curved bands and some clearly transparent holes. Row 1: tiny start/contact puff, expanding thick plume, broad strongest segmented dust ring; row 2: spread-out softer puffs, scattered faint receding dust, sparse short lingering faint traces. All centered on the same origin and. Every sprite stays inside its own equal cell with generous transparent gutters around full outline. Not a red telegraph, not a bright magic explosion. Flat cartoon muted grass-safe palette, no text, lines around frames, ground rendering, characters or rocks.
```

## golem_shards

Исходник `assets/source/vfx/forest/forest_golem_impact_shards_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/previews/forest_enemies_contact_v02.png`.

```text
Use case: stylized-concept. Original MYTHFALL ground slam STONE SHARDS layer separated from dust, transparent RGBA game texture with 6 frame sprites in equal cells 3 columns × 2 rows, wide layout. The same 6–10 small angular muted blue-gray slate fragments with dark facets and flat cartoon illustration, overhead. Frames row 1: fragments tightly grouped just above impact, scatter outward from center, widest near apex. Frames row 2: pieces falling farther apart along same paths, most settle and fade, just three faint chips remaining. Match stone golem palette and clean edge. Leave large truly transparent gutters and background. No sideways uniform traffic, no debris outside its own cell, no dust, bloom, floor, words, letters, grid, sword or character.
```

## shooter

Исходник `assets/source/enemies/forest/forest_mushroom_shooter_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/processed/enemies/forest/forest_enemy_slime_v01.png`.

```text
Use case: stylized-concept. Wide 3×3 sheet for ONE original MYTHFALL forest mushroom shooter. Consistent face and proportions in every pose. Silhouette is tall crooked burgundy-purple umbrella cap with sparse pale cream spots, tall pale stalk humanoid, small leaf-green belt, paired little brown boot feet and two simple arms, holds a slim organic hollow reed tube close to body; calm and sly small eyes. Distinct from the explosive mushroom, long and pointed. Cartoon vector-like flat painterly 2D with rich dark outline and stylized shading as the approved forest. Three orientation rows: top facing SOUTH (show eyes), middle profile facing EAST RIGHT (reed pointing right), bottom NORTH (back turned no eyes and no visible front markings). Three columns per row: idle at rest, walking step with left foot forward, opposite walking step with right foot forward. Orthographic from above with slight tilt so boots visible. Same body scale all 9 sprites, fit each completely inside own cell about 62% size with big empty gutters, no cropping props. TRUE transparent RGBA. No grid, text, puff, glowing particles, environment, shadow or UI.
```

## bomb

Исходник `assets/source/enemies/forest/forest_blast_mushroom_poses_v01.png`. Референсы `references/approved_forest_map.png`, `assets/processed/enemies/forest/forest_enemy_slime_v01.png`.

```text
Use case: stylized-concept. Wide 3×3 sheet for ONE original MYTHFALL explosive forest mushroom enemy, same identity each cell. Low squat almost round toadstool silhouette with deep orange-scarlet bulbous plump cap, three bold warm amber scale patches and fine muted red cracks, compact beige stalk body with tiny short boots, little bright eyes and no weapon. Contrasts against a tall purple umbrella-shaped shooter. No mechanical fuse or accessories. Flat clean 2D hand-painted cartoon and defined dark outline. Steep orthographic overhead three-quarter projection matching forest. Rows top to bottom: SOUTH front with eyes; EAST right profile with face at right; NORTH rear no eyes. Columns in each row: neutral idle compact; waddling first foot forward with cap tilting subtly; opposite step with other foot forward and slight opposite tilt. Identical colors and scale, 9 complete isolated bodies with generous totally transparent margins. True RGBA transparent. No current explosion, no particles, no ground, no text, no frame or artwork outside any cell.
```
