# MYTHFALL — Rendering standard

Apply sections relevant to the requested task. Numerical values are tuning starting points, not fixed requirements. Use current repository architecture; the historical full overhaul plan is optional for targeted work.

## 2. Artistic target and scale
Simplified hand-painted/vector-like 2D cartoon fantasy, distant top-down camera with slight projection angle consistent with existing sprites. Natural organic forms, readable silhouettes, coherent palette, soft lighting, restrained magical glow. Background slightly muted; combat and pickups more salient. Avoid photorealism, mismatched styles, excessive outlines, visual clutter, aggressive bloom and over-detailed textures. Keep the approved camera distance approximately unchanged; tune configurable zoom only if comparison warrants it. The player remains small and approaching hordes visible.
Use player height as the reference unit. Initial visual proportions (not collision sizes): flowers 0.1–0.3x, mushrooms 0.2–0.5x, small bushes 0.5–1x, large bushes 1–2x, small rocks 0.5–1.5x, large rocks 2–3x, normal trees 4–6x, ancient trees 7–10x, small houses 4–6x, large buildings 7–10x, crystals 2–4x, arches 3–5x. As a starting point, enlarge currently tiny trees about 2–3x and major crystals 1.5–2x, then verify relative scale and source resolution. Never upscale blindly. Normalize texel density, outline thickness, filtering and color. Document in `docs/WORLD_SCALE_GUIDE.md`.

## 3. Rendering architecture
Adapt these conceptual passes to the actual engine; do not require a separate expensive render target for every pass:
0 sky gradient; 1 distant clouds/islands with parallax; 2 island cliffs and vertical rock walls/waterfalls; 3 ground base (grass/stone/dirt); 4 terrain transitions/masks; 5 ground decals (grass, flowers, mushrooms); 6 soft shadows; 7 ground combat warnings/effects; 8 depth-sorted dynamic world (actors, trunks, buildings, crystals, rocks, loot); 9 relevant foreground overhangs (canopies, roofs); 10 combat VFX/projectiles/damage text; 11 atmospheric particles/fog; 12 restrained post-processing; 13 independent screen-space HUD.
Foreground pieces must still participate in correct local depth relationships: never render every canopy above every actor globally. Separate visual bounds, sort anchor, occlusion bounds and collision bounds. Ensure warnings and important gameplay information remain readable even when scene objects overlap.

## 4. Y-sorting, collisions and occlusion (critical)
Sort actors and relevant scenery by world-space ground-contact Y, using bottom-center or explicit foot/base anchors and stable tie-breaking. Separate trunk/base, canopy/roof, shadow, collision footprint and foreground when needed. Walking behind a tree should correctly hide part of the player; walking in front should draw the player in front. Apply the same rule to enemies, houses, ruins, large rocks and crystals. Never use the entire visible sprite rectangle as collision. Only ground footprint blocks movement; canopy overhang is walkable. Maintain traversable routes and enemy navigation.
When player overlaps an occluding canopy or roof, smoothly fade the relevant foreground piece (initial tunable opacity ~0.3–0.5, ~150–250 ms transition) and restore it on exit. Keep trunk solid where appropriate. Avoid popping, blanket fading, or hidden threats. Add debug visualization for anchors, collision footprints, depth order and occlusion bounds. Test walking in front, behind and around each large prop.

## 5. Terrain, island edges and bridges (critical)
For the historical Sky Islands ring layout, preserve connected playable islands and the non-playable central decorative island unless the owner has since approved a different layout. Build organic continuous island silhouettes using appropriate antialiased masks, geometry, transition tiles or splat blending. Keep the grass top, overhanging grass rim, cliff face, rock variation, edge ambient occlusion and waterfalls aligned. Remove stair steps, visible cutoffs, repeating cliff seams and gaps. Inspect alpha fringes, texture filtering, atlas padding/extrusion and scaling; fix the root cause rather than blur everything. Preserve collision boundaries consistent with playable surface, not decorative cliff faces.
Rebuild path rendering where necessary: smooth curves, consistent width, natural junctions, clean grass-to-stone edges, transition pieces/masks and subtle irregular borders. Avoid texture stretching and abrupt angular joins. Stone scale should remain consistent on paths and bridges; bridge edges, contact shadows and endpoints must match island surfaces. Maintain collision continuity along bridges and no ability to walk off islands. Do not change map topology just to simplify rendering.
Ground textures should tile seamlessly with low-frequency color variation and controlled random variants. Ground decals must integrate naturally, not look like isolated stickers. Avoid excessive vegetation hiding bad transitions.

## 6. Environment composition
Place scenery deliberately in clusters rather than uniform scatter: tree groves, rock clusters, crystals, abandoned cottages, ruins, flower/mushroom patches and waterfalls. Use three detail levels: primary landmarks (ancient tree, house, portal, ruin), secondary props (trees, rocks, lanterns, fences), tertiary ground details. Keep most large scenery along edges and selected clusters; retain wide combat lanes and open spaces for hordes. Most small decorations are nonblocking. Allow characters to move under tree crowns. Improve existing map composition without adding exploration mechanics, quests, interactions, or changing the approved route network. Use stable seeded placement where appropriate.

## 7. Lighting, shadows, shaders and atmosphere
Unify apparent lighting, initially upper-left, with soft ambient light and consistent direction. Account for baked lighting in existing sprites; avoid double shading. Add individualized contact and directional shadows for actors, trees, houses, rocks, crystals, ruins and bosses. Shadows must match scale and shape, soften naturally and never hide danger markers.
Implement reusable, configurable shader/effect modules as supported by actual renderer: terrain blending; foliage wind with fixed trunk/root and subtle moving tips; selective crystal/portal emission; animated waterfall flow, foam and particles; water surface distortion where appropriate; short hit flash; restrained ambient fog and color grading; selective bloom on emissive objects only. No global blur or indiscriminate glow. Prefer sprite/mask/tween fallbacks when shader support or performance is insufficient. Keep the world consistent on lower graphics presets.
Sky should feel deep: gradient, far/mid/near clouds, slow differential parallax, optional distant decorative islands. No cloud layer should obscure gameplay excessively. Atmospheric effects should support, not dominate, the scene.

## 8. Camera, actors and combat readability
Smooth frame-rate independent follow, configurable zoom, resolution-independent viewport, correct boundaries and optional small shake for powerful impacts. No rotation or excessive zoom. Preserve player and enemy animation and movement; normalize sprite anchors, proportions and shadows. Ordinary enemies have no permanent health bars; elites and bosses may have them. Keep auto-aim and combat unchanged.
VFX standard: melee arcs, projectiles, explosions, magic circles, ground effects, hit flashes, critical numbers, healing, status effects, boss warnings, deaths, experience pickup and chest opening. Bright readable foreground effects on a calmer background. Distinguish hostile telegraphs from friendly spells; avoid covering enemies in persistent particles. Offer settings to disable damage numbers/shake and reduce VFX intensity.

## 9. Minimalist HUD
Replace prototype rectangular blocks with compact coherent fantasy styling, consistent typography/icons, soft shadows and restrained transparency. Only show health, level/XP progress, elapsed stopwatch (not countdown), radar, gold, kills, one class ability with cooldown, and boss health when appropriate. No weapons, passive lists or autoattack slots on main screen; those belong in pause menu with build details and statistics. Radar is relative to player, not detailed minimap; ordinary enemies green, elites purple, miniboss orange, boss red, chest gold; player centered white. Preserve accessibility and legibility across resolutions.

## 10. Asset pipeline and configuration
Reuse original assets; retain sources and create derivatives separately. Catalog terrain/transitions, vegetation, structures, decorations, shadows, characters, enemies, bosses, VFX, UI and atmosphere. Add data-driven metadata where suitable: ID, texture path, category, world scale, anchor, ground-contact point, collision footprint, depth offset/layer, shadow shape/offset/opacity, occlusion region/fade, animation and emission settings. Use texture atlases and consistent sampling when appropriate. Generate or request only genuinely missing assets, especially transition pieces or split foreground components; do not claim image generation occurred if unavailable. Record blockers and use reversible fallbacks.

## 11. Performance
Browser survivor-like must handle large hordes. Use batching, atlases, pooling, culling, spatial indexing as needed, cached static layers, efficient depth sorting, limited dynamic lights, bounded particles and configurable post-processing. Avoid per-frame rebuild of static terrain. Provide low/medium/high presets if feasible without major scope expansion; target 60 FPS on representative desktop hardware, measure actual FPS/frame time under typical and stress enemy loads. Record test hardware, scene, enemy count and results. Do not claim performance targets were met without measurement.

## 12. Implementation sequence and verification
1. Audit assets/rendering and baseline screenshots.
2. Normalize world scale and anchors.
3. Implement rendering layers, Y-sorting, collisions and occlusion.
4. Repair terrain masks, cliffs, texture joins, paths and bridges.
5. Improve environment composition and landmark placement.
6. Add unified lighting and shadows.
7. Add restrained shaders, wind, water and crystal effects.
8. Improve sky and parallax.
9. Polish combat feedback and HUD.
10. Optimize and verify.
For a full overhaul, after each major phase, launch the actual game, capture comparable screenshots, inspect at normal gameplay zoom, test movement and enemies, fix regressions before proceeding. Use available browser/screenshot tools; if unavailable, state what could not be visually verified. Save comparison screenshots and final report under `docs/` or an existing project QA folder. Prioritize visible core improvements over cosmetic extras if resources are limited.

## 13. Acceptance criteria
- Scene reads as one world rather than pasted sprites; coherent scale, palette and lighting.
- Smooth organic island edges, natural grass/cliff transitions, seamless curved paths and bridge joins.
- Larger believable trees and houses; correct front/behind rendering, canopy fade, physically accurate ground collision.
- Open battle routes remain usable; decorative center island remains non-playable where that layout applies.
- Natural clustered scenery, convincing depth, subtle atmosphere, readable combat.
- Minimal fantasy HUD and correct radar colors.
- Existing combat, class abilities, experience, run timers, bosses, rewards, progression, saves and monetization rules remain intact. No changes to balance or new gameplay mechanics.
- Existing tests/build pass where available; performance measured or limitations stated.
- Final report in Russian: changed files, implemented systems, before/after screenshots, measured results, remaining defects and decisions requiring approval.

