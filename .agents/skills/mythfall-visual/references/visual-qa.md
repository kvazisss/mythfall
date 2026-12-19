# Visual QA — MYTHFALL

Apply only checks relevant to the task, with regression checks for affected systems.

## Evidence
- Record scene, camera zoom, viewport, graphics preset and deterministic seed if available. Capture matching before/after screenshots; avoid comparing different zoom or scenes as proof of improvement.
- Inspect at normal gameplay scale and close-up for seams, alpha fringes, sprite cropping, atlas bleeding, texture distortion and inconsistent pixel density.
- Run build/test commands identified from the actual repository; do not invent commands or results.

## Functional visual checks
- Walk in front of, behind and around trees, houses, crystals and ruins. Verify anchor ordering and smooth canopy fade/restoration; collision blocks only physical footprints.
- Walk every affected bridge join and island boundary. Verify no unintended falls, gaps, inaccessible routes or stuck enemies. Preserve approved topology.
- Verify warnings, loot, enemies and player remain visible under effects and scenery. Check normal and dense hordes; ordinary mobs have no permanent HP bars.
- Verify HUD at typical desktop and supported narrow viewports: elapsed timer, green ordinary enemy radar dots, single active skill, no build clutter. Pause menu retains details.
- Validate new sprite sheets: equal cells, consistent anchors, correct transparency, no unwanted background, no frame cropping; check animations in engine.
- Test low/high settings and fallback path if shaders were changed. Measure FPS/frame time on available hardware, noting enemy count, scene and preset; 60 FPS is a target, not a claim.

## Report template
Task / changed files / before-after screenshots / verified checks / measured performance / limitations / proposed next action. Use actual evidence. If visual launch or screenshot capture is unavailable, state that explicitly; do not describe an unobserved result as verified.

## Skill routing smoke tests
Should trigger: “Увеличь деревья и сделай проход под кронами”; “Исправь стыки травы и мостов”; “Добавь новый набор спрайтов ледяного биома”; “Улучши HUD и свечение кристаллов”; “Проверь FPS после шейдеров”.
Should not trigger: “Измени стоимость прокачки”, “Добавь новый класс с другой боевой механикой” (unless specifically requested visual portion), unrelated repository work. These are manual test cases, not executed evaluations.
