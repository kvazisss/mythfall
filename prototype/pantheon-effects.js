(() => {
  "use strict";
  const circle = Math.PI * 2;
  const fire  = { ink: "#4a1208", deep: "#c43312", mid: "#ff6e24", bright: "#ffba42", core: "#fff4b8" };
  const water = { ink: "#0c3558", abyss: "#0d4f82", deep: "#1878b8", blue: "#32b6ea", aqua: "#76f0ff", foam: "#f0feff", mint: "#7df7c4" };
  const earth = { dark: "#43342f", mid: "#7b6252", sand: "#c79e6b", light: "#edd2a4", rune: "#ffd566", outline: "#241915" };
  const air   = { deep: "#2ea899", teal: "#68ebd0", mint: "#b6ffe6", white: "#f2fffb" };

  const easeOutCubic = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const easeOutQuart = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
  const easeOutBack = t => { const c = 1.70158, x = Math.min(1, Math.max(0, t)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

  function loadImg(path) {
    if (typeof Image === "undefined") return null;
    const img = new Image();
    img.src = path;
    return img;
  }
  const imgReady = img => Boolean(img && img.complete && img.naturalWidth > 0);

  // High-detail black-matte RGBA VFX atlases (4x2 of 256x256 per god)
  const vfxAtlases = {
    ignis:  loadImg("../public/assets/atlases/ignis_vfx_v01.webp"),
    nerea:  loadImg("../public/assets/atlases/nerea_vfx_v01.webp"),
    terra:  loadImg("../public/assets/atlases/terra_vfx_v01.webp"),
    zephyr: loadImg("../public/assets/atlases/zephyr_vfx_v01.webp"),
    frost:  loadImg("../public/assets/atlases/frost_vfx_v01.webp"),
    volt:   loadImg("../public/assets/atlases/volt_vfx_v01.webp"),
  };
  const phantomImgs = {
    ignis:  loadImg("../public/assets/atlases/god_phantom_ignis_v01.webp"),
    nerea:  loadImg("../public/assets/atlases/god_phantom_nerea_v01.webp"),
    terra:  loadImg("../public/assets/atlases/god_phantom_terra_v01.webp"),
    zephyr: loadImg("../public/assets/atlases/god_phantom_zephyr_v01.webp"),
    frost:  loadImg("../public/assets/atlases/god_phantom_frost_v01.webp"),
    volt:   loadImg("../public/assets/atlases/god_phantom_volt_v01.webp"),
  };
  const godAuraColors = {
    ignis:  { core: "rgba(255, 168, 64, 0.78)", mid: "rgba(235, 78, 24, 0.34)", spark: "#ffd26a" },
    nerea:  { core: "rgba(130, 245, 255, 0.78)", mid: "rgba(38, 178, 240, 0.34)", spark: "#9ef6ff" },
    terra:  { core: "rgba(255, 214, 102, 0.78)", mid: "rgba(196, 134, 42, 0.34)", spark: "#ffe28a" },
    zephyr: { core: "rgba(154, 255, 224, 0.78)", mid: "rgba(62, 214, 174, 0.34)", spark: "#c8ffef" },
    frost:  { core: "rgba(170, 242, 255, 0.82)", mid: "rgba(74, 194, 248, 0.36)", spark: "#dffaff" },
    volt:   { core: "rgba(255, 232, 110, 0.84)", mid: "rgba(148, 104, 255, 0.36)", spark: "#fff39c" },
  };
  const cellFrames = {
    ignis: {
      fireball: { x: 0, y: 0 }, ring: { x: 256, y: 0 }, meteor: { x: 512, y: 0 }, blade: { x: 768, y: 0 },
      phoenix: { x: 0, y: 256 }, trail: { x: 256, y: 256 }, volcano: { x: 512, y: 256 }, breath: { x: 768, y: 256 },
    },
    nerea: {
      splash: { x: 0, y: 0 }, whirlpool: { x: 256, y: 0 }, wave: { x: 512, y: 0 }, geyser: { x: 768, y: 0 },
      elemental: { x: 0, y: 256 }, whip: { x: 256, y: 256 }, blade: { x: 512, y: 256 }, cloud: { x: 768, y: 256 },
    },
    terra: {
      boulder: { x: 0, y: 0 }, quake: { x: 256, y: 0 }, spikes: { x: 512, y: 0 }, stone: { x: 768, y: 0 },
      golem: { x: 0, y: 256 }, hail: { x: 256, y: 256 }, shockwave: { x: 512, y: 256 }, hammer: { x: 768, y: 256 },
    },
    zephyr: {
      slash: { x: 0, y: 0 }, tornado: { x: 256, y: 0 }, gust: { x: 512, y: 0 }, feather: { x: 768, y: 0 },
      spirit: { x: 0, y: 256 }, vortex: { x: 256, y: 256 }, volley: { x: 512, y: 256 }, storm: { x: 768, y: 256 },
    },
    frost: {
      lance: { x: 0, y: 0, s: 512 }, ring: { x: 512, y: 0, s: 512 },
      spikes: { x: 0, y: 512, s: 512 }, elemental: { x: 512, y: 512, s: 512 },
    },
    volt: {
      beam: { x: 0, y: 0, s: 512 }, ring: { x: 512, y: 0, s: 512 },
      strike: { x: 0, y: 512, s: 512 }, elemental: { x: 512, y: 512, s: 512 },
    },
  };

  // Map every Pantheon attack ID to its God key for the grouped Hero Phantom Choir
  const attackToGod = {
    fireball: "ignis", ring: "ignis", ignis_meteor_shower_icon: "ignis", ignis_fire_blades_icon: "ignis",
    ignis_phoenix_icon: "ignis", ignis_fire_trail_icon: "ignis", ignis_volcano_icon: "ignis", ignis_fire_breath_icon: "ignis",
    sphere: "nerea", whirlpool: "nerea", nerea_tidal_wave_icon: "nerea", nerea_orbital_drops_icon: "nerea",
    nerea_water_elemental_icon: "nerea", nerea_geyser_icon: "nerea", nerea_water_whip_icon: "nerea", nerea_healing_rain_icon: "nerea",
    boulder: "terra", quake: "terra", terra_stone_spikes_icon: "terra", terra_orbital_stones_icon: "terra",
    terra_lesser_golem_icon: "terra", terra_stone_hail_icon: "terra", terra_shockwave_icon: "terra", terra_stone_hammer_icon: "terra",
    blade: "zephyr", tornado: "zephyr", zephyr_wind_gust_icon: "zephyr", zephyr_orbital_feathers_icon: "zephyr",
    zephyr_air_spirit_icon: "zephyr", zephyr_vortex_trail_icon: "zephyr", zephyr_air_volley_icon: "zephyr", zephyr_cutting_storm_icon: "zephyr",
    frost_ice_shard: "frost", frost_blizzard_nova: "frost", frost_icicle_rain: "frost", frost_orbital_crystals: "frost",
    frost_ice_golem: "frost", frost_frozen_path: "frost", frost_glacier_spike: "frost", frost_breath: "frost",
    volt_chain_lightning: "volt", volt_thunder_ring: "volt", volt_lightning_strike: "volt", volt_orbital_sparks: "volt",
    volt_storm_elemental: "volt", volt_electric_trail: "volt", volt_ball_lightning: "volt", volt_thunder_nova: "volt",
  };
  const godOrder = ["ignis", "nerea", "terra", "zephyr", "frost", "volt"];

  // Smooth per-run phantom choir state (resets if run.elapsed goes backwards)
  const phantomState = {
    lastTime: -1,
    ignis:  { started: -9, until: -9 },
    nerea:  { started: -9, until: -9 },
    terra:  { started: -9, until: -9 },
    zephyr: { started: -9, until: -9 },
    frost:  { started: -9, until: -9 },
    volt:   { started: -9, until: -9 },
  };

  function drawVfx(ctx, god, key, dx, dy, dw, dh, screenGlow = 0) {
    const img = vfxAtlases[god];
    if (!imgReady(img)) return false;
    const f = cellFrames[god]?.[key];
    if (!f) return false;
    const cs = f.s || 256;
    ctx.drawImage(img, f.x, f.y, cs, cs, dx, dy, dw, dh);
    if (screenGlow > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha *= screenGlow;
      ctx.drawImage(img, f.x, f.y, cs, cs, dx, dy, dw, dh);
      ctx.restore();
    }
    return true;
  }

  function oval(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), 0, 0, circle);
  }

  function star(ctx, x, y, size) {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * .36, y - size * .36);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size * .36, y + size * .36);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * .36, y + size * .36);
    ctx.lineTo(x - size, y);
    ctx.lineTo(x - size * .36, y - size * .36);
    ctx.closePath();
  }

  function drop(ctx, x, y, scale, color = water.aqua, angle = 0) {
    if (scale <= .04) return;
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.strokeStyle = water.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.bezierCurveTo(8, -2, 9, 8, 0, 10);
    ctx.bezierCurveTo(-9, 8, -8, -2, 0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffffdd";
    oval(ctx, -2.5, 1, 2, 3.6);
    ctx.fill();
    ctx.restore();
  }

  function sparkBurst(ctx, count, r, t, color, rise = 24) {
    const pop = easeOutCubic(t);
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const a = i * circle / count + (i % 2 ? .22 : -.14);
      const d = r * (.24 + .82 * pop);
      const x = Math.cos(a) * d, y = Math.sin(a) * d * .72 - Math.sin(t * Math.PI) * (rise + (i % 3) * 10);
      ctx.globalAlpha = Math.max(0, 1 - t * .88);
      ctx.beginPath();
      oval(ctx, x, y, (3.2 - (i % 3) * .5) * (1 - t * .55), (3.2 - (i % 3) * .5) * (1 - t * .55));
      ctx.fill();
    }
    ctx.restore();
  }

  function circleWarning(ctx, r, color, time = 0) {
    ctx.save();
    ctx.fillStyle = color + "1e";
    oval(ctx, 0, 0, r, r * .72);
    ctx.fill();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 32;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = color;
    oval(ctx, 0, 0, r, r * .72);
    ctx.stroke();
    ctx.setLineDash([]);
    const pRing = (time * 2.1) % 1;
    ctx.globalAlpha *= (1 - pRing) * .7;
    ctx.lineWidth = 2;
    oval(ctx, 0, 0, r * (.22 + .78 * pRing), r * (.16 + .56 * pRing));
    ctx.stroke();
    ctx.restore();
  }

  function healPlus(ctx, x, y, size) {
    const t = size * .34;
    ctx.beginPath();
    ctx.rect(x - t, y - size, t * 2, size * 2);
    ctx.rect(x - size, y - t, size * 2, t * 2);
    ctx.fill();
  }

  // Grouped Spectral God Phantom Choir floating symmetrically above the Hero!
  function drawHeroPhantoms(ctx, run, anchor, time) {
    if (time < phantomState.lastTime - .1) {
      for (const g of godOrder) { phantomState[g].started = -9; phantomState[g].until = -9; }
    }
    phantomState.lastTime = time;

    // Detect active god casts from recent flashes or active summons/orbits
    const triggered = new Set();
    for (const f of run.flashes ?? []) {
      if (!f.pantheon) continue;
      const g = attackToGod[f.pantheon];
      if (g && (f.max - f.ttl) < .26) triggered.add(g);
    }
    for (const field of run.pantheonFields ?? []) {
      const g = attackToGod[field.attack?.id];
      if (g && (time - field.started) < .32) triggered.add(g);
    }
    for (const g of triggered) {
      const st = phantomState[g];
      if (st.until < time) st.started = time;
      st.until = Math.max(st.until, time + 1.15);
    }

    const active = godOrder.filter(g => phantomState[g].until > time && imgReady(phantomImgs[g]));
    if (!active.length) return;

    // Symmetrical Pantheon arc formation above the hero (1, 2, 3, or 4 gods grouped cleanly!)
    const layouts = {
      1: [{ dx: 0,    dy: -84, size: 102 }],
      2: [{ dx: -52,  dy: -76, size: 92 }, { dx: 52,  dy: -76, size: 92 }],
      3: [{ dx: -82,  dy: -64, size: 86 }, { dx: 0,   dy: -92, size: 94 }, { dx: 82,  dy: -64, size: 86 }],
      4: [{ dx: -108, dy: -56, size: 80 }, { dx: -38, dy: -88, size: 88 }, { dx: 38,  dy: -88, size: 88 }, { dx: 108, dy: -56, size: 80 }],
    };
    const slots = layouts[active.length];

    ctx.save();
    ctx.translate(anchor.x, anchor.y);

    // Subtle radiant Pantheon constellation arc linking 2+ manifested gods
    if (active.length >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = "rgba(255, 240, 196, 0.28)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(slots[0].dx, slots[0].dy);
      for (let i = 1; i < slots.length; i++) ctx.lineTo(slots[i].dx, slots[i].dy);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < active.length; i++) {
      const g = active[i];
      const st = phantomState[g];
      const slot = slots[i];
      const enter = easeOutCubic(Math.min(1, (time - st.started) / .24));
      const exit = Math.min(1, (st.until - time) / .38);
      const alpha = Math.max(0, Math.min(1, enter * exit)) * .90;
      if (alpha <= .02) continue;

      const hover = Math.sin(time * 4.4 + i * 1.6) * 4.5;
      const rise = (1 - enter) * 20 - (1 - exit) * 16;
      const sc = .76 + .26 * enter;
      const sz = slot.size * sc;
      const px = slot.dx, py = slot.dy + hover + rise;
      const aura = godAuraColors[g];

      ctx.save();
      ctx.translate(px, py);

      // Soft elemental aura halo behind the deity
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = alpha * .58;
      const halo = ctx.createRadialGradient(0, -sz * .04, 4, 0, -sz * .04, sz * .62);
      halo.addColorStop(0, aura.core);
      halo.addColorStop(.52, aura.mid);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      oval(ctx, 0, -sz * .04, sz * .62, sz * .62);
      ctx.fill();
      ctx.restore();

      // Main high-detail spectral phantom sprite
      ctx.globalAlpha = alpha;
      ctx.drawImage(phantomImgs[g], -sz * .5, -sz * .54, sz, sz);
      // Additive divine shimmer pass
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = alpha * .32;
      ctx.drawImage(phantomImgs[g], -sz * .5, -sz * .54, sz, sz);

      // Rising elemental motes around each manifested god
      ctx.fillStyle = aura.spark;
      for (let k = 0; k < 3; k++) {
        const p = (time * 1.15 + k * .33 + i * .2) % 1;
        ctx.globalAlpha = alpha * Math.sin(p * Math.PI) * .9;
        oval(ctx, Math.sin(time * 3.5 + k * 2.2 + i) * sz * .32, sz * .26 - p * sz * .78, 2.2, 2.2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  globalThis.createPantheonEffects = clip => ({
    drawHeroPhantoms,
    orbit: {
      ignis_fire_blades_icon: (ctx, point, angle) => {
        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(angle + Math.PI / 2);
        drawVfx(ctx, "ignis", "blade", -26, -26, 52, 52, .42);
        ctx.restore();
      },
      nerea_orbital_drops_icon: (ctx, point, angle) => {
        ctx.save();
        ctx.translate(point.x, point.y);
        // Align the curved hydro-blade spine cleanly along the orbital tangent
        ctx.rotate(angle + Math.PI / 2 - .62);
        drawVfx(ctx, "nerea", "blade", -24, -24, 48, 48, .38);
        ctx.restore();
      },
      terra_orbital_stones_icon: (ctx, point, angle, time = 0) => {
        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(angle * .4 + time * 1.8);
        drawVfx(ctx, "terra", "stone", -24, -24, 48, 48, .32);
        ctx.restore();
      },
      zephyr_orbital_feathers_icon: (ctx, point, angle) => {
        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.rotate(angle + Math.PI / 2);
        drawVfx(ctx, "zephyr", "feather", -26, -26, 52, 52, .38);
        ctx.restore();
      },
    },
    summon(ctx, field, time) {
      const { attack, x, y } = field;
      ctx.save();
      ctx.translate(x, y);
      if (attack.id === "ignis_phoenix_icon") {
        const bob = -30 + Math.sin(time * 6.5) * 6;
        const wingPulse = 1 + .08 * Math.sin(time * 16);
        ctx.fillStyle = "rgba(255, 138, 42, 0.30)";
        oval(ctx, 0, 2, 28, 10); ctx.fill();
        ctx.save();
        ctx.translate(0, bob);
        ctx.scale(wingPulse, 2 - wingPulse);
        drawVfx(ctx, "ignis", "phoenix", -44, -44, 88, 88, .44);
        ctx.restore();
        for (let i = 0; i < 4; i++) {
          const p = (time * 1.3 + i * .25) % 1;
          ctx.globalAlpha = Math.sin(p * Math.PI) * .9;
          ctx.fillStyle = i % 2 ? fire.core : fire.bright;
          oval(ctx, Math.sin(time * 5 + i * 2) * 20, -4 - p * 48, 2.2, 2.2); ctx.fill();
        }
      } else if (attack.id === "nerea_water_elemental_icon") {
        const bob = Math.sin(time * 5.2) * 5;
        const poolG = ctx.createRadialGradient(0, 4, 2, 0, 4, 34);
        poolG.addColorStop(0, "rgba(118, 240, 255, 0.48)");
        poolG.addColorStop(.65, "rgba(24, 120, 184, 0.28)");
        poolG.addColorStop(1, "rgba(24, 120, 184, 0)");
        ctx.fillStyle = poolG;
        oval(ctx, 0, 4, 34, 13); ctx.fill();
        ctx.strokeStyle = water.aqua; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 4, 24 + Math.sin(time * 6) * 3, 8.5, 0, time * 4.2, time * 4.2 + 4.6); ctx.stroke();
        drawVfx(ctx, "nerea", "elemental", -40, -68 + bob, 80, 80, .32);
        for (let i = 0; i < 4; i++) {
          const p = (time * 1.15 + i * .25) % 1;
          ctx.globalAlpha = Math.sin(p * Math.PI) * .9;
          ctx.fillStyle = water.foam;
          oval(ctx, Math.sin(time * 4 + i * 2.1) * 20, -2 - p * 46, 2.2, 2.2); ctx.fill();
        }
      } else if (attack.id === "terra_lesser_golem_icon") {
        const stomp = Math.abs(Math.sin(time * 4.5)) * 3.5;
        ctx.fillStyle = "rgba(255, 206, 92, 0.26)";
        oval(ctx, 0, 4, 30, 11); ctx.fill();
        ctx.strokeStyle = earth.rune; ctx.lineWidth = 2;
        oval(ctx, 0, 4, 24 + Math.sin(time * 5) * 2.5, 8.5); ctx.stroke();
        drawVfx(ctx, "terra", "golem", -40, -66 - stomp, 80, 80, .28);
      } else if (attack.id === "zephyr_air_spirit_icon") {
        const bob = -14 + Math.sin(time * 6.8) * 6;
        ctx.strokeStyle = air.mint; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, bob + 12, 26, 9, -.12, time * 6, time * 6 + 4.8); ctx.stroke();
        ctx.strokeStyle = air.white; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, bob + 4, 18, 6, .15, -time * 7, -time * 7 + 4.2); ctx.stroke();
        drawVfx(ctx, "zephyr", "spirit", -38, -56 + bob, 76, 76, .38);
      }
      ctx.restore();
    },

    effects: {
      // ==================== 1. IGNIS (FIRE) ====================
      fireball(ctx, e, time, t) {
        const r = e.radius;
        const angle = e.facing ?? 0;

        // Helper: animated spinning fireball sphere with swirling flame tongues
        const drawSpinningOrb = (ox, oy, orbR, spin) => {
          ctx.save();
          ctx.translate(ox, oy);
          // Outer fiery bloom
          const bloom = ctx.createRadialGradient(0, 0, orbR * .2, 0, 0, orbR * 2.1);
          bloom.addColorStop(0, "rgba(255, 236, 148, 0.92)");
          bloom.addColorStop(.45, "rgba(255, 118, 24, 0.56)");
          bloom.addColorStop(1, "rgba(220, 42, 12, 0)");
          ctx.fillStyle = bloom;
          ctx.beginPath(); ctx.arc(0, 0, orbR * 2.1, 0, circle); ctx.fill();

          // 5 curved swirling flame tongues rotating rapidly around the orb
          const tongues = 5;
          for (let i = 0; i < tongues; i++) {
            const a = spin + i * (circle / tongues);
            const flick = .86 + .22 * Math.sin(time * 24 + i * 2.1);
            ctx.save();
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(orbR * .15, -orbR * .58);
            ctx.quadraticCurveTo(orbR * 1.15 * flick, -orbR * .95 * flick, orbR * 1.55 * flick, -orbR * .08);
            ctx.quadraticCurveTo(orbR * .95 * flick, orbR * .38, orbR * .15, orbR * .42);
            ctx.closePath();
            ctx.fillStyle = i % 2 === 0 ? "#ff6814" : "#e83c10";
            ctx.fill();
            ctx.strokeStyle = "#4d1208";
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Inner golden flame rib
            ctx.beginPath();
            ctx.moveTo(orbR * .18, -orbR * .34);
            ctx.quadraticCurveTo(orbR * .85 * flick, -orbR * .56 * flick, orbR * 1.12 * flick, -orbR * .05);
            ctx.quadraticCurveTo(orbR * .65 * flick, orbR * .16, orbR * .18, orbR * .2);
            ctx.closePath();
            ctx.fillStyle = "#ffc43d";
            ctx.fill();
            ctx.restore();
          }

          // Molten core sphere with dark cartoon rim
          const coreGrad = ctx.createRadialGradient(-orbR * .2, -orbR * .2, orbR * .08, 0, 0, orbR);
          coreGrad.addColorStop(0, "#fffce0");
          coreGrad.addColorStop(.45, "#ffd44d");
          coreGrad.addColorStop(.82, "#ff6b1a");
          coreGrad.addColorStop(1, "#b8240a");
          ctx.fillStyle = coreGrad;
          ctx.beginPath(); ctx.arc(0, 0, orbR, 0, circle); ctx.fill();
          ctx.strokeStyle = "#4d1208";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Internal counter-swirling white-hot arcs
          ctx.strokeStyle = "rgba(255, 250, 210, 0.88)";
          ctx.lineWidth = Math.max(1.5, orbR * .14);
          ctx.lineCap = "round";
          for (let i = 0; i < 3; i++) {
            const a = spin * 1.4 + i * (circle / 3);
            ctx.beginPath();
            ctx.arc(0, 0, orbR * .56, a, a + 1.05);
            ctx.stroke();
          }
          ctx.restore();
        };

        // Phase 1 (t: 0 -> 0.36): Blazing spinning fireball streaks in from hero's direction to impact
        if (t < .36) {
          const fly = easeOutCubic(Math.min(1, t / .34));
          const travel = r * 1.55 * (1 - fly);
          const ox = -Math.cos(angle) * travel;
          const oy = -Math.sin(angle) * travel * .76 - Math.sin(fly * Math.PI) * 14;
          const orbR = Math.max(13, r * (.20 + .09 * fly));

          ctx.save();
          // Comet flame tail aligned behind the orb
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(angle);
          const tailLen = orbR * (2.6 + (1 - fly) * 2.2);
          const tailGrad = ctx.createLinearGradient(0, 0, -tailLen, 0);
          tailGrad.addColorStop(0, "rgba(255, 232, 128, 0.92)");
          tailGrad.addColorStop(.42, "rgba(255, 108, 22, 0.65)");
          tailGrad.addColorStop(1, "rgba(200, 32, 10, 0)");
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(0, -orbR * .78);
          ctx.quadraticCurveTo(-tailLen * .5, -orbR * (.42 + .18 * Math.sin(time * 28)), -tailLen, 0);
          ctx.quadraticCurveTo(-tailLen * .5, orbR * (.42 + .18 * Math.cos(time * 28)), 0, orbR * .78);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Ground shadow under flying orb
          ctx.fillStyle = "rgba(30, 12, 6, 0.28)";
          oval(ctx, ox, oy + 16, orbR * 1.1, orbR * .45);
          ctx.fill();

          drawSpinningOrb(ox, oy, orbR, time * 18 + t * 16);
          ctx.restore();
        }

        // Phase 2 (t: 0.26 -> 1.0): Swirling explosive firestorm burst in ground perspective
        if (t >= .26) {
          const et = (t - .26) / .74;
          const pop = easeOutCubic(et);
          const burst = easeOutBack(Math.min(1, et * 2.2));
          const fade = 1 - Math.pow(et, 1.85);
          const swirl = et * 3.4 + time * 4.5;

          ctx.save();
          ctx.globalAlpha *= fade;

          // Scorched glowing ember pool + expanding shockwave ring on ground
          ctx.save();
          ctx.scale(1, .74);
          const scorch = ctx.createRadialGradient(0, 0, r * .1, 0, 0, r * (.35 + .72 * pop));
          scorch.addColorStop(0, "rgba(255, 245, 185, 0.85)");
          scorch.addColorStop(.38, "rgba(255, 130, 28, 0.56)");
          scorch.addColorStop(.75, "rgba(186, 36, 12, 0.28)");
          scorch.addColorStop(1, "rgba(120, 18, 6, 0)");
          ctx.fillStyle = scorch;
          ctx.beginPath(); ctx.arc(0, 0, r * (.35 + .72 * pop), 0, circle); ctx.fill();

          ctx.strokeStyle = fire.bright;
          ctx.lineWidth = Math.max(1.2, 4.8 * (1 - et * .75));
          ctx.beginPath(); ctx.arc(0, 0, r * (.24 + .82 * pop), 0, circle); ctx.stroke();

          // 7 swirling animated flame lobes spiraling outward around the blast center
          const lobes = 7;
          for (let i = 0; i < lobes; i++) {
            const a = swirl + i * (circle / lobes);
            const dist = r * (.18 + .58 * burst);
            const lobeR = r * (.22 + .16 * Math.sin(et * Math.PI)) * (.85 + .22 * Math.sin(i * 2.3 + time * 16));
            const lx = Math.cos(a) * dist, ly = Math.sin(a) * dist;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(a + .55);
            ctx.beginPath();
            ctx.moveTo(-lobeR * .8, 0);
            ctx.quadraticCurveTo(0, -lobeR * .95, lobeR * 1.15, -lobeR * .12);
            ctx.quadraticCurveTo(lobeR * .3, lobeR * .65, -lobeR * .8, 0);
            ctx.closePath();
            ctx.fillStyle = i % 2 === 0 ? "#ff7b1c" : "#e83b12";
            ctx.fill();
            ctx.strokeStyle = "rgba(74, 18, 8, 0.72)";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(-lobeR * .45, 0);
            ctx.quadraticCurveTo(lobeR * .05, -lobeR * .52, lobeR * .68, -lobeR * .06);
            ctx.quadraticCurveTo(lobeR * .15, lobeR * .32, -lobeR * .45, 0);
            ctx.closePath();
            ctx.fillStyle = "#ffe066";
            ctx.fill();
            ctx.restore();
          }

          // Rising smoke puffs on outer edge during dissipation
          if (et > .28) {
            const sm = (et - .28) / .72;
            ctx.fillStyle = `rgba(56, 34, 28, ${(0.34 * (1 - sm)).toFixed(3)})`;
            for (let i = 0; i < 6; i++) {
              const a = i * (circle / 6) + et * .9;
              const sd = r * (.42 + .52 * sm);
              ctx.beginPath();
              ctx.arc(Math.cos(a) * sd, Math.sin(a) * sd - sm * 18, r * (.14 + .12 * sm), 0, circle);
              ctx.fill();
            }
          }
          ctx.restore();

          // White-hot detonation core flash fading out quickly
          if (et < .35) {
            const coreA = 1 - et / .35;
            const cr = r * (.36 + .24 * et);
            ctx.save();
            ctx.globalAlpha *= coreA;
            drawSpinningOrb(0, -4, cr * .62, swirl * 2.2);
            ctx.restore();
          }

          sparkBurst(ctx, 12, r * 1.05, et, fire.core, 34);
          ctx.restore();
        }
      },
      ring(ctx, e, time, t) {
        const r = e.radius;
        const enter = easeOutCubic(Math.min(1, t * 4));
        const exit = t > .82 ? 1 - (t - .82) / .18 : 1;
        const spin = time * 3.2 + (e.pulse ?? 0) * .9;
        ctx.save();
        ctx.globalAlpha *= enter * exit;
        // Keep the ring locked flat on the ground in 3/4 top-down perspective
        ctx.scale(1, .78);

        // Glowing circular molten ember track on the ground
        const track = ctx.createRadialGradient(0, 0, r * .72, 0, 0, r * 1.12);
        track.addColorStop(0, "rgba(255, 110, 36, 0)");
        track.addColorStop(.55, "rgba(255, 110, 36, 0.34)");
        track.addColorStop(.82, "rgba(255, 190, 66, 0.52)");
        track.addColorStop(1, "rgba(255, 110, 36, 0)");
        ctx.fillStyle = track;
        oval(ctx, 0, 0, r * 1.12, r * 1.12);
        ctx.fill();

        // Crisp revolving dashed molten ring lines
        ctx.strokeStyle = fire.mid;
        ctx.lineWidth = 6;
        oval(ctx, 0, 0, r, r);
        ctx.stroke();
        ctx.strokeStyle = fire.core;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([18, 12]);
        ctx.lineDashOffset = -spin * r * .6;
        oval(ctx, 0, 0, r, r);
        ctx.stroke();
        ctx.setLineDash([]);

        // 10 high-bit flame bursts continuously revolving around the circle!
        const flames = 10;
        const flameSz = Math.max(42, r * .52);
        for (let i = 0; i < flames; i++) {
          const a = i * circle / flames + spin;
          const fx = Math.cos(a) * r, fy = Math.sin(a) * r;
          const flick = .88 + .18 * Math.sin(time * 16 + i * 1.7);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(a + Math.PI / 2);
          drawVfx(ctx, "ignis", "fireball", -flameSz * .5 * flick, -flameSz * .5 * flick, flameSz * flick, flameSz * flick, .42);
          ctx.restore();
        }
        ctx.restore();
      },
      ignis_meteor_shower_icon(ctx, e, time, t) {
        const r = e.radius;
        const px = e.prepare ? 0 : (e.pulse - 1) * r * .24;
        if (e.prepare) {
          circleWarning(ctx, r, fire.bright, time);
          // Falling blazing meteor streak approaching impact
          const fall = easeOutCubic(t);
          const sx = -r * .72 * (1 - fall), sy = -r * 1.45 * (1 - fall);
          ctx.save();
          ctx.strokeStyle = fire.mid; ctx.lineWidth = 10; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(sx - 44, sy - 76); ctx.lineTo(sx, sy); ctx.stroke();
          ctx.strokeStyle = fire.core; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(sx - 24, sy - 42); ctx.lineTo(sx, sy); ctx.stroke();
          drawVfx(ctx, "ignis", "fireball", sx - 28, sy - 28, 56, 56, .55);
          ctx.restore();
          return;
        }
        const pop = easeOutCubic(t), burst = easeOutBack(Math.min(1, t * 2.4)), fade = 1 - Math.pow(t, 1.8);
        ctx.save();
        ctx.translate(px, 0);
        ctx.globalAlpha *= fade;
        ctx.strokeStyle = fire.bright; ctx.lineWidth = 4.2 * (1 - t * .7);
        oval(ctx, 0, 2, r * (.28 + .85 * pop), r * (.21 + .62 * pop)); ctx.stroke();
        const sz = r * (1.55 + .72 * burst);
        drawVfx(ctx, "ignis", "meteor", -sz * .5, -sz * .56, sz, sz, .50);
        sparkBurst(ctx, 10, r, t, fire.core, 32);
        ctx.restore();
      },
      ignis_fire_blades_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t);
        for (const pt of e.points ?? []) {
          ctx.save();
          ctx.translate(pt.x - e.x, pt.y - e.y);
          ctx.globalAlpha *= 1 - t;
          const sz = 42 + pop * 52;
          drawVfx(ctx, "ignis", "fireball", -sz * .5, -sz * .5, sz, sz, .48);
          ctx.fillStyle = fire.core; ctx.beginPath(); star(ctx, 0, 0, 9 * (1 - t)); ctx.fill();
          ctx.restore();
        }
      },
      ignis_phoenix_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.7), r = e.radius;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.globalAlpha *= fade;
        const reach = r * (.26 + .76 * pop), sz = r * 1.52;
        drawVfx(ctx, "ignis", "blade", reach - sz * .48, -sz * .5, sz, sz, .52);
        sparkBurst(ctx, 6, r * .65, t, fire.core, 16);
        ctx.restore();
      },
      ignis_fire_trail_icon(ctx, e, time, t) {
        const r = e.radius;
        const fade = t > .75 ? 1 - (t - .75) / .25 : 1;
        const pulse = 1 + .06 * Math.sin(time * 12);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(pulse, pulse * .78);
        const sz = r * 2.15;
        drawVfx(ctx, "ignis", "trail", -sz * .5, -sz * .5, sz, sz, .38);
        ctx.restore();
        // Rising embers strictly upright in world space
        ctx.save();
        ctx.fillStyle = fire.core;
        for (let i = 0; i < 4; i++) {
          const p = (time * 1.6 + i * .25) % 1;
          ctx.globalAlpha = fade * Math.sin(p * Math.PI) * .9;
          oval(ctx, Math.cos(i * 1.8) * r * .48, Math.sin(i * 1.8) * r * .3 - p * 28, 2.2, 2.2);
          ctx.fill();
        }
        ctx.restore();
      },
      ignis_volcano_icon(ctx, e, time, t) {
        const r = e.radius;
        if (e.prepare) { circleWarning(ctx, r, fire.mid, time); return; }
        const pop = easeOutBack(Math.min(1, t * 2.5)), fade = t > .76 ? 1 - (t - .76) / .24 : 1;
        ctx.save();
        ctx.globalAlpha *= fade;
        // Expanding seismic lava ring at base
        const wave = easeOutCubic(t);
        ctx.strokeStyle = fire.bright; ctx.lineWidth = 3.8 * (1 - t * .7);
        oval(ctx, 0, 6, r * (.30 + .82 * wave), r * (.20 + .54 * wave)); ctx.stroke();
        // Erupting volcano cone with pulsing heat breath
        const breath = 1 + .07 * Math.sin(time * 18);
        const gw = r * (1.68 + .18 * pop) * breath;
        const gh = r * (1.98 * pop * (.74 + .26 * Math.sin(t * Math.PI)));
        drawVfx(ctx, "ignis", "volcano", -gw * .5, 20 - gh, gw, gh, .46);
        // 6 ballistic magma bombs arcing out of the crater and splashing down!
        for (let i = 0; i < 6; i++) {
          const lt = Math.max(0, Math.min(1, (t - i * .06) / .72));
          if (lt <= 0 || lt >= 1) continue;
          const a = i * circle / 6 + (e.pulse ?? 0) * .8;
          const dist = r * (.22 + .78 * lt);
          const bx = Math.cos(a) * dist;
          const by = -gh * .65 * (1 - lt) + Math.sin(a) * dist * .65 - Math.sin(lt * Math.PI) * (58 + (i % 3) * 18);
          ctx.fillStyle = i % 2 ? fire.core : fire.bright;
          ctx.strokeStyle = fire.deep; ctx.lineWidth = 1.6;
          oval(ctx, bx, by, 4.5 * (1 - lt * .35), 4.5 * (1 - lt * .35)); ctx.fill(); ctx.stroke();
        }
        sparkBurst(ctx, 10, r, t, fire.core, 48);
        ctx.restore();
      },
      ignis_fire_breath_icon(ctx, e, time, t) {
        const surge = easeOutCubic(t), fade = t > .76 ? 1 - (t - .76) / .24 : 1;
        const reach = e.radius * (.45 + .62 * surge);
        const h = reach * Math.max(.75, e.width * 1.65) * (1 + .08 * Math.sin(time * 22));
        ctx.save();
        ctx.rotate(e.facing);
        ctx.globalAlpha *= fade;
        drawVfx(ctx, "ignis", "breath", -8, -h * .5, reach + 24, h, .50);
        ctx.restore();
      },

      // ==================== 2. NEREA (WATER) ====================
      sphere(ctx, e, _time, t) {
        const r = e.radius, pop = easeOutCubic(t), burst = easeOutBack(Math.min(1, t * 2.2));
        const fade = 1 - Math.pow(t, 1.9);
        ctx.save();
        ctx.globalAlpha *= fade * .85;
        ctx.strokeStyle = water.aqua; ctx.lineWidth = 3.5 * (1 - t * .65);
        oval(ctx, 0, 4, r * (.26 + .78 * pop), r * (.20 + .58 * pop)); ctx.stroke();
        if (t > .1) {
          const t2 = (t - .1) / .9;
          ctx.globalAlpha *= 1 - t2; ctx.strokeStyle = water.foam; ctx.lineWidth = 2;
          oval(ctx, 0, 4, r * (.18 + .64 * easeOutCubic(t2)), r * (.14 + .48 * easeOutCubic(t2))); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.globalAlpha *= fade;
        const sz = r * (1.45 + .80 * burst);
        drawVfx(ctx, "nerea", "splash", -sz * .5, -sz * .58, sz, sz, .44);
        ctx.restore();
        for (let i = 0; i < 8; i++) {
          const a = i * circle / 8 + (i % 2 ? .25 : -.1);
          const dist = r * (.30 + .82 * pop);
          const arcY = -Math.sin(t * Math.PI) * (24 + (i % 3) * 12);
          drop(ctx, Math.cos(a) * dist, Math.sin(a) * dist * .74 + arcY, .44 * (1 - t * .75), water.foam, a + Math.PI / 2);
        }
      },
      whirlpool(ctx, e, time, t) {
        const r = e.radius, enter = easeOutCubic(Math.min(1, t * 4.5));
        const exit = t > .82 ? 1 - (t - .82) / .18 : 1;
        const sc = enter * (.85 + .15 * exit);
        ctx.save();
        ctx.globalAlpha *= exit;
        ctx.scale(sc, sc * .76);
        // Pulsing outer AoE current ring
        ctx.strokeStyle = "rgba(118, 240, 255, 0.55)"; ctx.lineWidth = 2.6;
        ctx.setLineDash([14, 10]); ctx.lineDashOffset = time * 64;
        oval(ctx, 0, 0, r * .98, r * .98); ctx.stroke(); ctx.setLineDash([]);
        // Softly spinning painterly abyssal basin base
        ctx.save();
        ctx.rotate(-time * 2.4);
        ctx.globalAlpha *= .78;
        const sz = r * 2.15;
        drawVfx(ctx, "nerea", "whirlpool", -sz * .5, -sz * .5, sz, sz, .34);
        ctx.restore();
        // 3 differential-speed animated foam spiral ribbons (outer slow, mid faster, inner rapid!)
        const speeds = [3.6, 6.2, 9.8];
        const radii = [r * .86, r * .58, r * .30];
        for (let k = 0; k < 3; k++) {
          const ang = -time * speeds[k] + k * 2.1;
          ctx.strokeStyle = k === 2 ? "#ffffff" : k === 1 ? water.foam : water.aqua;
          ctx.lineWidth = 4.2 - k * .8;
          ctx.lineCap = "round";
          ctx.globalAlpha = exit * (.68 + k * .12);
          for (let j = 0; j < 2; j++) {
            const a0 = ang + j * Math.PI;
            ctx.beginPath();
            ctx.arc(0, 0, radii[k], a0, a0 + 1.65 - k * .18);
            ctx.stroke();
          }
        }
        // 10 water droplets actively spiraling INWARD into the vortex eye
        for (let i = 0; i < 10; i++) {
          const phase = (time * 1.45 + i * .10) % 1;
          const dist = r * (.96 - phase * .84);
          const ang = i * circle / 10 - time * 5.2 - phase * 4.2;
          ctx.fillStyle = i % 2 ? water.foam : water.aqua;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * .95 * exit;
          oval(ctx, Math.cos(ang) * dist, Math.sin(ang) * dist, 3.6 * (1 - phase * .45), 3.6 * (1 - phase * .45)); ctx.fill();
        }
        ctx.restore();
      },
      nerea_tidal_wave_icon(ctx, e, time, t) {
        // 100% 360-degree top-down symmetric surging tidal wave front (never flips upside-down!)
        const surge = easeOutCubic(t);
        const x = e.radius * (.14 + .86 * surge), w = e.width * (.86 + .22 * Math.sin(t * Math.PI));
        const fade = t > .78 ? 1 - (t - .78) / .22 : 1;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.globalAlpha *= fade;

        // 1. Symmetric rushing ocean wake trailing behind the wave arc
        const wake = ctx.createLinearGradient(Math.max(0, x - 95), 0, x + 24, 0);
        wake.addColorStop(0, "rgba(13, 79, 130, 0)");
        wake.addColorStop(.45, "rgba(24, 120, 184, 0.42)");
        wake.addColorStop(.82, "rgba(50, 182, 234, 0.72)");
        wake.addColorStop(1, "rgba(240, 254, 255, 0.88)");
        ctx.fillStyle = wake;
        ctx.beginPath();
        ctx.moveTo(0, -w * .30);
        ctx.quadraticCurveTo(x * .5, -w * .68, x - 16, -w * 1.04);
        ctx.quadraticCurveTo(x + 30, 0, x - 16, w * 1.04);
        ctx.quadraticCurveTo(x * .5, w * .68, 0, w * .30);
        ctx.closePath();
        ctx.fill();

        // 2. Sculpted symmetric top-down turquoise wave crest wall with deep sapphire rim
        const crestG = ctx.createLinearGradient(x - 32, 0, x + 30, 0);
        crestG.addColorStop(0, water.abyss);
        crestG.addColorStop(.42, water.blue);
        crestG.addColorStop(.82, water.aqua);
        crestG.addColorStop(1, water.foam);
        ctx.fillStyle = crestG;
        ctx.strokeStyle = water.ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x - 24, -w * 1.05);
        ctx.quadraticCurveTo(x + 36, 0, x - 24, w * 1.05);
        ctx.quadraticCurveTo(x - 2, 0, x - 24, -w * 1.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 3. Rushing longitudinal foam current lines inside the wake
        ctx.strokeStyle = "rgba(240, 254, 255, 0.58)";
        ctx.lineWidth = 2.2;
        for (let i = -2; i <= 2; i++) {
          const wy = i * w * .34;
          const tipX = x + (1 - Math.abs(i) * .25) * 14;
          ctx.beginPath();
          ctx.moveTo(Math.max(4, tipX - 58), wy * .82);
          ctx.lineTo(tipX - 6, wy);
          ctx.stroke();
        }

        // 4. High-bit painterly splash foam bursts distributed symmetrically along the leading arc!
        for (let i = -2; i <= 2; i++) {
          const frac = i / 2;
          const cy = frac * w * .82;
          const cx = x + (1 - frac * frac) * 20 - 4;
          const sz = (w * .92 - Math.abs(frac) * w * .24) * (.92 + .12 * Math.sin(time * 16 + i * 1.5));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-e.facing); // Keep each high-bit splash puff upright regardless of travel angle!
          drawVfx(ctx, "nerea", "splash", -sz * .5, -sz * .52, sz, sz, .44);
          ctx.restore();
        }

        // 5. Forward-shooting symmetric spray droplets ahead of the crest
        for (let i = -2; i <= 2; i++) {
          const frac = i / 2.2;
          drop(ctx, x + (1 - frac * frac) * 30 + 10 + t * 18, frac * w * .80, .42 * (1 - t * .55), water.foam, Math.PI / 2 + frac * .32);
        }
        ctx.restore();
      },
      nerea_orbital_drops_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t);
        for (const pt of e.points ?? []) {
          ctx.save();
          ctx.translate(pt.x - e.x, pt.y - e.y);
          ctx.globalAlpha *= 1 - t;
          const sz = 44 + pop * 52;
          drawVfx(ctx, "nerea", "splash", -sz * .5, -sz * .56, sz, sz, .45);
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); star(ctx, 0, 0, 9 * (1 - t)); ctx.fill();
          ctx.restore();
        }
      },
      nerea_water_elemental_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.7), r = e.radius;
        const flipY = Math.cos(e.facing) < 0 ? -1 : 1;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.scale(1, flipY);
        ctx.globalAlpha *= fade;
        const reach = r * (.24 + .76 * pop);
        // Symmetric sweeping hydro-claw crescent + aligned high-bit blade highlight
        const grad = ctx.createLinearGradient(reach - 32, 0, reach + 24, 0);
        grad.addColorStop(0, "rgba(24, 120, 184, 0)");
        grad.addColorStop(.55, water.aqua);
        grad.addColorStop(1, water.foam);
        ctx.fillStyle = grad;
        ctx.strokeStyle = water.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(reach - 18, -r * .58);
        ctx.quadraticCurveTo(reach + 30, 0, reach - 18, r * .58);
        ctx.quadraticCurveTo(reach + 2, 0, reach - 18, -r * .58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const sz = r * 1.25;
        ctx.save();
        ctx.translate(reach, 0);
        ctx.rotate(-.62);
        drawVfx(ctx, "nerea", "blade", -sz * .5, -sz * .5, sz, sz, .45);
        ctx.restore();
        for (let i = -2; i <= 2; i++) {
          drop(ctx, reach + 10 - Math.abs(i) * 8 + pop * 12, i * r * .24, .38 * (1 - t * .6), water.foam, Math.PI / 2 + i * .22);
        }
        ctx.restore();
      },
      nerea_geyser_icon(ctx, e, time, t) {
        const r = e.radius;
        if (e.prepare) {
          circleWarning(ctx, r, water.aqua, time);
          ctx.save();
          for (let i = 0; i < 7; i++) {
            const bx = Math.cos(i * 2.1) * r * .45, by = Math.sin(i * 2.1) * r * .32;
            const rise = (time * 38 + i * 9) % 18;
            ctx.fillStyle = i % 2 ? water.foam : water.aqua;
            oval(ctx, bx, by - rise, 3.8 * (1 - rise / 24), 3.8 * (1 - rise / 24)); ctx.fill();
          }
          ctx.restore();
          return;
        }
        const pop = easeOutBack(Math.min(1, t * 2.4)), fade = t > .74 ? 1 - (t - .74) / .26 : 1;
        ctx.save();
        ctx.globalAlpha *= fade;
        const shockR = r * (.35 + .78 * easeOutCubic(t));
        ctx.strokeStyle = water.aqua; ctx.lineWidth = 3.5 * (1 - t * .7);
        oval(ctx, 0, 6, shockR, shockR * .60); ctx.stroke();
        const gw = r * (1.75 + .22 * pop), gh = r * (2.15 * pop * (.72 + .28 * Math.sin(t * Math.PI)));
        drawVfx(ctx, "nerea", "geyser", -gw * .5, 16 - gh, gw, gh, .42);
        for (let i = 0; i < 8; i++) {
          const dir = (i - 3.5) / 3.5;
          const spread = dir * r * (.35 + .72 * easeOutCubic(t));
          const fallY = -gh * .82 * (1 - t * .55) + t * t * (r * .88) - (1 - Math.abs(dir)) * 16;
          drop(ctx, spread, fallY, .44 * (1 - t * .6), i % 2 ? water.foam : water.aqua, dir * .85 + Math.PI);
        }
        ctx.restore();
      },
      nerea_water_whip_icon(ctx, e, _time, t) {
        const snap = easeOutQuart(Math.min(1, t * 1.55)), fade = t > .65 ? 1 - (t - .65) / .35 : 1;
        const length = e.radius * (.42 + .64 * snap);
        const flipY = Math.cos(e.facing) < 0 ? -1 : 1;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.scale(1, flipY);
        ctx.globalAlpha *= fade;
        const whipH = Math.max(76, e.width * 3.2) * (1 + .12 * Math.sin(t * 14));
        drawVfx(ctx, "nerea", "whip", -12, -whipH * .5, length + 28, whipH, .48);
        if (t > .12) {
          const ct = (t - .12) / .88;
          ctx.save();
          ctx.translate(length, 0);
          ctx.strokeStyle = water.foam; ctx.lineWidth = 2.6 * (1 - ct);
          oval(ctx, 0, 0, 8 + easeOutCubic(ct) * 28, 6 + easeOutCubic(ct) * 22); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      },
      nerea_healing_rain_icon(ctx, e, time, t) {
        const r = e.radius, fade = t > .8 ? 1 - (t - .8) / .2 : 1;
        ctx.save();
        ctx.globalAlpha *= fade;
        const groundG = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        groundG.addColorStop(0, "rgba(125, 247, 196, 0.34)");
        groundG.addColorStop(.65, "rgba(50, 182, 234, 0.18)");
        groundG.addColorStop(1, "rgba(50, 182, 234, 0)");
        ctx.fillStyle = groundG; oval(ctx, 0, 0, r, r * .74); ctx.fill();
        ctx.strokeStyle = "rgba(125, 247, 196, 0.56)"; ctx.lineWidth = 2.2;
        oval(ctx, 0, 0, r * .94, r * .70); ctx.stroke();
        for (let i = 0; i < 22; i++) {
          const seed = i * 2.399 + (e.pulse ?? 0) * 1.7;
          const dist = r * Math.sqrt((i + .5) / 22) * .88;
          const gx = Math.cos(seed) * dist, gy = Math.sin(seed) * dist * .70;
          const phase = (time * 3.2 + i * .19) % 1;
          if (phase < .72) {
            const rp = phase / .72;
            const sy = gy - r * .58 * (1 - rp), sx = gx + 14 * (1 - rp);
            ctx.strokeStyle = i % 3 === 0 ? water.mint : water.aqua;
            ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.7;
            ctx.globalAlpha = fade * (.38 + .62 * rp);
            ctx.beginPath(); ctx.moveTo(sx + 4, sy - 16); ctx.lineTo(sx, sy); ctx.stroke();
          } else {
            const sp = (phase - .72) / .28;
            ctx.strokeStyle = i % 3 === 0 ? water.mint : water.foam;
            ctx.lineWidth = 1.8 * (1 - sp);
            ctx.globalAlpha = fade * (1 - sp) * .9;
            oval(ctx, gx, gy, 3 + sp * 12, 1.5 + sp * 6); ctx.stroke();
          }
        }
        ctx.fillStyle = water.mint;
        for (let i = 0; i < 6; i++) {
          const p = (time * 1.15 + i * .17) % 1, a = i * circle / 6 + time * .4;
          ctx.globalAlpha = fade * Math.sin(p * Math.PI) * .92;
          healPlus(ctx, Math.cos(a) * r * .46, Math.sin(a) * r * .32 - p * 38, 4.8);
        }
        const cloudY = -r * .58 + Math.sin(time * 3.5) * 3.5, cSize = r * 1.28;
        ctx.globalAlpha = fade * .96;
        drawVfx(ctx, "nerea", "cloud", -cSize * .5, cloudY - cSize * .46, cSize, cSize, .32);
        ctx.restore();
      },

      // ==================== 3. TERRA (EARTH) ====================
      boulder(ctx, e, _time, t) {
        const r = e.radius, pop = easeOutCubic(t), fade = 1 - Math.pow(t, 2);
        const dropY = -44 * Math.pow(1 - Math.min(1, t * 3.2), 2);
        ctx.save();
        ctx.globalAlpha *= fade;
        // Expanding golden dust shockwave
        ctx.strokeStyle = earth.rune; ctx.lineWidth = 4 * (1 - t * .7);
        oval(ctx, 0, 6, r * (.30 + .82 * pop), r * (.20 + .56 * pop)); ctx.stroke();
        const sz = r * (1.75 + .35 * easeOutBack(Math.min(1, t * 2.5)));
        drawVfx(ctx, "terra", "boulder", -sz * .5, -sz * .54 + dropY, sz, sz, .38);
        sparkBurst(ctx, 8, r, t, earth.rune, 26);
        ctx.restore();
      },
      quake(ctx, e, _time, t) {
        const r = e.radius, pop = easeOutCubic(Math.min(1, t * 2.2)), fade = 1 - Math.pow(t, 2);
        ctx.save();
        ctx.globalAlpha *= fade;
        // 3 staggered expanding seismic shockwave rings
        for (let w = 0; w < 3; w++) {
          const wt = Math.max(0, Math.min(1, (t - w * .12) / .72));
          if (wt <= 0) continue;
          ctx.save();
          ctx.globalAlpha = fade * (1 - wt) * .88;
          ctx.strokeStyle = w === 0 ? "#fff0a8" : earth.rune;
          ctx.lineWidth = (4 - w * .8) * (1 - wt * .6);
          oval(ctx, 0, 0, r * (.18 + .92 * easeOutCubic(wt)), r * (.13 + .68 * easeOutCubic(wt)));
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.scale(1, .76);
        const sz = r * (1.82 + .36 * pop);
        drawVfx(ctx, "terra", "quake", -sz * .5, -sz * .5, sz, sz, .42);
        ctx.restore();
        // 8 bouncing rock shards hopping upward from the trembling ground
        for (let i = 0; i < 8; i++) {
          const lt = Math.max(0, Math.min(1, (t - (i % 3) * .08) / .75));
          if (lt <= 0 || lt >= 1) continue;
          const a = i * circle / 8 + .3;
          const d = r * (.26 + .62 * (i % 2 ? .8 : 1.05));
          const hop = -Math.sin(lt * Math.PI) * (24 + (i % 3) * 14);
          const sSz = 18 + (i % 3) * 5;
          ctx.save();
          ctx.translate(Math.cos(a) * d, Math.sin(a) * d * .70 + hop);
          ctx.rotate(lt * 5 * (i % 2 ? 1 : -1));
          drawVfx(ctx, "terra", "stone", -sSz * .5, -sSz * .5, sSz, sSz, .25);
          ctx.restore();
        }
        ctx.restore();
      },
      terra_stone_spikes_icon(ctx, e, time, t) {
        const r = e.radius, c = Math.cos(e.facing), s = Math.sin(e.facing);
        if (e.prepare) {
          ctx.save();
          ctx.rotate(e.facing);
          ctx.fillStyle = "rgba(255, 213, 102, 0.16)";
          ctx.strokeStyle = earth.rune; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -time * 36;
          ctx.beginPath(); ctx.roundRect(0, -e.width * .6, r, e.width * 1.2, 10); ctx.fill(); ctx.stroke();
          ctx.restore();
          return;
        }
        const fade = t > .75 ? 1 - (t - .75) / .25 : 1;
        // Staggered upright crystal-stone spike clusters erupting along the line (strictly upright in world space!)
        for (let i = 0; i < 4; i++) {
          const delay = i * .09;
          const lt = Math.max(0, Math.min(1, (t - delay) / .55));
          if (lt <= 0) continue;
          const pop = easeOutBack(lt);
          const dist = r * (.20 + i * .24);
          const px = c * dist, py = s * dist;
          const sz = Math.max(66, e.width * 1.85) * (.85 + i * .08);
          ctx.save();
          ctx.translate(px, py);
          ctx.globalAlpha *= fade;
          ctx.strokeStyle = earth.rune; ctx.lineWidth = 2.2 * (1 - lt * .6);
          oval(ctx, 0, 4, sz * .32 * pop, sz * .16 * pop); ctx.stroke();
          drawVfx(ctx, "terra", "spikes", -sz * .5, 10 - sz * .92 * pop, sz, sz * pop, .36);
          ctx.restore();
        }
      },
      terra_orbital_stones_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t);
        for (const pt of e.points ?? []) {
          ctx.save();
          ctx.translate(pt.x - e.x, pt.y - e.y);
          ctx.globalAlpha *= 1 - t;
          const sz = 44 + pop * 50;
          drawVfx(ctx, "terra", "shockwave", -sz * .5, -sz * .5, sz, sz, .42);
          ctx.fillStyle = earth.rune; ctx.beginPath(); star(ctx, 0, 0, 8 * (1 - t)); ctx.fill();
          ctx.restore();
        }
      },
      terra_lesser_golem_icon(ctx, e, _time, t) {
        const r = e.radius, pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.8);
        ctx.save();
        ctx.globalAlpha *= fade;
        const sz = r * (1.75 + .55 * pop);
        drawVfx(ctx, "terra", "shockwave", -sz * .5, -sz * .42, sz, sz * .80, .42);
        sparkBurst(ctx, 8, r * .85, t, earth.rune, 20);
        ctx.restore();
      },
      terra_stone_hail_icon(ctx, e, time, t) {
        const r = e.radius;
        if (e.prepare) { circleWarning(ctx, r, earth.rune, time); return; }
        // 6 individual runic stone meteors plunging sequentially with staggered delays & individual impacts!
        const stones = 6;
        const seedOffset = (e.pulse ?? 0) * 1.9;
        for (let i = 0; i < stones; i++) {
          const start = i * .10;
          const span = .52;
          const lt = (t - start) / span;
          if (lt <= 0 || lt >= 1) continue;

          // Deterministic spread across the AoE ellipse
          const ang = i * 2.399 + seedOffset;
          const dist = r * (.18 + .66 * Math.sqrt((i + .5) / stones));
          const tx = Math.cos(ang) * dist;
          const ty = Math.sin(ang) * dist * .70;
          const sz = 44 + (i % 3) * 10;

          if (lt < .46) {
            // Plunging phase: falling individually from sky with golden dust meteor tail
            const fall = easeOutCubic(lt / .46);
            const sx = tx - 44 * (1 - fall);
            const sy = ty - 125 * (1 - fall);
            ctx.save();
            // Ground shadow growing as stone nears impact
            ctx.fillStyle = "rgba(18, 12, 8, " + (.12 + .34 * fall).toFixed(2) + ")";
            oval(ctx, tx, ty + 4, (6 + 12 * fall), (3 + 6 * fall));
            ctx.fill();
            // Glowing golden meteor trail
            const tg = ctx.createLinearGradient(sx - 24, sy - 64, sx, sy);
            tg.addColorStop(0, "rgba(255, 213, 102, 0)");
            tg.addColorStop(1, "rgba(255, 213, 102, 0.72)");
            ctx.strokeStyle = tg;
            ctx.lineWidth = 7;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(sx - 20, sy - 56);
            ctx.lineTo(sx, sy);
            ctx.stroke();
            // Tumbling individual runic stone sprite
            ctx.translate(sx, sy);
            ctx.rotate(lt * 7 + i * 1.3);
            drawVfx(ctx, "terra", i % 2 ? "stone" : "boulder", -sz * .5, -sz * .5, sz, sz, .36);
            ctx.restore();
          } else {
            // Individual impact burst phase right at (tx, ty)!
            const it = (lt - .46) / .54;
            const ipop = easeOutCubic(it);
            const ifade = 1 - Math.pow(it, 1.7);
            ctx.save();
            ctx.translate(tx, ty);
            ctx.globalAlpha *= ifade;
            ctx.strokeStyle = earth.rune;
            ctx.lineWidth = 3 * (1 - it * .7);
            oval(ctx, 0, 4, 10 + ipop * 30, 6 + ipop * 18);
            ctx.stroke();
            const bSz = sz * (1.05 + .45 * ipop);
            drawVfx(ctx, "terra", "shockwave", -bSz * .5, -bSz * .34, bSz, bSz * .72, .42);
            if (it < .48) {
              const sFade = 1 - it / .48;
              ctx.globalAlpha = ifade * sFade;
              drawVfx(ctx, "terra", i % 2 ? "stone" : "boulder", -sz * .48, -sz * .52, sz * .96, sz * .96, .32);
            }
            // Small flying golden sparks per stone impact
            ctx.fillStyle = earth.rune;
            for (let k = 0; k < 4; k++) {
              const ka = k * circle / 4 + i;
              const kd = 8 + ipop * 24;
              ctx.globalAlpha = ifade * .9;
              oval(ctx, Math.cos(ka) * kd, Math.sin(ka) * kd * .7 - Math.sin(it * Math.PI) * 18, 2.4 * (1 - it * .5), 2.4 * (1 - it * .5));
              ctx.fill();
            }
            ctx.restore();
          }
        }
      },
      terra_shockwave_icon(ctx, e, _time, t) {
        const r = e.radius, pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.7);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(1, .76);
        const sz = r * (.85 + 1.45 * pop);
        drawVfx(ctx, "terra", "shockwave", -sz * .5, -sz * .5, sz, sz, .46);
        ctx.restore();
        sparkBurst(ctx, 10, r * pop, t, earth.rune, 18);
      },
      terra_stone_hammer_icon(ctx, e, time, t) {
        const r = e.radius;
        if (e.prepare) { circleWarning(ctx, r, earth.rune, time); return; }
        const fade = t > .76 ? 1 - (t - .76) / .24 : 1;
        // True 3-beat hammer slam: windup raise (0..0.18) -> brutal slam (0.18..0.32) -> impact shockwave & rebound!
        const impactAt = .26;
        let swingAngle = 0, dropY = 0;
        if (t < impactAt) {
          const st = t / impactAt;
          swingAngle = -.95 * (1 - easeOutQuart(st));
          dropY = -64 * (1 - easeOutQuart(st));
        } else {
          const rt = (t - impactAt) / (1 - impactAt);
          swingAngle = .12 * Math.sin(rt * Math.PI) * (1 - rt);
          dropY = 0;
        }
        ctx.save();
        ctx.globalAlpha *= fade;
        // Expanding golden tectonic shockwave triggered strictly ON IMPACT!
        if (t >= impactAt * .8) {
          const it = Math.min(1, (t - impactAt * .8) / (1 - impactAt * .8));
          const ipop = easeOutCubic(it);
          const waveSz = r * (.85 + 1.45 * ipop);
          ctx.save();
          ctx.globalAlpha = fade * (1 - it * .75);
          drawVfx(ctx, "terra", "shockwave", -waveSz * .5, -waveSz * .36, waveSz, waveSz * .74, .48);
          ctx.restore();
          sparkBurst(ctx, 10, r, it, earth.rune, 36);
        }
        // Colossal Runic Warhammer swinging down around its impact pivot
        ctx.save();
        ctx.translate(0, 12 + dropY);
        ctx.rotate(swingAngle);
        const hSz = r * 2.18;
        drawVfx(ctx, "terra", "hammer", -hSz * .5, -hSz * .92, hSz, hSz, .44);
        ctx.restore();
        ctx.restore();
      },

      // ==================== 4. ZEPHYR (AIR) — MULTI-LAYERED LIVING WIND ANIMATIONS ====================
      blade(ctx, e, _time, t) {
        const pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.8), r = e.radius;
        const flipY = Math.cos(e.facing) < 0 ? -1 : 1;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.scale(1, flipY);
        ctx.globalAlpha *= fade;
        const reach = r * (.20 + .82 * pop), sz = r * (1.50 + .55 * pop);
        drawVfx(ctx, "zephyr", "slash", reach - sz * .52, -sz * .5, sz, sz, .48);
        sparkBurst(ctx, 6, r * .7, t, air.white, 16);
        ctx.restore();
      },
      tornado(ctx, e, time, t) {
        const r = e.radius, enter = easeOutCubic(Math.min(1, t * 4)), exit = t > .82 ? 1 - (t - .82) / .18 : 1;
        const alpha = enter * exit;
        ctx.save();
        ctx.globalAlpha *= alpha;

        // 1. Differential-speed swirling base vortex rings on the ground
        ctx.save();
        ctx.scale(1, .64);
        ctx.strokeStyle = air.teal; ctx.lineWidth = 3;
        for (let k = 0; k < 2; k++) {
          const a = -time * (5.5 + k * 3.5) + k * 1.8;
          ctx.beginPath(); ctx.arc(0, 0, r * (.82 - k * .26), a, a + 2.4); ctx.stroke();
        }
        ctx.restore();

        // 2. Softly breathing painterly tornado inner core (alive, NOT a stiff rotating sticker)
        const swayTop = Math.sin(time * 7.2) * 8;
        const tw = r * (1.42 + .14 * Math.sin(time * 13)), th = r * (2.05 * enter);
        ctx.save();
        ctx.globalAlpha = alpha * .74;
        drawVfx(ctx, "zephyr", "tornado", swayTop * .5 - tw * .5, 22 - th, tw, th, .38);
        ctx.restore();

        // 3. 6 stacked writhing wind-funnel ellipses oscillating with a traveling upward sine wave!
        for (let i = 0; i < 6; i++) {
          const frac = i / 5;
          const ry = -th * (.10 + frac * .76);
          const wx = Math.sin(time * 9.5 - i * .95) * (5 + frac * 11);
          const radX = r * (.24 + frac * .62) * (1 + .10 * Math.sin(time * 14 + i));
          const radY = radX * .32;
          const arcStart = -time * (9 + i * 1.4) + i * 1.3;
          ctx.strokeStyle = i % 2 ? air.white : air.mint;
          ctx.lineWidth = 3.2 - frac * .8;
          ctx.lineCap = "round";
          ctx.globalAlpha = alpha * (.85 - frac * .18);
          ctx.beginPath();
          ctx.ellipse(wx, ry, radX, radY, 0, arcStart, arcStart + 2.5);
          ctx.stroke();
        }

        // 4. 8 luminous wind blades & debris spiraling UPWARD around the cyclone!
        for (let i = 0; i < 8; i++) {
          const p = (time * 1.35 + i * .125) % 1;
          const ang = -time * 8.5 + i * circle / 8 + p * 4.5;
          const rad = r * (.26 + p * .72);
          const py = -p * th * .88;
          const px = Math.cos(ang) * rad + Math.sin(time * 8 - p * 4) * 6;
          ctx.globalAlpha = alpha * Math.sin(p * Math.PI) * .95;
          ctx.fillStyle = i % 2 ? air.white : air.mint;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          oval(ctx, 0, 0, 5.5, 2.2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      },
      zephyr_wind_gust_icon(ctx, e, time, t) {
        const surge = easeOutCubic(t), fade = t > .74 ? 1 - (t - .74) / .26 : 1;
        const reach = e.radius * (.40 + .65 * surge);
        const halfAng = Math.max(.34, e.width * .68);
        ctx.save();
        ctx.rotate(e.facing);
        ctx.globalAlpha *= fade;
        // Softly pulsing high-bit gust body
        const h = reach * Math.max(.75, e.width * 1.55) * (1 + .08 * Math.sin(time * 20));
        ctx.save();
        ctx.globalAlpha *= .78;
        drawVfx(ctx, "zephyr", "gust", -8, -h * .5, reach + 20, h, .42);
        ctx.restore();
        // 3 sequential surging wind wave arcs blasting outward through the cone!
        for (let w = 0; w < 3; w++) {
          const wt = Math.max(0, Math.min(1, (t - w * .11) / .65));
          if (wt <= 0 || wt >= 1) continue;
          const dist = e.radius * (.18 + .88 * easeOutCubic(wt));
          ctx.strokeStyle = w === 0 ? air.white : air.mint;
          ctx.lineWidth = (4.2 - w * .8) * (1 - wt * .6);
          ctx.lineCap = "round";
          ctx.globalAlpha = fade * (1 - wt) * .92;
          ctx.beginPath();
          ctx.arc(0, 0, dist, -halfAng, halfAng);
          ctx.stroke();
        }
        // Fast rushing wind streaks inside the cone
        ctx.strokeStyle = air.white; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const lt = (t * 1.6 + i * .17) % 1;
          const a = ((i - 2.5) / 2.5) * halfAng * .9;
          const d0 = e.radius * (.12 + lt * .72);
          ctx.globalAlpha = fade * Math.sin(lt * Math.PI) * .85;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
          ctx.lineTo(Math.cos(a) * (d0 + 26), Math.sin(a) * (d0 + 26));
          ctx.stroke();
        }
        ctx.restore();
      },
      zephyr_orbital_feathers_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t);
        for (const pt of e.points ?? []) {
          ctx.save();
          ctx.translate(pt.x - e.x, pt.y - e.y);
          ctx.globalAlpha *= 1 - t;
          const sz = 44 + pop * 48;
          drawVfx(ctx, "zephyr", "slash", -sz * .5, -sz * .5, sz, sz, .46);
          ctx.fillStyle = air.white; ctx.beginPath(); star(ctx, 0, 0, 8 * (1 - t)); ctx.fill();
          ctx.restore();
        }
      },
      zephyr_air_spirit_icon(ctx, e, _time, t) {
        const pop = easeOutCubic(t), fade = 1 - Math.pow(t, 1.7), r = e.radius;
        const flipY = Math.cos(e.facing) < 0 ? -1 : 1;
        ctx.save();
        ctx.rotate(e.facing);
        ctx.scale(1, flipY);
        ctx.globalAlpha *= fade;
        const reach = r * (.24 + .76 * pop), sz = r * 1.52;
        drawVfx(ctx, "zephyr", "slash", reach - sz * .5, -sz * .5, sz, sz, .48);
        ctx.restore();
      },
      zephyr_vortex_trail_icon(ctx, e, time, t) {
        const r = e.radius, fade = t > .76 ? 1 - (t - .76) / .24 : 1;
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(1, .76);
        // Soft breathing wind-mist core (no static spinning texture)
        const mistR = r * (.92 + .08 * Math.sin(time * 12));
        const mist = ctx.createRadialGradient(0, 0, 4, 0, 0, mistR);
        mist.addColorStop(0, "rgba(218, 255, 242, 0.34)");
        mist.addColorStop(.55, "rgba(116, 232, 206, 0.22)");
        mist.addColorStop(1, "rgba(70, 195, 178, 0)");
        ctx.fillStyle = mist;
        oval(ctx, 0, 0, mistR, mistR); ctx.fill();
        // 3 independent differential-speed animated wind ribbons spiraling inward!
        const speeds = [4.2, 7.4, 11.2];
        const radii = [r * .88, r * .58, r * .28];
        for (let k = 0; k < 3; k++) {
          const a = -time * speeds[k] + k * 2.2;
          ctx.strokeStyle = k === 2 ? air.white : k === 1 ? air.mint : air.teal;
          ctx.lineWidth = 3.4 - k * .6;
          ctx.lineCap = "round";
          ctx.globalAlpha = fade * (.72 + k * .1);
          ctx.beginPath(); ctx.arc(0, 0, radii[k], a, a + 2.3); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, radii[k], a + Math.PI, a + Math.PI + 1.5); ctx.stroke();
        }
        // 6 orbiting rising wind motes
        for (let i = 0; i < 6; i++) {
          const p = (time * 1.5 + i * .166) % 1;
          const a = -time * 6.5 + i * circle / 6 - p * 3.2;
          const d = r * (.92 - p * .68);
          ctx.fillStyle = air.white;
          ctx.globalAlpha = fade * Math.sin(p * Math.PI) * .9;
          oval(ctx, Math.cos(a) * d, Math.sin(a) * d - p * 18, 3, 2); ctx.fill();
        }
        ctx.restore();
      },
      zephyr_air_volley_icon(ctx, e, _time, t) {
        // 3 individual wind blades launching sequentially with staggered delays & speed trails!
        const angles = [-.28, 0, .28];
        for (let i = 0; i < 3; i++) {
          const lt = (t - i * .07) / .76;
          if (lt <= 0 || lt >= 1) continue;
          const surge = easeOutQuart(lt);
          const fade = lt > .72 ? 1 - (lt - .72) / .28 : 1;
          const dist = e.radius * (.16 + .88 * surge);
          const a = e.facing + angles[i];
          ctx.save();
          ctx.rotate(a);
          ctx.globalAlpha *= fade;
          // Luminous speed streak behind each blade
          const tg = ctx.createLinearGradient(Math.max(0, dist - 56), 0, dist, 0);
          tg.addColorStop(0, "rgba(182, 255, 230, 0)");
          tg.addColorStop(1, "rgba(242, 255, 251, 0.85)");
          ctx.strokeStyle = tg; ctx.lineWidth = 4; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(Math.max(0, dist - 56), 0); ctx.lineTo(dist, 0); ctx.stroke();
          // Individual high-bit crescent slash blade
          const sz = 52 + (i === 1 ? 10 : 0);
          drawVfx(ctx, "zephyr", "slash", dist - sz * .5, -sz * .5, sz, sz, .48);
          ctx.restore();
        }
      },
      zephyr_cutting_storm_icon(ctx, e, time, t) {
        const r = e.radius, enter = easeOutCubic(Math.min(1, t * 3.5)), fade = t > .78 ? 1 - (t - .78) / .22 : 1;
        const alpha = enter * fade;
        const funnelH = r * 1.45 * enter;
        ctx.save();
        ctx.globalAlpha *= alpha;

        // 1. Breathing ground wind-mist shadow + expanding cutting pulse rings (no static spinning texture)
        ctx.save();
        ctx.scale(enter, enter * .72);
        const mist = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 1.05);
        mist.addColorStop(0, "rgba(218, 255, 242, 0.36)");
        mist.addColorStop(.58, "rgba(104, 224, 198, 0.20)");
        mist.addColorStop(1, "rgba(62, 185, 165, 0)");
        ctx.fillStyle = mist;
        oval(ctx, 0, 0, r * 1.05, r * 1.05); ctx.fill();
        for (let w = 0; w < 2; w++) {
          const wt = (time * 2.1 + w * .5) % 1;
          ctx.strokeStyle = w === 0 ? air.white : air.mint;
          ctx.lineWidth = 2.8 * (1 - wt) + .5;
          ctx.globalAlpha = alpha * (1 - wt) * .78;
          oval(ctx, 0, 0, r * (.24 + .80 * wt), r * (.24 + .80 * wt)); ctx.stroke();
        }
        ctx.restore();

        // 2. 5 stacked animated cyclone funnel wind-bands writhing upward with traveling wave!
        for (let i = 0; i < 5; i++) {
          const frac = i / 4;
          const ry = -funnelH * (.06 + frac * .76);
          const wx = Math.sin(time * 10 - i * .95) * (4 + frac * 10);
          const radX = r * (.30 + frac * .62) * (1 + .09 * Math.sin(time * 15 + i));
          const radY = radX * .36;
          const a0 = -time * (8.5 + i * 1.6) + i * 1.4;
          ctx.strokeStyle = i % 2 ? air.white : air.mint;
          ctx.lineWidth = 3.4 - frac * .7;
          ctx.lineCap = "round";
          ctx.globalAlpha = alpha * (.86 - frac * .15);
          ctx.beginPath(); ctx.ellipse(wx, ry, radX, radY, 0, a0, a0 + 2.35); ctx.stroke();
          ctx.strokeStyle = air.teal;
          ctx.lineWidth = 2.2 - frac * .4;
          ctx.beginPath(); ctx.ellipse(wx, ry, radX * .88, radY * .88, 0, a0 + Math.PI, a0 + Math.PI + 1.85); ctx.stroke();
        }

        // 3. 6 razor wind-scythes spiraling around the storm with luminous cutting trails!
        const blades = 6;
        const bSz = Math.max(44, r * .48);
        for (let i = 0; i < blades; i++) {
          const p = (time * 1.15 + i / blades) % 1;
          const a = i * circle / blades - time * 7.8;
          const rad = r * (.45 + .50 * Math.sin(p * Math.PI));
          const py = -p * funnelH * .72;
          const px = Math.cos(a) * rad, pyOff = py + Math.sin(a) * rad * .56;
          ctx.strokeStyle = i % 2 ? air.white : air.mint;
          ctx.lineWidth = 3.0; ctx.lineCap = "round";
          ctx.globalAlpha = alpha * Math.sin(p * Math.PI) * .85;
          ctx.beginPath();
          ctx.ellipse(0, py, rad, rad * .56, 0, a + .12, a + .82);
          ctx.stroke();
          ctx.save();
          ctx.translate(px, pyOff);
          ctx.rotate(a - Math.PI / 2);
          ctx.globalAlpha = alpha * (.45 + .55 * Math.sin(p * Math.PI));
          drawVfx(ctx, "zephyr", "slash", -bSz * .5, -bSz * .5, bSz, bSz, .46);
          ctx.restore();
        }

        // 4. Whipping wind sparks flying out from the cyclone
        for (let i = 0; i < 8; i++) {
          const p = (time * 1.7 + i * .125) % 1;
          const ang = -time * 9 + i * circle / 8 + p * 3.8;
          const dist = r * (.28 + p * .78);
          ctx.globalAlpha = alpha * Math.sin(p * Math.PI) * .9;
          ctx.fillStyle = i % 2 ? air.white : air.mint;
          ctx.beginPath();
          star(ctx, Math.cos(ang) * dist, -p * funnelH * .82 + Math.sin(ang) * dist * .45, 4.5 * (1 - p * .4));
          ctx.fill();
        }
        ctx.restore();
      },
      // ==================== FROST (ICE GOD) 8 ATTACKS ====================
      frost_ice_shard(ctx, e, time, t) {
        const len = e.radius, fade = 1 - Math.pow(t, 2);
        ctx.save();
        ctx.rotate(e.facing || 0);
        ctx.globalAlpha *= fade;
        const fly = easeOutCubic(Math.min(1, t * 2.2));
        drawVfx(ctx, "frost", "lance", len * (.08 + fly * .25), -36, len * .82, 72, .55);
        ctx.restore();
      },
      frost_blizzard_nova(ctx, e, time, t) {
        const r = e.radius, pop = easeOutCubic(Math.min(1, t * 2.6)), fade = 1 - Math.pow(t, 2.1);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(1, .80);
        // Expanding frost aura + twin crystalline shockwaves (no static spinning ring)
        const g = ctx.createRadialGradient(0, 0, r * .12, 0, 0, r * (.35 + .68 * pop));
        g.addColorStop(0, "rgba(220, 250, 255, 0.38)");
        g.addColorStop(.65, "rgba(110, 224, 255, 0.24)");
        g.addColorStop(1, "rgba(62, 165, 225, 0)");
        ctx.fillStyle = g;
        oval(ctx, 0, 0, r * (.35 + .68 * pop), r * (.35 + .68 * pop)); ctx.fill();
        for (let w = 0; w < 2; w++) {
          const wt = Math.max(0, Math.min(1, (t - w * .14) / .78));
          if (wt <= 0) continue;
          const wr = r * (.22 + .82 * easeOutCubic(wt));
          ctx.strokeStyle = w === 0 ? "#e8fbff" : "#7ce8ff";
          ctx.lineWidth = (4.5 - w * 1.4) * (1 - wt) + 1;
          ctx.globalAlpha = fade * (1 - wt * .7);
          oval(ctx, 0, 0, wr, wr); ctx.stroke();
        }
        // 8 ice-lance shards bursting radially outward!
        for (let i = 0; i < 8; i++) {
          const a = i * circle / 8 + .2;
          const d = r * (.20 + .72 * pop);
          ctx.save();
          ctx.rotate(a);
          ctx.globalAlpha = fade * .9;
          drawVfx(ctx, "frost", "lance", d - 20, -13, 44, 26, .48);
          ctx.restore();
        }
        ctx.restore();
      },
      frost_icicle_rain(ctx, e, time, t) {
        const r = e.radius, fade = 1 - Math.pow(t, 2.5);
        ctx.save();
        ctx.globalAlpha *= fade;
        for (let i = 0; i < 5; i++) {
          const st = Math.max(0, Math.min(1, (t - i * .09) / .55));
          if (st <= 0) continue;
          const a = i * 1.37 + (e.pulse || 0), d = r * (.22 + (i % 3) * .25);
          const tx = Math.cos(a) * d, ty = Math.sin(a) * d * .78;
          const drop = (1 - easeOutCubic(Math.min(1, st * 2))) * 88;
          ctx.save();
          ctx.translate(tx, ty - drop);
          ctx.rotate(Math.PI / 2);
          drawVfx(ctx, "frost", "lance", -28, -16, 56, 32, .45);
          ctx.restore();
        }
        ctx.restore();
      },
      frost_orbital_crystals(ctx, e, time, t) {
        const pts = e.points || [{ x: e.x, y: e.y }];
        ctx.save();
        ctx.globalAlpha *= (1 - t * .5);
        for (let i = 0; i < pts.length; i++) {
          const ox = pts[i].x - e.x, oy = pts[i].y - e.y;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(time * 6 + i * 2.1);
          drawVfx(ctx, "frost", "lance", -26, -15, 52, 30, .55);
          ctx.restore();
        }
        ctx.restore();
      },
      frost_ice_golem(ctx, e, time, t) {
        const bob = Math.sin(time * 6) * 5, fade = t > .78 ? 1 - (t - .78) / .22 : Math.min(1, t * 4);
        ctx.save();
        ctx.globalAlpha *= fade;
        drawVfx(ctx, "frost", "ring", -46, -24, 92, 58, .35);
        drawVfx(ctx, "frost", "elemental", -44, -68 + bob, 88, 88, .48);
        ctx.restore();
      },
      frost_frozen_path(ctx, e, time, t) {
        const r = e.radius, fade = 1 - Math.pow(t, 2);
        ctx.save();
        ctx.globalAlpha *= fade * .92;
        ctx.scale(1, .76);
        // Stationary crystalline frost patch + rising frost sparkles (no spinning ground texture)
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g.addColorStop(0, "rgba(210, 248, 255, 0.42)");
        g.addColorStop(.62, "rgba(108, 218, 255, 0.26)");
        g.addColorStop(1, "rgba(56, 150, 210, 0)");
        ctx.fillStyle = g;
        oval(ctx, 0, 0, r, r); ctx.fill();
        ctx.strokeStyle = "#b8f4ff"; ctx.lineWidth = 2.2;
        oval(ctx, 0, 0, r * .86, r * .86); ctx.stroke();
        // 6 shimmering ice facets & rising snow crystals
        for (let i = 0; i < 6; i++) {
          const p = (time * 1.3 + i * .166) % 1;
          const a = i * circle / 6 + .4;
          const d = r * (.35 + (i % 3) * .20);
          ctx.fillStyle = i % 2 ? "#ffffff" : "#9aefff";
          ctx.globalAlpha = fade * Math.sin(p * Math.PI) * .95;
          ctx.beginPath(); star(ctx, Math.cos(a) * d, Math.sin(a) * d - p * 18, 5.5); ctx.fill();
        }
        ctx.restore();
      },
      frost_glacier_spike(ctx, e, time, t) {
        const r = e.radius, pop = easeOutBack(Math.min(1, t * 3.5)), fade = t > .72 ? 1 - (t - .72) / .28 : 1;
        ctx.save();
        ctx.globalAlpha *= fade;
        const sz = r * 2.1 * pop;
        drawVfx(ctx, "frost", "spikes", -sz * .5, -sz * .72, sz, sz, .52);
        ctx.restore();
      },
      frost_breath(ctx, e, time, t) {
        const len = e.radius, fade = 1 - Math.pow(t, 2.2);
        ctx.save();
        ctx.rotate(e.facing || 0);
        ctx.globalAlpha *= fade;
        for (let i = -1; i <= 1; i++) {
          ctx.save();
          ctx.rotate(i * .24);
          drawVfx(ctx, "frost", "lance", 16, -26, len * .88, 52, .45);
          ctx.restore();
        }
        ctx.restore();
      },
      // ==================== VOLT (LIGHTNING GOD) 8 ATTACKS ====================
      volt_chain_lightning(ctx, e, time, t) {
        const len = e.radius, fade = 1 - Math.pow(t, 1.8);
        ctx.save();
        ctx.rotate(e.facing || 0);
        ctx.globalAlpha *= fade;
        drawVfx(ctx, "volt", "beam", 8, -36, len * .96, 72, .65);
        ctx.restore();
      },
      volt_thunder_ring(ctx, e, time, t) {
        const r = e.radius, fade = 1 - Math.pow(t, 2.2);
        const segs = 24, jitterSeed = Math.floor(time * 24);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(1, .82);
        // Live crackling jagged lightning ring (dynamic per-frame electric arcs, no static spinning sticker)
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass === 0 ? "#ffd948" : "#fffbe0";
          ctx.lineWidth = pass === 0 ? 5.5 : 2.2;
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * circle + time * 1.4;
            const jag = Math.sin(i * 7.3 + jitterSeed * 2.9 + pass) * 9;
            const px = Math.cos(a) * (r + jag), py = Math.sin(a) * (r + jag);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.stroke();
        }
        for (let i = 0; i < 6; i++) {
          const a = i * circle / 6 - time * 5.2;
          ctx.fillStyle = "#fff8cc";
          ctx.beginPath(); star(ctx, Math.cos(a) * r, Math.sin(a) * r, 7 + Math.sin(time * 22 + i) * 2.5); ctx.fill();
        }
        ctx.restore();
      },
      volt_lightning_strike(ctx, e, time, t) {
        const r = e.radius, fade = 1 - Math.pow(t, 2.1);
        ctx.save();
        ctx.globalAlpha *= fade;
        const sz = r * 2.4;
        drawVfx(ctx, "volt", "strike", -sz * .5, -sz * .78, sz, sz, .72);
        ctx.restore();
      },
      volt_orbital_sparks(ctx, e, time, t) {
        const pts = e.points || [{ x: e.x, y: e.y }];
        ctx.save();
        ctx.globalAlpha *= (1 - t * .45);
        for (let i = 0; i < pts.length; i++) {
          const ox = pts[i].x - e.x, oy = pts[i].y - e.y;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(time * 9 + i * 2);
          drawVfx(ctx, "volt", "ring", -22, -22, 44, 44, .65);
          ctx.restore();
        }
        ctx.restore();
      },
      volt_storm_elemental(ctx, e, time, t) {
        const bob = Math.sin(time * 8) * 5, fade = t > .78 ? 1 - (t - .78) / .22 : Math.min(1, t * 4);
        ctx.save();
        ctx.globalAlpha *= fade;
        drawVfx(ctx, "volt", "ring", -46, -24, 92, 58, .4);
        drawVfx(ctx, "volt", "elemental", -46, -70 + bob, 92, 92, .58);
        ctx.restore();
      },
      volt_electric_trail(ctx, e, time, t) {
        const r = e.radius, fade = 1 - Math.pow(t, 2);
        const step = Math.floor(time * 20);
        ctx.save();
        ctx.globalAlpha *= fade * .94;
        ctx.scale(1, .78);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g.addColorStop(0, "rgba(255, 244, 150, 0.36)");
        g.addColorStop(.6, "rgba(255, 210, 62, 0.18)");
        g.addColorStop(1, "rgba(255, 180, 30, 0)");
        ctx.fillStyle = g;
        oval(ctx, 0, 0, r, r); ctx.fill();
        // 3 live crackling static arcs jumping across the ground patch
        ctx.lineCap = "round";
        for (let k = 0; k < 3; k++) {
          const a0 = k * 2.1 + step * .7, a1 = a0 + 2.4;
          const x0 = Math.cos(a0) * r * .72, y0 = Math.sin(a0) * r * .72;
          const x1 = Math.cos(a1) * r * .72, y1 = Math.sin(a1) * r * .72;
          const mx = (x0 + x1) * .5 + Math.sin(step * 4.1 + k * 3) * 14;
          const my = (y0 + y1) * .5 + Math.cos(step * 3.7 + k * 2) * 12;
          ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(mx, my); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.strokeStyle = "#fffbe6"; ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.restore();
      },
      volt_ball_lightning(ctx, e, time, t) {
        const r = e.radius, pop = easeOutCubic(Math.min(1, t * 3)), fade = 1 - Math.pow(t, 2.1);
        const step = Math.floor(time * 24);
        const coreR = r * (.26 + .12 * Math.sin(time * 26)) * (.5 + .5 * pop);
        ctx.save();
        ctx.globalAlpha *= fade;
        // Pulsing plasma orb core + 5 live flickering jagged lightning tendrils!
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * (.42 + .58 * pop));
        g.addColorStop(0, "rgba(255, 255, 240, 0.92)");
        g.addColorStop(.32, "rgba(255, 224, 86, 0.65)");
        g.addColorStop(.72, "rgba(255, 180, 32, 0.22)");
        g.addColorStop(1, "rgba(255, 160, 20, 0)");
        ctx.fillStyle = g;
        oval(ctx, 0, 0, r * (.42 + .58 * pop), r * (.42 + .58 * pop)); ctx.fill();
        ctx.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const a = i * circle / 5 + step * .95;
          const len = r * (.48 + .48 * pop);
          const midA = a + Math.sin(step * 3.3 + i * 2) * .28;
          ctx.strokeStyle = "#ffd948"; ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(midA) * len * .52, Math.sin(midA) * len * .52);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        oval(ctx, 0, 0, coreR, coreR); ctx.fill();
        ctx.restore();
      },
      volt_thunder_nova(ctx, e, time, t) {
        const r = e.radius, pop = easeOutCubic(Math.min(1, t * 2.5)), fade = 1 - Math.pow(t, 2);
        const step = Math.floor(time * 22);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.scale(1, .80);
        // 2 staggered expanding electric shockwave rings + 8 radial jagged bolts!
        for (let w = 0; w < 2; w++) {
          const wt = Math.max(0, Math.min(1, (t - w * .15) / .78));
          if (wt <= 0) continue;
          const wr = r * (.24 + .80 * easeOutCubic(wt));
          ctx.strokeStyle = w === 0 ? "#fff9d4" : "#ffd644";
          ctx.lineWidth = (4.8 - w * 1.4) * (1 - wt) + 1;
          ctx.globalAlpha = fade * (1 - wt * .65);
          oval(ctx, 0, 0, wr, wr); ctx.stroke();
        }
        ctx.lineCap = "round";
        for (let i = 0; i < 8; i++) {
          const a = i * circle / 8 + (step % 3) * .08;
          const d0 = r * .18, d1 = r * (.35 + .65 * pop);
          const ma = a + Math.sin(step * 4 + i * 2.3) * .18;
          ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 3.4 * (1 - t * .5);
          ctx.globalAlpha = fade * .95;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
          ctx.lineTo(Math.cos(ma) * (d0 + d1) * .5, Math.sin(ma) * (d0 + d1) * .5);
          ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1);
          ctx.stroke();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.restore();
      },
    },
  });
})();
