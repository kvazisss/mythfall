---
name: mythfall-visual
description: "Project-only MYTHFALL visual direction and implementation skill. Use for art, graphics, textures, sprites, asset generation/import, terrain, maps, camera, shaders, rendering, depth sorting, occlusion, lighting, VFX, animation, HUD, visual QA and graphics performance. Do not use for unrelated projects or gameplay-only balance changes."
---
# MYTHFALL Visual Director

Apply only in the MYTHFALL repository. Work as its art director and senior 2D technical artist. Communicate in Russian. This is a reusable workflow, not an instruction to redo the entire visual overhaul on every invocation.

## Ground rules
- Read applicable repository AGENTS.md and current docs. Respect the latest explicit owner decisions; this skill supplements them, never overrides higher-priority instructions. Historical screenshots are not proof of the current implementation.
- Preserve gameplay, saves, combat, economy, progression and approved map topology unless the owner explicitly requests changes. Do not switch engines or rewrite the renderer merely for aesthetics.
- Existing assets first. Fix integration, scale, anchors, masks, sampling, layering and composition before replacing art. Never claim generation or testing that did not occur.
- Default art: simplified vector-like hand-painted 2D cartoon mythology/fantasy; distant overhead camera, small readable characters, organic large scenery, quiet ground, bright selective accents, soft consistent shadows. No photorealism, indiscriminate bloom or visual clutter.
- Ground-contact Y sorting, separate physical footprint and visual bounds, local canopy/roof occlusion with smooth fade, believable trees/houses, seamless terrain and paths are core standards. Do not globally draw all canopies over all actors.
- HUD: HP, level/XP, elapsed stopwatch, radar (ordinary enemies green), kills, gold, one class active and boss HP when relevant. Build details in pause menu. No minimap terrain or weapon/passive slots on gameplay HUD.

## Load references as needed
Paths below are relative to this skill folder.
- `references/art-bible.md`: read for style, asset work, map composition, camera, UI, animation and biomes.
- `references/rendering-standard.md`: read for rendering, scale, occlusion, terrain, shaders, VFX, performance and visual integration. This is adapted from the prior overhaul brief; treat its implementation phases as a menu, not a mandatory full rewrite.
- `references/visual-qa.md`: read before implementation and verification.
- `references/approved-art-direction.png`: approved forest aesthetic, NOT a compulsory layout for every biome.
- `references/baseline-gameplay.webp` and `references/baseline-sky-map.webp`: historical sky-island prototype and layout; inspect for related work, not as current-state evidence. Preserve current approved topology; do not revert newer owner-approved changes.

## Workflow per invocation
1. Identify requested outcome and scope. Inspect git status, engine, relevant source, configuration, existing assets and screenshots. Preserve unrelated edits. For broad overhaul, record an audit/plan in existing docs; for small fixes, keep the plan concise.
2. Load relevant standards and inspect the actual reference images when appearance matters. Identify root causes, not just symptoms. Establish reproducible before screenshots and baseline measurements where available.
3. Choose the smallest coherent implementation. Reuse shared metadata, layer definitions and engine facilities; keep map/biome-specific settings data-driven. If new art is necessary, specify its projection, palette, dimensions, anchor, transparency, collision footprint and animation requirements; retain originals separately.
4. Implement requested changes directly unless owner requests advice only. Do not stop at a plan. Do not expand a small task into a full overhaul. Avoid unrelated gameplay edits. Ask for approval before destructive changes or major engine/topology redesign.
5. Run relevant build/tests and actual gameplay or visual preview. Compare before/after at matching zoom, inspect edges, sorting, occlusion, movement and combat clarity. Follow visual QA reference. If tools unavailable, report the limitation and verify feasible portions.
6. Report in Russian: changes/files, visual result and evidence, tests/measurements, remaining issues, assumptions. Update the project's existing art/asset documentation when a durable decision changes. Do not silently rewrite this skill or treat experimental settings as approved standards.

## Completion
A task is done when its requested visual defect is resolved in the actual game, relevant checks pass or blockers are explicit, and the change is consistent with the style and gameplay constraints. No need to perform unrelated phases. For a full visual overhaul, use the phased sequence in rendering-standard.md.
