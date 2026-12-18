(() => {
  "use strict";

  const RADAR_COLORS = {
    mob: "#65bc75",
    elite: "#b88be3",
    mini: "#efa561",
    final: "#e86f72",
    chest: "#e9c268",
  };

  const TUTORIAL_STEPS = [
    ["ОБУЧЕНИЕ 1/4 · Движение и автобой", "Двигайся [WASD / стрелки] — герой сам бьёт ближайших врагов", "#ffe28a"],
    ["ОБУЧЕНИЕ 2/4 · Благословения Пантеона", "Собери кристаллы XP и прими первую силу богов Пантеона", "#76f0ff"],
    ["ОБУЧЕНИЕ 3/4 · Сила богов в бою", "Пантеон бьёт сам, а фантом бога появляется над героем (до 6 слотов)", "#c8ff9e"],
    ["ОБУЧЕНИЕ 4/4 · Активная способность", "Нажми [Пробел] — Бастион даст 3 с неуязвимости · [Tab] пропустить", "#ffba66"],
  ];

  function plaque(ctx, x, y, w, h, r = h / 2) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, h, r);
    ctx.fillStyle = "#140d09";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, "#503624f2");
    shade.addColorStop(1, "#2a1b11f5");
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = "#140d09";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 2));
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#f2c35c66";
    ctx.stroke();
    ctx.restore();
  }

  function gauge(ctx, x, y, w, h, fraction, light, dark) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = "#1b110b";
    ctx.fill();
    ctx.clip();
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, light);
    shade.addColorStop(1, dark);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(fraction, 1)), h);
    ctx.fillStyle = "#ffffff36";
    ctx.fillRect(x, y + 1, w, 1.5);
    ctx.restore();
  }

  function drawHeroDamageBar(ctx, run, anchor) {
    const p = run.player;
    if (!(p.hp > 0 && typeof p.hitAt === "number" && run.elapsed - p.hitAt < 1.85)) return;
    const age = run.elapsed - p.hitAt;
    const alpha = Math.min(1, (1.85 - age) / 0.45);
    const hpW = 54, hpH = 6;
    const hpX = anchor.x - hpW / 2, hpY = anchor.y - 46;
    const hpFrac = Math.max(0, Math.min(1, p.hp / p.maxHp));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#140d09";
    ctx.fillRect(hpX - 1.5, hpY - 1.5, hpW + 3, hpH + 3);
    ctx.fillStyle = "#261214";
    ctx.fillRect(hpX, hpY, hpW, hpH);
    const hpGrad = ctx.createLinearGradient(0, hpY, 0, hpY + hpH);
    hpGrad.addColorStop(0, "#ff5c5c");
    hpGrad.addColorStop(1, "#b81d2a");
    ctx.fillStyle = hpGrad;
    ctx.fillRect(hpX, hpY, hpW * hpFrac, hpH);
    if (p.guard > 0) {
      ctx.fillStyle = "#87f2ff";
      ctx.fillRect(hpX, hpY, hpW * Math.min(1, p.guard / Math.max(1, p.maxHp * 0.3)), 2);
    }
    ctx.font = "700 11px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#140d09";
    const dmgPart = p.lastDamage ? "-" + p.lastDamage + " · " : "";
    const label = dmgPart + Math.ceil(p.hp) + "/" + Math.ceil(p.maxHp);
    ctx.strokeText(label, anchor.x, hpY - 5);
    ctx.fillStyle = "#ffd6d2";
    ctx.fillText(label, anchor.x, hpY - 5);
    ctx.restore();
  }

  function render({ ctx, display, run, game, tutorial, heroes, uiAtlases, circle, text, clock, hudIcon }) {
    const { width, height } = display;
    const p = run.player;
    const small = width < 550;
    const left = small ? 7 : 17;
    const top = small ? 9 : 17;

    // 1. Top-center Wave, Timer, Weather & Run Progress Bar
    const progW = small ? Math.min(248, width * 0.56) : Math.min(410, width * 0.46);
    const progX = (width - progW) / 2;
    const progH = small ? 52 : 64;
    plaque(ctx, progX, top, progW, progH, 18);
    const wTag = run.weather && run.weather.id !== "clear" ? " · " + run.weather.icon : "";
    text("Волна " + run.wave + "/5 · " + run.waveName + wTag, progX + 16, top + (small ? 21 : 27), "#f6d892", small ? 12 : 15);
    text(clock(run.elapsed), progX + progW - 16, top + (small ? 21 : 27), "#fff6e0", small ? 14 : 18, "right");
    const barX = progX + 16, barY = top + (small ? 32 : 39), barW = progW - 32, barH = small ? 10 : 12;
    const progVal = game.runProgress ? game.runProgress(run) : Math.min(1, run.elapsed / run.stage.time);
    gauge(ctx, barX, barY, barW, barH, progVal, run.finalSpawned ? "#ff6854" : "#ffd666", run.finalSpawned ? "#b02028" : "#d98224");
    for (let i = 0; i < run.stage.minis; i++) {
      const mx = barX + barW * ((i + 1) / (run.stage.minis + 1));
      const cleared = i < run.miniCount;
      circle(mx, barY + barH / 2, small ? 4 : 4.6, cleared ? "#7be66e" : "#ffe078", "#140d09", 1.5);
    }
    circle(barX + barW - 2, barY + barH / 2, small ? 4.8 : 5.5, "#ff4d4d", "#140d09", 1.6);

    // 2. Final Boss HP Bar
    const final = run.foes.find(enemy => enemy.kind === "final");
    if (final) {
      const length = Math.min(340, width * 0.52);
      const y = top + progH + 10;
      plaque(ctx, (width - length) / 2, y, length, 40, 14);
      text(final.name, width / 2, y + 17, "#ffe5cf", 13, "center");
      gauge(ctx, (width - length) / 2 + 12, y + 24, length - 24, 8, final.hp / final.maxHp, "#f96669", "#b02349");
    }

    // 3. Interactive Tutorial Guide or Mid-Run Event Banner
    if (tutorial) {
      const [titleTxt, subTxt, accent] = TUTORIAL_STEPS[tutorial.step] ?? TUTORIAL_STEPS[0];
      const tw = Math.min(470, width - 36), th = 54;
      const tx = (width - tw) / 2, ty = top + progH + 12;
      plaque(ctx, tx, ty, tw, th, 14);
      text(titleTxt, width / 2, ty + 21, accent, small ? 11 : 13, "center");
      text(subTxt, width / 2, ty + 40, "#efe0c6", small ? 10 : 12, "center");
    } else if (run.banner && run.elapsed < run.banner.until) {
      const age = run.elapsed - run.banner.started;
      const rem = run.banner.until - run.elapsed;
      const bAlpha = Math.min(1, age * 4) * Math.min(1, rem * 2.5);
      if (bAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = bAlpha;
        const bw = Math.min(340, width * 0.64), bh = run.banner.sub ? 44 : 30;
        const bx = (width - bw) / 2, by = top + progH + (final ? 58 : 14);
        plaque(ctx, bx, by, bw, bh, 12);
        text(run.banner.text, width / 2, by + 19, run.banner.color || "#ffe28a", 14, "center");
        if (run.banner.sub) text(run.banner.sub, width / 2, by + 35, "#e6d2b8", 11, "center");
        ctx.restore();
      }
    }

    // 4. Top-right Radar
    const radius = small ? 45 : 70;
    const cx = width - radius - left, cy = radius + top;
    plaque(ctx, cx - radius, cy - radius, radius * 2, radius * 2);
    circle(cx, cy, radius - 5, null, "#c4b8aa63");
    circle(cx, cy, radius * 0.48, null, "#e2cb9938");
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      circle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 2.8, "#ffe6a0", "#574154");
    }
    for (const marker of [...run.foes, ...run.chests.map(chest => ({ ...chest, kind: "chest" }))]) {
      const dx = marker.x - p.x;
      const dy = marker.y - p.y;
      const dist = Math.hypot(dx, dy);
      const tracked = marker.kind !== "mob";
      if (dist > 520 && !tracked) continue;
      const scale = (radius - 7) / Math.max(dist, 520);
      circle(cx + dx * scale, cy + dy * scale, tracked ? 3.8 : 2.2, RADAR_COLORS[marker.kind]);
    }
    circle(cx, cy, 4, "#fff");

    // 5. Bottom-center Wide XP Bar + Simple Red HP Bar directly above it
    const xpW = small ? Math.min(250, width * 0.54) : Math.min(540, width * 0.48);
    const xpH = small ? 24 : 28;
    const xpX = (width - xpW) / 2;
    const xpY = height - xpH - (small ? 8 : 14);
    const hpBarH = small ? 12 : 14;
    const hpBarY = xpY - hpBarH - 6;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(xpX, hpBarY + 2, xpW, hpBarH, hpBarH / 2);
    ctx.fillStyle = "#140d09";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(xpX, hpBarY, xpW, hpBarH, hpBarH / 2);
    ctx.fillStyle = "#261214";
    ctx.fill();
    ctx.strokeStyle = "#140d09";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    gauge(ctx, xpX + 2, hpBarY + 2, xpW - 4, hpBarH - 4, p.hp / p.maxHp, "#ff5c5c", "#b81d2a");
    if (p.guard > 0) {
      gauge(ctx, xpX + 2, hpBarY + 2, (xpW - 4) * Math.min(1, p.guard / Math.max(1, p.maxHp * 0.3)), 3, 1, "#9ef6ff", "#49c8e8");
    }
    plaque(ctx, xpX, xpY, xpW, xpH, xpH / 2);
    const lvW = small ? 46 : 58;
    text("Ур. " + run.level, xpX + 14, xpY + (small ? 16 : 19), "#fce2aa", small ? 11 : 13);
    gauge(ctx, xpX + lvW, xpY + (small ? 8 : 9), xpW - lvW - 14, small ? 8 : 10, run.xp / run.goal, "#87edff", "#5c78eb");

    // 6. Bottom-left Kills & Gold Counter
    const coins = String(Math.floor(run.gold));
    const goldX = left + 56 + 9 * String(run.kills).length;
    plaque(ctx, left, height - 52, goldX - left + 46 + 9 * coins.length, 38);
    hudIcon("kills", left + 7, height - 47, 28);
    text(String(run.kills), left + 39, height - 28, "#fff4df", 15);
    hudIcon("gold", goldX, height - 47, 28);
    text(coins, goldX + 31, height - 28, "#ffdc81", 15);

    // 7. Bottom-right Active Ability Button
    const hero = heroes[run.hero];
    const ax = width - left - 36, ay = height - 53;
    plaque(ctx, ax - 36, ay - 36, 72, 72);
    if (hero.activeIcon === "bastion") {
      hudIcon("bastion", ax - 26, ay - 26, 52);
    } else {
      const sheet = uiAtlases.get(hero.activeIcon);
      if (sheet && !sheet.hudImage) {
        sheet.hudImage = new Image();
        sheet.hudImage.src = "../public/assets/" + sheet.folder + "/" + sheet.image;
      }
      if (sheet?.hudImage.naturalWidth) {
        const f = sheet.frames[hero.activeIcon];
        ctx.drawImage(sheet.hudImage, f.x, f.y, f.width, f.height, ax - 26, ay - 26, 52, 52);
      }
    }
    const active = run.activeLeft > 0;
    const seconds = active ? run.activeLeft : run.activeCd;
    circle(ax, ay, 29, seconds > 0 ? "#151528b3" : null, active ? "#82ffdf" : seconds > 0 ? "#756885" : "#ffe195", 2.5);
    if (seconds > 0) text(active ? seconds.toFixed(1) : Math.ceil(seconds), ax, ay + 7, "#fff4db", 20, "center");
    if (!small) {
      const length = hero.active.length * 8 + 23;
      plaque(ctx, ax - 27 - length, ay - 13, length, 26, 10);
      text(hero.active, ax - 37, ay + 5, "#f8e6bf", 13, "right");
    }
  }

  globalThis.MythfallHud = { drawHeroDamageBar, render, plaque, gauge };
})();
