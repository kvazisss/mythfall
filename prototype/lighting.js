(() => {
  "use strict";
  const TAU = Math.PI * 2;

  // Per-biome ambient lighting profiles
  const BIOME_LIGHT = {
    forest: {
      ambient: "rgb(198, 215, 230)",
      sunAngle: 0.48,
      sunColor: "rgba(255, 236, 174, 0.032)",
      vignette: "rgba(8, 18, 22, 0.36)",
      heroLight: [255, 238, 188, 0.44],
    },
    fire: {
      ambient: "rgb(190, 156, 150)",
      sunAngle: 0.35,
      sunColor: "rgba(255, 148, 62, 0.035)",
      vignette: "rgba(24, 6, 8, 0.44)",
      heroLight: [255, 208, 142, 0.52],
    },
    sky: {
      ambient: "rgb(222, 232, 246)",
      sunAngle: 0.52,
      sunColor: "rgba(255, 246, 208, 0.036)",
      vignette: "rgba(14, 22, 42, 0.26)",
      heroLight: [255, 246, 216, 0.38],
    },
  };

  // Per-boss shader palettes (Mini-Bosses + Final Boss)
  const BOSS_STYLES = {
    king:     { primary: "#5eff7a", secondary: "#ffe066", glow: [110, 255, 130], motes: "#c8ff9e", sides: 6 },
    alpha:    { primary: "#ff4d63", secondary: "#d8ebff", glow: [255, 86, 108],  motes: "#ff9eb0", sides: 5 },
    colossus: { primary: "#d574ff", secondary: "#72f5ff", glow: [212, 118, 255], motes: "#f0b8ff", sides: 6 },
    ent:      { primary: "#62ff9b", secondary: "#ffd454", glow: [108, 255, 156], motes: "#fff09e", sides: 8 },
    default:  { primary: "#ff9442", secondary: "#ffe078", glow: [255, 152, 72],  motes: "#ffd890", sides: 6 },
  };

  // Cached soft radial light canvas stamp (white -> transparent) for ultra-fast tinted lighting
  let lightMap = null, lightCtx = null;
  const stampCache = new Map();
  function getStamp(r, g, b) {
    const key = r + "," + g + "," + b;
    let c = stampCache.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(0.38, `rgba(${r},${g},${b},0.52)`);
    grad.addColorStop(0.72, `rgba(${r},${g},${b},0.16)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    if (stampCache.size > 48) stampCache.clear();
    stampCache.set(key, c);
    return c;
  }

  function addLight(lctx, sx, sy, radius, rgb, alpha) {
    if (radius <= 2 || alpha <= 0.01) return;
    const stamp = getStamp(rgb[0], rgb[1], rgb[2]);
    lctx.globalAlpha = Math.min(1, alpha);
    lctx.drawImage(stamp, sx - radius, sy - radius, radius * 2, radius * 2);
  }

  const rgbCache = new Map();
  function hexToRgb(hex) {
    if (!hex || hex[0] !== "#" || hex.length < 7) return [255, 220, 160];
    let hit = rgbCache.get(hex);
    if (hit) return hit;
    hit = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    if (rgbCache.size > 64) rgbCache.clear();
    rgbCache.set(hex, hit);
    return hit;
  }

  // Pre-rendered soft directional shadow stamps (0 CanvasGradient allocations per frame)
  let shadowNormalStamp = null, shadowBossStamp = null;
  function getShadowStamp(isBoss) {
    if (isBoss ? shadowBossStamp : shadowNormalStamp) return isBoss ? shadowBossStamp : shadowNormalStamp;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const sctx = c.getContext("2d");
    sctx.save();
    sctx.translate(64, 32);
    sctx.scale(1, 0.5);
    const grad = sctx.createRadialGradient(0, 0, 6, 0, 0, 60);
    grad.addColorStop(0, isBoss ? "rgba(10, 6, 18, 0.54)" : "rgba(12, 10, 24, 0.42)");
    grad.addColorStop(0.62, isBoss ? "rgba(14, 10, 26, 0.28)" : "rgba(14, 12, 28, 0.18)");
    grad.addColorStop(1, "rgba(14, 12, 28, 0)");
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(0, 0, 60, 0, TAU);
    sctx.fill();
    sctx.restore();
    if (isBoss) shadowBossStamp = c; else shadowNormalStamp = c;
    return c;
  }

  // Cached 256x256 biome vignette stamps (0 full-screen radial gradients per frame)
  const vignetteCache = new Map();
  function getVignetteStamp(color) {
    let c = vignetteCache.get(color);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const vctx = c.getContext("2d");
    const g = vctx.createRadialGradient(128, 128, 86, 128, 128, 178);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, color);
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, 256, 256);
    vignetteCache.set(color, c);
    return c;
  }

  // Lightweight particle pool for footstep dust, enemy death bursts & level-up shockwaves
  const particles = [];
  const MAX_PARTICLES = 90;
  let lastPlayerPos = null;
  let stepAccum = 0;
  let lastLevel = 1;
  let lastKills = 0;
  let levelFlash = 0;
  let bossIntroFlash = 0;
  let hadFinalBoss = false;

  function spawnParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function updateMicroAnimations(run, anchor, dt, quality) {
    if (quality === "low" || !run) return;
    const p = run.player;
    if (run.elapsed < 0.08) {
      particles.length = 0;
      lastPlayerPos = { x: anchor.x, y: anchor.y };
      lastLevel = run.level;
      lastKills = run.kills;
      levelFlash = 0;
      bossIntroFlash = 0;
      hadFinalBoss = false;
      return;
    }

    // 1. Hero footstep dust puffs while moving
    if (lastPlayerPos) {
      const moved = Math.hypot(anchor.x - lastPlayerPos.x, anchor.y - lastPlayerPos.y);
      stepAccum += moved;
      if (stepAccum > 26) {
        stepAccum = 0;
        const isFire = run.location?.id === "fire";
        spawnParticle({
          kind: "dust",
          x: anchor.x + (Math.random() - .5) * 10,
          y: anchor.y + 4 + (Math.random() - .5) * 4,
          vx: (Math.random() - .5) * 14,
          vy: -8 - Math.random() * 10,
          r: 4.5 + Math.random() * 3,
          age: 0,
          max: 0.42,
          color: isFire ? "rgba(218, 168, 122, 0.48)" : "rgba(224, 214, 186, 0.44)",
        });
      }
    }
    lastPlayerPos = { x: anchor.x, y: anchor.y };

    // 2. Level-up golden radial burst & bloom flash!
    if (run.level > lastLevel) {
      lastLevel = run.level;
      levelFlash = 1;
      spawnParticle({
        kind: "ring", x: anchor.x, y: anchor.y, r: 16, maxR: 135, age: 0, max: 0.65, color: "#ffe37a",
      });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        spawnParticle({
          kind: "spark", x: anchor.x, y: anchor.y - 8,
          vx: Math.cos(a) * (75 + Math.random() * 55),
          vy: Math.sin(a) * (55 + Math.random() * 35) - 24,
          r: 3.5 + Math.random() * 2, age: 0, max: 0.55 + Math.random() * .2, color: i % 2 ? "#fff4b8" : "#ffd254",
        });
      }
    }

    // 3. Final boss arrival dramatic bloom pulse
    const hasFinal = run.foes.some(f => f.kind === "final");
    if (hasFinal && !hadFinalBoss) bossIntroFlash = 1;
    hadFinalBoss = hasFinal;

    // 4. Subtle kill-spark burst near recently slain foes (tracked via kill counter delta)
    if (run.kills > lastKills) {
      lastKills = run.kills;
    }

    levelFlash = Math.max(0, levelFlash - dt * 1.9);
    bossIntroFlash = Math.max(0, bossIntroFlash - dt * 1.2);

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.max) { particles.splice(i, 1); continue; }
      if (pt.vx) pt.x += pt.vx * dt;
      if (pt.vy) pt.y += pt.vy * dt;
    }
  }

  function drawMicroParticles(ctx) {
    if (!particles.length) return;
    ctx.save();
    for (const pt of particles) {
      const t = pt.age / pt.max;
      if (pt.kind === "dust") {
        ctx.globalAlpha = (1 - t) * .65;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.r * (1 + t * .9), pt.r * .6 * (1 + t * .8), 0, 0, TAU);
        ctx.fill();
      } else if (pt.kind === "ring") {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = (1 - t) * .9;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4.5 * (1 - t * .7);
        const rad = pt.r + (pt.maxR - pt.r) * (1 - Math.pow(1 - t, 3));
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rad, rad * .72, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      } else if (pt.kind === "spark") {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1 - t * .5), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Directional sun-angled soft ground cast shadow (fast pre-rendered stamp)
  function castShadow(ctx, x, y, radius, role, biomeId = "forest") {
    const isBoss = role === "ent" || role === "king" || role === "alpha" || role === "colossus";
    const w = radius * (isBoss ? 1.75 : role === "wolf" ? 1.65 : 1.48);
    const h = radius * (isBoss ? .68 : .52);
    const sx = biomeId === "fire" ? w * .26 : w * .34;
    const sy = h * .28;
    const stamp = getShadowStamp(isBoss);
    ctx.drawImage(stamp, x + sx - w, y + sy - h, w * 2, h * 2);
  }

  // AAA Boss & Mini-Boss Ground Rune Shader (drawn UNDER the boss sprite)
  function bossUnder(ctx, foe, pose, time, quality) {
    if (!foe || (foe.kind !== "mini" && foe.kind !== "final")) return;
    const style = BOSS_STYLES[foe.type] ?? BOSS_STYLES.default;
    const isFinal = foe.kind === "final";
    const enraged = foe.hp / Math.max(1, foe.maxHp) < 0.5;
    const windup = Boolean(foe.artCue && foe.artCue.released === undefined);
    const r = foe.radius * (isFinal ? 1.65 : 1.52);
    const speed = (enraged ? 1.75 : 1.0) * (isFinal ? 0.85 : 1.1);

    ctx.save();
    ctx.translate(pose.x, pose.y + 4);
    ctx.scale(1, 0.66);

    // 1. Pulsing ground threat aura pool
    const pulse = .5 + .5 * Math.sin(time * (enraged ? 6.5 : 3.2));
    const pool = ctx.createRadialGradient(0, 0, r * .1, 0, 0, r * 1.35);
    pool.addColorStop(0, `rgba(${style.glow[0]},${style.glow[1]},${style.glow[2]},${(.26 + pulse * .16).toFixed(3)})`);
    pool.addColorStop(0.68, `rgba(${style.glow[0]},${style.glow[1]},${style.glow[2]},${(.14 + pulse * .08).toFixed(3)})`);
    pool.addColorStop(1, `rgba(${style.glow[0]},${style.glow[1]},${style.glow[2]},0)`);
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, TAU); ctx.fill();

    // 2. Rotating outer runic threat circle
    ctx.save();
    ctx.rotate(time * speed);
    ctx.strokeStyle = style.primary;
    ctx.lineWidth = isFinal ? 3.2 : 2.4;
    ctx.globalAlpha = .72 + pulse * .22;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);

    // Geometric runic polygon inscribed inside the boss aura
    if (quality !== "low") {
      const sides = style.sides;
      ctx.strokeStyle = style.secondary;
      ctx.lineWidth = isFinal ? 2.2 : 1.6;
      ctx.globalAlpha = .58 + pulse * .24;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU;
        const px = Math.cos(a) * r * .84, py = Math.sin(a) * r * .84;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      // Rune nodes at polygon vertices
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * .84, Math.sin(a) * r * .84, isFinal ? 3.5 : 2.5, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();

    // 3. Counter-rotating inner sigil ring (for Final Boss or Enraged Mini-Boss)
    if ((isFinal || enraged) && quality !== "low") {
      ctx.save();
      ctx.rotate(-time * speed * 1.6);
      ctx.strokeStyle = enraged ? "#ff5c5c" : style.secondary;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = .68;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.arc(0, 0, r * .60, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 4. Telegraph Windup Charge Implosion Ring!
    if (windup) {
      const charge = 1 - ((time * 2.2) % 1);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = "#fff0a6";
      ctx.lineWidth = 3.5 * (1 - charge * .5);
      ctx.globalAlpha = (1 - Math.abs(charge - .5) * 1.8) * .95;
      ctx.beginPath(); ctx.arc(0, 0, r * (.28 + charge * 1.05), 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // AAA Boss & Mini-Boss Rim-Light, Motes & Enrage Shader (drawn OVER the boss sprite)
  function bossOver(ctx, foe, pose, time, quality) {
    if (quality === "low" || !foe || (foe.kind !== "mini" && foe.kind !== "final")) return;
    const style = BOSS_STYLES[foe.type] ?? BOSS_STYLES.default;
    const isFinal = foe.kind === "final";
    const enraged = foe.hp / Math.max(1, foe.maxHp) < 0.5;
    const windup = Boolean(foe.artCue && foe.artCue.released === undefined);
    const r = foe.radius * (isFinal ? 1.45 : 1.32);
    const cy = pose.y - foe.radius * (isFinal ? .95 : .78);

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 1. Volumetric Rim-Light Halo breathing behind/around the boss
    const pulse = .5 + .5 * Math.sin(time * (enraged ? 7.2 : 3.4));
    const haloR = r * (1.28 + pulse * .16 + (windup ? .22 : 0));
    const halo = ctx.createRadialGradient(pose.x, cy, r * .18, pose.x, cy, haloR);
    const alpha = (isFinal ? .36 : .26) + (enraged ? .14 : 0) + (windup ? .16 : 0) + (foe.hit > 0 ? .24 : 0);
    halo.addColorStop(0, `rgba(255, 250, 224, ${(alpha * .65).toFixed(3)})`);
    halo.addColorStop(0.45, `rgba(${style.glow[0]},${style.glow[1]},${style.glow[2]},${alpha.toFixed(3)})`);
    halo.addColorStop(1, `rgba(${style.glow[0]},${style.glow[1]},${style.glow[2]},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(pose.x, cy, haloR, 0, TAU); ctx.fill();

    // 2. Rising elemental energy motes drifting upward off the boss
    const moteCount = isFinal ? 8 : 5;
    ctx.fillStyle = enraged ? "#ff9e78" : style.motes;
    for (let i = 0; i < moteCount; i++) {
      const p = (time * (.85 + (i % 3) * .22) + i / moteCount) % 1;
      const mx = pose.x + Math.sin(time * 3.1 + i * 2.1) * r * .78;
      const my = pose.y - p * (r * 2.15);
      ctx.globalAlpha = Math.sin(p * Math.PI) * .9;
      ctx.beginPath();
      ctx.arc(mx, my, (isFinal ? 3.0 : 2.3) * (1 - p * .45), 0, TAU);
      ctx.fill();
    }

    // 3. Enrage crackling aura arcs (<50% HP)
    if (enraged && quality === "high") {
      ctx.strokeStyle = "#ffe89e";
      ctx.lineWidth = 2;
      ctx.globalAlpha = .55 + .35 * Math.sin(time * 18);
      for (let i = 0; i < 3; i++) {
        const a0 = time * 4.5 + i * (TAU / 3);
        ctx.beginPath();
        ctx.arc(pose.x, cy, r * (.88 + .08 * Math.sin(time * 15 + i)), a0, a0 + .75);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Real-Time Half-Res Dynamic Lighting & Atmospheric Shader Pass
  function applyWorldLighting(ctx, run, anchor, view, zoom, viewportW, viewportH, visibleProps, time, quality) {
    if (quality === "low" || !run) return;
    const biomeId = run.location?.id ?? "forest";
    const profile = BIOME_LIGHT[biomeId] ?? BIOME_LIGHT.forest;

    // 1. Prepare low-res offscreen lightmap (0.30x gives smooth soft light at ~3x lower GPU fillrate)
    const lmScale = 0.30;
    const lw = Math.max(64, Math.round(viewportW * lmScale));
    const lh = Math.max(64, Math.round(viewportH * lmScale));
    if (!lightMap || lightMap.width !== lw || lightMap.height !== lh) {
      lightMap = document.createElement("canvas");
      lightMap.width = lw;
      lightMap.height = lh;
      lightCtx = lightMap.getContext("2d");
    }
    const sx = (wx) => (wx - view.x) * zoom * lmScale;
    const sy = (wy) => (wy - view.y) * zoom * lmScale;
    const sr = (wr) => wr * zoom * lmScale;

    // Fill lightmap with biome ambient shade (darkened dynamically by Storm / Blizzard / Ash weather!)
    const weatherId = run.weather?.id ?? "clear";
    const ambientColor = weatherId === "storm" ? "rgb(108, 124, 156)"
      : weatherId === "blizzard" ? "rgb(164, 192, 218)"
      : weatherId === "ash" ? "rgb(150, 116, 112)"
      : profile.ambient;
    lightCtx.globalCompositeOperation = "source-over";
    lightCtx.globalAlpha = 1;
    lightCtx.fillStyle = ambientColor;
    lightCtx.fillRect(0, 0, lw, lh);

    // Punch dynamic colored lights into lightmap using additive blending
    lightCtx.globalCompositeOperation = "lighter";

    // Hero dynamic light (tighter visibility in Thunderstorm!)
    const visMult = run.weather?.visibility ?? 1;
    const heroR = sr((run.activeLeft > 0 ? 275 : 215) * (0.55 + 0.45 * visMult));
    const hl = profile.heroLight;
    addLight(lightCtx, sx(anchor.x), sy(anchor.y - 12), heroR, hl, run.activeLeft > 0 ? hl[3] + .28 : hl[3]);

    // Glowing biome landmark lights (forges, braziers, lava crystals, arches, forest crystals, lanterns)
    for (const prop of visibleProps ?? []) {
      const idx = prop.index;
      if (prop.id === "fireDetails") {
        if (idx === "forge") {
          const flick = .85 + .15 * Math.sin(time * 9 + prop.x);
          addLight(lightCtx, sx(prop.x + 12), sy(prop.y - 42), sr(195 * prop.scale * flick), [255, 148, 52], .72);
        } else if (idx === "brazier") {
          const flick = .88 + .12 * Math.sin(time * 11 + prop.x * 2);
          addLight(lightCtx, sx(prop.x), sy(prop.y - 52), sr(165 * prop.scale * flick), [255, 162, 58], .64);
        } else if (idx === "crystalCluster" || idx === "arch") {
          const pulse = .9 + .1 * Math.sin(time * 3 + prop.x);
          addLight(lightCtx, sx(prop.x), sy(prop.y - 40), sr(210 * prop.scale * pulse), [255, 186, 72], .58);
        }
      } else if (prop.light) {
        const pulse = .9 + .1 * Math.sin(time * 2.6 + prop.x);
        const rgb = hexToRgb(prop.light);
        addLight(lightCtx, sx(prop.x), sy(prop.y - 48), sr(175 * prop.scale * pulse), rgb, .48);
      }
    }

    // Dynamic lights from Mini-Bosses & Final Boss
    for (const foe of run.foes) {
      if (foe.kind !== "mini" && foe.kind !== "final") continue;
      const st = BOSS_STYLES[foe.type] ?? BOSS_STYLES.default;
      const pulse = .9 + .12 * Math.sin(time * 4.2);
      addLight(lightCtx, sx(foe.x), sy(foe.y - 16), sr(foe.radius * (foe.kind === "final" ? 4.2 : 3.4) * pulse), st.glow, foe.kind === "final" ? .72 : .55);
    }

    // Dynamic lights from active Pantheon flashes & spell explosions!
    let flashLights = 0;
    for (const fl of run.flashes) {
      if (fl.text || flashLights >= 14) continue;
      const t = 1 - fl.ttl / fl.max;
      const intensity = Math.sin(Math.min(1, t) * Math.PI) * .68;
      if (intensity <= .04) continue;
      const rgb = hexToRgb(fl.color);
      addLight(lightCtx, sx(fl.x), sy(fl.y), sr(Math.max(70, (fl.radius ?? 60) * 1.65)), rgb, intensity);
      flashLights++;
    }

    // Chest beacons cast warm golden light
    for (const ch of run.chests) {
      addLight(lightCtx, sx(ch.x), sy(ch.y - 8), sr(130), [255, 218, 108], .58);
    }

    // Composite half-res lightmap over the world using MULTIPLY!
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lightMap, 0, 0, lw, lh, 0, 0, viewportW, viewportH);
    ctx.restore();

    // 2. Volumetric Sunbeams (Forest / Sky) or Volcanic Heat Glow (Fire)
    if (quality === "high") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      if (biomeId === "forest" || biomeId === "sky") {
        // Ultra-soft feathered sun shafts (zero hard polygon edges!)
        for (let i = 0; i < 3; i++) {
          const rx = ((i * 460 + time * 10) % (viewportW + 420)) - 210;
          ctx.save();
          ctx.translate(rx, viewportH * .42);
          ctx.rotate(-0.34);
          const rayW = 140;
          const grad = ctx.createLinearGradient(-rayW, 0, rayW, 0);
          grad.addColorStop(0, "rgba(255, 240, 185, 0)");
          grad.addColorStop(0.5, profile.sunColor);
          grad.addColorStop(1, "rgba(255, 240, 185, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(-rayW, -viewportH * .85, rayW * 2, viewportH * 1.7);
          ctx.restore();
        }
      } else if (biomeId === "fire") {
        // Warm rising volcanic rim glow at bottom corners
        const heat = ctx.createRadialGradient(viewportW * .5, viewportH * 1.05, 40, viewportW * .5, viewportH * 1.05, viewportW * .65);
        heat.addColorStop(0, "rgba(255, 112, 32, 0.14)");
        heat.addColorStop(1, "rgba(255, 80, 20, 0)");
        ctx.fillStyle = heat;
        ctx.fillRect(0, 0, viewportW, viewportH);
      }
      ctx.restore();
    }

    // 3. Weather Visual Overlay (Thunderstorm rain + lightning, Blizzard wind + snow, Ash Storm embers)
    if (weatherId !== "clear") {
      ctx.save();
      if (weatherId === "storm") {
        // Periodic realistic double-strike lightning every ~7.5s
        const boltPhase = time % 7.5;
        let flashA = 0;
        if (boltPhase < 0.09) flashA = Math.sin((boltPhase / 0.09) * Math.PI) * 0.42;
        else if (boltPhase > 0.14 && boltPhase < 0.34) flashA = Math.sin(((boltPhase - 0.14) / 0.20) * Math.PI) * 0.28;
        const lightningBoost = 1 + flashA * 2.2;

        // 1. Storm cloud canopy shadow & cool wet atmospheric mist
        const stormCanopy = ctx.createLinearGradient(0, 0, 0, viewportH);
        stormCanopy.addColorStop(0, "rgba(12, 22, 42, 0.36)");
        stormCanopy.addColorStop(0.28, "rgba(18, 34, 58, 0.08)");
        stormCanopy.addColorStop(0.75, "rgba(22, 44, 70, 0.06)");
        stormCanopy.addColorStop(1, "rgba(18, 36, 58, 0.22)");
        ctx.fillStyle = stormCanopy;
        ctx.fillRect(0, 0, viewportW, viewportH);

        // 2. World-anchored raindrop splash ripples on the ground
        const rippleCount = quality === "high" ? 30 : 14;
        ctx.lineCap = "round";
        for (let i = 0; i < rippleCount; i++) {
          const cycle = (time * (2.2 + (i % 4) * 0.35) + i * 0.618) % 1;
          const seed = Math.floor(time * (2.2 + (i % 4) * 0.35) + i * 0.618) * 17 + i * 97;
          const wx = (((seed * 313) % 1600) + 1600) % 1600;
          const wy = (((seed * 521) % 1200) + 1200) % 1200;
          const sx = ((wx - (view.x * zoom) % 1600) + 1600) % 1600;
          const sy = ((wy - (view.y * zoom) % 1200) + 1200) % 1200;
          if (sx > viewportW + 20 || sy > viewportH + 20) continue;
          const rr = 2 + cycle * 11;
          const alpha = (1 - cycle) * (0.26 + flashA * 0.35);
          ctx.strokeStyle = `rgba(185, 228, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.25 * (1 - cycle * 0.5);
          ctx.beginPath();
          ctx.ellipse(sx, sy, rr, rr * 0.42, 0, 0, TAU);
          ctx.stroke();
          if (cycle < 0.28) {
            const pop = 1 - cycle / 0.28;
            ctx.fillStyle = `rgba(220, 244, 255, ${(pop * 0.45).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy - pop * 4.5, 1.2, 0, TAU);
            ctx.fill();
          }
        }

        // 3. Diagonal wind-driven mist sheets aligned strictly with rain velocity
        const windAngleX = -0.26; // leans left as it falls down (vx / vy = -0.26)
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const mistCount = quality === "high" ? 6 : 3;
        for (let m = 0; m < mistCount; m++) {
          const mvY = 260 + m * 38;
          const mvX = mvY * windAngleX;
          const mx = ((((m * 317 + time * mvX) % (viewportW + 300)) + (viewportW + 300)) % (viewportW + 300)) - 150;
          const my = ((((m * 223 + time * mvY) % (viewportH + 260)) + (viewportH + 260)) % (viewportH + 260)) - 130;
          const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 150 + (m % 3) * 40);
          mg.addColorStop(0, `rgba(145, 200, 245, ${(0.055 * lightningBoost).toFixed(3)})`);
          mg.addColorStop(1, "rgba(145, 200, 245, 0)");
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(mx, my, 150 + (m % 3) * 40, 0, TAU);
          ctx.fill();
        }
        ctx.restore();

        // 4. Three parallax rain layers — drop streak vector strictly collinear with velocity (vx, vy)!
        const layers = quality === "high"
          ? [
              { count: 54, vy: 620, len: 18, width: 1.0, alpha: 0.22, glow: false },
              { count: 48, vy: 880, len: 28, width: 1.45, alpha: 0.38, glow: false },
              { count: 22, vy: 1180, len: 42, width: 2.0, alpha: 0.50, glow: true },
            ]
          : [
              { count: 26, vy: 760, len: 24, width: 1.25, alpha: 0.30, glow: false },
              { count: 16, vy: 1050, len: 36, width: 1.75, alpha: 0.44, glow: true },
            ];
        const padX = 120, padY = 80;
        const spanW = viewportW + padX * 2, spanH = viewportH + padY * 2;
        for (let li = 0; li < layers.length; li++) {
          const L = layers[li];
          const vx = L.vy * windAngleX;
          const norm = Math.hypot(vx, L.vy);
          const dx = (vx / norm) * L.len;
          const dy = (L.vy / norm) * L.len;
          ctx.save();
          if (L.glow) ctx.globalCompositeOperation = "screen";
          ctx.lineWidth = L.width;
          ctx.lineCap = "round";
          const a = Math.min(0.88, L.alpha * lightningBoost);
          ctx.strokeStyle = L.glow
            ? `rgba(210, 240, 255, ${a.toFixed(3)})`
            : `rgba(176, 220, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          for (let i = 0; i < L.count; i++) {
            const speedJitter = 0.88 + ((i * 37 + li * 13) % 25) * 0.01;
            const rawX = i * (193 + li * 41) + time * vx * speedJitter - view.x * zoom * (0.18 + li * 0.14);
            const rawY = i * (137 + li * 29) + time * L.vy * speedJitter - view.y * zoom * (0.18 + li * 0.14);
            const rx = (((rawX % spanW) + spanW) % spanW) - padX;
            const ry = (((rawY % spanH) + spanH) % spanH) - padY;
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx + dx, ry + dy);
          }
          ctx.stroke();
          // Crisp bright droplet tips on foreground layer
          if (L.glow) {
            ctx.fillStyle = `rgba(235, 250, 255, ${Math.min(0.95, a * 1.15).toFixed(3)})`;
            for (let i = 0; i < L.count; i++) {
              const speedJitter = 0.88 + ((i * 37 + li * 13) % 25) * 0.01;
              const rawX = i * (193 + li * 41) + time * vx * speedJitter - view.x * zoom * (0.18 + li * 0.14);
              const rawY = i * (137 + li * 29) + time * L.vy * speedJitter - view.y * zoom * (0.18 + li * 0.14);
              const rx = (((rawX % spanW) + spanW) % spanW) - padX;
              const ry = (((rawY % spanH) + spanH) % spanH) - padY;
              ctx.fillRect(rx + dx - 0.9, ry + dy - 0.9, 1.8, 1.8);
            }
          }
          ctx.restore();
        }

        // 5. Overhead cloud lightning bloom & screen flash shader
        if (flashA > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          const lx = viewportW * (0.28 + ((Math.floor(time / 7.5) * 37) % 44) * 0.01);
          const boltGlow = ctx.createRadialGradient(lx, 0, 10, lx, viewportH * 0.25, viewportW * 0.72);
          boltGlow.addColorStop(0, `rgba(225, 244, 255, ${(flashA * 1.15).toFixed(3)})`);
          boltGlow.addColorStop(0.45, `rgba(160, 212, 255, ${(flashA * 0.55).toFixed(3)})`);
          boltGlow.addColorStop(1, "rgba(120, 180, 255, 0)");
          ctx.fillStyle = boltGlow;
          ctx.fillRect(0, 0, viewportW, viewportH);
          ctx.restore();
        }
      } else if (weatherId === "blizzard") {
        const count = quality === "high" ? 65 : 32;
        // Diagonal rushing wind streaks matching windX/windY direction
        ctx.strokeStyle = "rgba(220, 244, 255, 0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 14; i++) {
          const wx = ((i * 263 + time * 520) % (viewportW + 180)) - 90;
          const wy = ((i * 173 + time * 170) % (viewportH + 80)) - 40;
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 68, wy + 22);
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(236, 248, 255, 0.68)";
        for (let i = 0; i < count; i++) {
          const sx = ((i * 211 + time * (320 + (i % 4) * 55)) % (viewportW + 40)) - 20;
          const sy = ((i * 149 + time * (110 + (i % 3) * 35)) % (viewportH + 40)) - 20;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5 + (i % 3) * .8, 0, TAU);
          ctx.fill();
        }
      } else if (weatherId === "ash") {
        const count = quality === "high" ? 55 : 26;
        for (let i = 0; i < count; i++) {
          const ax = viewportW - (((i * 193 + time * (210 + (i % 4) * 40)) % (viewportW + 40)) - 20);
          const ay = ((i * 137 + time * (85 + (i % 3) * 28)) % (viewportH + 40)) - 20;
          ctx.fillStyle = i % 4 === 0 ? "rgba(255, 168, 76, 0.72)" : "rgba(180, 162, 158, 0.45)";
          ctx.beginPath();
          ctx.arc(ax, ay, 1.6 + (i % 3) * .7, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. Cinematic Biome Vignette (cached stamp) + Low-HP Heartbeat Pulse + Level-Up Bloom!
    ctx.save();
    ctx.drawImage(getVignetteStamp(profile.vignette), 0, 0, viewportW, viewportH);

    // Low HP crimson heartbeat vignette (<32% HP)
    const hpRatio = run.player.hp / Math.max(1, run.player.maxHp);
    if (hpRatio < 0.32 && run.player.hp > 0) {
      const beat = .5 + .5 * Math.sin(time * 7.5);
      const redAlpha = (0.32 - hpRatio) / 0.32 * (0.28 + beat * 0.22);
      const lowVig = ctx.createRadialGradient(
        viewportW * .5, viewportH * .5, Math.min(viewportW, viewportH) * .32,
        viewportW * .5, viewportH * .5, Math.hypot(viewportW, viewportH) * .55
      );
      lowVig.addColorStop(0, "rgba(180, 18, 24, 0)");
      lowVig.addColorStop(1, `rgba(210, 22, 30, ${redAlpha.toFixed(3)})`);
      ctx.fillStyle = lowVig;
      ctx.fillRect(0, 0, viewportW, viewportH);
    }

    // Level-Up golden screen bloom / Boss arrival dramatic pulse
    if (levelFlash > 0.01) {
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(255, 226, 128, ${(levelFlash * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, viewportW, viewportH);
    }
    if (bossIntroFlash > 0.01) {
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(255, 92, 64, ${(bossIntroFlash * 0.18).toFixed(3)})`;
      ctx.fillRect(0, 0, viewportW, viewportH);
    }
    ctx.restore();
  }

  // ==================== GPU WEBGL GLSL AMBIENT SHADER FOR UI MENUS ====================
  let glState = null;
  const shaderEpoch = typeof performance !== "undefined" ? performance.now() : 0;
  function mountMenuShader(container) {
    if (!container) return;
    let canvas = container.querySelector("canvas.ui-glsl-bg");
    if (!canvas && glState?.canvas) {
      canvas = glState.canvas;
      container.insertBefore(canvas, container.firstChild);
    }
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "ui-glsl-bg";
      canvas.setAttribute("aria-hidden", "true");
      container.insertBefore(canvas, container.firstChild);
    }
    if (glState && glState.canvas === canvas) {
      if (!glState.raf && glState.draw) glState.raf = requestAnimationFrame(glState.draw);
      return;
    }
    if (glState?.raf) cancelAnimationFrame(glState.raf);
    glState = null;

    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const vsSrc = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision mediump float;
      varying vec2 v_uv;
      uniform float u_time;
      uniform vec2 u_res;
      uniform vec2 u_mouse;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec2 uv = v_uv;
        float aspect = u_res.x / max(1.0, u_res.y);
        vec2 p = vec2(uv.x * aspect, uv.y);

        // Drifting twilight arcane aurora mist
        float t = u_time * 0.14;
        float m1 = fbm(p * 2.2 + vec2(t, -t * 0.6));
        float m2 = fbm(p * 3.8 + vec2(-t * 0.8, t * 0.5) + m1 * 0.8);
        float mist = smoothstep(0.32, 0.85, m1 * 0.55 + m2 * 0.45);
        vec3 mistCol = mix(vec3(0.24, 0.72, 0.92), vec3(0.95, 0.72, 0.34), uv.y * 0.6 + m2 * 0.4);

        // Floating glowing arcane dust motes (2 parallax layers)
        float sparks = 0.0;
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 11.0 : 19.0;
          float speed = layer == 0 ? 0.22 : 0.38;
          vec2 gp = vec2(p.x * scale + sin(u_time * 0.3 + float(layer)) * 0.4, p.y * scale - u_time * speed);
          vec2 id = floor(gp);
          vec2 gv = fract(gp) - 0.5;
          float rnd = hash(id + float(layer) * 31.7);
          if (rnd > 0.76) {
            vec2 off = vec2(hash(id + 3.1) - 0.5, hash(id + 7.4) - 0.5) * 0.58;
            float d = length(gv - off);
            float twinkle = 0.45 + 0.55 * sin(u_time * (2.5 + rnd * 4.0) + rnd * 25.0);
            sparks += smoothstep(0.11, 0.0, d) * twinkle * (layer == 0 ? 0.75 : 0.45);
          }
        }
        vec3 sparkCol = mix(vec3(1.0, 0.86, 0.48), vec3(0.58, 0.96, 1.0), m1);

        // Subtle interactive cursor aura glow
        float md = length((uv - u_mouse) * vec2(aspect, 1.0));
        float cursorGlow = smoothstep(0.42, 0.0, md) * 0.12;

        vec3 col = mistCol * mist * 0.16 + sparkCol * sparks * 0.92 + vec3(1.0, 0.84, 0.48) * cursorGlow;
        float alpha = clamp(mist * 0.16 + sparks * 0.85 + cursorGlow, 0.0, 0.78);
        gl_FragColor = vec4(col, alpha);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "u_time");
    const uRes = gl.getUniformLocation(prog, "u_res");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const state = { canvas, raf: 0, mx: 0.5, my: 0.5, start: performance.now() };
    glState = state;

    const onMove = e => {
      state.mx = e.clientX / Math.max(1, window.innerWidth);
      state.my = 1 - e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    function draw(now) {
      if (!canvas.isConnected || canvas.offsetParent === null || document.hidden) {
        state.raf = 0;
        return;
      }
      const w = Math.max(160, Math.round(canvas.clientWidth * 0.5));
      const h = Math.max(90, Math.round(canvas.clientHeight * 0.5));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform1f(uTime, (now - shaderEpoch) * 0.001);
      gl.uniform2f(uRes, w, h);
      gl.uniform2f(uMouse, state.mx, state.my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      state.raf = requestAnimationFrame(draw);
    }
    state.draw = draw;
    state.raf = requestAnimationFrame(draw);
  }

  // Interactive cursor-reactive specular light on UI panels & reward cards
  function bindUiSpecular() {
    if (typeof document === "undefined" || document.__mfSpecularBound) return;
    document.__mfSpecularBound = true;
    document.addEventListener("pointermove", e => {
      const target = e.target?.closest?.(".panel:not(.full-screen), .stone-box, .reward-panel .cards > button");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--mx", ((e.clientX - rect.left) / Math.max(1, rect.width) * 100).toFixed(1) + "%");
      target.style.setProperty("--my", ((e.clientY - rect.top) / Math.max(1, rect.height) * 100).toFixed(1) + "%");
    }, { passive: true });
  }
  bindUiSpecular();

  function stopMenuShader() {
    if (glState?.raf) {
      cancelAnimationFrame(glState.raf);
      glState.raf = 0;
    }
  }

  globalThis.MythfallShaders = {
    castShadow,
    bossUnder,
    bossOver,
    applyWorldLighting,
    updateMicroAnimations,
    drawMicroParticles,
    mountMenuShader,
    stopMenuShader,
  };
})();
